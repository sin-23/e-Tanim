// src/composables/useFaults.js
//
// Zone fault state written by the ESP32 at status/faults/{lowland|highland|misting}
// (decision log item 62). Clients only read it. Each node is
// { locked: boolean, failures: whole number, since: epoch time }.
// Nothing exists there until the firmware is updated, so every zone stays null
// (no fault shown) until then.
import { ref } from 'vue'
import { db } from '@/firebase'
import { sysPath, watchSystem } from '@/composables/useSystemId'

export const FAULT_ZONES = ['lowland', 'highland', 'misting']

export function validateFault(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.locked !== 'boolean') return null
  const failures = Number.isInteger(raw.failures) && raw.failures >= 0 && raw.failures <= 99 ? raw.failures : null
  let since = typeof raw.since === 'number' && Number.isFinite(raw.since) && raw.since > 0 ? raw.since : null
  if (since !== null && since < 1e12) since *= 1000   // accept epoch seconds too
  return { locked: raw.locked, failures, since }
}

export function useFaults() {
  const faults = ref({ lowland: null, highland: null, misting: null })

  watchSystem(() => {
    let cancelled = false
    let detach = () => {}
    import('firebase/database').then(({ ref: dbRef, onValue, off }) => {
      if (cancelled) return
      const r = dbRef(db, sysPath('status/faults'))
      const cb = onValue(r, (snap) => {
        const v = snap.val() || {}
        faults.value = Object.fromEntries(FAULT_ZONES.map(z => [z, validateFault(v[z])]))
      }, (err) => console.error('Could not read zone faults.', err))
      detach = () => off(r, 'value', cb)
    }).catch((err) => console.error('Could not load the database module.', err))
    return () => { cancelled = true; detach() }
  }, () => { faults.value = { lowland: null, highland: null, misting: null } })

  return { faults }
}