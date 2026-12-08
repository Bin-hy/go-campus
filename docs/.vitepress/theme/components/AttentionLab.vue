<script setup lang="ts">
import { computed, ref } from 'vue'

const tokens = ['后', '训练', '让', '模型', '学会', '听', '指令', '<eos>']
const q = ref(6)
const causal = ref(true)

function rawScore(i: number, j: number) {
  return 2 * Math.cos(i - j) + ((i * 7 + j * 13) % 5) / 4
}

const weights = computed(() => {
  const row = tokens.map((_, j) => rawScore(q.value, j))
  const allowed = row.map((s, j) => (causal.value ? (j <= q.value ? s : -Infinity) : s))
  const max = Math.max(...allowed.filter((v) => Number.isFinite(v)))
  const exps = allowed.map((s) => (Number.isFinite(s) ? Math.exp(s - max) : 0))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / sum)
})

const top = computed(() => {
  let best = 0
  weights.value.forEach((w, i) => { if (w > weights.value[best]) best = i })
  return best
})

const entropy = computed(() => {
  const h = -weights.value.filter((w) => w > 1e-9).reduce((a, w) => a + w * Math.log(w), 0)
  return h.toFixed(2)
})

const barColor = (i: number) => (i === q.value ? '#e8590c' : i <= q.value ? '#0ca678' : '#adb5bd')
</script>

<template>
  <div class="lab">
    <div class="lab-head">
      <span class="lab-tag">交互实验</span>
      <strong>因果注意力：每个 token 能看见谁？</strong>
    </div>

    <div class="tokens">
      <button
        v-for="(t, i) in tokens" :key="i"
        class="tok" :class="{ active: i === q.value, future: causal && i > q.value }"
        @click="q = i"
      >{{ t }}</button>
    </div>

    <div class="switch">
      <label><input v-model="causal" type="checkbox" /> 开启因果掩码（只能看左边）</label>
      <span class="meta">当前 query：<b>{{ tokens[q] }}</b> · 注意力熵 {{ entropy }}</span>
    </div>

    <div class="bars">
      <div v-for="(w, i) in weights" :key="i" class="row">
        <span class="name" :class="{ muted: w < 0.001 }">{{ tokens[i] }}</span>
        <div class="track">
          <div
            class="fill"
            :style="{ width: (w * 100).toFixed(2) + '%', background: barColor(i) }"
          />
        </div>
        <span class="val">{{ (w * 100).toFixed(1) }}%</span>
      </div>
    </div>

    <p class="formula">Attention(Q,K,V) = softmax(QKᵀ / √d<sub>k</sub> + M) V，M<sub>ij</sub> = −∞ (j &gt; i)</p>

    <p class="hint">
      点击任意 token 切换 query。注意最右的 token 权重集中在你刚点的位置附近——这不是巧合：
      因果掩码让每个位置只能聚合历史信息。关掉掩码后，未来 token 也会分到权重，但在自回归模型里这是"作弊"。
      顶部的 {{ top === q ? '自身' : '“' + tokens[top] + '”' }} 当前得分最高。
    </p>
  </div>
</template>

<style scoped>
.lab { border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 16px 18px; background: var(--vp-c-bg-soft); margin: 20px 0; }
.lab-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.lab-tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.tokens { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.tok { border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); border-radius: 6px; padding: 6px 10px; font-size: 14px; cursor: pointer; transition: all .2s; }
.tok:hover { border-color: var(--vp-c-brand-1); }
.tok.active { background: #e8590c; border-color: #e8590c; color: #fff; }
.tok.future { opacity: .35; }
.switch { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; font-size: 13px; color: var(--vp-c-text-2); margin-bottom: 12px; }
.switch input { accent-color: var(--vp-c-brand-1); }
.meta b { color: var(--vp-c-text-1); }
.bars { display: flex; flex-direction: column; gap: 6px; }
.row { display: grid; grid-template-columns: 64px 1fr 52px; align-items: center; gap: 10px; }
.name { font-size: 12px; text-align: right; color: var(--vp-c-text-2); }
.name.muted { opacity: .4; }
.track { height: 14px; background: var(--vp-c-bg); border-radius: 4px; overflow: hidden; border: 1px solid var(--vp-c-divider); }
.fill { height: 100%; transition: width .35s ease, background .2s; border-radius: 3px; }
.val { font-size: 12px; font-family: var(--vp-font-family-mono); color: var(--vp-c-text-2); }
.formula { font-family: var(--vp-font-family-mono); font-size: 13px; text-align: center; margin: 12px 0 6px; color: var(--vp-c-text-2); }
.hint { font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; margin: 6px 0 0; }
</style>
