<template>
  <div class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm overflow-hidden">
    <div class="p-4 space-y-3">
      <!-- Header -->
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-sm font-semibold text-garden-text truncate">Fertilizer Schedule</div>
        </div>
        <span
          v-if="scheduleActive !== null"
          class="flex items-center gap-1.5 text-[0.75rem] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full flex-shrink-0"
          :class="scheduleActive ? 'bg-garden-good/15 text-garden-good' : 'bg-garden-base text-garden-dim'"
        >
          <span class="w-1.5 h-1.5 rounded-full" :class="scheduleActive ? 'bg-garden-good animate-pulse' : 'bg-garden-dim'" />
          {{ scheduleActive ? 'Running' : 'Off' }}
        </span>
      </div>

      <!-- Start time and run length -->
      <div>
        <div v-if="scheduleLoaded" class="grid grid-cols-2 gap-2">
          <div>
            <label :for="`${uid}-start`" class="block text-[0.75rem] font-bold tracking-widest uppercase text-garden-dim mb-1.5">Start time</label>
            <input
              :id="`${uid}-start`" v-model="startTime" type="time" :disabled="readonly"
              class="w-full min-w-0 px-2.5 py-2 rounded-xl border border-garden-border font-mono text-sm text-garden-text
                     bg-garden-void focus:outline-none focus:border-garden-primary focus:ring-2 focus:ring-garden-primary/20 transition
                     disabled:opacity-60"
            />
          </div>
          <div>
            <label :for="`${uid}-dur`" class="block text-[0.75rem] font-bold tracking-widest uppercase text-garden-dim mb-1.5">Run for (seconds)</label>
            <input
              :id="`${uid}-dur`" v-model.number="durationSec" type="number" inputmode="numeric" step="1"
              :min="FERT_SECONDS_RANGE.min" :max="FERT_SECONDS_RANGE.max" :disabled="readonly"
              :aria-invalid="durationError ? 'true' : 'false'" :aria-describedby="durationError ? `${uid}-dur-err` : undefined"
              class="w-full min-w-0 px-2.5 py-2 rounded-xl border font-mono text-sm text-garden-text
                     bg-garden-void focus:outline-none focus:ring-2 transition disabled:opacity-60"
              :class="durationError ? 'border-garden-danger focus:ring-garden-danger/30' : 'border-garden-border focus:border-garden-primary focus:ring-garden-primary/30'"
              @blur="durationTouched = true"
            />
          </div>
        </div>
        <div v-else class="grid grid-cols-2 gap-2">
          <div class="h-[2.25rem] mt-5 rounded-xl border border-garden-border bg-garden-void animate-pulse" />
          <div class="h-[2.25rem] mt-5 rounded-xl border border-garden-border bg-garden-void animate-pulse" />
        </div>
        <p v-if="scheduleLoaded && durationError" :id="`${uid}-dur-err`" role="alert" class="text-[0.75rem] text-garden-danger mt-1.5">{{ durationError }}</p>
        <p v-else-if="scheduleLoaded && legacyWindow" class="text-[0.75rem] text-garden-dim mt-1.5">Saved schedule: {{ legacyWindow }}. Save to switch to a timed run.</p>
        <p v-else-if="scheduleLoaded && summary" class="text-[0.75rem] text-garden-dim mt-1.5">{{ summary }}</p>
      </div>

      <!-- Days (alarm-style toggle) -->
      <div>
        <div class="text-[0.75rem] font-bold tracking-widest uppercase text-garden-dim mb-1.5">Repeat On</div>
        <div v-if="scheduleLoaded" class="flex flex-wrap gap-1.5">
          <button
            v-for="d in dayList" :key="d.key"
            type="button"
            :disabled="readonly"
            class="w-8 h-8 rounded-full text-xs font-semibold border transition flex-shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
            :class="days[d.key]
              ? 'bg-garden-primary text-white border-garden-primary'
              : 'bg-garden-surface text-garden-dim border-garden-border hover:bg-garden-base'"
            @click="days[d.key] = !days[d.key]"
          >{{ d.label }}</button>
        </div>
        <div v-else class="flex flex-wrap gap-1.5">
          <div v-for="i in 7" :key="i" class="w-8 h-8 rounded-full border border-garden-border bg-garden-void animate-pulse" />
        </div>
        <span v-if="daysError" class="block text-[0.75rem] text-garden-danger mt-1.5">{{ daysError }}</span>
      </div>

      <p v-if="saveError" role="alert" class="text-[0.75rem] text-garden-danger">{{ saveError }}</p>

      <button
        v-if="!readonly"
        class="w-full py-2.5 rounded-xl bg-garden-primary text-white font-semibold text-sm
               hover:opacity-90 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        :disabled="scheduleSaving || !scheduleLoaded"
        @click="saveSchedule"
      >{{ scheduleSaving ? 'Saving…' : 'Save Schedule' }}</button>

      <p v-else class="text-[0.75rem] text-garden-dim text-center leading-snug">
        Read-only view. Editing is disabled.
      </p>
    </div>
  </div>
</template>

<script setup>
import { sysPath, watchSystem, NO_UNIT_MESSAGE } from '@/composables/useSystemId'
import { ref, reactive, computed } from 'vue'
import { db }                                     from '@/firebase'
import { ref as dbRef, set, onValue, off }        from 'firebase/database'
import { logActivity }                            from '@/composables/useActivityLog'
import { inRange, FERT_SECONDS_RANGE }           from '@/utils/configRanges'

const uid = `fert-${Math.random().toString(36).slice(2, 8)}`

const props = defineProps({
  readonly: { type: Boolean, default: false },
  // Optional: shows the Active Now / Inactive badge in the header when provided.
  scheduleActive: { type: Boolean, default: null },
})

const dayList = [
  { key: 'sun', label: 'S' },
  { key: 'mon', label: 'M' },
  { key: 'tue', label: 'T' },
  { key: 'wed', label: 'W' },
  { key: 'thu', label: 'T' },
  { key: 'fri', label: 'F' },
  { key: 'sat', label: 'S' },
]

const startTime = ref('06:00')
const durationSec = ref(20)
const durationTouched = ref(false)
const legacyWindow = ref('')   // set while the stored schedule still has an end time
const days = reactive({ sun: false, mon: true, tue: false, wed: true, thu: false, fri: true, sat: false })
const scheduleLoaded = ref(false)
const scheduleSaving = ref(false)
const daysError       = ref('')
const saveError       = ref('')

const pad = (n) => n.toString().padStart(2, '0')

const durationError = computed(() => {
  const v = durationSec.value
  if (!(durationTouched.value || attempted.value)) return ''
  if (typeof v !== 'number' || !Number.isInteger(v)) return 'Enter a whole number of seconds.'
  if (!inRange(v, FERT_SECONDS_RANGE)) return `Use a value from ${FERT_SECONDS_RANGE.min} to ${FERT_SECONDS_RANGE.max} seconds.`
  return ''
})
const attempted = ref(false)

const summary = computed(() => {
  const picked = dayList.map(d => d.key).filter(k => days[k])
  if (!picked.length || !startTime.value || !inRange(durationSec.value, FERT_SECONDS_RANGE)) return ''
  const names = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' }
  return `Runs ${durationSec.value} s at ${startTime.value} on ${picked.map(k => names[k]).join(', ')}`
})

// Starts once the unit is known (see watchSystem). Without a unit the card stays
// in its loading look and Save is disabled, and the error line says why.
watchSystem(() => {
  scheduleLoaded.value = false
  saveError.value = ''
  const r = dbRef(db, sysPath('config/fert_schedule'))
  const cb = onValue(r, (snapshot) => {
    const v = snapshot.val()
    if (v) {
      startTime.value = `${pad(v.startHour ?? 6)}:${pad(v.startMinute ?? 0)}`
      if (typeof v.durationSec === 'number') { durationSec.value = v.durationSec; legacyWindow.value = '' }
      else if (v.endHour !== undefined) legacyWindow.value = `${startTime.value} to ${pad(v.endHour)}:${pad(v.endMinute ?? 0)}`
      if (v.days) Object.assign(days, v.days)
    }
    scheduleLoaded.value = true
  }, () => { saveError.value = 'Could not read the schedule. Check the connection.' })
  return () => off(r, 'value', cb)
}, () => { saveError.value = NO_UNIT_MESSAGE })

async function saveSchedule() {
  daysError.value = ''
  saveError.value = ''
  attempted.value = true
  if (durationError.value) return
  if (!Object.values(days).some(Boolean)) {
    daysError.value = 'Select at least one day.'
    return
  }

  scheduleSaving.value = true
  try {
    const [startHour, startMinute] = startTime.value.split(':').map(Number)

    await set(dbRef(db, sysPath('config/fert_schedule')), {
      startHour, startMinute, durationSec: durationSec.value,
      days: { ...days },
    })
    await set(dbRef(db, sysPath('config/fert_schedule_updated')), Math.floor(Date.now() / 1000))
    legacyWindow.value = ''
    const dayNames = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' }
    const dayList  = Object.keys(dayNames).filter(k => days[k]).map(k => dayNames[k]).join(', ')
    logActivity(
      `Fertilizer schedule updated: ${durationSec.value} s at ${startTime.value} on ${dayList}`,
      '#94a3b8', 'schedule', { category: 'fertilization', manual: true }
    )
  } catch (err) {
    console.error('Failed to save fertilizer schedule:', err)
    saveError.value = 'The schedule could not be saved. Check the connection and try again.'
  } finally {
    scheduleSaving.value = false
  }
}
</script>