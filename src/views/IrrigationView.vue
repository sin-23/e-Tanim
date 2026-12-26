<template>
  <div class="p-4 lg:p-6 space-y-5 pb-12">
    <!-- Tab bar, matching the Figma design -->
    <div class="flex gap-1 bg-garden-base rounded-2xl p-1">
      <button
        v-for="t in TABS"
        :key="t.id"
        class="touch-44 flex-1 min-w-0 flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-4 rounded-xl text-sm font-semibold transition-all duration-150"
        :class="tab === t.id
          ? 'bg-garden-surface text-garden-text shadow-sm'
          : 'text-garden-dim hover:text-garden-text'"
        @click="tab = t.id"
      >
        <span :class="tab === t.id ? 'text-garden-primary' : ''" v-html="t.icon" />
        {{ t.label }}
        <template v-if="tabLocked[t.id]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-danger))" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          <span class="sr-only">(locked, reservoir)</span>
        </template>
      </button>
    </div>

    <!-- Reservoir lock banner: one banner for whichever tab is open (water locks
         irrigation and misting, fertilizer locks only fertilization; decision log item 4) -->
    <div
      v-if="tabLockBanner"
      role="status"
      class="flex items-start gap-3 p-4 rounded-2xl border-2 border-garden-danger bg-garden-danger/10"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-danger))" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0 mt-0.5" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
      <div>
        <div class="text-sm font-extrabold text-garden-danger-ink">{{ tabLockBanner.title }}</div>
        <p class="text-xs font-semibold text-garden-danger-ink mt-0.5">
          {{ tabLockBanner.text }}
          <router-link to="/reservoir" class="underline underline-offset-2 hover:opacity-80">View reservoir levels</router-link>
        </p>
      </div>
    </div>

    <!-- ───────────────── IRRIGATION ───────────────── -->
    <div v-if="tab === 'irrigation'" class="space-y-5">
      <!-- Zone Status -->
      <div>
        <h2 class="text-sm font-bold text-garden-text mb-3 flex items-center gap-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          Zone status
        </h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ZoneCard
            v-for="zone in zones"
            :key="zone.id"
            :zone="zone"
            :pump-on="zone.id === 'lowland' ? lowlandPumpOn : highlandPumpOn"
            :locked="waterLow || faults[zone.id]?.locked === true"
          />
        </div>
      </div>

      <!-- Pump Override Controls -->
      <div>
        <h2 class="text-sm font-bold text-garden-text mb-3 flex items-center gap-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
          Pump override controls
        </h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <RelayControl
            :current-moisture="lowland?.sensors.moisture ?? null"
            :current-temperature="lowland?.sensors.temperature ?? null"
            :current-humidity="lowland?.sensors.humidity ?? null"
            :current-vpd="lowland?.vpd ?? null"
            :readonly="false"
            controlPath="control/relay_lowland"
            :locked="waterLow || !!faults.lowland?.locked"
            :lock-reason="WATER_LOCK_TEXT"
            :tank-fault="waterFault"
            :fault="faults.lowland"
            clear-fault-path="control/clear_fault_lowland"
            title="Lowland Irrigation (Tomato, Eggplant)"
            :show-threshold-settings="true"
            :pump-number="1"
          />
          <RelayControl
            :current-moisture="highland?.sensors.moisture ?? null"
            :current-temperature="highland?.sensors.temperature ?? null"
            :current-humidity="highland?.sensors.humidity ?? null"
            :current-vpd="highland?.vpd ?? null"
            :readonly="false"
            controlPath="control/relay_highland"
            :locked="waterLow || !!faults.highland?.locked"
            :lock-reason="WATER_LOCK_TEXT"
            :tank-fault="waterFault"
            :fault="faults.highland"
            clear-fault-path="control/clear_fault_highland"
            title="Highland Irrigation (Bell Pepper)"
            :show-threshold-settings="true"
            :pump-number="2"
          />
        </div>
      </div>

      <!-- Per-Circuit Sensor Detail -->
      <details>
        <summary class="touch-44 cursor-pointer text-sm font-bold text-garden-text mb-3">Lowland by crop</summary>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="crop in perCropRows"
            :key="crop.nodeId"
            class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm overflow-hidden"
          >
            <div class="p-4">
              <div class="flex items-center gap-2 mb-3">
                <span class="text-lg">{{ crop.emoji }}</span>
                <div>
                  <div class="font-bold text-sm text-garden-text">{{ crop.label }}</div>
                  <div class="text-[0.75rem] text-garden-dim capitalize">{{ crop.climate }} Zone</div>
                </div>
              </div>

              <div v-if="crop.loading" class="grid grid-cols-2 gap-2">
                <div v-for="i in 4" :key="i" class="h-12 rounded-xl bg-garden-border animate-pulse" />
              </div>
              <p v-else-if="crop.error" class="text-xs text-garden-dim">{{ crop.error }}</p>
              <div v-else class="grid grid-cols-2 gap-2">
                <div
                  v-for="row in crop.rows"
                  :key="row.label"
                  class="p-2.5 rounded-xl bg-garden-base text-center"
                >
                  <div class="text-[0.75rem] font-bold text-garden-dim mb-1">
                    {{ row.label }}
                  </div>
                  <div class="text-base font-mono" :style="{ color: row.color }">
                    {{ row.value }}
                  </div>
                  <div v-if="row.flag" class="text-[0.75rem] font-semibold text-garden-warn-ink">{{ row.flag }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </details>
    </div>

    <!-- ───────────────── FERTILIZATION ───────────────── -->
    <div v-else-if="tab === 'fertilization'" class="space-y-4">
      <!-- Titles sit inside the cards (no outside labels, no icons) -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <FertScheduleCard :readonly="false" :schedule-active="fertScheduleActive || fertPumpOn" />

        <RelayControl
          :readonly="false"
          controlPath="control/relay_fert"
          :locked="fertLow || irrigationFault"
          :lock-reason="fertLow ? FERT_LOCK_TEXT : FERT_FAULT_TEXT"
          :tank-fault="fertSensorFault"
            :lock-label="!fertLow && irrigationFault ? 'Irrigation fault' : ''"
          title="Fertilization"
          :show-threshold-settings="false"
          :pump-number="3"
        />
      </div>
    </div>

    <!-- ───────────────── MISTING ───────────────── -->
    <div v-else class="space-y-4">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- Highland sensor detail, read from the same useMisting() composable
             MistingStatusCard already uses. Title sits inside the card, no icon. -->
        <div class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm p-4 flex flex-col">
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-semibold text-garden-text">Highland sensor</h3>
            <span
              class="flex items-center gap-1.5 text-[0.75rem] font-extrabold px-2.5 py-1 rounded-full flex-shrink-0"
              :class="mistingLocked ? 'bg-garden-danger/10 text-garden-danger-ink' : !mistingRunning ? 'bg-garden-base text-garden-dim' : misting.manualOn.value ? 'bg-garden-good/15 text-garden-good' : 'bg-garden-warn/15 text-garden-warn-ink'"
            >
              <span class="w-1.5 h-1.5 rounded-full" :class="mistingLocked ? 'bg-garden-danger' : !mistingRunning ? 'bg-garden-dim' : misting.manualOn.value ? 'bg-garden-good animate-pulse' : 'bg-garden-warn'" />
              {{ mistingLocked ? 'Locked' : mistingRunning ? (misting.manualOn.value ? 'Running' : 'Trigger reached') : 'Off' }}
            </span>
          </div>

          <div v-if="misting.loading.value" class="grid grid-cols-2 gap-3">
            <div class="h-24 rounded-2xl bg-garden-border animate-pulse" />
            <div class="h-24 rounded-2xl bg-garden-border animate-pulse" />
          </div>

          <div v-else class="grid grid-cols-2 gap-3 flex-1">
            <div class="p-4 rounded-2xl bg-garden-base border border-garden-border text-center flex flex-col justify-center">
              <div class="text-[0.75rem] font-bold text-garden-dim mb-1">Temperature</div>
              <div class="text-2xl font-mono" :style="{ color: statusColor(misting.sensors.value?.temperature ?? null, 'highland', 'temperature') }">
                {{ tempDisplay !== null ? `${tempDisplay}${unitLabel}` : '—' }}
              </div>
              <div class="flex items-center justify-center gap-1.5 mt-2">
                <span class="text-[0.75rem] font-medium text-garden-dim">
                  Misting starts at or above {{ celsiusToDisplay(misting.config.value.tempOn) }}{{ unitLabel }}
                </span>
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-garden-base border border-garden-border text-center flex flex-col justify-center">
              <div class="text-[0.75rem] font-bold text-garden-dim mb-1">Humidity</div>
              <div class="text-2xl font-mono" :style="{ color: statusColor(misting.sensors.value?.humidity ?? null, 'highland', 'humidity') }">
                {{ humidityDisplay ?? '—' }}
              </div>
              <div class="flex items-center justify-center gap-1.5 mt-2">
                <span class="text-[0.75rem] font-medium text-garden-dim">
                  Misting starts at or below {{ misting.config.value.humidityOn }} %
                </span>
              </div>
            </div>
          </div>

          <p v-if="misting.sensorErr.value" class="text-[0.75rem] text-garden-dim mt-3">{{ misting.sensorErr.value }}</p>
        </div>
        <!-- Thresholds + manual override: RelayControl (pump 4) already handles
             both the config/misting threshold modal and the manual relay/countdown UI -->
        <RelayControl
          :readonly="false"
          controlPath="control/relay_mist"
          :locked="waterLow || !!faults.misting?.locked"
          :lock-reason="WATER_LOCK_TEXT"
          :tank-fault="waterFault"
          :fault="faults.misting"
          clear-fault-path="control/clear_fault_mist"
          class="lg:max-h-[24rem]"
          title="Highland Misting"
          :show-threshold-settings="true"
          :pump-number="4"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { reportLoadProblem } from '@/composables/useLoadProblem'
import { sysPath, watchSystem } from '@/composables/useSystemId'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import ZoneCard from '@/components/ZoneCard.vue'
import RelayControl from '@/components/RelayControl.vue'
import { useFaults } from '@/composables/useFaults'
import FertScheduleCard from '@/components/FertScheduleCard.vue'
import { useSensorData, CROPS, ZONE_META, getSensorStatus, computeVpd } from '@/composables/useSensorData'
import { useMisting } from '@/composables/useMisting'
import { useReservoirs } from '@/composables/useReservoirs'
import { db } from '@/firebase'
import { useTempUnit } from '@/composables/useTempUnit'

const { unitLabel, celsiusToDisplay } = useTempUnit()

const TABS = [
  { id: 'irrigation', label: 'Irrigation', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>' },
  { id: 'fertilization', label: 'Fertilization', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
  { id: 'misting', label: 'Misting', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/></svg>' },
]
const tab = ref('irrigation')

// ── Irrigation tab ───────────────────────────────────────────────────────
const { zones } = useSensorData()
const lowland  = computed(() => zones.value.find(z => z.id === 'lowland'))
const highland = computed(() => zones.value.find(z => z.id === 'highland'))

const { lowReservoirs } = useReservoirs()
const { faults } = useFaults()
const irrigationFault = computed(() => !!(faults.value.lowland?.locked || faults.value.highland?.locked))
const waterLow = computed(() => lowReservoirs.value.some(r => r.id === 'water'))
const fertLow  = computed(() => lowReservoirs.value.some(r => r.id === 'fertilizer'))

// Interlock wording (decision log item 4): low water stops irrigation and misting;
// low fertilizer stops only the fertilizer pump. The two reservoirs are independent.
const waterFault = computed(() => lowReservoirs.value.some(r => r.id === 'water' && r.sensorFault))
const fertSensorFault = computed(() => lowReservoirs.value.some(r => r.id === 'fertilizer' && r.sensorFault))
const WATER_LOCK_TEXT = computed(() => waterFault.value
  ? 'Water reservoir sensor is not reading. Check the sensor to unlock.'
  : 'Water reservoir is at or below its low-level threshold. Refill it to unlock.')
const FERT_FAULT_TEXT = 'An irrigation zone is locked after failed checks. Clear that fault to unlock.'
const FERT_LOCK_TEXT = computed(() => fertSensorFault.value
  ? 'Fertilizer reservoir sensor is not reading. Check the sensor to unlock.'
  : 'Fertilizer reservoir is at or below its low-level threshold. Refill it to unlock.')
const tabLocked = computed(() => ({ irrigation: waterLow.value, fertilization: fertLow.value, misting: waterLow.value }))
const tabLockBanner = computed(() => {
  if (!tabLocked.value[tab.value]) return null
  return tab.value === 'fertilization'
    ? { title: 'Fertilizer Reservoir Locked', text: `The fertilizer pump is locked and automatic fertilization is suspended until the ${fertSensorFault.value ? 'sensor reads again' : 'reservoir is refilled'}.` }
    : { title: 'Water Reservoir Locked', text: tab.value === 'misting'
        ? `The misting pump is locked and automatic misting is suspended until the ${waterFault.value ? 'sensor reads again' : 'reservoir is refilled'}.`
        : `The irrigation pumps are locked and automatic irrigation is suspended until the ${waterFault.value ? 'sensor reads again' : 'reservoir is refilled'}.` }
})

// Per-crop rows (design's "Per-Circuit Sensor Detail"): built from the same
// per-crop sensor data useSensorData() already gathers into zone.crops, plus
// the existing computeVpd() helper applied per crop instead of per zone.
// Reading colors carry meaning: inside the healthy band = green (good),
// outside it = orange (warning), no data = neutral.
const STATUS_COLOR = {
  ok:      'rgb(var(--garden-good))',
  low:     'rgb(var(--garden-warn))',
  high:    'rgb(var(--garden-warn))',
  unknown: 'rgb(var(--garden-dim))',
}
function statusColor(value, climate, key) {
  const band = ZONE_META.find(z => z.id === climate)?.thresholds[key]
  return band ? STATUS_COLOR[getSensorStatus(value, band)].replace('--garden-warn)', '--garden-warn-ink)') : 'rgb(var(--garden-text))'
}
function rangeFlag(value, climate, key) {
  const band = ZONE_META.find(z => z.id === climate)?.thresholds[key]
  const s = band && value !== null ? getSensorStatus(value, band) : ''
  return s === 'low' ? 'Low' : s === 'high' ? 'High' : ''
}

const perCropRows = computed(() => {
  const allCrops = [...(lowland.value?.crops ?? []), ...(highland.value?.crops ?? [])]
  return CROPS.filter(meta => meta.climate === 'lowland').map(meta => {
    const c = allCrops.find(x => x.nodeId === meta.nodeId)
    if (!c || c.loading) {
      return { ...meta, loading: true }
    }
    if (c.error) {
      return { ...meta, loading: false, error: c.error }
    }
    const vpd = computeVpd(c.sensors.temperature, c.sensors.humidity)
    const z = meta.climate
    return {
      ...meta,
      loading: false,
      rows: [
        { label: 'Soil Moisture', value: c.sensors.moisture !== null ? `${c.sensors.moisture} %` : '—', color: statusColor(c.sensors.moisture, z, 'moisture'), flag: rangeFlag(c.sensors.moisture, z, 'moisture') },
        { label: 'VPD', value: vpd !== null ? `${vpd} kPa` : '—', color: statusColor(vpd, z, 'vpd'), flag: rangeFlag(vpd, z, 'vpd') },
        { label: 'Temperature', value: c.sensors.temperature !== null ? `${celsiusToDisplay(c.sensors.temperature)} ${unitLabel.value}` : '—', color: statusColor(c.sensors.temperature, z, 'temperature'), flag: rangeFlag(c.sensors.temperature, z, 'temperature') },
        { label: 'Humidity', value: c.sensors.humidity !== null ? `${c.sensors.humidity} %` : '—', color: statusColor(c.sensors.humidity, z, 'humidity'), flag: rangeFlag(c.sensors.humidity, z, 'humidity') },
      ],
    }
  })
})

// ── Fertilization tab ────────────────────────────────────────────────────
// Same derived-state pattern already used by ZoneCard's irrigationState:
// a client-side read of already-loaded data (config/fert_schedule, plus the
// live control/relay_fert flag), not a new Firebase path.
const fertPumpOn = ref(false)
const lowlandPumpOn = ref(false)
const highlandPumpOn = ref(false)
const fertSchedule = ref(null)
let scheduleTick = null

watchSystem(() => {
  fertPumpOn.value = false
  lowlandPumpOn.value = false
  highlandPumpOn.value = false
  fertSchedule.value = null
  let cancelled = false
  const unsubs = []
  import('firebase/database').then(({ ref: dbRef, onValue, off }) => {
    if (cancelled) return
    const watchPath = (path, handler) => {
      const r = dbRef(db, sysPath(path))
      const cb = onValue(r, handler, reportLoadProblem)
      unsubs.push(() => off(r, 'value', cb))
    }
    watchPath('control/relay_fert',     (s) => { fertPumpOn.value = s.val() === true })
    watchPath('control/relay_lowland',  (s) => { lowlandPumpOn.value = s.val() === true })
    watchPath('control/relay_highland', (s) => { highlandPumpOn.value = s.val() === true })
    watchPath('config/fert_schedule',   (s) => { fertSchedule.value = s.val() })
  })
  return () => { cancelled = true; unsubs.forEach(fn => fn()) }
})

onMounted(() => {
  scheduleTick = setInterval(() => { nowTick.value = Date.now() }, 5000)
})
onBeforeUnmount(() => {
  if (scheduleTick) clearInterval(scheduleTick)
})

const nowTick = ref(Date.now())
const fertScheduleActive = computed(() => {
  const sch = fertSchedule.value
  if (!sch) return false
  void nowTick.value
  const now = new Date()
  const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const today = dayKeys[now.getDay()]
  if (!sch.days?.[today]) return false
  const mins = now.getHours() * 60 + now.getMinutes()
  const start = (sch.startHour ?? 0) * 60 + (sch.startMinute ?? 0)
  if (typeof sch.durationSec === 'number') {
    // Timed run: from the start time for durationSec seconds.
    const secs = mins * 60 + now.getSeconds()
    return secs >= start * 60 && secs < start * 60 + sch.durationSec
  }
  // Older saved schedule with an end time, until a new one is saved.
  const end = (sch.endHour ?? 0) * 60 + (sch.endMinute ?? 0)
  return start <= end ? (mins >= start && mins < end) : (mins >= start || mins < end)
})

// ── Misting tab ──────────────────────────────────────────────────────────
const misting = useMisting()
const mistingLocked = computed(() => faults.value.misting?.locked === true)
const mistingRunning = computed(() =>
  !waterLow.value && !mistingLocked.value && (misting.manualOn.value || misting.autoConditionsMet.value)
)
// Show the last known reading even when stale (same as the zone cards);
// staleness only pauses the auto-trigger estimate and shows a warning below.
const tempDisplay = computed(() => {
  const t = misting.sensors.value?.temperature
  return typeof t === 'number' ? celsiusToDisplay(t) : null
})
const humidityDisplay = computed(() => {
  const h = misting.sensors.value?.humidity
  return typeof h === 'number' ? `${h} %` : null
})
const sensorAgeText = computed(() => {
  const u = misting.sensors.value?.updatedAt
  if (!u) return null
  const sec = Math.round((Date.now() - u) / 1000)
  if (sec < 0) return 'timestamp is in the future (check ESP32 clock)'
  if (sec < 90) return `${sec}s ago`
  if (sec < 5400) return `${Math.round(sec / 60)} min ago`
  return `${(sec / 3600).toFixed(1)} h ago`
})
</script>