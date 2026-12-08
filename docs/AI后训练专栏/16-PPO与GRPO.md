---
title: 16 · PPO 与 GRPO：目标函数、优势与 clip
description: 从策略梯度推导 PPO 的 clip 目标和 GAE，再讲清 GRPO 的组内相对优势，附面试推导模板与工程取舍。
---

# 16 · PPO 与 GRPO：目标函数、优势与 clip

> **一句话结论**：PPO 用"重要性采样比 + 裁剪"把策略更新限制在小步内；GRPO 去掉 Critic，用**同一问题的一组采样**做相对比较。
> 两者的共同点是：都在估计"这个回答比平均水平好多少"，然后提高它的概率。

第 06 篇讲了选型，这一篇讲目标函数。面试问"PPO 的 clip 在防什么""GRPO 为什么不要 Critic"，答案都在下面。

## 一、把生成建模成 MDP

| 强化学习概念 | 语言模型里的对应 |
| --- | --- |
| 状态 $s_t$ | prompt + 已生成的前 $t$ 个 token |
| 动作 $a_t$ | 第 $t+1$ 个 token |
| 策略 $\pi_\theta(a_t\mid s_t)$ | 模型输出的下一个 token 分布 |
| 轨迹 $\tau$ | 一整条回答 |
| 奖励 $R(\tau)$ | 整条回答的得分（RM 或规则） |
| 折扣 $\gamma$ | 通常取 1（无折扣） |

一个重要的特殊性：**奖励通常是轨迹级的**（整条回答打完分），而不是每步都有。这让信用分配（credit assignment）成为核心问题——哪几个 token 该为最终得分负责？

## 二、策略梯度：一切的基础

目标：

$$
J(\theta)=\mathbb{E}_{\tau\sim\pi_\theta}[R(\tau)]
$$

对 $\theta$ 求导，用 log-derivative trick：

$$
\nabla_\theta J
=\mathbb{E}_{\tau\sim\pi_\theta}\big[R(\tau)\,\nabla_\theta\log\pi_\theta(\tau)\big]
$$

而 $\log\pi_\theta(\tau)=\sum_t\log\pi_\theta(a_t\mid s_t)$，所以

$$
\boxed{\nabla_\theta J=\mathbb{E}\Big[\sum_t R(\tau)\,\nabla_\theta\log\pi_\theta(a_t\mid s_t)\Big]}
$$

**直觉**：采样一条轨迹，如果回报高，就提高这条轨迹里所有动作的概率；回报低就降低。

### 为什么要减 baseline

直接用 $R$ 方差极大。减去一个与动作无关的基线 $b(s)$：

$$
\mathbb{E}\big[b(s)\nabla_\theta\log\pi_\theta(a|s)\big]
=b(s)\sum_a\nabla_\theta\pi_\theta(a|s)
=b(s)\nabla_\theta\underbrace{\sum_a\pi_\theta(a|s)}_{=1}=0
$$

**基线不改变期望，只降低方差。** 最常用的基线是价值函数 $V(s)$，于是：

$$
A(s,a)=Q(s,a)-V(s)
$$

优势 $A$ 的含义：**这个动作比"平均表现"好多少**。这正是 PPO 和 GRPO 都在估计的东西。

## 三、GAE：优势怎么估

用一步 TD 误差：

$$
\delta_t=r_t+\gamma V(s_{t+1})-V(s_t)
$$

GAE 做指数加权平均：

$$
\hat{A}_t=\sum_{l=0}^{\infty}(\gamma\lambda)^l\delta_{t+l}
$$

- $\lambda=0$：只看一步，偏差大、方差小；
- $\lambda=1$：用完整回报，方差大、偏差小；
- 常用 $\lambda=0.95$。

LLM 的 RLHF 里通常 $\gamma=1$，奖励只在最后给出：

$$
\delta_t=\begin{cases}
-\beta\log\frac{\pi_\theta(a_t|s_t)}{\pi_{\text{ref}}(a_t|s_t)} & t<T\\
R_{\text{RM}}(x,y)-\beta\log\frac{\pi_\theta(a_T|s_T)}{\pi_{\text{ref}}(a_T|s_T)} & t=T
\end{cases}
$$

也就是说，**KL 惩罚被摊到每个 token 的即时奖励里**，这是 RLHF 实现的标准做法。

## 四、PPO 的 clip 目标

重要性采样比：

$$
\rho_t(\theta)=\frac{\pi_\theta(a_t|s_t)}{\pi_{\theta_{\text{old}}}(a_t|s_t)}
$$

PPO 的目标：

$$
\boxed{
L^{\text{CLIP}}(\theta)=\mathbb{E}_t\Big[\min\big(\rho_t\hat{A}_t,\ \mathrm{clip}(\rho_t,1-\epsilon,1+\epsilon)\hat{A}_t\big)\Big]
}
$$

### clip 在防什么

分两种情况：

**$A_t>0$（好动作）**：目标取 $\min(\rho,1+\epsilon)A$。$\rho$ 超过 $1+\epsilon$ 后，目标被截断，**再提高这个动作的概率也不会增加收益**，于是没有动力做大幅更新。

**$A_t<0$（坏动作）**：$\mathrm{clip}$ 把 $\rho$ 下限截在 $1-\epsilon$，目标取 $\max$ 等价于 $\min(\rho,1-\epsilon)A$。$\rho$ 低于 $1-\epsilon$ 后不再有额外收益。

一句话：**只在"旧策略附近"奖励改进，超出范围就停止激励。** 这避免了策略一步走太远、训练崩溃。

> 注意：这是"悲观"下界（pessimistic bound），不是硬约束。实际实现还会加 KL 惩罚和早停。

### $\epsilon$ 怎么选

| $\epsilon$ | 行为 |
| --- | --- |
| 0.1 | 保守，更新慢但稳 |
| 0.2 | 默认 |
| 0.3+ | 激进，容易崩 |

### PPO 的完整损失

$$
L=L^{\text{CLIP}}-c_1 L^{\text{VF}}+c_2\,\mathbb{E}[\mathrm{entropy}]
$$

- $L^{\text{VF}}$：Critic 的价值回归（MSE）；
- 熵项：鼓励探索，防止过早收敛；
- 实际 RLHF 还会加 per-token KL。

## 五、PPO 为什么贵

四个模型同时在线：

```mermaid
flowchart LR
    P[Prompt] --> A[Actor πθ<br/>生成 + 被训练]
    A --> R[Reward Model<br/>打分]
    A --> C[Critic V<br/>估基线]
    A --> REF[Reference πref<br/>算 KL]
    R --> ADV[优势估计]
    C --> ADV
    REF --> ADV
    ADV --> A
```

显存 ≈ 4 份权重 + 激活。7B 全参就是 4×14GB 起步，还没算优化器状态。工程上还要处理 rollout 引擎、异步采样、reward 归一化，调参成本极高。

## 六、GRPO：用组内均值替代 Critic

GRPO 的观察：**如果同一个问题采样多条回答，组内平均分就是一个天然基线，不需要 Critic。**

### 6.1 采样与优势

对每个 prompt $x$，采样 $G$ 条回答 $\{o_1,\dots,o_G\}$，各自得分 $\{r_1,\dots,r_G\}$：

$$
\boxed{
\hat{A}_i=\frac{r_i-\mathrm{mean}(r_1,\dots,r_G)}{\mathrm{std}(r_1,\dots,r_G)}
}
$$

- 高于组平均 → 正优势；
- 低于组平均 → 负优势；
- 归一化让不同题目的难度可比（简单题全对时，标准差小，优势被放大要小心）。

### 6.2 目标函数

$$
J^{\text{GRPO}}(\theta)=\mathbb{E}\Bigg[\frac{1}{G}\sum_{i=1}^{G}\frac{1}{|o_i|}\sum_{t=1}^{|o_i|}
\min\big(\rho_{i,t}\hat{A}_i,\ \mathrm{clip}(\rho_{i,t},1-\epsilon,1+\epsilon)\hat{A}_i\big)
-\beta\,\mathrm{KL}\Bigg]
$$

其中

$$
\rho_{i,t}=\frac{\pi_\theta(o_{i,t}\mid x,o_{i,<t})}{\pi_{\theta_{\text{old}}}(o_{i,t}\mid x,o_{i,<t})}
$$

**注意两个细节**：

1. 优势是**序列级**的，但被广播到每个 token；
2. 每个序列除以 $|o_i|$ 做长度归一化——这一步后来被指出会带来长度偏置（Dr. GRPO 去掉了它）。

### 6.3 为什么适合数学/代码

```text
数学：答案可精确匹配 → reward 是 0/1
代码：单测通过 → reward 是 0/1
```

组内 8 条里，如果有 3 条对、5 条错，优势自然把对的分开。**不需要训练 RM，也就没有 RM 的分布偏移问题**，但规则本身可能被钻空子（比如代码里硬编码测试用例）。

## 七、PPO vs GRPO 对照

| 维度 | PPO | GRPO |
| --- | --- | --- |
| Critic | 需要 | 不需要 |
| 基线 | $V(s)$ | 组内均值 |
| 采样 | 通常 1 条/题 | G 条/题（如 8） |
| 显存 | 4 个模型 | 2–3 个模型 |
| 奖励 | RM 为主 | 规则/可验证为主 |
| 方差 | 依赖 Critic 质量 | 依赖组大小 |
| 典型场景 | 通用对齐 | 数学、代码、推理 |

### 什么时候 GRPO 会翻车

- **组内全对或全错**：标准差为 0，优势全 0，没有学习信号；
- **奖励有噪声**：组内比较会把噪声当信号；
- **开放式任务**：没有可靠规则，只能上 RM，那不如 DPO；
- **长度失控**：长度归一化 + 长回答更容易碰对，会越写越长。

对策：难度分层采样、过滤全对/全错、加长度惩罚、用 Dr. GRPO 的修正。

## 八、面试怎么答

**Q：策略梯度为什么可以减 baseline？**

> 因为 $\mathbb{E}[b\nabla\log\pi]=b\sum_a\nabla\pi=b\nabla 1=0$，期望不变，方差下降。最优基线接近 $V(s)$。

**Q：PPO 的 clip 在防什么？**

> 防策略一步更新太远。$\rho$ 超出 $[1-\epsilon,1+\epsilon]$ 后，目标被截断，超出部分没有梯度收益，相当于软约束。

**Q：GAE 的 $\lambda$ 控制什么？**

> 偏差-方差权衡。$\lambda$ 小则依赖 Critic、偏差大方差小；$\lambda$ 大则依赖实际回报、方差大方差小。常用 0.95。

**Q：GRPO 为什么不需要 Critic？**

> 同一 prompt 采样一组回答，组内均值就是基线，组内标准差做归一化。省掉一个与策略同规模的模型，显存和工程复杂度都下降。

**Q：GRPO 的缺点？**

> 组内全对/全错没有信号；长度归一化会鼓励长回答；依赖可验证奖励；组采样让 rollout 成本成倍。

## 九、最小实验（不用 GPU）

用一个 3 状态的玩具 MDP，手写 REINFORCE、加 baseline、PPO clip 三个版本，对比方差和收敛：

```python
# 伪代码骨架
for episode in range(N):
    traj = sample(policy)
    returns = compute_returns(traj)
    for t in traj:
        adv = returns[t] - baseline(state[t])
        loss = -(logprob[t] * adv).mean()
```

把 clip 打开/关闭，观察策略熵的变化——关闭后熵会塌得更快。

## 自测题

1. 写出策略梯度，并证明 baseline 不改变期望。
2. GAE 的递推式是什么？$\lambda$ 的两种极端分别是什么？
3. PPO 的 clip 对正优势和负优势分别如何起作用？
4. GRPO 的优势怎么算？为什么用组内标准差归一化？
5. GRPO 在什么情况下没有学习信号？
6. 为什么 RLHF 里 KL 要摊到每个 token？

> 下一篇：[17 · Scaling Law 与训练预算](./17-ScalingLaw与预算.md)。算清楚"该用多大模型、喂多少 token"。

---

**上一篇**：[15 · 从 RLHF 推导 DPO](./15-从RLHF推导DPO.md)　|　**下一篇**：[17 · Scaling Law 与预算](./17-ScalingLaw与预算.md)
