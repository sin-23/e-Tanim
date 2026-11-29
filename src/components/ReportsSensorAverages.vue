<template>
  <div class="space-y-5">
    <!-- Controls -->
    <div class="rounded-2xl border border-garden-border bg-garden-surface p-4 flex flex-wrap items-end gap-4">
      <DateRangePicker v-model="range" />
      <div>
        <div class="text-[0.75rem] font-bold text-garden-dim mb-1.5">View</div>
        <SegmentedToggle v-model="view" :options="VIEWS" aria-label="Chart view" />
      </div>
      <div v-if="view === 'combined'">
        <div class="text-[0.75rem] font-bold text-garden-dim mb-1.5">Period</div>
        <SegmentedToggle v-model="period" :options="PERIOD_OPTIONS" aria-label="Period shown" />
      </div>
      <div class="ml-auto">
        <button type="button" class="whitespace-nowrap px-3 py-2 rounded-xl border border-garden-border text-xs font-bold text-garden-dim hover:text-garden-primary"
                :disabled="state === 'loading'" @click="reload">Refresh</button>
      </div>
    </div>

    <div v-if="!systemId" role="status" class="rounded-2xl border border-garden-border bg-garden-surface p-10 text-center text-sm font-bold text-garden-text">
      Not joined to a unit yet.
    </div>
    <StatePanel v-else-if="state !== 'ready'" :state="state" noun="averages" />

    <template v-else>
      <p v-if="skipped" class="text-[0.75rem] font-semibold text-garden-warn">
        {{ skipped }} stored average{{ skipped === 1 ? ' was' : 's were' }} ignored because the values were not valid.
      </p>
      <p v-if="truncated" class="text-[0.75rem] font-semibold text-garden-warn">
        Only the newest {{ MAX_SHOWN }} stored averages are loaded. Narrow the range to see older ones.
      </p>

      <!-- One legend for all charts: every chart in the current view uses the same series, so it is shown once.
           Reference lines differ per chart (only Soil moisture and VPD have them) and stay under their own chart. -->
      <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl border border-garden-border bg-garden-surface px-4 py-3 text-[0.75rem] font-semibold text-garden-dim">
        <span class="font-bold uppercase tracking-wide">Legend</span>
        <LineChart legend-only :labels="[]" :datasets="sharedLegend" />
        <span>Dashed lines: saved thresholds, named under each chart</span>
      </div>

      <!-- Charts -->
      <div class="grid gap-4" :class="view === 'combined' ? 'lg:grid-cols-2' : 'grid-cols-1'">
        <template v-for="m in METRICS" :key="m.key">
          <div v-if="view === 'combined'" class="rounded-2xl border border-garden-border bg-garden-surface p-4">
            <div class="text-sm font-bold text-garden-text mb-2">{{ m.title }} <span class="text-garden-dim font-semibold">· {{ periodLabel }}</span></div>
            <LineChart :labels="labels" :datasets="combinedSets(m)" :y-title="unitOf(m)" :decimals="m.decimals" :series-legend="false"
                       :aria-label="`${m.title}, lowland and highland, ${periodLabel}`" />
          </div>
          <div v-else class="rounded-2xl border border-garden-border bg-garden-surface p-4">
            <div class="text-sm font-bold text-garden-text mb-2">{{ m.title }}</div>
            <div class="grid gap-4 lg:grid-cols-2">
              <div v-for="z in ZONES" :key="z.id">
                <div class="text-[0.75rem] font-bold text-garden-dim mb-1">{{ z.label }}</div>
                <LineChart :labels="labels" :datasets="zoneSets(m, z.id)" :y-title="unitOf(m)" :decimals="m.decimals" :series-legend="false"
                           :aria-label="`${m.title}, ${z.label} zone, by period`" />
              </div>
            </div>
          </div>
        </template>
      </div>
      <p class="text-[0.75rem] text-garden-dim">
        Dashed lines are the saved settings: the {{ gateText }} kPa VPD gate, the soil moisture levels that start and stop irrigation
        (combined view: the normal-start level of each zone; by zone: emergency, normal start and stop) and, on the Humidity and
        Temperature charts, the highland misting levels. Misting starts when either one is met: temperature at or above {{ mistTempText }}
        or humidity at or below {{ misting.humidityOn }}%.
        Daily is the average of the periods that exist for that date, weighted by sample count.
        Dates and periods are in garden time (UTC+8).
        <button type="button" class="font-semibold text-garden-primary hover:underline" @click="jumpToTable">View as table</button>
      </p>

      <!-- Table -->
      <div id="averages-table" tabindex="-1" class="outline-none scroll-mt-4">
        <AveragesTable :rows="rows" :thresholds="thresholds" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import DateRangePicker from '@/components/DateRangePicker.vue'
import SegmentedToggle from '@/components/SegmentedToggle.vue'
import StatePanel from '@/components/StatePanel.vue'
import LineChart from '@/components/LineChart.vue'
import AveragesTable from '@/components/AveragesTable.vue'
import { useZonePeriodAverages } from '@/composables/useZonePeriodAverages'
import { celsiusToDisplay, tempUnit } from '@/composables/useTempUnit'
import { systemId } from '@/composables/useSystemId'
import { averagesTables, exportName } from '@/utils/reportCsv'
import { packFiles } from '@/utils/reportExport'

const MAX_SHOWN = 2000
const ZONES = [{ id: 'lowland', label: 'Lowland zone' }, { id: 'highland', label: 'Highland zone' }]
const VIEWS = [{ id: 'combined', label: 'Combined' }, { id: 'zones', label: 'By zone' }]
const PERIOD_OPTIONS = [
  { id: 'daily', label: 'Daily' }, { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' }, { id: 'night', label: 'Night' },
]
const METRICS = [
  { key: 'soilMoisture', title: 'Soil moisture', unit: '%',   decimals: 1 },
  { key: 'temperature',  title: 'Temperature',   unit: null,  decimals: 1 },
  { key: 'humidity',     title: 'Humidity',      unit: '%',   decimals: 1 },
  { key: 'vpd',          title: 'VPD',           unit: 'kPa', decimals: 2 },
]
const unitOf = (m) => m.unit ?? `°${tempUnit.value}`

const { rows, state, skipped, truncated, thresholds, misting, load, loadThresholds } = useZonePeriodAverages()
const range = ref({ preset: '30d', from: null, to: null })
const view = ref('combined')
const period = ref('daily')
const periodLabel = computed(() => PERIOD_OPTIONS.find(p => p.id === period.value).label)

const reload = () => load({ from: range.value.from, to: range.value.to })
// The picker fills in the dates when it mounts, which triggers the first load.
watch(range, () => { if (systemId.value) reload() }, { deep: true })
watch(systemId, (id) => { if (id) { loadThresholds(); if (range.value.from || range.value.preset === 'all') reload() } })
onMounted(() => { if (systemId.value) loadThresholds() })

// ── Chart data (oldest to newest, left to right) ────────────────────────────
const asc = computed(() => [...rows.value].reverse())
const labels = computed(() => asc.value.map(r =>
  new Date(`${r.date}T00:00:00Z`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' })))

function series(zone, p, metric) {
  return asc.value.map(r => {
    const v = r[zone][p]?.[metric.key]
    if (v === undefined || v === null) return null
    return metric.key === 'temperature' ? celsiusToDisplay(v, 2) : v
  })
}
const flat = (value) => labels.value.map(() => value)
const gateOf = (z) => thresholds.value[z].vpdGate
const mistTempDisplay = computed(() => celsiusToDisplay(misting.value.tempOn, 1))
const mistTempText = computed(() => `${mistTempDisplay.value}°${tempUnit.value}`)
const gateText = computed(() => gateOf('lowland') === gateOf('highland')
  ? gateOf('lowland') : `${gateOf('lowland')} (lowland) and ${gateOf('highland')} (highland)`)

function combinedSets(m) {
  const sets = [
    { label: 'Lowland',  data: series('lowland',  period.value, m), color: 'primary' },
    { label: 'Highland', data: series('highland', period.value, m), color: 'sky' },
  ]
  if (m.key === 'soilMoisture') {
    sets.push({ label: `Lowland: irrigation starts at or below ${thresholds.value.lowland.smNormal}%`,   data: flat(thresholds.value.lowland.smNormal),  color: 'primary', dashed: true, width: 1.5 })
    sets.push({ label: `Highland: irrigation starts at or below ${thresholds.value.highland.smNormal}%`, data: flat(thresholds.value.highland.smNormal), color: 'sky',     dashed: true, width: 1.5 })
  }
  // Misting belongs to the highland zone only. It starts when humidity is at or below this level (or temperature is at or above its level).
  if (m.key === 'humidity') {
    sets.push({ label: `Highland: misting starts at or below ${misting.value.humidityOn}%`, data: flat(misting.value.humidityOn), color: 'sky', dashed: true, width: 1.5 })
  }
  if (m.key === 'temperature') {
    sets.push({ label: `Highland: misting starts at or above ${mistTempText.value}`, data: flat(mistTempDisplay.value), color: 'sky', dashed: true, width: 1.5 })
  }
  if (m.key === 'vpd') {
    if (gateOf('lowland') === gateOf('highland')) {
      sets.push({ label: `Irrigation needs VPD of ${gateOf('lowland')} kPa or more`, data: flat(gateOf('lowland')), color: 'danger', dashed: true, width: 1.5 })
    } else {
      sets.push({ label: `Lowland: irrigation needs VPD of ${gateOf('lowland')} kPa or more`,  data: flat(gateOf('lowland')),  color: 'primary', dashed: true, width: 1.5 })
      sets.push({ label: `Highland: irrigation needs VPD of ${gateOf('highland')} kPa or more`, data: flat(gateOf('highland')), color: 'sky',     dashed: true, width: 1.5 })
    }
  }
  return sets
}

function zoneSets(m, zone) {
  const sets = [
    { label: 'Daily',     data: series(zone, 'daily',     m), color: 'primary', width: 3 },
    { label: 'Morning',   data: series(zone, 'morning',   m), color: 'earth',   width: 1.5, points: 2 },
    { label: 'Afternoon', data: series(zone, 'afternoon', m), color: 'sky',     width: 1.5, points: 2 },
    { label: 'Night',     data: series(zone, 'night',     m), color: 'eggplant', width: 1.5, points: 2 },
  ]
  const t = thresholds.value[zone]
  if (m.key === 'soilMoisture') {
    sets.push({ label: `Emergency: irrigation starts at or below ${t.smEmergency}%`,    data: flat(t.smEmergency), color: 'danger', dashed: true, width: 1.5 })
    sets.push({ label: `Normal: irrigation starts at or below ${t.smNormal}%`,    data: flat(t.smNormal),    color: 'warn',   dashed: true, width: 1.5 })
    sets.push({ label: `Irrigation stops at ${t.smStop}%`,              data: flat(t.smStop),      color: 'dim',    dashed: true, width: 1.5 })
  }
  if (m.key === 'vpd') sets.push({ label: `Normal irrigation needs VPD of ${t.vpdGate} kPa or more`, data: flat(t.vpdGate), color: 'danger', dashed: true, width: 1.5 })
  if (m.key === 'humidity' && zone === 'highland') {
    sets.push({ label: `Misting starts at or below ${misting.value.humidityOn}%`, data: flat(misting.value.humidityOn), color: 'warn', dashed: true, width: 1.5 })
  }
  if (m.key === 'temperature' && zone === 'highland') {
    sets.push({ label: `Misting starts at or above ${mistTempText.value}`, data: flat(mistTempDisplay.value), color: 'warn', dashed: true, width: 1.5 })
  }
  return sets
}

// The shared legend takes its names, colors and marker order from the same series definitions the charts use,
// so it cannot drift from them. Soil moisture is used as the sample because every metric has the same data series.
const sharedLegend = computed(() =>
  (view.value === 'combined' ? combinedSets(METRICS[0]) : zoneSets(METRICS[0], 'lowland')).filter(s => !s.dashed))

// ── CSV export (Phase 5c) ───────────────────────────────────────────────────
// Returns the files for this tab, or null when there is nothing to export.
// all = false: what the tab shows, for the chosen range. all = true (scope Everything): the full history,
// read separately so the page does not change. File name dates are the range, or for the full
// history the first and last dates with data. format: 'csv', 'xlsx', 'pdf', or a '-part' format for scope Everything.
async function buildExport(all = false, format = 'csv') {
  let list = rows.value, from = range.value.from, to = range.value.to
  if (all) {
    const full = useZonePeriodAverages()
    await full.load({})
    if (full.state.value !== 'ready') return null
    list = full.rows.value; from = null; to = null
  } else if (state.value !== 'ready') return null
  if (!list.length) return null
  const dates = list.map(r => r.date)           // newest first
  from = from ?? dates[dates.length - 1]
  to = to ?? dates[0]
  const unit = tempUnit.value
  const rangeLabel = all || range.value.preset === 'all' ? 'all dates with data' : null
  if (format === 'pdf' || format === 'pdf-part') {
    const args = {
      rows: list, thresholds: thresholds.value, toTemp: (v) => celsiusToDisplay(v, 2),
      meta: { systemId: systemId.value, from, to, unit, rangeLabel, name: exportName(systemId.value, from, to, 'averages_report', 'pdf') },
    }
    // 'pdf-part': the data for one section of the combined report (scope Everything), not a file.
    if (format === 'pdf-part') return { kind: 'sensors', args }
    const { sensorsPdf } = await import('@/utils/reportPdf')
    return [await sensorsPdf(args)]
  }
  const part = {
    kind: 'sensors', workbook: 'averages',
    tables: averagesTables(list, (v) => celsiusToDisplay(v, 2), unit),
    meta: {
      tab: 'Sensor Averages', systemId: systemId.value, from, to, tempUnit: unit,
      rangeLabel,
      extra: ['Rows: one per zone, date and period. Period "daily" is the sample-weighted mean of the periods that exist for that date (minimum of minimums, maximum of maximums).'],
    },
  }
  // 'csv-part' and 'xlsx-part': the tables for one section of the combined file (scope Everything), not a file.
  if (format === 'csv-part' || format === 'xlsx-part') return part
  return packFiles({ format, ...part })
}
defineExpose({ buildExport })

// The chart values are also in the table below: this link jumps to it.
function jumpToTable() {
  const el = document.getElementById('averages-table')
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el?.focus({ preventScroll: true })
}
</script>