// src/composables/useServerTime.js
//
// Difference between the server clock and this browser's clock, from Firebase's
// `.info/serverTimeOffset`. Manual runs are stamped with the server time
// (relay_X_at), so a countdown must be measured on the server clock, not on a
// browser clock that may be wrong. One listener for the whole app.
import { ref } from 'vue'
import { db } from '@/firebase'

export const serverOffsetMs = ref(0)
let started = false

/** Start the shared listener (safe to call many times). */
export function startServerTime() {
  if (started) return
  started = true
  import('firebase/database').then(({ ref: dbRef, onValue }) => {
    onValue(dbRef(db, '.info/serverTimeOffset'), (s) => {
      const v = s.val()
      serverOffsetMs.value = typeof v === 'number' && Number.isFinite(v) ? v : 0
    }, () => {})
  }).catch((err) => { started = false; console.error('Could not read the server clock offset.', err) })
}

/** Milliseconds left of a run started at `atMs` (server time) lasting `seconds`. */
export function runRemainingMs(atMs, seconds, nowMs = Date.now()) {
  if (typeof atMs !== 'number' || typeof seconds !== 'number') return null
  return atMs + seconds * 1000 - (nowMs + serverOffsetMs.value)
}