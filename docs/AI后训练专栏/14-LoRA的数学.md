---
title: 14 · LoRA 的数学：梯度、秩与合并
description: 推导 LoRA 的前向、梯度与初始化，解释低秩假设、alpha/r 缩放和合并等价性，并给出面试推导模板。
---

# 14 · LoRA 的数学：梯度、秩与合并

> **一句话结论**：LoRA 用 $\Delta W = \frac{\alpha}{r}BA$ 近似全参更新，$\mathrm{rank}(\Delta W)\le r$。
> 它省的不是"计算量"，而是**可训练参数、梯度和优化器状态**；前向计算量几乎不变。

第 04 篇讲了怎么用，这一篇讲为什么成立。面试里"为什么 r=16""为什么 B 初始化为 0""合并后为什么没延迟"，答案都在下面。

## 一、设定与形状

一个线性层：

$$
h = W_0 x,\quad W_0\in\mathbb{R}^{d\times k},\ x\in\mathbb{R}^{k}
$$

LoRA 改成：

$$
h = W_0x + \frac{\alpha}{r}BAx
$$

$$
A\in\mathbb{R}^{r\times k},\quad B\in\mathbb{R}^{d\times r}
$$

- $W_0$ 冻结，不产生梯度；
- $A,B$ 可训练；
- $r \ll \min(d,k)$；
- $\alpha$ 是缩放超参。

参数量：

$$
\underbrace{rk}_{A} + \underbrace{dr}_{B} = r(k+d)
$$

对比全参 $dk$。以 $d=k=4096$、$r=16$ 为例：

```text
LoRA:  16 × (4096 + 4096) = 131,072
全参:  4096 × 4096        = 16,777,216
比例:  0.78%
```

<LoraLab />

## 二、低秩假设：为什么可以这么近似

全参微调时，参数更新是 $\Delta W = W^* - W_0$。如果 $\Delta W$ 是一个"满秩"的任意矩阵，LoRA 就近似不了。

低秩假设说的是：**适配一个下游任务时，$\Delta W$ 的有效秩远小于 $\min(d,k)$。**

依据有三层：

1. **内在维度（intrinsic dimension）**：Aghajanyan 等人（2020）发现，预训练模型在下游任务上的优化过程可以被限制在一个很低维的子空间里，效果损失很小。
2. **过参数化**：模型参数量远大于任务所需自由度，更新方向高度冗余。
3. **经验证据**：r=8~64 在大量任务上接近全参，r 再大收益递减。

### 秩的硬约束

$$
\mathrm{rank}(BA) \le \min(\mathrm{rank}(B),\mathrm{rank}(A)) \le r
$$

所以 LoRA 的更新**永远落在一个 r 维子空间里**。如果任务真正需要的改变超过 r 维，就会欠拟合——这时该加 r，或者换全参。

> 面试追问：r=1 行不行？答：格式对齐、单风格迁移有时可以；但多任务混合、知识注入通常不够。r 是容量上限，不是越大约好。

## 三、梯度推导（重点）

设上游梯度

$$
g = \frac{\partial L}{\partial h}\in\mathbb{R}^{d}
$$

记 $u = Ax\in\mathbb{R}^{r}$，则 $h = W_0x + \frac{\alpha}{r}Bu$。

### 3.1 对 B 的梯度

$B$ 以线性方式进入，形状 $d\times r$：

$$
\frac{\partial L}{\partial B}
= \frac{\alpha}{r}\, g\,u^\top
= \frac{\alpha}{r}\, g\,(Ax)^\top
$$

形状：$(d\times 1)(1\times r)=d\times r$。✓

### 3.2 对 A 的梯度

先对 $u$ 求导：$\partial L/\partial u = \frac{\alpha}{r}B^\top g$，形状 $r$。
再由 $u=Ax$：

$$
\frac{\partial L}{\partial A}
= \frac{\alpha}{r}\,B^\top g\,x^\top
$$

形状：$(r\times d)(d\times 1)(1\times k)=r\times k$。✓

### 3.3 初始化时的关键现象

LoRA 的标准初始化是：

- $A$：Kaiming / 正态，非零；
- $B$：**全零**。

代入梯度：

$$
\left.\frac{\partial L}{\partial A}\right|_{B=0}=0,
\qquad
\left.\frac{\partial L}{\partial B}\right|_{B=0}=\frac{\alpha}{r}g(Ax)^\top \ne 0
$$

**结论**：第一步只有 $B$ 在动，$A$ 的梯度要等 $B$ 离开 0 之后才非零。

这带来两个直接推论：

1. **初始化时 $\Delta W=0$**，模型输出与基座完全一致，不会一上来就把模型搞坏；
2. **不能把 A 也初始化为 0**，否则 $B$ 的梯度也变成 0，整个适配器永远学不动（对称死锁）。

> 这是面试极爱问的细节："如果 A 和 B 都初始化为 0 会怎样？"——梯度全为 0，训练完全不动。

## 四、$\alpha/r$ 到底在调什么

### 4.1 对前向的影响

缩放系数 $s=\alpha/r$ 直接乘在增量上：

$$
\Delta h = s\,BAx
$$

$s$ 越大，同样的 $A,B$ 产生的改变越大。

### 4.2 对梯度的影响

$$
\frac{\partial L}{\partial B} = s\,g u^\top
$$

所以 $s$ 同时是**有效学习率**的一部分。参数更新：

$$
B \leftarrow B - \eta s\,g u^\top
$$

**固定 $\alpha$ 改 $r$，等于偷偷改了学习率。** 这就是为什么调 r 时要把 $\alpha$ 一起调（常用 $\alpha=2r$，保持 $s=2$）。

### 4.3 为什么不直接用 $\alpha$ 而要用 $\alpha/r$

为了让"换 rank"时增量的初始尺度保持一致。若 $A$ 的元素方差按 $1/r$ 缩放，$BAx$ 的方差与 $r$ 无关，此时用 $\alpha/r$ 可以让不同 r 下的更新幅度可比。

更严格地说，LoRA 论文的 parametrization 让 $\Delta W$ 的尺度不随 r 爆炸；后来的 rsLoRA 进一步改成 $\alpha/\sqrt{r}$，理由是标准 LoRA 在 r 很大时增量会被过度抑制。**面试能提到 rsLoRA，是加分项。**

## 五、合并：为什么推理零开销

训练完，把增量加回原权重：

$$
W' = W_0 + \frac{\alpha}{r}BA
$$

因为矩阵乘法对加法分配：

$$
W'x = W_0x + \frac{\alpha}{r}BAx
$$

**数学上完全等价**，合并后就是一个普通的 $d\times k$ 矩阵，推理时没有任何额外计算。

### 合并的三个前提

1. 基座必须是**同型号、同版本**；
2. 基座必须是**未量化的浮点权重**（4bit 存储无法直接加）；
3. 合并后不能再"关掉" adapter，要继续训练得保留原始 adapter 文件。

### 多 adapter 能不能叠加合并？

可以，但顺序会影响结果：

$$
W' = W_0 + s_1B_1A_1 + s_2B_2A_2
$$

两个 adapter 的增量直接相加，等价于并行挂载。但**不能**把两个 adapter 依次"合并再训"，那样第二个是在第一个的结果上继续学，语义不同。

## 六、LoRA 与全参：到底差在哪

| 维度 | 全参 | LoRA |
| --- | --- | --- |
| 可训练参数 | 100% | 0.1%–1% |
| 梯度/优化器显存 | 与参数量成正比 | 只与 adapter 有关 |
| 前向计算量 | 基准 | 基准 + 少量（可合并消除） |
| 表达能力 | 满秩 | 秩 ≤ r |
| 多任务存储 | 每任务一份完整权重 | 每任务几十 MB |
| 灾难性遗忘 | 更容易 | 冻结基座，天然更稳 |

**关键认知**：LoRA 省的是**训练态**的显存和时间，不是推理态（合并后一样）。如果你的瓶颈是推理成本，LoRA 帮不上忙，该看量化。

## 七、把 LoRA 放进反向图

```mermaid
flowchart LR
    X[x] --> W[W0 冻结]
    X --> A[A 可训练]
    A --> U[u = Ax]
    U --> B[B 可训练]
    B --> S["× α/r"]
    W --> ADD((+))
    S --> ADD
    ADD --> H[h]
    H --> L[loss]
    L -.->|"∂L/∂B = s·g·uᵀ"| B
    L -.->|"∂L/∂A = s·Bᵀg·xᵀ"| A
```

注意虚线：梯度**不流回 $W_0$**（`requires_grad=False`），所以优化器状态里没有它。这是显存账本的核心。

## 八、面试怎么答

**Q：推导一下 LoRA 的梯度。**

> 设 $h=W_0x+sBAx$，上游梯度 $g$。对 $B$ 求导是 $s\,g(Ax)^\top$；对 $A$ 求导先得到 $sB^\top g$，再乘 $x^\top$，即 $sB^\top g x^\top$。$B=0$ 时前者非零、后者为零，所以先学 B 再学 A。

**Q：为什么 B 初始化为 0，A 不初始化 0？**

> 为了保证初始 $\Delta W=0$、模型从基座行为起步；同时避免 A、B 同时为 0 导致的梯度对称死锁。

**Q：r 怎么选？**

> 先 16，数据量或任务复杂度上来再试 32/64。判断标准是验证集，不是训练 loss。r 的收益边际递减，r 过大在小数据上直接过拟合。

**Q：LoRA 能完全替代全参吗？**

> 业务任务大多可以；需要注入大量新知识、或数据量很大时，全参上限更高。但全参的显存和多租户成本要高一个量级，工程上常常不值得。

**Q：合并后为什么没有延迟？**

> $W'=W_0+sBA$ 是同一个形状的矩阵，$W'x$ 与 $W_0x+sBAx$ 恒等，推理图里没有额外算子。

## 九、最小实验

1. 用 PyTorch 手写一个 LoRA 线性层，验证初始化时输出与 `F.linear(x, W0)` 完全一致。
2. 打印第一步的 `A.grad` 和 `B.grad`，确认 A 的梯度全为 0、B 非零。
3. 训练几步后合并，比较 `merged(x)` 与 `W0(x)+s*B(A(x))` 的最大误差（应在 1e-5 量级）。

```python
import torch, torch.nn as nn, torch.nn.functional as F

class LoRALinear(nn.Module):
    def __init__(self, d, k, r=16, alpha=32):
        super().__init__()
        self.W = nn.Linear(k, d, bias=False)
        self.W.weight.requires_grad_(False)
        self.A = nn.Parameter(torch.empty(r, k))
        self.B = nn.Parameter(torch.zeros(d, r))
        nn.init.kaiming_uniform_(self.A, a=5**0.5)
        self.s = alpha / r

    def forward(self, x):
        return self.W(x) + self.s * (x @ self.A.T @ self.B.T)
```

## 自测题

1. 写出 LoRA 的参数量公式，并解释每一项。
2. 推导 $\partial L/\partial A$ 和 $\partial L/\partial B$。
3. 为什么 A、B 都初始化为 0 会训练不动？
4. $\alpha/r$ 如何影响有效学习率？
5. 合并的数学依据是什么？有哪三个前提？
6. 什么时候该放弃 LoRA 改用全参？

> 下一篇：[15 · 从 RLHF 目标推导 DPO](./15-从RLHF推导DPO.md)。这是后训练面试最容易被追问的一段数学。

---

**上一篇**：[13 · 注意力与反向传播](./13-注意力与反向传播手推.md)　|　**下一篇**：[15 · 从 RLHF 推导 DPO](./15-从RLHF推导DPO.md)
