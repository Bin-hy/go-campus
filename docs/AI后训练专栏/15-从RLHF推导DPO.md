---
title: 15 · 从 RLHF 目标推导 DPO
description: 从带 KL 约束的奖励最大化出发，完整推导 DPO 的最优策略、隐式奖励与损失函数，并解释 beta 和参考模型的作用。
---

# 15 · 从 RLHF 目标推导 DPO

> **一句话结论**：DPO 不是"另一个算法"，而是**带 KL 约束的 RLHF 最优解的解析重参数化**。
> 推导只有五步：写目标 → 解出最优策略 → 反解奖励 → 代入 Bradley-Terry → 取负对数。

面试里如果能从目标函数推到最终 loss，你对 DPO 的理解就超过了 90% 的候选人。

## 一、起点：带 KL 约束的奖励最大化

我们想要一个策略 $\pi_\theta(y|x)$，既拿高奖励，又不要离参考模型 $\pi_{\text{ref}}$ 太远：

$$
\max_{\pi}\ \mathbb{E}_{x\sim\mathcal{D}}\,\mathbb{E}_{y\sim\pi(\cdot|x)}\big[r(x,y)\big]
\;-\;\beta\,\mathrm{KL}\big(\pi(\cdot|x)\,\|\,\pi_{\text{ref}}(\cdot|x)\big)
$$

三个符号：

- $r(x,y)$：真实奖励（人类偏好，未知）；
- $\pi_{\text{ref}}$：SFT 模型，作为"不要跑偏"的锚点；
- $\beta$：约束强度，越大越保守。

**为什么要 KL**：只最大化 $r$ 会让模型找到奖励模型的漏洞（reward hacking），输出人类看不懂但打分高的文本。KL 是正则项。

## 二、第一步：解出最优策略

把 KL 展开：

$$
\mathrm{KL}(\pi\|\pi_{\text{ref}})=\sum_y \pi(y|x)\log\frac{\pi(y|x)}{\pi_{\text{ref}}(y|x)}
$$

目标变成（逐样本、逐 $x$）：

$$
\sum_y \pi(y|x)\Big[r(x,y)-\beta\log\frac{\pi(y|x)}{\pi_{\text{ref}}(y|x)}\Big]
$$

定义**配分函数**：

$$
Z(x)=\sum_y \pi_{\text{ref}}(y|x)\exp\!\Big(\frac{r(x,y)}{\beta}\Big)
$$

把目标改写：

$$
-\beta\sum_y \pi(y|x)\log\frac{\pi(y|x)}{\frac{1}{Z(x)}\pi_{\text{ref}}(y|x)e^{r(x,y)/\beta}}
\;+\;\beta\log Z(x)
$$

后面那项与 $\pi$ 无关。前面是一个 KL 散度：

$$
-\beta\,\mathrm{KL}\big(\pi(\cdot|x)\,\|\,\pi^*(\cdot|x)\big)+\beta\log Z(x)
$$

其中

$$
\boxed{\pi^*(y|x)=\frac{1}{Z(x)}\,\pi_{\text{ref}}(y|x)\exp\!\Big(\frac{r(x,y)}{\beta}\Big)}
$$

KL 的最小值是 0，当且仅当 $\pi=\pi^*$。

**直觉**：最优策略是在参考模型的基础上，按奖励的指数重新加权。奖励高的回答概率被放大，但不会无限放大——被 $Z$ 归一化了。

## 三、第二步：反解奖励

把上式取对数并移项：

$$
\log\pi^*(y|x)=\log\pi_{\text{ref}}(y|x)+\frac{r(x,y)}{\beta}-\log Z(x)
$$

$$
\boxed{r(x,y)=\beta\log\frac{\pi^*(y|x)}{\pi_{\text{ref}}(y|x)}+\beta\log Z(x)}
$$

这就是**隐式奖励**：任何策略都可以反解出一个奖励函数，只差一个与 $y$ 无关的常数 $\beta\log Z(x)$。

**关键观察**：$Z(x)$ 只依赖 $x$，不依赖 $y$。后面做偏好比较时，它会**自动消掉**。

## 四、第三步：Bradley-Terry 偏好模型

人类偏好用 BT 模型建模：

$$
P(y_w \succ y_l \mid x)=\sigma\big(r(x,y_w)-r(x,y_l)\big)
$$

其中 $\sigma(z)=1/(1+e^{-z})$。

把隐式奖励代进去：

$$
r(x,y_w)-r(x,y_l)
=\beta\log\frac{\pi^*(y_w|x)}{\pi_{\text{ref}}(y_w|x)}
-\beta\log\frac{\pi^*(y_l|x)}{\pi_{\text{ref}}(y_l|x)}
+\underbrace{\beta\log Z(x)-\beta\log Z(x)}_{=0}
$$

**$Z(x)$ 消掉了**——这是 DPO 最漂亮的一步。它意味着我们不需要知道配分函数，也就不需要训练奖励模型。

## 五、第四步：得到 DPO 损失

用参数化策略 $\pi_\theta$ 替换 $\pi^*$，取负对数似然：

$$
\boxed{
\mathcal{L}_{\text{DPO}}(\theta)
=-\mathbb{E}_{(x,y_w,y_l)}\log\sigma\!\left(
\beta\log\frac{\pi_\theta(y_w|x)}{\pi_{\text{ref}}(y_w|x)}
-\beta\log\frac{\pi_\theta(y_l|x)}{\pi_{\text{ref}}(y_l|x)}
\right)
}
$$

记括号里的量为 margin：

$$
m=\beta\Big[\big(\log\pi_\theta(y_w)-\log\pi_{\text{ref}}(y_w)\big)-\big(\log\pi_\theta(y_l)-\log\pi_{\text{ref}}(y_l)\big)\Big]
$$

则 $\mathcal{L}=-\log\sigma(m)$。

<DpoLab />

## 六、梯度长什么样

对 $m$ 求导：

$$
\frac{\partial\mathcal{L}}{\partial m}=-\sigma(-m)
$$

所以

$$
\nabla_\theta\mathcal{L}
=-\sigma(-m)\cdot\beta\Big[\nabla_\theta\log\pi_\theta(y_w)-\nabla_\theta\log\pi_\theta(y_l)\Big]
$$

逐项解读：

- $\nabla\log\pi_\theta(y_w)$：提高好回答的似然；
- $-\nabla\log\pi_\theta(y_l)$：降低坏回答的似然；
- $\sigma(-m)$：**自适应权重**。模型已经强烈偏好 $y_w$ 时（$m$ 大），权重趋近 0，不再用力；margin 接近 0 时权重最大，学习最活跃。

这解释了 DPO 的一个特性：**它主要在被训"错"的样本上发力**。数据里大量模型已经答对的简单对，梯度贡献很小。

## 七、$\beta$ 的三个极限

| $\beta$ | 数学行为 | 实际表现 |
| --- | --- | --- |
| $\to 0$ | KL 约束消失，最优策略把概率全给最高奖励 | 模式坍缩、语言退化 |
| $0.01$–$0.05$ | 约束弱，margin 放大快 | 学得激进，易过拟合偏好数据 |
| $0.1$ | 常用起点 | 平衡 |
| $0.5$+ | 强约束，$\pi$ 被拉向 $\pi_{\text{ref}}$ | 几乎不改变行为 |

注意：$\beta$ 同时出现在 margin 里和梯度里，所以它既控制"目标有多保守"，也控制"有效学习率"。**换 $\beta$ 后不要只调 lr，两者会耦合。**

## 八、参考模型到底在干什么

从推导看，$\pi_{\text{ref}}$ 有三个作用：

1. **定义奖励零点**：$r=\beta\log(\pi/\pi_{\text{ref}})+\text{const}$，没有 ref 就没有基准；
2. **提供 KL 锚点**：防止策略跑太远；
3. **稳定训练**：即使某个 batch 的偏好数据有噪声，ref 也会把模型拉回合理区域。

工程上：

- 全参 DPO 必须额外加载一份冻结的 ref（显存 ×2）；
- LoRA DPO 可以把 adapter 关掉当 ref，省一份权重（TRL 的 `ref_model=None` 就是这个逻辑）。

**面试追问：能不能不要 ref？** 可以，ORPO/SimPO 这类方法去掉了 ref，用其他正则替代；但标准 DPO 不行，loss 的定义就依赖它。

## 九、DPO 的边界：它不是什么

| 误解 | 事实 |
| --- | --- |
| "DPO 等价于在线 RL" | 它是**离线**的，只用固定偏好数据集，没有探索 |
| "DPO 能学到新知识" | 它只重加权已有行为，不注入知识 |
| "DPO 一定比 PPO 差" | 多数业务场景够用，成本低一个量级 |
| "DPO 不会 reward hacking" | 它会过拟合偏好数据的偏差（长度、风格） |
| "beta 越小效果越好" | 小 beta 更容易训崩、语言退化 |

### 三个已知问题

1. **长度偏置**：如果 chosen 普遍比 rejected 长，模型会学会"越长越好"。
2. **分布偏移**：离线数据来自旧策略，训练后的策略会走到数据没覆盖的区域。
3. **过度优化**：训太久，margin 很大但生成质量下降。

对策：控制长度差、早停、用 IPO/ORPO 等变体、定期人工盲评。

## 十、和其他方法的关系

```mermaid
flowchart LR
    A[RLHF 目标<br/>max r − βKL] --> B[最优策略 π*]
    B --> C[隐式奖励<br/>r = β log π/πref]
    C --> D[BT 模型]
    D --> E[DPO loss]
    A --> F[PPO：直接优化]
    E --> G[IPO：平方损失]
    E --> H[ORPO：合并 SFT]
    E --> I[SimPO：去掉 ref]
```

一句话：**PPO 在解这个目标，DPO 在解它的对偶。**

## 十一、面试怎么答

**Q：推导 DPO 的 loss。**

> 从 $\max_\pi \mathbb{E}r-\beta KL$ 出发，展开 KL 并配成对 $\pi^*=\pi_{\text{ref}}e^{r/\beta}/Z$ 的 KL，得到最优策略；反解出 $r=\beta\log(\pi^*/\pi_{\text{ref}})+\beta\log Z$；代入 Bradley-Terry，$Z$ 相消；最后取负对数，得到对 $\sigma(\beta\log\frac{\pi_\theta(y_w)}{\pi_{\text{ref}}(y_w)}-\beta\log\frac{\pi_\theta(y_l)}{\pi_{\text{ref}}(y_l)})$ 的损失。

**Q：为什么不需要奖励模型？**

> 因为最优策略和奖励是一一对应的，奖励被"吸收"进了策略的对数概率比。BT 只需要奖励差，配分函数消掉，所以直接用策略参数化偏好概率。

**Q：beta 的作用？**

> KL 约束强度。太小会模式坍缩，太大则几乎不学习；同时它缩放 margin，等价于改变有效学习率。

**Q：DPO 和 PPO 怎么选？**

> 有高质量离线偏好对、追求稳定和低成本 → DPO；需要在线探索、有可靠奖励模型、追求上限 → PPO。企业 90% 的场景 DPO 足够。

## 十二、最小实验

1. 用 NumPy 实现 DPO loss，输入 $(\log\pi_w,\log\pi_l,\log\pi_{\text{ref},w},\log\pi_{\text{ref},l})$，验证 $\beta=0.1$ 时 margin 与 loss 的关系。
2. 固定 $\log\pi_{\text{ref}}$，手动把 $\log\pi_w$ 提高 1，观察 loss 下降多少。
3. 把 $\beta$ 从 0.01 扫到 1，画 loss 曲线，解释饱和现象。

## 自测题

1. 写出带 KL 约束的 RLHF 目标，并解出最优策略。
2. 隐式奖励的表达式是什么？为什么 $Z(x)$ 会消掉？
3. 推导 DPO 对 margin 的梯度，并解释 $\sigma(-m)$ 的含义。
4. $\beta\to 0$ 和 $\beta\to\infty$ 分别发生什么？
5. 参考模型的三个作用是什么？
6. DPO 为什么是离线的？离线带来什么问题？

> 下一篇：[16 · PPO 与 GRPO 的目标函数](./16-PPO与GRPO.md)。把 clip、GAE 和组内优势一次讲清。

---

**上一篇**：[14 · LoRA 的数学](./14-LoRA的数学.md)　|　**下一篇**：[16 · PPO 与 GRPO](./16-PPO与GRPO.md)
