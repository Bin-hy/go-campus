<script setup lang="ts">
import { computed, ref } from 'vue'

// 计算预算 C，单位 FLOPs，用 10^exp 表示
const exp = ref(23.8)
const ratio = ref(1)

const C = computed(() => Math.pow(10, exp.value))
const nStar = computed(() => Math.sqrt(C.value / 120))   // C=6ND, D=20N
const dStar = computed(() => 20 * nStar.value)

const N = computed(() => nStar.value * ratio.value)
const D = computed(() => C.value / (6 * N.value))
const tpp = computed(() => D.value / N.value)

const lossOf = (n: number) => {
  const d = C.value / (6 * n)
  return 1.69 + 406.4 / Math.pow(n, 0.34) + 410.7 / Math.pow(d, 0.28)
}
const loss = computed(() => lossOf(N.value))
const gpuDays = computed(() => C.value / 1.5e14 / 86400)

const W = 640, H = 220, PAD = 42
const XMIN = computed(() => nStar.value * 0.2)
const XMAX = computed(() => nStar.value * 5)
const lx = (n: number) =>
  PAD + ((Math.log10(n) - Math.log10(XMIN.value)) /
    (Math.log10(XMAX.value) - Math.log10(XMIN.value))) * (W - PAD * 2)

const points = computed(() => {
  const out: string[] = []
  for (let i = 0; i <= 140; i++) {
    const t = i / 140
    const n = Math.pow(10, Math.log10(XMIN.value) + t * (Math.log10(XMAX.value) - Math.log10(XMIN.value)))
    const l = lossOf(n)
    const py = H - PAD - ((l - 1.6) / 1.8) * (H - PAD * 2)
    out.push(`${i === 0 ? 'M' : 'L'}${lx(n).toFixed(1)},${Math.max(PAD, Math.min(H - PAD, py)).toFixed(1)}`)
  }
  return out.join(' ')
})

const marker = computed(() => ({
  x: lx(N.value),
  y: Math.max(PAD, Math.min(H - PAD, H - PAD - ((loss.value - 1.6) / 1.8) * (H - PAD * 2))),
}))

const fmtN = (n: number) =>
  n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : (n / 1e6).toFixed(0) + 'M'
const fmtD = (d: number) => (d / 1e9).toFixed(0) + 'B'
const fmtC = (c: number) => (c / 1e21).toFixed(1) + 'e21'

const verdict = computed(() => {
  if (ratio.value < 0.5) return '模型偏小：算力都花在数据上，容量成为瓶颈'
  if (ratio.value <= 1.5) return '接近算力最优：参数与 token 大致按 1:20 分配'
  return '模型偏大：token 相对不足，属于"欠训练"，但推理可能更贵'
})
</script>

<template>
  <div class="lab">
    <div class="lab-head">
      <span class="lab-tag">交互实验</span>
      <strong>固定算力，模型该多大？</strong>
    </div>

    <div class="controls">
      <label>计算预算 C = <b>{{ fmtC(C) }} FLOPs</b>
        <input v-model.number="exp" type="range" min="20" max="24" step="0.1" />
      </label>
      <label>相对最优参数量 <b>{{ ratio.toFixed(2) }}×</b>
        <input v-model.number="ratio" type="range" min="0.25" max="4" step="0.05" />
      </label>
    </div>

    <svg :viewBox="`0 0 ${W} ${H}`" class="chart" role="img" aria-label="固定算力下损失随参数量变化">
      <line :x1="PAD" :y1="H - PAD" :x2="W - PAD" :y2="H - PAD" class="axis" />
      <line :x1="PAD" :y1="PAD" :x2="PAD" :y2="H - PAD" class="axis" />
      <circle :cx="lx(nStar)" :cy="marker.y" r="4" class="opt" />
      <text :x="lx(nStar)" :y="PAD + 12" text-anchor="middle" class="tick">N*</text>
      <path :d="points" class="curve" />
      <circle :cx="marker.x" :cy="marker.y" r="7" class="dot" />
      <text :x="W - PAD" :y="H - 12" text-anchor="end" class="tick">参数量（对数轴）</text>
      <text :x="PAD - 8" :y="PAD + 4" text-anchor="end" class="tick">loss</text>
    </svg>

    <div class="stats">
      <div><span>最优 N*</span><b>{{ fmtN(nStar) }}</b></div>
      <div><span>你的 N</span><b>{{ fmtN(N) }}</b></div>
      <div><span>分到的 token</span><b>{{ fmtD(D) }}</b></div>
      <div><span>token/参数</span><b>{{ tpp.toFixed(0) }}</b></div>
      <div><span>loss 估计</span><b>{{ loss.toFixed(3) }}</b></div>
      <div><span>单卡 A100 天数</span><b>{{ gpuDays.toFixed(0) }}</b></div>
    </div>

    <p class="verdict">{{ verdict }}</p>
    <p class="formula">L(N,D) ≈ 1.69 + 406.4/N<sup>0.34</sup> + 410.7/D<sup>0.28</sup>，C ≈ 6ND，最优解 D≈20N</p>
    <p class="hint">
      曲线是 U 形：左边模型太小、容量不够；右边模型太大、token 不够。最低点就是给定预算下的最优分配。
      把 ratio 拖到 0.25 和 4，loss 只差零点零几——这正是"算力最优附近很平坦"，也是工业界敢为了推理成本故意选小模型的原因。
    </p>
  </div>
</template>

<style scoped>
.lab { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 16px 18px; background: var(--vp-c-bg-soft); margin: 20px 0; }
.lab-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.lab-tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 18px; }
.controls label { font-size: 13px; color: var(--vp-c-text-2); display: flex; flex-direction: column; gap: 4px; }
.controls input { accent-color: var(--vp-c-brand-1); }
.chart { width: 100%; height: auto; margin: 8px 0; }
.axis { stroke: currentColor; stroke-opacity: .35; }
.curve { fill: none; stroke: var(--vp-c-brand-1); stroke-width: 2.5; }
.opt { fill: #0ca678; opacity: .8; }
.dot { fill: #e8590c; stroke: #fff; stroke-width: 2; }
.tick { font-size: 11px; fill: var(--vp-c-text-3); }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(105px, 1fr)); gap: 8px; }
.stats div { background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 8px 10px; }
.stats span { display: block; font-size: 12px; color: var(--vp-c-text-3); }
.stats b { font-size: 15px; }
.verdict { font-size: 13px; margin: 10px 0 0; }
.formula { font-family: var(--vp-font-family-mono); font-size: 12px; text-align: center; margin: 10px 0 0; color: var(--vp-c-text-2); }
.hint { font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; margin: 8px 0 0; }
</style>
