<template>
  <!-- ── Viewer read-only state ───────────────────────────────────────────── -->
  <div v-if="readonly" class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm overflow-hidden">
    <div class="p-4 space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-[0.75rem] font-medium text-garden-dim">Relay Status</span>
        <span
          class="px-2.5 py-1 rounded-full text-[0.75rem] font-semibold border"
          :class="running
            ? 'bg-garden-good/15 text-garden-good border-garden-good/40'
            : 'bg-garden-base text-garden-dim border-garden-border'"
        >{{ running ? 'Running' : 'Off' }}</span>
      </div>
      <p class="text-[0.75rem] text-garden-dim leading-snug">
        {{ running
          ? 'The relay is currently active. Watering in progress.'
          : 'Relay is off. Awaiting next watering cycle.' }}
      </p>
    </div>
  </div>

  <!-- ── Admin full control ───────────────────────────────────────────────── -->
  <div
    v-else
    class="bg-garden-surface rounded-2xl border shadow-sm overflow-hidden flex flex-col transition-colors"
    :class="locked ? 'border-garden-danger ring-1 ring-garden-danger/40' : 'border-garden-border'"
  >
    <!-- Content stacks from the top and the action button sits at the bottom, so a card that a
         grid row stretches (misting) fills up neatly; where the card is not stretched it is
         only as tall as its content -->
    <div :class="[variant.pad, 'flex-1 flex flex-col']">
      <!-- Header (labels follow the Figma design per control type) -->
      <div class="flex items-center justify-between mb-3 gap-2">
        <!-- Irrigation zones (the zone name is needed here: both zones share one outside label) -->
        <div v-if="variant.kind === 'irrigation'" class="flex items-center gap-1.5 min-w-0">
          <span class="text-lg leading-none" aria-hidden="true">{{ variant.emoji }}</span>
          <h3 class="text-sm font-semibold text-garden-text truncate">{{ variant.heading }}</h3>
        </div>
        <!-- Fertilizer / misting: title inside the card, no icon -->
        <div v-else class="min-w-0">
          <h3 class="text-sm font-semibold text-garden-text">{{ variant.heading }}</h3>
        </div>

        <div class="flex items-center gap-2 flex-shrink-0 ml-auto">
          <button
            v-if="props.showThresholdSettings"
            class="w-8 h-8 rounded-lg flex items-center justify-center text-garden-dim hover:bg-garden-base hover:text-garden-primary transition-colors flex-shrink-0"
            :title="variant.gearTitle"
            @click="showSettings = true"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
        </div>
      </div>

        <!-- Fault detail and the only way to clear it -->
        <div v-if="faultLocked" class="rounded-xl border border-garden-danger/40 bg-garden-danger/5 px-3 py-2.5 space-y-2 mb-4">
          <p class="text-xs text-garden-text leading-snug">
            {{ faultSummary }}
            Check the pump, valve and sensor, then clear the fault.
          </p>
          <button
            v-if="!readonly && clearFaultPath"
            type="button"
            class="w-full py-2 rounded-lg border border-garden-danger text-garden-danger-ink text-xs font-bold hover:bg-garden-danger/10 transition-colors disabled:opacity-50"
            :disabled="clearing"
            @click="clearFault"
          >{{ clearing ? 'Sending…' : 'Clear fault' }}</button>
          <p v-if="clearRequested && !clearError" role="status" class="text-[0.75rem] text-garden-dim">Clear requested. Waiting for the unit to confirm.</p>
          <p v-if="clearError" role="alert" class="text-[0.75rem] text-garden-danger">{{ clearError }}</p>
        </div>

      <!-- ── FORCED ON body ─────────────────────────────────────────────── -->
      <div v-if="running" class="flex-1 flex flex-col gap-4">
        <div class="flex flex-col justify-center min-h-[4.25rem]">
            <div class="flex items-baseline justify-between gap-2 mb-2 text-garden-good-ink">
              <span class="text-sm font-bold">Pump running</span>
              <span class="text-2xl font-extrabold font-mono">{{ secondsLeft }} s left</span>
            </div>
            <div
              role="progressbar" aria-label="Run time left" aria-valuemin="0" :aria-valuemax="runSeconds"
              :aria-valuenow="secondsLeft" :aria-valuetext="`${secondsLeft} seconds left`"
              class="h-2 rounded-full bg-garden-border overflow-hidden"
            >
              <div class="h-full bg-garden-good" :style="{ width: `${barPercent}%` }" />
            </div>
        </div>

        <!-- Locked while running: turning OFF is never blocked -->
        <div
          v-if="locked"
          role="status"
          class="flex items-start gap-2 rounded-xl border-2 border-garden-danger bg-garden-danger/10 px-3 py-2 text-garden-danger-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0 mt-0.5" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          <p class="text-xs font-bold leading-snug">{{ lockLabel ? `${lockLabel}. Pump locked.` : faultLocked ? 'Fault: checks failed. Pump locked.' : tankFault ? 'Tank sensor not reading. Pump locked.' : 'Reservoir low. Pump locked.' }}</p>
        </div>

        <!-- Turn OFF button -->
        <button
          class="mt-auto w-full py-3 rounded-xl text-white font-extrabold text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          :class="variant.offBtn"
          @click="handleClick"
        >
          {{ variant.offLabel }}
        </button>
      </div>

      <!-- ── Idle body ───────────────────────────────────────────────────── -->
      <div v-else class="flex-1 flex flex-col gap-4">
        <p v-if="relayOn || notConfirmed" class="text-sm text-garden-text text-center leading-snug">
          {{ notConfirmed ? UNCONFIRMED_TEXT : TIME_UP_TEXT }}
        </p>
        <RunSecondsStepper ref="stepper" v-model="inputSeconds" :disabled="locked" />

        <!-- Locked: a clearly different, explained state instead of the ON button.
             aria-disabled (not disabled) keeps it focusable so the reason is reachable. -->
        <div v-if="locked" class="mt-auto">
          <button
            type="button"
            aria-disabled="true"
            :aria-describedby="!faultLocked && lockReason ? `lock-reason-${uid}` : undefined"
            class="w-full py-3 rounded-xl border-2 border-garden-danger bg-garden-danger/10 text-garden-danger-ink
                   font-extrabold text-sm flex items-center justify-center gap-2 cursor-not-allowed"
            @click.prevent
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            Locked · {{ lockLabel || (faultLocked ? 'Fault' : tankFault ? 'Tank sensor' : 'Reservoir low') }}
          </button>
          <p v-if="!faultLocked && lockReason" :id="`lock-reason-${uid}`" class="text-xs leading-snug text-garden-danger-ink mt-2">{{ lockReason }}</p>
        </div>

        <!-- Turn ON button -->
        <button
          v-else
          class="mt-auto w-full py-3 rounded-xl font-extrabold text-sm text-white transition-colors shadow-sm
                 disabled:opacity-40 disabled:cursor-not-allowed"
          :style="{ backgroundColor: accent }"
          :disabled="loading"
          @click="handleClick"
        >
          {{ loading ? 'Sending…' : variant.onLabel }}
        </button>
      </div>
    </div>

    <p role="status" class="sr-only">{{ announcement }}</p>

    <!-- Warning Modal -->
    <BaseModal
      :open="showWarningModal"
      title="⚠️ Unfavorable conditions"
      width-class="max-w-xs"
      :close-on-backdrop="false"
      border-class="border-garden-danger/40"
      @close="closeWarning"
    >
          <div class="p-5 space-y-3">
            <p class="text-sm text-garden-text">Current conditions may harm the plants:</p>
            <ul class="space-y-2">
              <li v-if="warningReasons.overWet" class="text-xs font-mono text-garden-danger">
                🌱 Soil moisture: {{ sensorValues.moisture }}% (at or above the {{ thresholds.smStop }}% stop point — overwatering risk)
              </li>
              <li v-if="warningReasons.notNeeded" class="text-xs font-mono text-garden-danger">
                💨 VPD: {{ sensorValues.vpd ?? '—' }} kPa (below the {{ thresholds.vpdGate }} kPa gate, moisture above the {{ thresholds.smNormal }}% normal-start point — conditions don't call for irrigation right now)
              </li>
            </ul>
          </div>
          <div class="flex gap-2.5 px-5 pb-5">
            <button class="flex-1 py-2.5 rounded-xl border border-garden-border bg-garden-surface text-garden-text font-medium text-sm hover:opacity-80 transition" @click="closeWarning">Cancel</button>
            <button class="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-semibold text-sm hover:bg-red-700 transition" @click="proceedOverride">Run anyway</button>
          </div>
    </BaseModal>

    <!-- Settings modal. Irrigation: a live moisture scale above three short fields,
         so the rule is shown once instead of repeated in every label.
         Misting: two conditions, either one starts misting. -->
    <ThresholdSettingsModal
      :open="showSettings"
      :title="settingsTitle"
      :saving="saving"
      :save-error="saveError"
      :accent="accent"
      @close="closeSettings"
      @restore="restoreDefaults"
      @save="saveThresholds"
    >
      <template v-if="thresholdCfg?.kind === 'irrigation'">
          <!-- The scale: decorative; the fields carry the same information as text -->
          <div aria-hidden="true">
            <div class="relative h-9">
              <div class="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-garden-border overflow-hidden">
                <div class="absolute inset-y-0 left-0 bg-garden-warn/50" :style="{ width: scalePos(editThresholds.smEmergency) }" />
                <div class="absolute inset-y-0 bg-garden-primary/35" :style="{ left: scalePos(editThresholds.smEmergency), width: scaleSpan(editThresholds.smEmergency, editThresholds.smNormal) }" />
              </div>
              <span v-if="scaleOk(editThresholds.smEmergency)" class="absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-garden-warn-ink border-2 border-garden-surface" :style="{ left: scalePos(editThresholds.smEmergency) }" />
              <span v-if="scaleOk(editThresholds.smNormal)" class="absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-garden-primary border-2 border-garden-surface" :style="{ left: scalePos(editThresholds.smNormal) }" />
              <span v-if="scaleOk(editThresholds.smStop)" class="absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 bg-garden-info-ink border-2 border-garden-surface" :style="{ left: scalePos(editThresholds.smStop) }" />
              <span v-if="currentMoisture !== null" class="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-garden-text" :style="{ left: scalePos(currentMoisture) }" />
            </div>
            <div class="flex justify-between text-xs text-garden-dim font-mono">
              <span>20%</span>
              <span v-if="currentMoisture !== null" class="text-garden-text">Now {{ currentMoisture }}%</span>
              <span>90%</span>
            </div>
          </div>


        <fieldset class="space-y-4">
          <legend class="text-sm font-semibold text-garden-text mb-2">Soil moisture</legend>
          <ThresholdField
            v-for="f in moistureFields" :key="f.key"
            :id="`${uid}-${f.key}`" v-model="editThresholds[f.key]"
            :label="f.label" unit="%" :min="MOISTURE_RANGE.min" :max="MOISTURE_RANGE.max" :hint="f.hint"
            :error="showError(f.key) ? fieldErrors[f.key] : ''"
            @blur="touched[f.key] = true"
          >
            <template #marker><span class="w-2.5 h-2.5 flex-shrink-0 bg-current" :class="[f.shape, f.ink]" aria-hidden="true" /></template>
          </ThresholdField>
        </fieldset>

        <fieldset class="space-y-1">
          <legend class="text-sm font-semibold text-garden-text mb-2">Air dryness</legend>
          <ThresholdField
            :id="`${uid}-vpdGate`" v-model="editThresholds.vpdGate"
            label="VPD gate" unit="kPa" :min="VPD_RANGE.min" :max="VPD_RANGE.max" step="0.1"
            hint="A normal start also needs VPD at or above this. It never stops a run."
            :error="showError('vpdGate') ? fieldErrors.vpdGate : ''"
            @blur="touched.vpdGate = true"
          />
        </fieldset>
      </template>

      <template v-else-if="thresholdCfg?.kind === 'misting'">
        <p class="text-sm text-garden-dim leading-snug">Misting starts when either condition is met.</p>
        <ThresholdField
          :id="`${uid}-tempOn`" v-model="tempOnDisplay"
          label="Temperature at or above" :unit="unitLabel" step="0.5"
          hint="Too hot: start misting."
          :error="showError('tempOn') ? fieldErrors.tempOn : ''"
          @blur="touched.tempOn = true"
        />
        <ThresholdField
          :id="`${uid}-humidityOn`" v-model="editThresholds.humidityOn"
          label="Humidity at or below" unit="%" :min="MIST_HUM_RANGE.min" :max="MIST_HUM_RANGE.max"
          hint="Too dry: start misting."
          :error="showError('humidityOn') ? fieldErrors.humidityOn : ''"
          @blur="touched.humidityOn = true"
        />
      </template>
    </ThresholdSettingsModal>
  </div>
</template>

<script setup>
import { reportLoadProblem } from '@/composables/useLoadProblem'
import { sysPath, watchSystem } from '@/composables/useSystemId'
import { ref, computed, watch, onUnmounted } from 'vue'
import BaseModal from '@/components/BaseModal.vue'
import RunSecondsStepper from '@/components/RunSecondsStepper.vue'
import ThresholdField from '@/components/ThresholdField.vue'
import ThresholdSettingsModal from '@/components/ThresholdSettingsModal.vue'
import { db }                                     from '@/firebase'
import { ref as dbRef, set, update, onValue, get, off, serverTimestamp } from 'firebase/database'
import { logActivity } from '@/composables/useActivityLog'
import { startServerTime, runRemainingMs } from '@/composables/useServerTime'
import { useTempUnit } from '@/composables/useTempUnit'
import { inRange, RUN_SECONDS_RANGE, MOISTURE_RANGE, VPD_RANGE, MIST_TEMP_RANGE, MIST_HUM_RANGE } from '@/utils/configRanges'

const { unitLabel, celsiusToDisplay, displayToCelsius } = useTempUnit()

const props = defineProps({
  currentMoisture:       { type: Number, default: null },
  currentTemperature:    { type: Number, default: null },
  currentHumidity:       { type: Number, default: null },
  currentVpd:            { type: Number, default: null },
  readonly:              { type: Boolean, default: false },
  controlPath:           { type: String, default: 'control/relay_lowland' },
  title:                 { type: String, default: 'Relay Override' },
  showThresholdSettings: { type: Boolean, default: true },
  pumpNumber:            { type: Number, default: 1 },
  // Reservoir interlock (decision log item 4): when true, Turn ON is replaced by a
  // locked state. Turning OFF is never blocked. Set by the page from useReservoirs.
  locked:                { type: Boolean, default: false },
  lockReason:            { type: String, default: '' },
  lockLabel:             { type: String, default: '' },  // short cause, when not the tank or this pump's fault
  tankFault:             { type: Boolean, default: false },
  // Zone fault from status/faults (useFaults) and the control node that clears it.
  fault:                 { type: Object, default: null },
  clearFaultPath:        { type: String, default: '' },
})

const uid = Math.random().toString(36).slice(2, 8)

// ── Zone fault (3 failed checks in a row). Cleared only from here. ─────────
const faultLocked = computed(() => props.fault?.locked === true)
const faultSummary = computed(() => {
  const f = props.fault
  if (!f) return ''
  const n = f.failures !== null ? `Locked after ${f.failures} failed checks in a row` : 'Locked after failed checks'
  return f.since ? `${n}, since ${new Date(f.since).toLocaleString()}.` : `${n}.`
})
const clearing = ref(false)
const clearRequested = ref(false)
const clearError = ref('')
watch(faultLocked, (v) => { if (!v) { clearRequested.value = false; clearError.value = '' } })

async function clearFault() {
  if (clearing.value || !props.clearFaultPath) return
  clearing.value = true
  clearError.value = ''
  try {
    await set(dbRef(db, sysPath(props.clearFaultPath)), true)
    clearRequested.value = true
    logActivity('Fault clear requested', '#94a3b8', 'fault', { category: logCategory.value, manual: true })
  } catch (err) {
    console.error('Clear fault failed:', err)
    clearError.value = 'Could not send the request. Check the connection and try again.'
  } finally {
    clearing.value = false
  }
}

// Which Activity Log category this control belongs to — read straight off
// controlPath, since that's the exact, already-known source of truth for
// what this control is, rather than re-guessing it from message text later.
const logCategory = computed(() => {
  if (props.controlPath === 'control/relay_mist') return 'misting'
  if (props.controlPath === 'control/relay_fert') return 'fertilization'
  return 'irrigation' // control/relay_lowland, control/relay_highland
})

// Per-control look and labels, following the Figma design:
//   Colors follow meaning, not the pump: ON button = green, running = green,
//   OFF button = neutral, red is kept for the override warning only.
// `title` (prop) is still what gets written to the Activity Log — these are
// display-only labels.
const IRRIGATION_LOOK = {
  kind: 'irrigation', pad: 'p-4', eyebrow: 'Irrigation Zone',
  gearTitle: 'Adjust zone thresholds',
  onLabel: 'Start pump', offLabel: 'Stop pump',
  offBtn: 'bg-slate-600 hover:bg-slate-700',
}
const VARIANTS = {
  1: { ...IRRIGATION_LOOK, accent: 'rgb(var(--garden-primary))', emoji: '🍅🍆', heading: 'Lowland Zone' },
  2: { ...IRRIGATION_LOOK, accent: 'rgb(var(--garden-primary))', emoji: '🫑',   heading: 'Highland Zone' },
  3: {
    kind: 'fert', pad: 'p-4', accent: 'rgb(var(--garden-primary))',
    heading: 'Fertilizer pump',
    onLabel: 'Start pump', offLabel: 'Stop pump',
    offBtn: 'bg-slate-600 hover:bg-slate-700',
  },
  4: {
    kind: 'mist', pad: 'p-4', accent: 'rgb(var(--garden-primary))',
    heading: 'Highland misting', gearTitle: 'Adjust misting thresholds',
    onLabel: 'Start misting', offLabel: 'Stop misting',
    offBtn: 'bg-slate-600 hover:bg-slate-700',
  },
}
const variant = computed(() => VARIANTS[props.pumpNumber] ?? VARIANTS[1])

const accent = computed(() => variant.value.accent)


// State
const relayOn          = ref(false)
const loading          = ref(false)
const inputSeconds     = ref(30)
const stepper          = ref(null)
const showWarningModal = ref(false)
const showSettings     = ref(false)
const warningReasons   = ref({ overWet: false, notNeeded: false })
const sensorValues     = ref({ moisture: null, temperature: null, humidity: null, vpd: null })

// Per-pump threshold config. Paths must match database.rules.json (legacy
// config/thresholds and config/thresholds_highland paths — not yet read by
// the firmware; see decision log flag F2/F6):
//   config/thresholds, config/thresholds_highland, config/misting (each with a
//   sibling *_updated change marker the ESP32 polls).
// Irrigation shape follows decision log items 1-2 and DOC-CAP §2.3/2.5: a
// per-zone soil-moisture (% field capacity) state machine (smNormal,
// smEmergency, smStop) gated by VPD (kPa) for a Normal start only. Defaults
// below match the §2.5 pin/threshold table and are PROVISIONAL — keep in
// sync with the firmware constants once it's updated to match (F2).
const LOWLAND_IRRIGATION_DEFAULTS  = { smNormal: 70, smEmergency: 60, smStop: 80, vpdGate: 0.6 }
const HIGHLAND_IRRIGATION_DEFAULTS = { smNormal: 75, smEmergency: 70, smStop: 80, vpdGate: 0.6 }
const THRESHOLD_CONFIG = {
  1: { path: 'config/thresholds',          kind: 'irrigation', defaults: LOWLAND_IRRIGATION_DEFAULTS },
  2: { path: 'config/thresholds_highland', kind: 'irrigation', defaults: HIGHLAND_IRRIGATION_DEFAULTS },
  4: { path: 'config/misting',             kind: 'misting',    defaults: { tempOn: 32, humidityOn: 70 } },
}
const thresholdCfg = THRESHOLD_CONFIG[props.pumpNumber] ?? null   // pump 3 (fertilizer) has none
const isIrrigation = thresholdCfg?.kind === 'irrigation'

const thresholds = ref({ ...(thresholdCfg?.defaults ?? {}) })
const editThresholds = ref({ ...thresholds.value })

// editThresholds.tempOn/tempOff always stay in Celsius (that's what's saved
// to Firebase and compared against by the ESP32). These give the inputs a
// view/edit surface in whichever unit the user picked, converting back to
// Celsius on write.
const tempOnDisplay = computed({
  get: () => celsiusToDisplay(editThresholds.value.tempOn),
  set: (value) => { editThresholds.value.tempOn = displayToCelsius(value) },
})
const tempOffDisplay = computed({
  get: () => celsiusToDisplay(editThresholds.value.tempOff),
  set: (value) => { editThresholds.value.tempOff = displayToCelsius(value) },
})

// ── Running state, all on the server clock ───────────────────────────────
// The unit times the run and writes the flag back to false. That write is the
// only confirmation the run ended, so the card waits for it.
const UNCONFIRMED_AFTER_MS = 15000
const TIME_UP_TEXT = 'Time is up. Waiting for the unit to confirm it stopped.'
const UNCONFIRMED_TEXT = 'The unit did not confirm. Check that it is powered and online.'

const runSeconds = ref(null)
const runAt      = ref(null)
const now        = ref(Date.now())
let onSince = 0            // used only if the flag is on with no run details
let ticker  = null

const leftMs = computed(() => {
  return runRemainingMs(runAt.value, runSeconds.value, now.value) ?? 0
})
const secondsLeft = computed(() => Math.min(runSeconds.value ?? 0, Math.ceil(Math.max(0, leftMs.value) / 1000)))
const barPercent  = computed(() => runSeconds.value ? Math.min(100, Math.max(0, leftMs.value / (runSeconds.value * 10))) : 0)
// On only while time is left; with no run details, until the confirmation window closes.
const running = computed(() => relayOn.value && (
  runRemainingMs(runAt.value, runSeconds.value, now.value) === null ? !unconfirmed.value : leftMs.value > 0))
const notConfirmed = ref(false)
const unconfirmed = computed(() => {
  const known = runRemainingMs(runAt.value, runSeconds.value, now.value)
  const overdue = known === null ? now.value - onSince : -known
  return overdue >= UNCONFIRMED_AFTER_MS
})

// One hidden status line: start, 10 s left, time up, not confirmed, stop. Never every second.
const announcement = ref('')
watch(() => relayOn.value && unconfirmed.value, (late) => {
  if (!late || props.readonly) return
  notConfirmed.value = true
  writeRelay(false)
})

watch([relayOn, leftMs, unconfirmed], ([on, left, late], [wasOn, wasLeft, wasLate]) => {
  if (!on) { if (wasOn) announcement.value = notConfirmed.value ? UNCONFIRMED_TEXT : 'Pump stopped.'; return }
  if (late && (!wasLate || !wasOn)) announcement.value = UNCONFIRMED_TEXT
  else if (left > 0 && (!wasOn || wasLeft <= 0)) announcement.value = 'Pump running.'
  else if (left > 0 && left <= 10000 && wasLeft > 10000) announcement.value = '10 seconds left.'
  else if (left <= 0 && wasLeft > 0) announcement.value = TIME_UP_TEXT
})

function setRunning(on) {
  if (on === relayOn.value) return
  now.value = Date.now()
  onSince = now.value
  relayOn.value = on
  clearInterval(ticker)
  if (on) ticker = setInterval(() => { now.value = Date.now() }, 200)
}

function updateSensorValues() {
  sensorValues.value = {
    moisture:    props.currentMoisture,
    temperature: props.currentTemperature,
    humidity:    props.currentHumidity,
    vpd:         props.currentVpd,
  }
}

// Mirrors the evaluateZone() decision from decision log items 1-2 / DOC-CAP
// §2.3: a Normal start needs moisture at or below smNormal AND VPD at or
// above vpdGate; Emergency moisture waters regardless of VPD. A manual
// override is flagged "unfavorable" here only to warn the user, not to
// block them — the dashboard never runs the actual state machine.
function checkUnfavorableConditions() {
  if (!isIrrigation) return false  // only irrigation pumps show unfavorable-condition warnings

  updateSensorValues()
  const { moisture, vpd } = sensorValues.value
  const { smNormal, smEmergency, smStop } = thresholds.value
  const overWet   = moisture !== null && moisture >= smStop
  const emergency = moisture !== null && moisture <= smEmergency
  const notNeeded = !emergency && moisture !== null && moisture > smNormal &&
                     (vpd === null || vpd < thresholds.value.vpdGate)
  warningReasons.value = { overWet, notNeeded }
  return overWet || notNeeded
}

const secondsPath = computed(() => `${props.controlPath}_seconds`)
const atPath      = computed(() => `${props.controlPath}_at`)

// Turning ON writes the flag, the run length and the server time in one update;
// the rules refuse an ON without all three. The unit times the run itself and
// writes the flag back to false. Turning OFF writes only the flag.
async function writeRelay(value, seconds = null) {
  try {
    await update(dbRef(db), value ? {
      [sysPath(props.controlPath)]: true,
      [sysPath(secondsPath.value)]: seconds,
      [sysPath(atPath.value)]:      serverTimestamp(),
    } : {
      [sysPath(props.controlPath)]: false,
    })
    return true
  } catch (err) {
    console.error('Relay write failed:', err)
    return false
  }
}

async function loadThresholds() {
  try {
    if (!thresholdCfg) return
    const snapshot = await get(dbRef(db, sysPath(thresholdCfg.path)))
    if (snapshot.exists()) {
      thresholds.value     = { ...thresholds.value, ...snapshot.val() }
      editThresholds.value = { ...thresholds.value }
    }
  } catch (err) {
    console.error(`Failed to load thresholds for pump ${props.pumpNumber}:`, err)
  }
}

// ── Settings form ───────────────────────────────────────────────────────
const saving    = ref(false)
const saveError = ref('')
const attempted = ref(false)
const touched   = ref({})

const settingsTitle = computed(() =>
  thresholdCfg?.kind === 'misting' ? 'Misting settings'
  : props.pumpNumber === 2 ? 'Highland irrigation settings'
  : 'Lowland irrigation settings')

// One entry per moisture field: the shape matches its marker on the scale,
// so the meaning never depends on colour alone.
const moistureFields = [
  { key: 'smEmergency', label: 'Emergency start', hint: 'Waters even if VPD is low.',     shape: 'rotate-45',    ink: 'text-garden-warn-ink' },
  { key: 'smNormal',    label: 'Normal start',    hint: 'Waters at or below this, if VPD is met.', shape: 'rounded-full', ink: 'text-garden-primary' },
  { key: 'smStop',      label: 'Stop',            hint: 'Automatic irrigation ends early at this level.',   shape: '',             ink: 'text-garden-info-ink' },
]

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

const fieldErrors = computed(() => {
  const t = editThresholds.value
  const e = {}
  if (isIrrigation) {
    for (const k of ['smEmergency', 'smNormal', 'smStop']) {
      if (!isNum(t[k])) e[k] = 'Enter a number.'
      else if (!inRange(t[k], MOISTURE_RANGE)) e[k] = `Use a value from ${MOISTURE_RANGE.min} to ${MOISTURE_RANGE.max}.`
    }
    if (!e.smEmergency && !e.smNormal && t.smEmergency > t.smNormal) e.smEmergency = 'Must be at or below the normal start.'
    if (!e.smStop && !e.smNormal && t.smStop <= t.smNormal) e.smStop = 'Must be above the normal start.'
    if (!isNum(t.vpdGate)) e.vpdGate = 'Enter a number.'
    else if (!inRange(t.vpdGate, VPD_RANGE)) e.vpdGate = `Use a value from ${VPD_RANGE.min} to ${VPD_RANGE.max} kPa.`
  } else if (thresholdCfg?.kind === 'misting') {
    if (!isNum(t.tempOn)) e.tempOn = 'Enter a number.'
    else if (!inRange(t.tempOn, MIST_TEMP_RANGE)) e.tempOn = `Use a value from ${celsiusToDisplay(MIST_TEMP_RANGE.min)} to ${celsiusToDisplay(MIST_TEMP_RANGE.max)} ${unitLabel.value}.`
    if (!isNum(t.humidityOn)) e.humidityOn = 'Enter a number.'
    else if (!inRange(t.humidityOn, MIST_HUM_RANGE)) e.humidityOn = `Use a value from ${MIST_HUM_RANGE.min} to ${MIST_HUM_RANGE.max}.`
  }
  return e
})
const showError = (k) => !!fieldErrors.value[k] && (attempted.value || touched.value[k])

// Scale helpers (percent of the 0–100 track)
const scaleOk   = (v) => isNum(v) && v >= 20 && v <= 90
const scaleAt   = (v) => Math.min(100, Math.max(0, (v - 20) / 70 * 100))
const scalePos  = (v) => (isNum(v) ? `${scaleAt(v)}%` : '0%')
const scaleSpan = (a, b) => (scaleOk(a) && scaleOk(b) && b > a ? `${scaleAt(b) - scaleAt(a)}%` : '0%')

function resetFormState() {
  attempted.value = false
  touched.value   = {}
  saveError.value = ''
}

async function saveThresholds() {
  if (!thresholdCfg || saving.value) return
  attempted.value = true
  saveError.value = ''
  const firstBad = Object.keys(fieldErrors.value)[0]
  if (firstBad) {
    document.getElementById(`${uid}-${firstBad}`)?.focus()
    return
  }
  try {
    saving.value = true
    // Save only the editable fields for this pump's kind
    const t = editThresholds.value
    const dataToSave = isIrrigation
      ? { smNormal: t.smNormal, smEmergency: t.smEmergency, smStop: t.smStop, vpdGate: t.vpdGate }
      : { tempOn: t.tempOn, humidityOn: t.humidityOn }
    await set(dbRef(db, sysPath(thresholdCfg.path)), dataToSave)
    await set(dbRef(db, sysPath(`${thresholdCfg.path}_updated`)), Math.floor(Date.now() / 1000))
    thresholds.value   = { ...editThresholds.value }
    showSettings.value = false
    resetFormState()
    // Values are logged in Celsius/kPa (the stored units) so entries read the
    // same whichever display unit was selected when they were written.
    const c = (v) => +Number(v).toFixed(1)
    const summary = isIrrigation
      ? `moisture normal ≤${c(t.smNormal)}%, emergency ≤${c(t.smEmergency)}%, stop ≥${c(t.smStop)}%, VPD gate ≥${c(t.vpdGate)} kPa`
      : `temp ≥ ${c(t.tempOn)}°C, humidity ≤ ${c(t.humidityOn)}%`
    logActivity(`${props.title} auto-mode thresholds updated: ${summary}`, '#94a3b8', 'threshold', { category: logCategory.value, manual: true })
  } catch (err) {
    console.error(`Failed to save thresholds for pump ${props.pumpNumber}:`, err)
    saveError.value = 'Could not save. Check your connection and try again.'
  } finally {
    saving.value = false
  }
}

// Fills the fields with the defaults; nothing is saved until "Save changes",
// and Cancel throws the change away, so no confirmation dialog is needed.
function restoreDefaults() {
  if (!thresholdCfg) return
  editThresholds.value = { ...thresholdCfg.defaults }
  attempted.value = false
  touched.value   = {}
  saveError.value = ''
}

async function turnOnRelay() {
  if (props.locked) return   // interlock: never start a pump on a low reservoir
  notConfirmed.value = false
  loading.value = true
  const secs    = inputSeconds.value
  const ok      = await writeRelay(true, secs)
  loading.value = false
  if (ok) {
    logActivity(`${props.title} manually turned ON for ${secs} s`, '#22c55e', 'relay', { category: logCategory.value, manual: true })
  }
}

function closeWarning() { showWarningModal.value = false }

// A warning dialog that was already open must not survive a lock.
watch(() => props.locked, (v) => { if (v) showWarningModal.value = false })

async function proceedOverride() {
  showWarningModal.value = false
  if (props.locked) return
  await turnOnRelay()
}

function closeSettings() {
  editThresholds.value = { ...thresholds.value }
  showSettings.value   = false
  resetFormState()
}

async function handleClick() {
  if (!running.value) {
    if (props.locked) return
    const secs = inputSeconds.value
    if (!Number.isInteger(secs) || !inRange(secs, RUN_SECONDS_RANGE)) {
      stepper.value?.focus()   // the field already shows the error
      return
    }
    if (props.showThresholdSettings && checkUnfavorableConditions()) {
      showWarningModal.value = true
      return
    }
    await turnOnRelay()
  } else {
    // Never disabled: an offline write does not resolve, and Turn off must stay usable.
    loading.value = false
    if (await writeRelay(false)) {
      logActivity(`${props.title} manually turned OFF`, '#94a3b8', 'relay', { category: logCategory.value, manual: true })
    }
  }
}

// Starts once the unit is known (see watchSystem); the relay stays off-looking until then.
startServerTime()

watchSystem(() => {
  if (props.showThresholdSettings) loadThresholds()

  const listen = (path, onData) => onValue(
    dbRef(db, sysPath(path)),
    (snapshot) => onData(snapshot.val()),
    reportLoadProblem,
  )
  const stops = [
    listen(secondsPath.value, (v) => { runSeconds.value = v }),
    listen(atPath.value,      (v) => { runAt.value = v }),
    listen(props.controlPath, (v) => setRunning(v === true)),
  ]
  return () => { stops.forEach((stop) => stop()); setRunning(false) }
})

onUnmounted(() => clearInterval(ticker))
</script>