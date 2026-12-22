<template>
  <div class="p-4 lg:p-6 space-y-5 pb-12">
    <div class="flex flex-wrap items-center gap-3">
      <SegmentedToggle v-model="tab" :options="tabs" aria-label="Reports sections" />

      <!-- One Export control for the whole page: choose what, then the format. -->
      <div ref="menuRoot" class="ml-auto relative">
        <button
          ref="menuButton" type="button"
          class="touch-44 whitespace-nowrap inline-flex items-center justify-center gap-2 min-w-[8.5rem] px-4 py-2 rounded-xl border text-xs font-bold transition-colors"
          :class="BUTTON_LOOK[status]"
          aria-haspopup="true" :aria-expanded="menuOpen" aria-controls="export-menu"
          :aria-busy="status === 'busy'" :aria-disabled="status === 'busy'"
          @click="onButton"
        >
          <!-- One icon per state; the text always says the same thing, so color is never the only signal. -->
          <svg v-if="status === 'busy'" class="w-4 h-4 animate-spin" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M10 2.5a7.5 7.5 0 1 0 7.5 7.5" /></svg>
          <svg v-else-if="status === 'done'" class="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 10.5 4 4 8-9" /></svg>
          <svg v-else-if="status === 'problem'" class="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3 18 17H2L10 3Zm0 5.5v3.5m0 2.5v.01" /></svg>
          <svg v-else class="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 15v1.5A1.5 1.5 0 0 0 5.5 18h9a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>
          <span>{{ buttonLabel }}</span>
          <svg v-if="status !== 'busy'" class="w-3 h-3 transition-transform" :class="menuOpen ? 'rotate-180' : ''" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>
        </button>

        <div
          v-if="menuOpen" id="export-menu" role="group" aria-label="Export options"
          class="absolute right-0 top-full mt-2 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-garden-border bg-garden-surface shadow-card p-4 space-y-4"
        >
          <p v-if="menuDetail" role="alert" class="rounded-xl bg-garden-tint-warn p-3 text-[0.75rem] font-semibold text-garden-warn-ink">{{ menuDetail }}</p>
          <fieldset>
            <legend class="text-[0.75rem] font-bold uppercase tracking-wider text-garden-dim mb-2">What to export</legend>
            <label class="flex items-start gap-2.5 p-2 rounded-xl cursor-pointer hover:bg-garden-base" :class="scope === 'tab' ? 'bg-garden-base' : ''">
              <input v-model="scope" type="radio" name="export-scope" value="tab" class="mt-0.5 accent-garden-primary" />
              <span>
                <span class="block text-xs font-bold text-garden-text">This tab: {{ tab === 'sensors' ? 'Sensor Averages' : 'Detections' }}</span>
                <span class="block text-[0.75rem] text-garden-dim">The date range you chose</span>
              </span>
            </label>
            <label class="flex items-start gap-2.5 p-2 rounded-xl cursor-pointer hover:bg-garden-base" :class="scope === 'all' ? 'bg-garden-base' : ''">
              <input v-model="scope" type="radio" name="export-scope" value="all" class="mt-0.5 accent-garden-primary" />
              <span>
                <span class="block text-xs font-bold text-garden-text">Everything</span>
                <span class="block text-[0.75rem] text-garden-dim">Both tabs, all dates, in one file (ignores the date ranges)</span>
              </span>
            </label>
          </fieldset>

          <div>
            <div class="text-[0.75rem] font-bold uppercase tracking-wider text-garden-dim mb-2">Download as</div>
            <div class="space-y-1.5">
              <button
                v-for="f in FORMATS" :key="f.id" type="button"
                class="w-full text-left px-3 py-2 rounded-xl border border-garden-border hover:border-garden-primary hover:bg-garden-base transition-colors"
                @click="runExport(f.id)"
              >
                <span class="block text-xs font-bold text-garden-text">{{ f.label }}</span>
                <span class="block text-[0.75rem] text-garden-dim">{{ f.hint }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <p v-if="status === 'problem'" class="w-full text-right text-[0.75rem] font-semibold text-garden-warn">{{ lastDetail }}</p>
    </div>
    <!-- Read out by screen readers; the visible status is inside the Export button. -->
    <p class="sr-only" role="status" aria-live="polite">{{ liveMsg }}</p>

    <section v-show="tab === 'sensors'">
      <ReportsSensorAverages ref="sensorsRef" />
    </section>

    <!-- Mounted the first time the tab opens, and only with a unit: the fruit listeners need a systemId -->
    <section v-show="tab === 'detections'">
      <ReportsDetections v-if="visitedDetections && systemId" ref="detectionsRef" />
      <div v-else-if="visitedDetections" role="status" class="rounded-2xl border border-garden-border bg-garden-surface p-10 text-center text-sm font-bold text-garden-text">
        Not joined to a unit yet.
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SegmentedToggle from '@/components/SegmentedToggle.vue'
import ReportsSensorAverages from '@/components/ReportsSensorAverages.vue'
import ReportsDetections from '@/components/ReportsDetections.vue'
import { systemId } from '@/composables/useSystemId'
import { downloadFile, exportName } from '@/utils/reportCsv'
import { packCombined } from '@/utils/reportExport'

const tabs = [
  { id: 'sensors',    label: 'Sensor Averages' },
  { id: 'detections', label: 'Detections' },
]
const tab = ref('sensors')
const visitedDetections = ref(false)
watch(tab, (t) => { if (t === 'detections') visitedDetections.value = true })

// ── Export ──────────────────────────────────────────────────────────────────
// One menu for the page. Scope "This tab" exports the active tab for the date range it shows;
// scope "Everything" ignores the ranges and exports the full history of both tabs. Every export is ONE
// file in every format (PDF since 22 Nov 2026; CSV and Excel since 29 Nov 2026), so there is never a
// second automatic download for a browser to block. The Detections tab is mounted on demand so its records can load.
const FORMATS = [
  { id: 'csv',  label: 'CSV',   hint: 'One file, for spreadsheets and code' },
  { id: 'xlsx', label: 'Excel', hint: 'One workbook, a sheet for each table' },
  { id: 'pdf',  label: 'PDF',   hint: 'A plain-language report with charts' },
]
const sensorsRef = ref(null)
const detectionsRef = ref(null)
const menuRoot = ref(null)
const menuButton = ref(null)
const menuOpen = ref(false)
const scope = ref('tab')

// The Export button shows the state itself: idle, busy, done or problem.
const status = ref('idle')
const problemLabel = ref('')   // short reason shown in the button
const menuDetail = ref('')     // the full sentence, shown as an alert when the menu opens
const lastDetail = ref('')
const liveMsg = ref('')
let doneTimer = null

const BUTTON_LOOK = {
  idle:    'bg-garden-primary hover:bg-garden-primary-hover border-transparent text-white',
  busy:    'bg-garden-primary border-transparent text-white opacity-70 cursor-wait',
  done:    'bg-garden-tint-good border-garden-good/40 text-garden-good-ink',
  problem: 'bg-garden-tint-warn border-garden-warn/40 text-garden-warn-ink',
}
const buttonLabel = computed(() => ({
  idle: 'Export', busy: 'Preparing…', done: 'Downloaded', problem: problemLabel.value,
}[status.value]))

function onButton() {
  if (status.value === 'busy') return          // aria-disabled: the button stays focusable, the click does nothing
  if (status.value === 'problem') menuDetail.value = lastDetail.value
  if (status.value !== 'idle') { status.value = 'idle'; clearTimeout(doneTimer) }   // the next click clears done and problem
  menuOpen.value = !menuOpen.value
}
watch(menuOpen, (open) => { if (!open) menuDetail.value = '' })

const onPointer = (e) => { if (menuOpen.value && menuRoot.value && !menuRoot.value.contains(e.target)) menuOpen.value = false }
const onKey = (e) => { if (e.key === 'Escape' && menuOpen.value) { menuOpen.value = false; menuButton.value?.focus() } }
onMounted(() => { document.addEventListener('mousedown', onPointer); document.addEventListener('keydown', onKey) })
onBeforeUnmount(() => { document.removeEventListener('mousedown', onPointer); document.removeEventListener('keydown', onKey); clearTimeout(doneTimer) })

async function collect(format) {
  if (scope.value === 'tab') {
    const target = tab.value === 'sensors' ? sensorsRef.value : detectionsRef.value
    const files = await target?.buildExport(false, format)
    return { files: files || [], miss: files ? [] : [tab.value === 'sensors' ? 'Sensor Averages' : 'Detections'] }
  }
  visitedDetections.value = true
  await nextTick()
  // Each tab hands over the data for its section ('-part'); the two are put into ONE file.
  const pdf = format === 'pdf'
  const part = `${format}-part`
  const miss = [], parts = []
  const a = await sensorsRef.value?.buildExport(true, part)
  if (a) parts.push(a); else miss.push('Sensor Averages')
  // Wait up to 10 seconds for the fruit records to load (they start loading when the tab mounts).
  let d = null
  for (let i = 0; i < 40 && !d && systemId.value; i++) {
    d = await detectionsRef.value?.buildExport(true, part) ?? null
    if (!d) await new Promise(r => setTimeout(r, 250))
  }
  if (d) parts.push(d); else miss.push('Detections')
  if (!parts.length) return { files: [], miss }
  if (!pdf) return { files: await packCombined({ format, parts }), miss }
  const { combinedPdf } = await import('@/utils/reportPdf')
  const metas = parts.map(p => p.args.meta)
  const from = metas.map(m => m.from).sort()[0], to = metas.map(m => m.to).sort().at(-1)
  const name = parts.length === 2 ? exportName(systemId.value, from, to, 'everything_report', 'pdf') : metas[0].name
  return { files: [await combinedPdf({ parts, name })], miss }
}

function problem(label, detail) {
  status.value = 'problem'; problemLabel.value = label; lastDetail.value = detail; liveMsg.value = detail
}

async function runExport(format) {
  if (status.value === 'busy') return
  menuOpen.value = false; menuDetail.value = ''
  menuButton.value?.focus()                    // the menu is closing: keep the keyboard focus on the button
  clearTimeout(doneTimer)
  status.value = 'busy'; liveMsg.value = 'Preparing the export.'
  try {
    const { files, miss } = await collect(format)
    if (files.length) downloadFile(files[0])
    if (miss.length) {
      const what = miss.join(' and ')
      problem(miss.length === 2 ? 'No data: both tabs' : `No data: ${miss[0]}`,
        `Nothing to export from ${what} yet. Check the date range, or wait for the data to load.`
        + (files.length ? ` The file holds the other tab only (${files[0].name}).` : ''))
    } else {
      status.value = 'done'; liveMsg.value = `Downloaded ${files[0].name}`
      doneTimer = setTimeout(() => { if (status.value === 'done') status.value = 'idle' }, 10000)
    }
  } catch (e) {
    console.error('Export failed:', e)
    problem('Export failed', 'The export failed. Try again, or use a different format.')
  }
  await nextTick(); menuButton.value?.focus()
}
</script>