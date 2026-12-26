<template>
  <article
    class="bg-garden-surface rounded-2xl border shadow-sm overflow-hidden transition-colors duration-200"
    :class="compact && r.low ? 'border-garden-danger/40 bg-garden-danger/10' : 'border-garden-border'"
  >
    <!-- Compact (Dashboard): label + percentage + thin bar, as in the Figma dashboard -->
    <div v-if="compact" class="p-4">
      <div class="flex items-center justify-between gap-2 mb-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-lg">{{ r.emoji }}</span>
          <div class="min-w-0">
            <div class="text-xs font-semibold text-garden-text truncate">{{ r.label }}</div>
            <div class="text-[0.75rem] text-garden-dim">{{ r.subtitle }}</div>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <StatusBadge :tone="badgeTone(r)">{{ badgeText(r) }}</StatusBadge>
          <span
            class="text-xl font-extrabold font-mono"
            :style="{ color: r.levelPct !== null ? gaugeColor(r) : undefined }"
            :class="r.levelPct === null ? 'text-garden-dim' : ''"
          >{{ r.levelPct !== null ? `${r.levelPct}%` : '—' }}</span>
        </div>
      </div>

      <div v-if="r.loading" class="h-2 rounded-full bg-garden-base animate-pulse" />
      <div v-else class="relative h-2 bg-garden-base rounded-full overflow-hidden" role="progressbar"
           :aria-valuenow="r.levelPct ?? 0" aria-valuemin="0" aria-valuemax="100" :aria-label="`${r.label} level`">
        <div
          class="h-full rounded-full transition-all duration-700"
          :style="{ width: `${r.levelPct ?? 0}%`, backgroundColor: r.levelPct === null ? 'rgb(var(--garden-muted))' : gaugeColor(r) }"
        />
        <div class="absolute top-0 bottom-0 w-px bg-garden-text/30" :style="{ left: `${r.lowPct}%` }" />
      </div>

      <p v-if="r.error" class="mt-2 text-[0.75rem] text-garden-dim">{{ r.error }}</p>
      <p v-else-if="r.sensorFault" class="mt-2 text-[0.75rem] font-semibold" :style="{ color: COLORS.danger }">
        Sensor not reading.
      </p>
      <p v-else-if="r.low" class="mt-2 text-[0.75rem] font-semibold" :style="{ color: COLORS.danger }">
        Low level. Refill soon.
      </p>
    </div>

    <div v-else class="p-5">
      <div class="flex items-center justify-between mb-5 gap-2">
        <!-- Low-level alert setting: a visibly clickable control (border, label, gear),
             same gear icon and modal layout as the irrigation threshold settings -->
        <button
          type="button"
          class="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-garden-border bg-garden-base text-garden-text
                 hover:border-garden-primary hover:text-garden-primary transition-colors min-w-0"
          aria-haspopup="dialog"
          :aria-label="`Adjust ${r.label} low-level alert, currently at or below ${r.lowPct}%`"
          @click="openSettings"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0" aria-hidden="true">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
          <span class="text-[0.75rem] font-semibold truncate">Low-level alert ≤ {{ r.lowPct }}%</span>
        </button>
        <StatusBadge v-if="!r.low && !r.sensorFault" class="flex-shrink-0 ml-auto" :tone="badgeTone(r)">{{ badgeText(r) }}</StatusBadge>
      </div>

      <!-- Loading skeleton -->
      <div v-if="r.loading" class="w-44 h-44 mx-auto rounded-full bg-garden-base animate-pulse" />

      <template v-else>
        <!-- Gauge -->
        <div class="relative w-44 h-44 mx-auto">
          <svg viewBox="0 0 160 160" class="w-full h-full">
            <circle cx="80" cy="80" r="70" fill="none" stroke="rgb(var(--garden-border))" stroke-width="14" />
            <circle
              v-if="r.levelPct !== null"
              cx="80" cy="80" r="70" fill="none"
              :stroke="gaugeColor(r)"
              stroke-width="14"
              stroke-linecap="round"
              :stroke-dasharray="`${circ * (r.levelPct / 100)} ${circ - circ * (r.levelPct / 100)}`"
              style="transform: rotate(-90deg); transform-origin: center"
            />
            <text x="80" y="76" text-anchor="middle" font-size="28" font-weight="800" class="fill-garden-text" font-family="DM Mono, monospace">
              {{ r.levelPct !== null ? r.levelPct : '—' }}
            </text>
            <text v-if="r.levelPct !== null" x="80" y="96" text-anchor="middle" font-size="14" font-weight="600" class="fill-garden-dim" font-family="Nunito, sans-serif">%</text>
          </svg>
          <!-- Inside the ring, under the % sign: the number shown is the last good one -->
          <div v-if="badRead" class="absolute inset-x-0 top-[7rem] flex justify-center">
            <StatusBadge tone="danger" size="sm">⚠ Bad read</StatusBadge>
          </div>
        </div>

        <!-- Linear bar with low-threshold marker -->
        <div class="mt-4 space-y-1.5">
          <div class="relative h-4 bg-garden-base rounded-full overflow-hidden" role="progressbar"
               :aria-valuenow="r.levelPct ?? 0" aria-valuemin="0" aria-valuemax="100" :aria-label="`${r.label} level`">
            <div
              class="h-full rounded-full transition-all duration-700"
              :style="{ width: `${r.levelPct ?? 0}%`, backgroundColor: r.levelPct === null ? 'rgb(var(--garden-muted))' : gaugeColor(r) }"
            />
            <div class="absolute top-0 bottom-0 w-px bg-garden-text/30" :style="{ left: `${r.lowPct}%` }" />
          </div>
        </div>
        <div class="mt-3 min-h-[3.25rem] flex items-center justify-between gap-2 text-[0.75rem] pt-3 border-t border-garden-border">
          <p class="text-[0.75rem]" :style="r.low ? { color: COLORS.danger, fontWeight: 600 } : {}" :class="!r.low ? 'text-garden-dim' : ''">
            <template v-if="r.error">{{ r.error }}</template>
            <template v-else-if="r.low && !badRead">Low level. Refill soon.</template>
          </p>
          <!-- During a bad read, updatedAt is the time of the last good read (ESP32),
               except when there has been none since it started (no level). -->
          <span v-if="badRead" class="ml-auto text-right font-semibold text-garden-text">
            <template v-if="r.levelPct !== null">Last good read: {{ r.levelPct }}% at {{ lastUpdated(r) }}</template>
            <template v-else>No good read yet</template>
          </span>
          <span v-else class="ml-auto text-garden-dim">Last update {{ lastUpdated(r) }}</span>
        </div>
      </template>
    </div>
    <!-- Low-level alert settings: same shell and field as the irrigation settings -->
    <ThresholdSettingsModal
      :open="showSettings"
      :title="`${r.id === 'water' ? 'Water' : 'Fertilizer'} reservoir alert`"
      :saving="saving"
      :save-error="saveError"
      @close="closeSettings"
      @restore="resetToDefault"
      @save="save"
    >
      <ThresholdScale
        :min="0" :max="100" :now="r.levelPct"
        :handles="[{ key: 'low', value: editPct, label: 'Low-level alert', class: 'rotate-45 bg-garden-danger-ink', lo: RESERVOIR_LOW_MIN, hi: RESERVOIR_LOW_MAX }]"
        @change="(key, value) => (editPct = value)"
      >
        <template #fill="{ pos }">
          <div class="absolute inset-y-0 left-0 bg-garden-danger/40" :style="{ width: pos(editPct) }" />
        </template>
      </ThresholdScale>

      <ThresholdField
        :id="`low-pct-${r.id}`" v-model="editPct"
        label="Low when level is at or below" unit="%"
        :min="RESERVOIR_LOW_MIN" :max="RESERVOIR_LOW_MAX" step="1"
        :hint="`At or below this you get a low notification and ${lockText} until the tank is refilled.`"
        :error="showError ? fieldError : ''"
        @blur="touched = true"
        @enter="save"
      />
    </ThresholdSettingsModal>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue'
import ThresholdField from '@/components/ThresholdField.vue'
import ThresholdSettingsModal from '@/components/ThresholdSettingsModal.vue'
import ThresholdScale from '@/components/ThresholdScale.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { formatDateTime } from '@/utils/formatTime'
import { RESERVOIR_LOW_PCT, RESERVOIR_LOW_MIN, RESERVOIR_LOW_MAX } from '@/composables/useReservoirs'

const props = defineProps({
  reservoir: { type: Object, required: true },
  // Smaller card used on the Dashboard; the Reservoir page uses the full gauge.
  compact: { type: Boolean, default: false },
})
// Emitted with { id, pct, done, fail }; the Reservoir page does the actual save.
const emit = defineEmits(['save-threshold'])
const r = computed(() => props.reservoir)
const badRead = computed(() => !r.value.error && !!r.value.sensorFault)

// ── Low-level alert settings ──
const showSettings = ref(false)
const editPct = ref(RESERVOIR_LOW_PCT)
const saving = ref(false)
const saveError = ref('')
const touched = ref(false)
const attempted = ref(false)

// Whole number in range; the field shows this error after blur or the first Save.
const fieldError = computed(() => {
  const n = editPct.value
  if (typeof n !== 'number' || !Number.isFinite(n)) return 'Enter a number.'
  if (!Number.isInteger(n) || n < RESERVOIR_LOW_MIN || n > RESERVOIR_LOW_MAX) {
    return `Use a whole number from ${RESERVOIR_LOW_MIN} to ${RESERVOIR_LOW_MAX}.`
  }
  return ''
})
const showError = computed(() => !!fieldError.value && (attempted.value || touched.value))

function openSettings() {
  editPct.value = r.value.lowPct ?? RESERVOIR_LOW_PCT
  saveError.value = ''
  touched.value = false
  attempted.value = false
  showSettings.value = true
}
function closeSettings() { showSettings.value = false }
// Fills the field only; nothing is saved until Save, and Cancel discards it.
function resetToDefault() {
  editPct.value = RESERVOIR_LOW_PCT
  touched.value = false
  attempted.value = false
  saveError.value = ''
}

function save() {
  if (saving.value) return
  attempted.value = true
  saveError.value = ''
  if (fieldError.value) {
    document.getElementById(`low-pct-${r.value.id}`)?.focus()
    return
  }
  saving.value = true
  emit('save-threshold', {
    id: r.value.id,
    pct: editPct.value,
    done: () => { saving.value = false; showSettings.value = false },
    fail: (err) => { saving.value = false; saveError.value = err?.message || 'Could not save. Check your connection.' },
  })
}

// Which pumps the interlock stops for this tank (decision log item 4).
const lockText = computed(() =>
  r.value.id === 'water' ? 'the irrigation and misting pumps lock' : 'the fertilizer pump locks'
)

const circ = 2 * Math.PI * 70

// Same status tokens as the sensor readings (--garden-good / --garden-danger),
// so the reservoir green is exactly the reading green in light and dark mode.
const COLORS = {
  good: 'rgb(var(--garden-good))',
  danger: 'rgb(var(--garden-danger))',
}

// Level colors carry meaning: sufficient = green (good), low = red (danger).
function gaugeColor(r) {
  return r.low ? COLORS.danger : COLORS.good
}

function badgeText(r) {
  if (r.loading) return 'Syncing'
  if (!r.error && r.sensorFault) return 'Not reading'
  if (r.error || r.levelPct === null) return 'No data'
  if (r.low) return 'Low'
  return 'OK'
}

function badgeTone(r) {
  if (!r.loading && !r.error && r.sensorFault) return 'danger'
  if (r.loading || r.error || r.levelPct === null) return 'neutral'
  return r.low ? 'danger' : 'good'
}

function lastUpdated(r) {
  return r.updatedAt ? formatDateTime(r.updatedAt) : '—'
}
</script>