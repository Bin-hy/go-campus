<script setup lang="ts">
import { computed, ref } from 'vue'

const r = ref(16)
const d = ref(4096)
const alpha = ref(32)
const trained = ref(false)

const params = computed(() => r.value * 2 * d.value)
const fullParams = computed(() => d.value * d.value)
const percent = computed(() => (params.value / fullParams.value) * 100)
const scale = computed(() => (alpha.value / r.value).toFixed(2))
const waist = computed(() => Math.max(8, Math.min(70, r.value * 0.9)))

const fmt = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${(n / 1e3).toFixed(1)}K`
</script>

<template>
  <div class="lab">
    <div class="lab-head">
      <span class="lab-tag">交互实验</span>
      <strong>LoRA 到底加了多少参数？</strong>
    </div>

    <div class="controls">
      <label>
        rank r = <b>{{ r }}</b>
        <input v-model.number="r" type="range" min="1" max="64" step="1" />
      </label>
      <label>
        hidden d = <b>{{ d }}</b>
        <input v-model.number="d" type="range" min="512" max="8192" step="512" />
      </label>
      <label>
        alpha = <b>{{ alpha }}</b>
        <input v-model.number="alpha" type="range" min="8" max="128" step="8" />
      </label>
    </div>

    <svg viewBox="0 0 660 230" class="canvas" role="img" aria-label="LoRA 矩阵分解示意">
      <defs>
        <pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-width="1" />
        </pattern>
        <linearGradient id="warm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f59f00" stop-opacity="0.85" />
          <stop offset="100%" stop-color="#e8590c" stop-opacity="0.85" />
        </linearGradient>
      </defs>

      <g>
        <rect x="26" y="48" width="128" height="128" rx="6" fill="url(#grid)" stroke="currentColor" stroke-opacity="0.45" />
        <text x="90" y="196" text-anchor="middle" class="lbl">W  d×d（冻结）</text>
        <text x="90" y="40" text-anchor="middle" class="lbl">原权重</text>
      </g>

      <text x="196" y="118" text-anchor="middle" class="op">+</text>

      <g>
        <rect
          x="252" y="48" :width="waist" height="128" rx="4"
          :fill="trained ? 'url(#warm)' : 'currentColor'"
          :fill-opacity="trained ? 0.9 : 0.18"
          stroke="currentColor" stroke-opacity="0.45"
          class="morph"
        />
        <text x="252" y="196" class="lbl">B  d×r</text>
        <text x="306" y="122" text-anchor="middle" class="lbl small">×</text>
        <rect
          x="318" y="96" width="128" :height="waist" rx="4"
          :fill="trained ? 'url(#warm)' : 'currentColor'"
          :fill-opacity="trained ? 0.9 : 0.18"
          stroke="currentColor" stroke-opacity="0.45"
          class="morph"
        />
        <text x="318" y="210" class="lbl">A  r×d</text>
      </g>

      <text x="492" y="118" text-anchor="middle" class="op">=</text>

      <g>
        <rect
          x="524" y="48" width="110" height="128" rx="6"
          fill="url(#warm)"
          :fill-opacity="trained ? 0.75 : 0.06"
          stroke="currentColor" stroke-opacity="0.4"
          class="morph"
        />
        <text x="579" y="196" text-anchor="middle" class="lbl">ΔW（可训练）</text>
        <text v-if="trained" x="579" y="40" text-anchor="middle" class="lbl hot">已学出增量</text>
        <text v-else x="579" y="40" text-anchor="middle" class="lbl">初始为 0</text>
      </g>
    </svg>

    <div class="stats">
      <div><span>可训练参数</span><b>{{ fmt(params) }}</b></div>
      <div><span>占该层比例</span><b>{{ percent.toFixed(2) }}%</b></div>
      <div><span>缩放 α/r</span><b>{{ scale }}</b></div>
      <div><span>秩上限</span><b>{{ r }}</b></div>
    </div>

    <p class="formula">h = Wx + (α/r) · B(Ax)，其中 rank(BA) ≤ r</p>

    <button class="btn" @click="trained = !trained">
      {{ trained ? '重置到初始化' : '模拟训练一步' }}
    </button>
    <p class="hint">
      B 初始为 0，所以 ΔW=0，模型从基座行为起步；此时 A 的梯度也是 0，只有 B 先动起来，A 才开始学。
      拖动 r 看"腰部"变粗——r 就是这条瓶颈的宽度。
    </p>
  </div>
</template>

<style scoped>
.lab { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 16px 18px; background: var(--vp-c-bg-soft); margin: 20px 0; }
.lab-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.lab-tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px 18px; margin-bottom: 8px; }
.controls label { font-size: 13px; color: var(--vp-c-text-2); display: flex; flex-direction: column; gap: 4px; }
.controls input { width: 100%; accent-color: var(--vp-c-brand-1); }
.canvas { width: 100%; height: auto; color: var(--vp-c-text-1); }
.lbl { font-size: 12px; fill: var(--vp-c-text-2); }
.lbl.small { font-size: 16px; }
.lbl.hot { fill: #e8590c; }
.op { font-size: 22px; fill: var(--vp-c-text-2); }
.morph { transition: all .45s ease; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 8px 0 4px; }
.stats div { background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 8px 10px; }
.stats span { display: block; font-size: 12px; color: var(--vp-c-text-3); }
.stats b { font-size: 17px; color: var(--vp-c-text-1); }
.formula { font-family: var(--vp-font-family-mono); font-size: 13px; text-align: center; margin: 10px 0; color: var(--vp-c-text-2); }
.btn { border: 1px solid var(--vp-c-brand-1); color: var(--vp-c-brand-1); background: transparent; border-radius: 8px; padding: 6px 14px; font-size: 13px; cursor: pointer; transition: background .2s; }
.btn:hover { background: var(--vp-c-brand-soft); }
.hint { font-size: 13px; color: var(--vp-c-text-2); margin: 10px 0 0; line-height: 1.7; }
</style>
