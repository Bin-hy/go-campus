<script setup lang="ts">
import { computed, ref } from 'vue'

const beta = ref(0.1)
const lw = ref(1.2)   // log πθ/πref for chosen
const ll = ref(-0.4)  // log πθ/πref for rejected

const margin = computed(() => beta.value * (lw.value - ll.value))
const loss = computed(() => {
  const m = margin.value
  return m > 0 ? Math.log1p(Math.exp(-m)) : -m + Math.log1p(Math.exp(m))
})
const gradWeight = computed(() => {
  const m = margin.value
  const s = 1 / (1 + Math.exp(-m))
  return 1 - s
})

const W = 620, H = 220, PAD = 34
const pts = computed(() => {
  const out: string[] = []
  for (let i = 0; i <= 120; i++) {
    const x = -4 + (i / 120) * 10
    const y = x > 0 ? Math.log1p(Math.exp(-x)) : -x + Math.log1p(Math.exp(x))
    const px = PAD + ((x + 4) / 10) * (W - PAD * 2)
    const py = H - PAD - (y / 5) * (H - PAD * 2)
    out.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`)
  }
  return out.join(' ')
})

const marker = computed(() => {
  const x = Math.max(-4, Math.min(6, margin.value))
  const y = Math.min(5, loss.value)
  return {
    x: PAD + ((x + 4) / 10) * (W - PAD * 2),
    y: H - PAD - (y / 5) * (H - PAD * 2),
  }
})

const verdict = computed(() => {
  if (margin.value > 2) return '偏好已经拉开，梯度接近 0，继续训收益很小'
  if (margin.value > 0.5) return '方向正确，仍有梯度，可以继续'
  if (margin.value > -0.5) return '几乎没区分开，梯度最大，学习最活跃'
  return '训反了：模型更偏好 rejected，梯度会把它拉回来'
})
</script>

<template>
  <div class="lab">
    <div class="lab-head">
      <span class="lab-tag">交互实验</span>
      <strong>DPO：beta 如何改变"学多狠"</strong>
    </div>

    <div class="controls">
      <label>β = <b>{{ beta }}</b><input v-model.number="beta" type="range" min="0.01" max="0.5" step="0.01" /></label>
      <label>chosen 的 log 比值 = <b>{{ lw }}</b><input v-model.number="lw" type="range" min="-2" max="4" step="0.1" /></label>
      <label>rejected 的 log 比值 = <b>{{ ll }}</b><input v-model.number="ll" type="range" min="-4" max="2" step="0.1" /></label>
    </div>

    <svg :viewBox="`0 0 ${W} ${H}`" class="chart" role="img" aria-label="DPO 损失曲线">
      <line :x1="PAD" :y1="H - PAD" :x2="W - PAD" :y2="H - PAD" class="axis" />
      <line :x1="PAD" :y1="PAD" :x2="PAD" :y2="H - PAD" class="axis" />
      <text :x="W - PAD" :y="H - 10" text-anchor="end" class="tick">margin = β·(Δlogπ)</text>
      <text :x="PAD - 8" :y="PAD + 4" text-anchor="end" class="tick">loss</text>
      <line :x1="PAD + (4 / 10) * (W - PAD * 2)" :y1="PAD" :x2="PAD + (4 / 10) * (W - PAD * 2)" :y2="H - PAD" class="zero" />
      <path :d="pts" class="curve" />
      <circle :cx="marker.x" :cy="marker.y" r="7" class="dot" />
      <text :x="marker.x + 12" :y="marker.y - 10" class="tick">loss {{ loss.toFixed(3) }}</text>
    </svg>

    <div class="stats">
      <div><span>margin</span><b>{{ margin.toFixed(2) }}</b></div>
      <div><span>loss</span><b>{{ loss.toFixed(3) }}</b></div>
      <div><span>梯度权重 σ(−m)</span><b>{{ gradWeight.toFixed(3) }}</b></div>
    </div>

    <p class="verdict">{{ verdict }}</p>

    <p class="formula">L = −log σ( β·log(π<sub>θ</sub>(y<sub>w</sub>)/π<sub>ref</sub>(y<sub>w</sub>)) − β·log(π<sub>θ</sub>(y<sub>l</sub>)/π<sub>ref</sub>(y<sub>l</sub>)) )</p>

    <p class="hint">
      把 β 从 0.01 拉到 0.5，同样的 log 比值会被放大 50 倍，margin 迅速饱和、梯度归零——这就是"β 越大越保守、学得越慢"。
      把 chosen 的 log 比值拉到低于 rejected，观察 loss 如何被推高：DPO 会自动修正方向。
    </p>
  </div>
</template>

<style scoped>
.lab { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 16px 18px; background: var(--vp-c-bg-soft); margin: 20px 0; }
.lab-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.lab-tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 18px; }
.controls label { font-size: 13px; color: var(--vp-c-text-2); display: flex; flex-direction: column; gap: 4px; }
.controls input { accent-color: var(--vp-c-brand-1); }
.chart { width: 100%; height: auto; margin: 6px 0; }
.axis { stroke: currentColor; stroke-opacity: .35; }
.zero { stroke: #adb5bd; stroke-dasharray: 4 4; }
.curve { fill: none; stroke: var(--vp-c-brand-1); stroke-width: 2.5; }
.dot { fill: #e8590c; stroke: #fff; stroke-width: 2; }
.tick { font-size: 11px; fill: var(--vp-c-text-3); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.stats div { background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 8px 10px; }
.stats span { display: block; font-size: 12px; color: var(--vp-c-text-3); }
.stats b { font-size: 17px; }
.verdict { font-size: 13px; color: var(--vp-c-text-1); margin: 10px 0 0; }
.formula { font-family: var(--vp-font-family-mono); font-size: 12px; text-align: center; margin: 10px 0 0; color: var(--vp-c-text-2); }
.hint { font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; margin: 8px 0 0; }
</style>
