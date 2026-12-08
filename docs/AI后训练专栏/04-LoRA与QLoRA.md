---
title: 04 · LoRA 与 QLoRA：把训练塞进一张卡
description: 从低秩分解的直觉到 rank/alpha 选择、显存账本、合并与部署，完整讲清参数高效微调。
---

# 04 · LoRA 与 QLoRA：把训练塞进一张卡

> **一句话结论**：LoRA 冻结原模型，只在旁边挂一对小矩阵学"增量"；QLoRA 再把原模型压到 4bit，于是 24GB 甚至 16GB 的卡也能微调 7B。
> 它不是"低配版全参"，在多数业务任务上，它和全参的差距小到可以忽略。

## 一、为什么需要 LoRA

全参微调 7B 的账（第 2 篇算过）：

```text
权重 + 梯度 + Adam 状态 ≈ 16 字节/参数
7B × 16B ≈ 112 GB
```

而且每个业务方都要训一版，就得存一份 14GB 的完整权重。十个客户就是 140GB，加上版本管理，成本爆炸。

LoRA 的两个动机正好对应这两点：

1. **训练省显存**：只更新 0.1%–1% 的参数；
2. **存储省空间**：每个任务只存几十 MB 的适配器，基座共享。

## 二、直觉：权重的"改变量"是低秩的

微调时，参数更新量是 $\Delta W$。研究发现，模型适配一个新任务时，$\Delta W$ 的**有效秩很低**——它虽然是一个 $d \times d$ 的大矩阵，但真正起作用的方向只有少数几个。

所以不必学整个 $\Delta W$，可以把它分解成两个瘦矩阵的乘积：

```text
        ΔW (d × d)          ≈        B (d × r)  ×  A (r × d)
     4096 × 4096                     4096 × 16      16 × 4096
   约 1678 万参数                   约 13 万参数
```

参数量从 $d^2$ 降到 $2dr$。r 取 16 时，只有原来的 0.78%。

```mermaid
flowchart LR
    X[输入 x] --> W[冻结的 W<br/>d×d]
    X --> A[A: d→r<br/>可训练]
    A --> B[B: r→d<br/>可训练]
    W --> ADD((+))
    B --> ADD
    ADD --> Y[输出 h]
```

数学形式：

$$h = Wx + \frac{\alpha}{r} BAx$$

- $W$ 冻结，不更新；
- $A$、$B$ 可训练；
- $\alpha/r$ 是缩放系数，控制增量的幅度。

### 初始化为什么是 A 随机、B 为零

如果两个都随机初始化，一开始 $BAx$ 就是一个随机扰动，会把原模型输出搞乱。让 $B=0$，则训练开始时 $\Delta W = 0$，模型行为和基座完全一致，然后逐步学出增量。这是 LoRA 能"无损起步"的关键。

## 三、参数怎么算（面试高频）

单个被适配的矩阵，参数量是：

$$r \times (d_{\text{in}} + d_{\text{out}})$$

以 Llama 3 8B 为例：`hidden=4096`，`intermediate=14336`，32 层。

| 模块 | 形状 | r=16 时参数量 |
| --- | --- | --- |
| q_proj | 4096→4096 | 16 × 8192 = 131,072 |
| k_proj | 4096→1024 | 16 × 5120 = 81,920 |
| v_proj | 4096→1024 | 81,920 |
| o_proj | 4096→4096 | 131,072 |
| gate_proj | 4096→14336 | 294,912 |
| up_proj | 4096→14336 | 294,912 |
| down_proj | 14336→4096 | 294,912 |

单层合计约 **131 万**，32 层约 **4200 万**，占 8B 的 **0.52%**。

换个角度记：**7B 模型 r=16 全模块 LoRA，可训练参数大约 2000 万–4000 万，适配器文件 40–80MB。**

## 四、四个关键超参

### 4.1 rank（r）

控制"表达能力"。r 越大，能学的增量越复杂，但越容易过拟合、越费显存。

| r | 适用场景 |
| --- | --- |
| 4–8 | 格式对齐、简单分类、风格微调 |
| 16 | **默认起点**，大多数业务够用 |
| 32–64 | 复杂推理、领域知识注入、数据量大（>5 万条） |
| 128+ | 少见，收益递减，除非做接近全参的适配 |

经验法则：**先 r=16，数据量翻倍再考虑翻倍 r。** 如果 r=64 还不如 r=16，问题几乎肯定在数据，不在容量。

### 4.2 alpha

实际生效的缩放是 `alpha / r`。

- `alpha = r`：缩放为 1；
- `alpha = 2r`：缩放为 2，增量更"激进"，常用；
- alpha 太大容易训崩，太小则学不动。

常见配置：`r=16, alpha=32`；`r=8, alpha=16`。改 r 时记得同步改 alpha，否则相当于偷偷改了学习率。

### 4.3 dropout

加在 LoRA 路径上，防过拟合。数据少（<1000 条）设 0.05–0.1；数据多设 0。

### 4.4 target_modules

决定"挂在哪些层上"。

| 选择 | 参数量 | 效果 | 建议 |
| --- | --- | --- | --- |
| 只挂 `q_proj, v_proj` | 最小 | 原始论文配置，效果一般 | 显存极紧时用 |
| 挂所有 attention（q/k/v/o） | 中 | 较好 | 通用 |
| **所有线性层**（含 MLP） | 较大 | 最好，事实学习更强 | **默认推荐** |

QLoRA 论文的结论：**把 LoRA 加到所有线性层，比只加 attention 明显更好**。多出来的参数相对于基座仍然很小。

## 五、QLoRA：再省一个数量级

QLoRA 在 LoRA 基础上做了三件事：

### 5.1 4bit 量化基座（NF4）

NormalFloat4 是一种针对正态分布权重设计的 4bit 数据类型，比普通 int4 保留更多信息。

```text
7B bf16  ≈ 14 GB
7B NF4   ≈ 3.5 GB
```

### 5.2 双重量化（Double Quantization）

量化本身也需要存储"量化常数"（scale）。QLoRA 把这些常数再量化一次，平均每个参数再省约 0.37 bit。7B 模型大约省 3GB。数字不大，但在 24GB 卡上就是"能不能跑 13B"的区别。

### 5.3 分页优化器（Paged Optimizer）

把优化器状态放到 CPU 内存，需要时换入 GPU，避免长序列导致的瞬时 OOM。代价是慢。

### 5.4 关键细节：计算时反量化

前向传播时，4bit 权重会被临时反量化成 bf16 参与计算，算完释放。所以**计算精度仍然是 bf16**，不是"用 4bit 做数学"。这是 QLoRA 效果接近 LoRA 的原因。

```python
from transformers import BitsAndBytesConfig
import torch

bnb = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=torch.bfloat16,
)
```

## 六、完整代码：7B QLoRA SFT

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from trl import SFTTrainer, SFTConfig

model_id = "Qwen/Qwen2.5-7B-Instruct"

bnb = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=torch.bfloat16,
)

model = AutoModelForCausalLM.from_pretrained(
    model_id,
    quantization_config=bnb,
    device_map="auto",
)
model = prepare_model_for_kbit_training(model)

lora = LoraConfig(
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
    bias="none",
    task_type="CAUSAL_LM",
)
model = get_peft_model(model, lora)
model.print_trainable_parameters()
# trainable params: 42,467,328 || all params: 7,656,xxx,xxx || trainable%: 0.55

cfg = SFTConfig(
    output_dir="./out/qwen7b-lora",
    num_train_epochs=2,
    per_device_train_batch_size=1,
    gradient_accumulation_steps=16,
    learning_rate=2e-4,
    lr_scheduler_type="cosine",
    warmup_ratio=0.03,
    bf16=True,
    max_length=2048,
    gradient_checkpointing=True,
    logging_steps=10,
    save_strategy="epoch",
)

trainer = SFTTrainer(
    model=model,
    args=cfg,
    train_dataset=dataset,          # messages 格式
    processing_class=AutoTokenizer.from_pretrained(model_id),
)
trainer.train()
trainer.save_model("./out/qwen7b-lora/adapter")
```

### 合并权重

训练产出的是适配器（几十 MB），部署时通常合并回基座：

```python
from peft import PeftModel
from transformers import AutoModelForCausalLM

base = AutoModelForCausalLM.from_pretrained(model_id, torch_dtype=torch.bfloat16)
merged = PeftModel.from_pretrained(base, "./out/qwen7b-lora/adapter").merge_and_unload()
merged.save_pretrained("./out/qwen7b-merged")
```

> 注意：**量化基座不能直接合并**。`merge_and_unload()` 需要 fp16/bf16 的基座。QLoRA 训完后，要先用全精度基座加载 adapter 再合并；或者干脆不合并，用 vLLM 的多 LoRA 能力直接挂载。

## 七、rank 和学习率的关系（面试爱问）

LoRA 的学习率通常是全参的 10 倍左右。原因有三：

1. 可训练参数少，单步能改变的整体幅度小；
2. $B$ 初始为 0，早期梯度信号弱；
3. 缩放系数 $\alpha/r$ 会削弱增量（当 $\alpha = r$ 时系数为 1，不会放大）。

所以 `2e-4` 对 LoRA 是正常值，对全参就是灾难。**看到别人的配置，先确认是全参还是 LoRA，再判断 lr 是否合理。**

## 八、企业级实践要点

### 8.1 多租户：一个基座 + N 个适配器

```text
基座 Qwen2.5-7B (14GB)
  ├── 客户A 客服 adapter (60MB)
  ├── 客户B 法务 adapter (60MB)
  └── 客户C 医疗 adapter (60MB)
```

vLLM 支持运行时挂载/卸载 LoRA，同一个基座服务多个业务，显存只多几十 MB。这是 LoRA 在企业里最大的工程价值，比"省训练显存"更重要。

### 8.2 版本管理

adapter 要记录：基座型号与 commit、数据版本、超参、评测结果。缺一个，三个月后就无法复现。建议目录：

```text
adapters/customer-a/2025-06-01/
  adapter_model.safetensors
  adapter_config.json
  train_config.yaml
  data_manifest.json      # 数据 hash + 条数
  eval_report.md
```

### 8.3 效果不够时的排查顺序

```text
1. 数据对不对（格式、mask、重复、答案质量）
2. 目标模块全不全（只挂 q/v → 换全线性层）
3. rank 够不够（16 → 32/64）
4. lr 合不合适（2e-4 上下扫一个数量级）
5. 才考虑换全参或换基座
```

绝大多数"LoRA 学不会"，停在第 1 步。

## 九、常见误区

| 误区 | 纠正 |
| --- | --- |
| "LoRA 参数少所以效果一定差" | 业务任务上常常打平全参，差距主要在知识注入类任务 |
| "r 越大越好" | r 过大在小数据上直接过拟合，且收益递减 |
| "alpha 随便设" | alpha/r 实际改变了有效学习率，必须一起调 |
| "QLoRA 精度低所以不能用" | 计算仍是 bf16，很多场景与 LoRA 无显著差异 |
| "adapter 可以随便换基座" | 必须同型号同版本，否则维度或语义都对不上 |
| "合并后还能继续训" | 合并即固化，要继续训得保留 adapter |

## 十、最小实验

1. 同一份 500 条数据，分别用 `r=8` 和 `r=64` 各训一次，记录：可训练参数、训练时长、显存峰值、验证集表现。
2. 只挂 `q_proj,v_proj` 再训一次，和全线性层对比。
3. 用 `merge_and_unload()` 合并后，对比合并前后同一 prompt 的输出是否一致（应该几乎一致）。

## 自测题

1. LoRA 的 A 和 B 为什么一个随机初始化、一个零初始化？
2. 写出单个线性层 LoRA 的参数量公式，并算出 4096→4096、r=16 的结果。
3. QLoRA 的三个关键技术是什么？各自省了什么？
4. 为什么 QLoRA 训完不能直接在 4bit 基座上 merge？
5. 多租户场景下，LoRA 相比全参的核心优势是什么？
6. `r=64` 效果不如 `r=16`，最可能的原因是什么？

> 下一篇讲数据：[数据工程](./05-数据工程.md)。这是决定你 70% 效果的地方，也是企业最愿意付钱的能力。

---

**上一篇**：[03 · SFT 指令微调](./03-SFT指令微调.md)　|　**下一篇**：[05 · 数据工程](./05-数据工程.md)
