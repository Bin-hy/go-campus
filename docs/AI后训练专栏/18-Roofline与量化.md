---
title: 18 · Roofline 与量化：为什么 decode 是带宽瓶颈
description: 用算术强度解释 prefill 与 decode 的性能差异，推导 KV Cache 与量化误差，并给出容量规划公式。
---

# 18 · Roofline 与量化：为什么 decode 是带宽瓶颈

> **一句话结论**：prefill 是**算力受限**，decode 是**显存带宽受限**。
> 这解释了为什么量化对生成速度提升巨大、对首 token 延迟提升有限，也解释了为什么 batch 能显著提高吞吐。

面试里"为什么 4bit 量化能加速""为什么 batch 越大吞吐越高"，标准答案都在 roofline 模型里。

## 一、Roofline：两个上限，取更小的那个

任何 kernel 的性能都受两个上限约束：

$$
\text{实际算力}\le \min\big(\text{峰值算力},\ \text{带宽}\times\text{算术强度}\big)
$$

**算术强度（arithmetic intensity, AI）**：

$$
AI=\frac{\text{FLOPs}}{\text{搬运字节数}}
$$

单位是 FLOP/Byte。它衡量"每搬一个字节，能算多少次"。

把两条线画在同一张图上，就是 roofline：

```text
算力
 ^
 |            ______________  峰值算力
 |           /
 |          /  ← 斜坡斜率 = 带宽
 |         /
 |        /
 +-------+------------------> 算术强度
         AI*
```

交点 $AI^*=\text{峰值算力}/\text{带宽}$ 叫**脊点**。左边是带宽受限，右边是算力受限。

以 A100 80GB 为例：

```text
bf16 峰值 ≈ 312 TFLOPS
HBM 带宽 ≈ 2.0 TB/s
AI* ≈ 312e12 / 2e12 ≈ 156 FLOP/Byte
```

## 二、Prefill：算力受限

处理 $T$ 个 token 的 prompt，前向 FLOPs 约：

$$
\text{FLOPs}\approx 2NT
$$

需要搬运的权重约 $2N$ 字节（bf16）。所以：

$$
AI\approx\frac{2NT}{2N}=T
$$

**算术强度约等于序列长度。** prompt 有 1000 token，AI≈1000，远大于 156，稳稳落在算力受限区。

结论：

- prefill 时间 ≈ $2NT/\text{峰值算力}$；
- 量化对 prefill 帮助有限（计算量没变，只是权重读取少了一点）；
- 提升 prefill 靠更强算力、更好的 kernel、chunked prefill。

## 三、Decode：带宽受限

生成第 $t$ 个 token 时，batch 里每条序列只处理 1 个 token。FLOPs 约 $2N$，但要**把全部权重读一遍**（$2N$ 字节）：

$$
AI\approx\frac{2N}{2N}=1
$$

$AI=1\ll156$，**深度带宽受限**。

单条序列的理论上限：

$$
\text{tokens/s}\approx\frac{\text{带宽}}{\text{权重字节数}}
$$

7B bf16（14GB）在 A100 上：

$$
\frac{2.0\times10^{12}}{14\times10^{9}}\approx143\ \text{tokens/s}
$$

H100（3.35TB/s）约 240 tokens/s。这就是单用户生成速度的天花板，和 GPU 峰值算力几乎无关。

### batch 为什么能救吞吐

decode 时，权重对 batch 内所有序列**只读一次**（理想实现），然后并行算 $B$ 条：

$$
AI\approx\frac{2NB}{2N}=B
$$

batch 从 1 增到 64，AI 从 1 增到 64，仍然带宽受限，但**每字节权重摊到了更多 token 上**，吞吐近似线性增长，直到 $B$ 接近脊点（A100 上约 156）或 KV Cache 吃满显存。

这也解释了：

- 单用户延迟不会因为 batch 变大而变好，反而可能变差；
- 总吞吐（tokens/s）会显著提升；
- 服务端的核心指标是"吞吐 + P99"，不是单条最快。

## 四、KV Cache 让 decode 更早进入带宽瓶颈

长上下文时，每生成一个 token 还要读历史 KV：

$$
\text{KV bytes}=2\times L\times H_{kv}\times d_{head}\times 2\times T
$$

7B、32 层、8 个 KV 头、head_dim=128、T=4096：

```text
每 token 每层 2×8×128×2 = 4KB
32 层 → 128KB / token
4096 token → 512MB
```

权重 14GB 之外，每条序列还要 0.5GB KV。batch=32 时 KV 就是 16GB，显存被吃满，吞吐见顶。

<KvCacheLab />

**结论**：长上下文服务的第一成本不是权重，是 KV Cache。

## 五、量化：把字节数降下来

### 5.1 均匀量化的误差

把范围 $[x_{\min},x_{\max}]$ 映射到 $2^b$ 个格点，步长：

$$
\Delta=\frac{x_{\max}-x_{\min}}{2^b-1}
$$

舍入误差在 $[-\Delta/2,\Delta/2]$ 上均匀分布，方差：

$$
\sigma_q^2=\frac{\Delta^2}{12}
$$

### 5.2 信噪比

对满量程正弦信号，量化信噪比的经验公式：

$$
\mathrm{SQNR}\approx6.02b+1.76\ \text{dB}
$$

| 位宽 | SQNR（理想） |
| --- | --- |
| 8 bit | ~50 dB |
| 4 bit | ~26 dB |
| 3 bit | ~20 dB |

26dB 听起来不高，但权重分布集中、且有 group-wise scale，实际效果远好于这个保守估计。

### 5.3 为什么 4bit 能加速 decode

decode 是带宽受限，时间 $\propto$ 字节数：

```text
bf16: 14 GB → 143 tok/s（A100）
4bit: 3.5 GB → 570 tok/s（理论上限）
```

实际会因反量化、kernel 效率打折扣，但量级就是这样。**量化加速的本质是"少搬字节"，不是"算得更快"。**

### 5.4 为什么 prefill 提升小

prefill 是算力受限，计算量还是 $2NT$，4bit 权重反量化后仍要算 bf16 乘法。省的是权重读取，而权重读取在 prefill 里占比很低。

**一句话**：量化主要优化 decode 和显存占用，不优化 prefill 的算力。

## 六、量化的三个工程细节

### 6.1 离群值（outlier）

LLM 的激活值有极端离群通道。直接按全局最大值定 $\Delta$，会让其余值挤在很少的格点上，误差巨大。

对策：

- **group-wise**：每 64/128 个权重一组，各自算 scale；
- **AWQ**：按激活幅度识别显著通道，保护它们；
- **GPTQ**：用二阶信息逐层补偿量化误差；
- **SmoothQuant**：把激活的难度迁移到权重上。

### 6.2 量化粒度

| 粒度 | 精度 | 额外存储 |
| --- | --- | --- |
| per-tensor | 最差 | 1 个 scale |
| per-channel | 较好 | 每通道 1 个 |
| per-group (128) | 好 | 每组 1 个 |
| per-group (64) | 更好 | 更多 |

QLoRA 的 NF4 是"按正态分布分位点"的非均匀 4bit，比均匀量化更适合权重分布。

### 6.3 量化后必须复测

量化误差会**放大训练数据的偏差**：模型本来就不稳的问题，量化后更容易胡说。交付前必须用同一套回归集复测，不能拿 bf16 的分数交付。

## 七、容量规划：从 roofline 到买几张卡

给定业务：

```text
QPS = 10
平均输入 800 token，输出 300 token
P95 端到端 < 3s
```

先算单请求时间：

$$
t\approx \underbrace{\frac{2N\cdot T_{\text{in}}}{F}}_{\text{prefill}}+\underbrace{T_{\text{out}}\cdot\frac{2N}{BW}}_{\text{decode}}
$$

7B、A100：

```text
prefill: 2×7e9×800 / 312e12 ≈ 36 ms
decode:  300 × 14e9/2e12 ≈ 2.1 s
```

decode 占绝对主导。要满足 3s，单卡并发要能覆盖 10 QPS × 2.1s ≈ 21 条同时在跑。KV Cache 和 batch 上限决定能不能撑住，通常需要 1–2 张卡留冗余。

**这也是为什么"输出长度"是成本第一杠杆**：输出从 300 降到 150，decode 时间直接减半。

## 八、面试怎么答

**Q：为什么大模型 decode 慢？**

> decode 每生成一个 token 要把全部权重读一遍，算术强度约等于 batch size，远低于脊点，是显存带宽受限。7B bf16 在 A100 上理论上限约 143 token/s。

**Q：量化为什么能加速？**

> 减少权重字节数，decode 的瓶颈是带宽，字节数减 4 倍，理论上限就提高 4 倍。prefill 是算力受限，所以提升不明显。

**Q：batch 增大，延迟和吞吐怎么变？**

> 吞吐上升，因为权重读取被摊薄；单请求延迟可能略升，因为要等调度和更多 KV 读写。服务端看吞吐和 P99 的平衡。

**Q：长上下文为什么贵？**

> KV Cache 随 $T$ 线性增长，且 decode 每步都要读，显存和带宽双重压力；注意力本身还是 $O(T^2)$。

**Q：4bit 量化误差怎么估？**

> 均匀量化步长 $\Delta=R/(2^b-1)$，误差方差 $\Delta^2/12$，满量程 SQNR 约 $6.02b+1.76$ dB。实际用 group-wise 和离群值保护，效果远好于这个下界。

## 九、最小实验

1. 用 `torch.profiler` 或 `nvidia-smi` 测 7B 模型 prefill 1k token 与 decode 100 token 的耗时，算实际 AI。
2. 同一模型换 AWQ 4bit，重复测量，对比 prefill/decode 的提升比例。
3. 固定总显存，把 batch 从 1 加到 64，画吞吐曲线，找到拐点。

## 自测题

1. 写出 roofline 公式和脊点的定义。
2. prefill 和 decode 的算术强度分别约等于什么？
3. 7B bf16 在 2TB/s 带宽下的 decode 理论上限是多少？
4. 量化为什么主要加速 decode？
5. KV Cache 的大小公式是什么？GQA 如何影响它？
6. 给定 QPS 和输出长度，怎么估算需要的卡数？

> 下一篇是收口：[19 · 面试实战：系统设计与推导题](./19-面试实战.md)。把 13–18 篇的数学变成面试现场的表达。

---

**上一篇**：[17 · Scaling Law 与预算](./17-ScalingLaw与预算.md)　|　**下一篇**：[19 · 面试实战](./19-面试实战.md)
