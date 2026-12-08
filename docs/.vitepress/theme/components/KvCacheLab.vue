<script setup lang="ts">
import { computed, ref } from 'vue'

const seq = ref(4096)
const batch = ref(4)
const layers = ref(32)
const kvHeads = ref(8)
const gpu = ref(24)
const model = ref(14) // GB, bf16 weights

const headDim = 128
const bytesPerEl = 2
const pageTokens = 16

const perTokenKB = computed(() => (2 * layers.value * kvHeads.value * headDim * bytesPerEl) / 1024)
const kvGB = computed(() => (perTokenKB.value * 1024 * seq.value * batch.value) / 1e9)
const totalGB = computed(() => model.value + kvGB.value)
const usedPct = computed(() => Math.min(100, (totalGB.value / gpu.value) * 100))
const overflow = computed(() => totalGB.value > gpu.value)

const pagesPerSeq = computed(() => Math.ceil(seq.value / pageTokens))
const totalPages = computed(() => pagesPerSeq.value * batch.value)
const shownPages = computed(() => Math.min(totalPages.value, 72))
const naivePages = computed(() => Math.ceil(32768 / pageTokens) * batch.value)
const wastePct = computed(() => (1 - totalPages.value / naivePages.value) * 100)

const fmt = (n: number) => (n >= 1 ? n.toFixed(2) : n.toFixed(3))
</script>

<template>
  <div class="lab">
    <div class="lab-head">
      <span class="lab-tag">交互实验</span>
      <strong>KV Cache：你的显存被谁吃掉了</strong>
    </div>

    <div class="controls">
      <label>上下文长度 <b>{{ seq }}</b><input v-model.number="seq" type="range" min="256" max="32768" step="256" /></label>
      <label>并发 batch <b>{{ batch }}</b><input v-model.number="batch" type="range" min="1" max="32" step="1" /></label>
      <label>层数 <b>{{ layers }}</b><input v-model.number="layers" type="range" min="24" max="80" step="2" /></label>
      <label>KV 头数（GQA）
        <select v-model.number="kvHeads">
          <option :value="32">32（MHA）</option>
          <option :value="8">8（GQA）</option>
          <option :value="4">4（GQA 激进）</option>
        </select>
      </label>
      <label>权重显存
        <select v-model.number="model">
          <option :value="14">7B bf16 · 14GB</option>
          <option :value="26">13B bf16 · 26GB</option>
          <option :value="4">7B 4bit · 4GB</option>
        </select>
      </label>
      <label>显卡
        <select v-model.number="gpu">
          <option :value="24">24GB</option>
          <option :value="48">48GB</option>
          <option :value="80">80GB</option>
        </select>
      </label>
    </div>

    <div class="stats">
      <div><span>每 token KV</span><b>{{ perTokenKB.toFixed(0) }} KB</b></div>
      <div><span>KV 总量</span><b>{{ fmt(kvGB) }} GB</b></div>
      <div><span>权重 + KV</span><b :class="{ bad: overflow }">{{ fmt(totalGB) }} GB</b></div>
      <div><span>显存占用</span><b :class="{ bad: overflow }">{{ usedPct.toFixed(0) }}%</b></div>
    </div>

    <div class="bar">
      <div class="seg weights" :style="{ width: Math.min(100, (model / gpu) * 100) + '%' }" />
      <div class="seg kv" :style="{ width: Math.min(100, (kvGB / gpu) * 100) + '%' }" />
    </div>
    <div class="legend"><i class="w" /> 权重 <i class="k" /> KV Cache <span v-if="overflow" class="bad">超出显存</span></div>

    <p class="sub">PagedAttention：{{ totalPages }} 个 page（每页 {{ pageTokens }} token）</p>
    <div class="pages">
      <span v-for="i in shownPages" :key="i" class="page" :style="{ opacity: 0.35 + 0.65 * (i / Math.max(1, shownPages)) }" />
      <span v-if="totalPages > 72" class="more">+{{ totalPages - 72 }}</span>
    </div>
    <p class="hint">
      固定 32k 预留时，每条请求要 {{ naivePages / batch }} 个 page；按需分配只用 {{ pagesPerSeq }} 个，
      节省约 {{ wastePct.toFixed(0) }}%。把 KV 头数从 32 切到 8，KV 直接降到 1/4——这就是选 GQA 模型的原因。
    </p>
  </div>
</template>

<style scoped>
.lab { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 16px 18px; background: var(--vp-c-bg-soft); margin: 20px 0; }
.lab-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.lab-tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px 16px; }
.controls label { font-size: 13px; color: var(--vp-c-text-2); display: flex; flex-direction: column; gap: 4px; }
.controls input { accent-color: var(--vp-c-brand-1); }
.controls select { padding: 4px 6px; border-radius: 6px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-top: 12px; }
.stats div { background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 8px 10px; }
.stats span { display: block; font-size: 12px; color: var(--vp-c-text-3); }
.stats b { font-size: 16px; }
.bad { color: #e03131; }
.bar { display: flex; height: 18px; border-radius: 6px; overflow: hidden; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); margin-top: 12px; }
.seg { height: 100%; transition: width .35s ease; }
.seg.weights { background: #868e96; }
.seg.kv { background: #0ca678; }
.legend { font-size: 12px; color: var(--vp-c-text-3); margin-top: 6px; display: flex; align-items: center; gap: 6px; }
.legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; }
.legend i.w { background: #868e96; }
.legend i.k { background: #0ca678; margin-left: 8px; }
.sub { font-size: 12px; color: var(--vp-c-text-2); margin: 14px 0 6px; }
.pages { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; }
.page { width: 12px; height: 12px; border-radius: 2px; background: #0ca678; display: inline-block; }
.more { font-size: 11px; color: var(--vp-c-text-3); }
.hint { font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; margin: 10px 0 0; }
</style>
