<template>
  <div>
    <div v-if="!legendOnly" class="relative" :style="{ height }">
      <canvas ref="canvas" role="img" :aria-label="ariaLabel" />
    </div>

    <!-- Legend: real text, so it wraps and is read by screen readers. When several charts sit side by side and share
         the same series, the parent shows one legend with legend-only and sets series-legend to false on the charts;
         reference lines differ per chart, so they stay with their own chart. -->
    <div v-if="showLegend" :class="legendOnly ? '' : 'mt-3'" class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.75rem] font-semibold text-garden-dim">
      <ul v-for="g in legendGroups" :key="g.name" class="flex flex-wrap items-center gap-x-4 gap-y-1" :aria-label="g.name">
        <li v-for="it in g.items" :key="it.label" class="flex items-center gap-1.5" :class="legendOnly ? 'text-garden-text' : ''">
          <svg class="h-3 w-5 shrink-0" viewBox="0 0 20 12" aria-hidden="true" :style="{ color: `rgb(var(--garden-${it.token}))` }">
            <line v-if="it.dashed" x1="0" y1="6" x2="20" y2="6" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" />
            <template v-else>
              <line x1="0" y1="6" x2="20" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              <circle v-if="it.shape === 'circle'" cx="10" cy="6" r="3.4" fill="currentColor" />
              <polygon v-else-if="it.shape === 'rectRot'" points="10,1.6 14.4,6 10,10.4 5.6,6" fill="currentColor" />
              <polygon v-else-if="it.shape === 'triangle'" points="10,1.8 14.4,9.8 5.6,9.8" fill="currentColor" />
              <rect v-else-if="it.shape === 'rect'" x="6.6" y="2.6" width="6.8" height="6.8" fill="currentColor" />
              <path v-else d="M6.8 2.8 13.2 9.2M13.2 2.8 6.8 9.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </template>
          </svg>
          <span>{{ it.label }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
// A small Chart.js line chart. Only the parts used are registered, to keep the single-file build small.
// datasets: [{ label, data: [number|null], color: 'garden-var name', dashed?, width?, points? }]
// Colors are CSS variable names (for example 'primary') so the chart follows light and dark mode.
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend,
} from 'chart.js'
import { isDarkMode } from '@/composables/useDarkMode'
import { cssColor } from '@/utils/chartColors'

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend)

const props = defineProps({
  labels:    { type: Array, required: true },
  datasets:  { type: Array, required: true },
  yTitle:    { type: String, default: '' },
  decimals:  { type: Number, default: 1 },
  height:    { type: String, default: '14rem' },
  ariaLabel: { type: String, default: 'Line chart' },
  counts:    { type: Boolean, default: false },   // whole-number counts: axis starts at 0, no fractions
  legend:    { type: Boolean, default: true },
  seriesLegend: { type: Boolean, default: true }, // false when a parent shows one shared legend for the data series
  legendOnly: { type: Boolean, default: false },  // draw only the legend (data series, and any reference lines given), no chart
  hoverPoints: { type: Boolean, default: false }, // dots appear only under the pointer
})

const canvas = ref(null)
let chart = null

const css = cssColor

// Series that are not reference lines get different marker shapes, so color is not the only
// difference (the legend shows the shape too).
const MARKERS = ['circle', 'rectRot', 'triangle', 'rect', 'crossRot']

// What the legend shows. It uses color token names, so the swatches follow light and dark mode through CSS.
const shapeOf = (i) => MARKERS[props.datasets.slice(0, i).filter(x => !x.dashed).length % MARKERS.length]
const series = computed(() => props.datasets.map((d, i) => ({ ...d, i })).filter(d => !d.dashed)
  .map(d => ({ label: d.label, token: d.color, shape: shapeOf(d.i) })))
const refs = computed(() => props.datasets.filter(d => d.dashed).map(d => ({ label: d.label, token: d.color, dashed: true })))
const legendGroups = computed(() => [
  ...(props.seriesLegend || props.legendOnly ? [{ name: 'Data series', items: series.value }] : []),
  { name: 'Reference lines', items: refs.value },
].filter(g => g.items.length))
const showLegend = computed(() => (props.legend || props.legendOnly) && legendGroups.value.length > 0)

function build() {
  if (!canvas.value) return
  chart?.destroy()
  const text = css('dim')
  const grid = css('border')
  chart = new Chart(canvas.value, {
    type: 'line',
    data: {
      labels: props.labels,
      datasets: props.datasets.map((d, i) => ({
        pointStyle: shapeOf(i),
        label: d.label,
        data: d.data,
        borderColor: css(d.color),
        backgroundColor: css(d.color),
        borderWidth: d.width ?? 2,
        borderDash: d.dashed ? [5, 4] : [],
        pointRadius: d.dashed || props.hoverPoints ? 0 : (d.points ?? 2.5),
        pointHoverRadius: d.dashed ? 0 : 4,
        tension: props.counts ? 0 : 0.25,   // counts are whole numbers: straight segments, no overshoot
        borderJoin: 'round',
        borderCapStyle: 'round',
        pointHoverBorderWidth: 2,
        pointHoverBackgroundColor: css('surface'),
        spanGaps: false,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },   // the legend is the HTML list under the chart
        tooltip: {
          // Reference lines are dashed constant datasets; keep them out of the tooltip.
          filter: (item) => !props.datasets[item.datasetIndex]?.dashed,
          callbacks: {
            label: (c) => c.parsed.y === null ? `${c.dataset.label}: no data`
              : `${c.dataset.label}: ${c.parsed.y.toFixed(props.decimals)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: text, maxRotation: 0, autoSkip: true, font: { size: 12 }, ...(props.counts ? { maxTicksLimit: 10 } : {}) },
          grid: { color: grid, display: !props.counts },   // no vertical gridlines on the count charts
        },
        y: {
          beginAtZero: props.counts,
          ticks: { color: text, font: { size: 12 }, ...(props.counts ? { precision: 0 } : {}) }, grid: { color: grid },
          title: { display: !!props.yTitle, text: props.yTitle, color: text, font: { size: 12, weight: '700' } },
        },
      },
    },
  })
}

onMounted(build)
watch(() => [props.labels, props.datasets, props.yTitle], build, { deep: true })
watch(isDarkMode, () => requestAnimationFrame(build))   // wait for the .dark class to apply
onBeforeUnmount(() => chart?.destroy())
</script>