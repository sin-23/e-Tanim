<template>
  <div class="p-4 lg:p-6 space-y-5 pb-12">
    <!-- ───────────────── ZONE STATUS ───────────────── -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-sm font-bold text-garden-text flex items-center gap-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
          Zone status
        </h2>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ZoneCard
          v-for="zone in zones"
          :key="zone.id"
          :zone="zone"
        />
      </div>
    </section>

    <!-- ───────────────── SYSTEM CONTROLS ───────────────── -->
    <section>
      <h2 class="text-sm font-bold text-garden-text mb-3 flex items-center gap-2">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
        </svg>
        System status
      </h2>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <router-link to="/irrigation" class="block rounded-2xl">
        <ControlStatusCard
          title="Irrigation"
          subtitle="Automatic soil moisture + VPD control"
          :status="irrigationStatus"
          :active="irrigationActive"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
          </svg>
        </ControlStatusCard>
        </router-link>

        <router-link to="/irrigation" class="block rounded-2xl">
        <ControlStatusCard
          title="Fertilization"
          subtitle="Shared line, all crops"
          :status="fertilizationStatus"
          :active="circuits.find(c => c.id === 3)?.relay ?? false"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </ControlStatusCard>
        </router-link>

        <router-link to="/irrigation" class="block rounded-2xl">
        <ControlStatusCard
          title="Misting"
          subtitle="Highland · Temperature / Humidity"
          :status="mistingStatus"
          :active="misting.manualOn.value"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>
          </svg>
        </ControlStatusCard>
        </router-link>
      </div>
    </section>

    <!-- ───────────────── RESERVOIR LEVELS ───────────────── -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-sm font-bold text-garden-text flex items-center gap-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
          </svg>
          Reservoir Levels
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ReservoirCard v-for="r in reservoirs" :key="r.id" :reservoir="r" compact />
      </div>
    </section>

    <!-- ───────────────── HARVEST MATURITY ───────────────── -->
    <!-- Real feature (AI detections from the Mini PC) — not in the design file, kept since it's live data, not mock. -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-sm font-bold text-garden-text flex items-center gap-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
          </svg>
          Harvest maturity
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <DetectionCard v-for="d in detections" :key="d.id" :detection="d" />
      </div>
    </section>

    <!-- ───────────────── ACTIVITY LOG & ALERTS ───────────────── -->
    <!-- Titles sit outside the cards (like every other section); the two columns stay side by side. -->
    <section>

      <!-- Activity Log: compact version of the Activity Log page -->
      <div class="flex flex-col">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-sm font-bold text-garden-text flex items-center gap-2">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--garden-primary))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </svg>
            Activity Log
          </h2>
        <router-link to="/activity-log" class="touch-44 ml-auto text-[0.75rem] font-semibold text-garden-primary hover:underline">View all</router-link>
        </div>

        <!-- The Activity Log page itself, in compact mode, inside a scrolling container -->
        <div class="flex-1 bg-garden-surface rounded-2xl border border-garden-border shadow-sm p-4 overflow-y-auto max-h-[28rem]">
          <ActivityLogView embedded />
        </div>
      </div>

      

    </section>

  </div>
</template>

<script setup>
import { reportLoadProblem } from '@/composables/useLoadProblem'
import { sysPath, watchSystem } from '@/composables/useSystemId'
import { computed, ref } from 'vue'
import { db } from '@/firebase'
import ActivityLogView from '@/views/ActivityLogView.vue'
import { useTempUnit } from '@/composables/useTempUnit'
import { useReservoirs } from '@/composables/useReservoirs'
import ReservoirCard from '@/components/ReservoirCard.vue'
import { useDetections } from '@/composables/useDetections'
import DetectionCard from '@/components/DetectionCard.vue'
import { useSensorData } from '@/composables/useSensorData'
import { useFaults } from '@/composables/useFaults'
import { useMisting } from '@/composables/useMisting'
import ControlStatusCard from '@/components/ControlStatusCard.vue'
import ZoneCard from '@/components/ZoneCard.vue'
import { formatDateTime } from '@/utils/formatTime'

const { unitLabel, celsiusToDisplay } = useTempUnit()
const { reservoirs, lowReservoirs } = useReservoirs()
const { zones } = useSensorData()
const { detections, totalRipe } = useDetections()
const misting = useMisting()
// The Dashboard shows every notification. Dismissing (X) is done in the navbar bell only.

// ── VPD / moisture status bands — ported from the design file's
// getVPDStatus()/getMoistureStatus() so the labels and thresholds match. ────
function vpdStatus(vpd) {
  if (vpd < 0.4)  return { label: 'Low',     color: 'rgb(var(--garden-warn))' }
  if (vpd <= 1.2) return { label: 'Optimal', color: 'rgb(var(--garden-good))' }
  if (vpd <= 2.0) return { label: 'High',    color: 'rgb(var(--garden-warn))' }
  return { label: 'Stress', color: 'rgb(var(--garden-danger))' }
}

// ── Live relay state (read-only summary — feeds the System status cards;
// actual logging happens at the point of action — see RelayControl.vue,
// and FertScheduleCard.vue). ─────────────────────────────
const RELAY_CIRCUITS = [
  { id: 1, path: 'control/relay_lowland' },
  { id: 2, path: 'control/relay_highland' },
  { id: 3, path: 'control/relay_fert' },
  { id: 4, path: 'control/relay_mist' },
]
const relayState = ref({})

// Starts once the unit is known; restarts if it changes (see watchSystem).
watchSystem(() => {
  relayState.value = {}
  let cancelled = false
  const unsubs = []
  import('firebase/database').then(({ ref: dbRef, onValue, off }) => {
    if (cancelled) return
    RELAY_CIRCUITS.forEach(({ id, path }) => {
      const r = dbRef(db, sysPath(path))
      const cb = onValue(
        r,
        (snapshot) => { relayState.value = { ...relayState.value, [id]: snapshot.val() === true } },
        reportLoadProblem,
      )
      unsubs.push(() => off(r, 'value', cb))
    })
  })
  return () => { cancelled = true; unsubs.forEach(fn => fn()) }
})

const circuits = computed(() =>
  RELAY_CIRCUITS.map(c => ({ ...c, relay: relayState.value[c.id] === true }))
)

const waterLow = computed(() => lowReservoirs.value.some(r => r.id === 'water'))
const fertilizerLow = computed(() => lowReservoirs.value.some(r => r.id === 'fertilizer'))

const irrigationActive = computed(() => (circuits.value.find(c => c.id === 1)?.relay || circuits.value.find(c => c.id === 2)?.relay) ?? false)
const { faults } = useFaults()
const zoneFaults = computed(() => [faults.value.lowland, faults.value.highland].filter(f => f?.locked).length)

const irrigationStatus = computed(() => {
  if (waterLow.value || zoneFaults.value === 2) return 'Locked'
  if (zoneFaults.value === 1) return 'Zone locked'
  return irrigationActive.value ? 'Running' : 'Automatic'
})

const fertilizationStatus = computed(() => {
  if (fertilizerLow.value || zoneFaults.value) return 'Locked'
  return circuits.value.find(c => c.id === 3)?.relay ? 'Running' : 'Automatic'
})

const mistingStatus = computed(() => {
  if (waterLow.value || faults.value.misting?.locked) return 'Locked'
  if (misting.manualOn.value) return 'Running'
  return misting.autoConditionsMet.value ? 'Trigger reached' : 'Automatic'
})

</script>