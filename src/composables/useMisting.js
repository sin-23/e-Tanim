// src/composables/useMisting.js
//
// Read-only status for the highland misting circuit.
//   control/relay_mist (+ _seconds, _at)  manual override flag written by the dashboard
//   config/misting                  { tempOn (C), humidityOn (%) } user thresholds
//   sensors/highland                 highland (bell pepper) DHT22 reading
//
// The paper's schema has no node where the ESP32 reports the *actual* misting
// relay state, so "manual" is a confirmed command flag, while "triggered" is the
// dashboard's estimate of what the ESP32 auto rule will do. Per the decision log
// (item 3, RESOLVED) and DOC-CAP-FINAL 2.3's pseudocode, the auto trigger fires
// when highland temperature is at or above tempOn OR humidity is at or below
// humidityOn (an earlier Group5 flowchart wording used AND with high humidity;
// that wording is superseded).
import { reportLoadProblem } from '@/composables/useLoadProblem'
import { sysPath, watchSystem, NO_UNIT_MESSAGE } from '@/composables/useSystemId'
import { ref, computed, onUnmounted } from 'vue'
import { db } from '@/firebase'
import { validateSensorPayload } from '@/security/validator'
import { runRemainingMs, startServerTime } from '@/composables/useServerTime'
import { inRange, MIST_TEMP_RANGE, MIST_HUM_RANGE } from '@/utils/configRanges'

// PROVISIONAL. Keep in sync with RelayControl.vue (pump 4) and the firmware.
export const MISTING_DEFAULTS = { tempOn: 32, humidityOn: 70 }

// DHT22 uploads every 10 s; no reading for 60 s means the highland node is down.
export const SENSOR_STALE_MS = 60 * 1000


export function useMisting() {
  startServerTime()
  const flagOn     = ref(false)
  const runSeconds = ref(null)   // control/relay_mist_seconds
  const runAt      = ref(null)   // control/relay_mist_at (server time, ms)
  const config     = ref({ ...MISTING_DEFAULTS })
  const configFrom = ref('default')            // 'default' | 'database'
  const sensors    = ref(null)                 // { temperature, humidity, updatedAt } | null
  const sensorErr  = ref(null)
  const loading    = ref(true)
  const now        = ref(Date.now())

  const tick = setInterval(() => { now.value = Date.now() }, 1000)

  watchSystem(() => {
    loading.value = true
    sensorErr.value = null
    let cancelled = false
    const unsubs = []
    import('firebase/database').then(({ ref: dbRef, onValue, off }) => {
      if (cancelled) return
      const watch = (path, handler) => {
        const r = dbRef(db, sysPath(path))
        const cb = onValue(r, handler, (err) => { loading.value = false; reportLoadProblem(err) })
        unsubs.push(() => off(r, 'value', cb))
      }

      watch('control/relay_mist', (s) => { flagOn.value = s.val() === true; loading.value = false })
      watch('control/relay_mist_seconds', (s) => { runSeconds.value = typeof s.val() === 'number' ? s.val() : null })
      watch('control/relay_mist_at',      (s) => { runAt.value = typeof s.val() === 'number' ? s.val() : null })

      watch('config/misting', (s) => {
        const raw = s.val()
        if (raw && inRange(raw.tempOn, MIST_TEMP_RANGE) && inRange(raw.humidityOn, MIST_HUM_RANGE)) {
          config.value = { tempOn: raw.tempOn, humidityOn: raw.humidityOn }
          configFrom.value = 'database'
        } else {
          config.value = { ...MISTING_DEFAULTS }
          configFrom.value = 'default'
        }
      })

      watch('sensors/highland', (s) => {
        const res = validateSensorPayload(s.val(), 'highland')
        if (res.ok) { sensors.value = res.data; sensorErr.value = null }
        else        { sensors.value = null;     sensorErr.value = res.error }
      })
    })
    return () => { cancelled = true; unsubs.forEach(fn => fn()) }
  }, () => { loading.value = false; sensors.value = null; sensorErr.value = NO_UNIT_MESSAGE })

  onUnmounted(() => clearInterval(tick))

  const sensorStale = computed(() =>
    !sensors.value || sensors.value.updatedAt === null ||
    now.value - sensors.value.updatedAt > SENSOR_STALE_MS
  )

  const tempMet = computed(() =>
    !sensorStale.value && typeof sensors.value.temperature === 'number' &&
    sensors.value.temperature >= config.value.tempOn
  )
  const humidityMet = computed(() =>
    !sensorStale.value && typeof sensors.value.humidity === 'number' &&
    sensors.value.humidity <= config.value.humidityOn
  )

  // Off once the run time is up, even before the unit confirms.
  const manualOn = computed(() => flagOn.value &&
    (runRemainingMs(runAt.value, runSeconds.value, now.value) ?? 1) > 0)

  // Seconds left on a timed manual run (null when untimed).
  const manualRemainingS = computed(() =>
    manualOn.value && runRemainingMs(runAt.value, runSeconds.value, now.value) !== null
      ? Math.max(0, Math.ceil(runRemainingMs(runAt.value, runSeconds.value, now.value) / 1000)) : null
  )

  return {
    loading, manualOn, manualRemainingS,
    config, configFrom,
    sensors, sensorErr, sensorStale,
    tempMet, humidityMet,
    // OR per the decision log / 2.3 pseudocode: either condition alone triggers misting.
    autoConditionsMet: computed(() => tempMet.value || humidityMet.value),
  }
}