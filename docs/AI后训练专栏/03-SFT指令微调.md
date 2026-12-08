---
title: 03 · SFT 指令微调到底在做什么
description: 从数据格式、Chat Template、loss mask 到超参与代码，完整讲清监督微调，并给出可运行的最小实现。
---

# 03 · SFT 指令微调到底在做什么

> **一句话结论**：SFT 就是拿"问题 + 标准答案"去教模型模仿，而且**只对答案部分算 loss**。
> 90% 的 SFT 失败，不是模型不行，是数据格式、模板或 mask 错了。

## 一、SFT 教会模型的四件事

| 能力 | 例子 | 靠什么数据 |
| --- | --- | --- |
| 听指令 | "把这段话翻译成英文" → 翻译结果 | 指令-回答对 |
| 守格式 | 输出必须是合法 JSON | 大量结构化样本 |
| 懂业务 | 按公司退款政策回答 | 业务口径样本 |
| 知边界 | 不知道就说不知道 | 拒答/澄清样本 |

它**不教**新知识。想让模型知道"2024 年新发布的某项规定"，要么放进上下文（RAG），要么继续预训练。这条边界要刻在脑子里。

## 二、数据长什么样

### 2.1 三种常见格式

**格式 A：Alpaca（单轮，最简单）**

```json
{
  "instruction": "判断下面评论的情感，只输出正面/负面/中性。",
  "input": "物流很快，但是包装破了。",
  "output": "负面"
}
```

**格式 B：ShareGPT / OpenAI messages（多轮，工业界主流）**

```json
{
  "messages": [
    {"role": "system", "content": "你是电商客服，回答简洁，不超过三句话。"},
    {"role": "user", "content": "订单 1234 什么时候发货？"},
    {"role": "assistant", "content": "该订单预计 48 小时内发出。"},
    {"role": "user", "content": "能加急吗？"},
    {"role": "assistant", "content": "可以，加急需补 10 元运费，是否为您操作？"}
  ]
}
```

**格式 C：纯文本拼接（继续预训练用）**

```json
{"text": "……一整段文档……"}
```

企业 SFT 基本用 B。原因：多轮、角色清晰、和推理时的输入天然一致。

### 2.2 数据里必须有的"坏样本"

新手造数据只造"标准好答案"，训出来的模型在边界上很脆。成熟的数据集一定包含：

- **拒答样本**：超范围、涉及隐私、要求违法内容时如何回应；
- **澄清样本**：信息不足时先反问，而不是硬编；
- **简短样本**：用户说"就一句话"，模型要真的只给一句；
- **难例**：容易混淆的类别、带错别字的输入、超长输入。

比例参考（不是铁律）：正常样本 70%、难例 20%、拒答/澄清 10%。

## 三、Chat Template：SFT 最容易踩的坑

模型不认识 `{"role": "user"}`，它只认识字符串。Chat Template 负责把 messages 拼成模型训练时见过的格式。

以 Qwen 系列为例（示意，实际以模型目录下的 `tokenizer_config.json` 为准）：

```text
<|im_start|>system
你是电商客服<|im_end|>
<|im_start|>user
订单什么时候发货？<|im_end|>
<|im_start|>assistant
预计 48 小时内发出。<|im_end|>
```

### 三个必须检查的点

1. **训练和推理用同一个模板。** 训练时用 Qwen 模板，推理时如果手拼成 Llama 格式，效果会断崖式下跌。
2. **不要自己手写特殊 token。** 用 `tokenizer.apply_chat_template(messages, tokenize=False)`。
3. **确认模板里有没有 `add_generation_prompt`。** 训练时不需要（答案已经在后面），推理时需要（要给模型一个"该你说了"的提示）。

```python
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-7B-Instruct")

text = tok.apply_chat_template(
    messages,
    tokenize=False,
    add_generation_prompt=False,   # 训练：完整序列
)
```

> 检查方法：把模板渲染结果 `print` 出来，肉眼确认角色标记、换行、结束符都对。这一步花 30 秒，能省你两天。

## 四、Loss Mask：SFT 的技术核心

### 4.1 为什么只算答案

一条训练样本是"提示 + 答案"。如果对提示部分也算 loss，模型就在学"如何生成用户的问题"——这不是我们要的，还会稀释答案的监督信号。

```text
token:  <im_start> system 你是客服 <im_end> <im_start> user 订单… <im_end> <im_start> assistant 预计48小时… <im_end>
label:  -100      -100   -100    -100     -100      -100   -100  -100   -100     -100      -100      预计  48  小时 …  <im_end>
        └────────────────── 不计算 loss ──────────────────┘   └──────── 计算 loss ────────┘
```

PyTorch 的交叉熵默认忽略 `label = -100` 的位置。所以实现方式就是：**把提示部分的 label 全部设成 -100。**

### 4.2 手写一遍（最重要的一段代码）

```python
def build_example(tokenizer, messages, max_len=2048):
    # 1. 渲染完整对话（含 assistant 回答）
    full_text = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=False
    )
    # 2. 只渲染到 assistant 开头，用于定位"从哪里开始算 loss"
    prompt_text = tokenizer.apply_chat_template(
        messages[:-1], tokenize=False, add_generation_prompt=True
    )

    full_ids = tokenizer(full_text, add_special_tokens=False)["input_ids"]
    prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]

    # 3. 标签 = 输入本身（因果语言模型：预测下一个 token）
    labels = list(full_ids)

    # 4. 前缀 mask 成 -100
    n = min(len(prompt_ids), len(labels))
    for i in range(n):
        labels[i] = -100

    # 5. 截断（注意：截断可能把答案截没，最好在数据侧控制长度）
    input_ids = full_ids[:max_len]
    labels = labels[:max_len]

    return {
        "input_ids": input_ids,
        "labels": labels,
        "attention_mask": [1] * len(input_ids),
    }
```

两个细节：

- **因果语言模型的 label 就是 input_ids 左移一位**，Hugging Face 的模型内部会自动 shift，你不需要手动移。
- 必须保证 `prompt_ids` 是 `full_ids` 的**前缀**。如果模板在 assistant 开头插入的文本和完整渲染不一致（比如空格差异），mask 就会错位。稳妥做法是对齐后校验前 n 个 token 是否相同。

### 4.3 用 TRL 的写法（生产常用）

```python
from datasets import load_dataset
from trl import SFTTrainer, SFTConfig

dataset = load_dataset("json", data_files="train.jsonl", split="train")

cfg = SFTConfig(
    output_dir="./out/sft-qwen7b",
    num_train_epochs=2,
    per_device_train_batch_size=2,
    gradient_accumulation_steps=8,
    learning_rate=2e-5,
    lr_scheduler_type="cosine",
    warmup_ratio=0.03,
    bf16=True,
    max_length=2048,
    logging_steps=10,
    save_strategy="epoch",
    eval_strategy="epoch",
    gradient_checkpointing=True,
)

trainer = SFTTrainer(
    model="Qwen/Qwen2.5-7B-Instruct",
    args=cfg,
    train_dataset=dataset,
    # 新版 TRL 用 processing_class 传 tokenizer
    processing_class=AutoTokenizer.from_pretrained("Qwen/Qwen2.5-7B-Instruct"),
)
trainer.train()
```

> **API 漂移提醒**：`SFTTrainer` 的参数名在 TRL 0.9 → 0.12 → 0.15 之间改过（`max_seq_length` 变 `max_length`，`tokenizer` 变 `processing_class`，dataset 文本字段的处理也变过）。跑之前先 `pip show trl`，按版本查文档。面试官更在意你懂 mask 原理，而不是背参数名。

## 五、超参数：先抄作业，再理解

| 参数 | 常用值 | 说明 |
| --- | --- | --- |
| epoch | 1–3 | 数据少（<5k）可以 3；数据多 1–2 |
| learning_rate | 全参 1e-5~2e-5；LoRA 1e-4~3e-4 | 最重要，先调它 |
| batch size（有效） | 32–128 | 用梯度累积凑 |
| max_length | 2048–8192 | 按业务最长样本定，别盲目开大 |
| warmup_ratio | 0.03–0.1 | 防止初期震荡 |
| weight_decay | 0.0–0.1 | 小数据可加一点防过拟合 |
| lr_scheduler | cosine | 默认选它 |
| gradient_checkpointing | True（显存紧时） | 慢 20–30%，省大量显存 |

### 调参顺序（别乱试）

```text
1. 先确认 loss 在降（不降 → 查 mask / 模板 / lr）
2. 再看是否过拟合（eval 变差 → 减 epoch / 加数据 / 降 rank）
3. 最后才微调 lr、warmup、weight_decay
```

一次只改一个变量，记录到实验表里。**没有记录的调参等于没调。**

## 六、Packing：一个提效但容易出错的技巧

正常一个 batch 里，短样本会被 padding 到最长，浪费算力。Packing 是把多条短样本首尾相接塞满 `max_length`：

```text
不走 packing：[样本A 200token][pad 1848]  [样本B 300token][pad 1748]
走 packing：  [样本A 200][样本B 300][样本C 500][样本D 1048...]
```

好处：吞吐提升明显（短样本多的数据集能快 2–3 倍）。
风险：如果 attention 没有按样本隔离，B 会"看到"A 的内容，造成污染。正确做法是用 varlen attention（FlashAttention 的变长接口）或 `position_ids` 重置。

新手建议：**先不开 packing**，把流程跑通、效果对齐后，再为了速度打开并验证。

## 七、训练完怎么快速验证

不要只看 loss。训练结束后立刻做三件事：

1. **看生成**：准备 20 条训练集内 + 20 条训练集外的 prompt，肉眼对比基座和微调后的输出。
2. **查复读**：让模型回答一个开放问题，看是否疯狂重复训练集里的句子（过拟合信号）。
3. **查通用能力**：问几个与业务无关的常识题，看是否明显退化（灾难性遗忘）。

```python
from transformers import pipeline

pipe = pipeline("text-generation", model="./out/sft-qwen7b", device_map="auto")
print(pipe([{"role": "user", "content": "帮我总结：……"}], max_new_tokens=256)[0]["generated_text"])
```

如果微调后模型开始"答什么都像客服话术"，说明数据太单一，需要增加多样性。

## 八、企业里 SFT 的真实工作流

```mermaid
flowchart LR
    A[业务定义任务与格式] --> B[采样真实请求]
    B --> C[专家标注/模型初标+人工改]
    C --> D[清洗:去重/去隐私/格式校验]
    D --> E[切分 train/val/test]
    E --> F[小规模试训 100 条]
    F --> G{loss 正常? 输出像样?}
    G -->|否| D
    G -->|是| H[全量训练]
    H --> I[评测 + badcase 分析]
    I --> J{达标?}
    J -->|否| C
    J -->|是| K[合并/导出/部署]
```

注意 F 这一步：**先用 100 条数据试训**，确认 loss 会降、输出格式对，再上全量。全量跑 6 小时才发现 mask 错了，是最常见的浪费。

## 九、常见故障排查表

| 现象 | 最可能的原因 | 检查方法 |
| --- | --- | --- |
| loss 一直 0.0x 不降 | label 全是 -100 / 数据为空 | 打印一条样本的 labels，数非 -100 的数量 |
| loss 下降但输出乱码 | 模板和 tokenizer 不匹配 | 打印 `apply_chat_template` 结果 |
| 输出重复训练集原句 | 过拟合 / 数据重复 | 去重，减 epoch，加 dropout |
| 模型不遵守 system prompt | 训练时 system 样本太少 | 增加 system 多样性，检查模板是否保留 system |
| 回答被截断 | max_length 太小 / 没生成 EOS | 加大长度，确认 eos_token 正确 |
| 推理比训练差很多 | 推理模板不一致 / 没加 generation prompt | 对比两边渲染出的字符串 |
| 训练极慢 | 没开 bf16 / 没开 flash attention / packing 未开 | 看 GPU 利用率和 tokens/s |

## 十、最小实验（单卡或 Colab）

1. 找 200 条公开指令数据（如 `databricks/databricks-dolly-15k` 的子集），转成 messages 格式。
2. 用 `Qwen2.5-0.5B-Instruct` + LoRA（r=8）训 1 个 epoch。
3. 打印一条样本的 `input_ids` 和 `labels`，确认提示部分是 -100。
4. 对比基座与微调模型在 10 个 prompt 上的输出，写 300 字观察。

## 自测题

1. SFT 的 loss 为什么只算 assistant 部分？如果全算会怎样？
2. `labels` 里 -100 的作用是什么？谁在忽略它？
3. 训练和推理的 Chat Template 不一致，会有什么表现？
4. 数据里为什么要放拒答样本？
5. 为什么建议先用 100 条数据试训？
6. packing 的好处和风险各是什么？

> 下一篇是重头戏：[LoRA 与 QLoRA](./04-LoRA与QLoRA.md)。你会明白为什么一张 4090 就能微调 7B，以及 rank 到底该怎么选。

---

**上一篇**：[02 · 读懂训练的最小知识](./02-读懂训练的最小知识.md)　|　**下一篇**：[04 · LoRA 与 QLoRA](./04-LoRA与QLoRA.md)
