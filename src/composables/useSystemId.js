// src/composables/useSystemId.js
// The unit this account belongs to. Everything except users and deviceAccessCodes
// lives under systems/{systemId}/ (decision log item 50).
import { ref, watch, getCurrentScope, onScopeDispose } from 'vue'
import { db } from '@/firebase'
import { ref as dbRef, get } from 'firebase/database'

export const systemId = ref(null)

// 'unknown' (not read yet) | 'joined' | 'none' (no unit) | 'error' (could not read)
export const unitStatus = ref('unknown')
let changes = 0   // lets a slow read notice that something newer has happened

export function setSystemId(id) {
  changes++
  systemId.value = typeof id === 'string' && id ? id : null
  unitStatus.value = systemId.value ? 'joined' : 'unknown'
}

/** Read users/{uid}/systemId once after sign-in. */
export async function loadSystemId(uid) {
  const before = changes
  if (unitStatus.value !== 'joined') unitStatus.value = 'unknown'
  try {
    const snap = await get(dbRef(db, `users/${uid}/systemId`))
    if (changes !== before) return
    setSystemId(snap.val())
    if (!systemId.value) unitStatus.value = 'none'
  } catch (err) {
    console.error('Could not read the unit for this account.', err)
    if (changes === before && unitStatus.value !== 'joined') unitStatus.value = 'error'
  }
}

/** Path under the system, for the Realtime Database. */
export function sysPath(rel) {
  if (!systemId.value) throw new Error('Not joined to a unit yet.')
  return `systems/${systemId.value}/${rel}`
}

export const NO_UNIT_MESSAGE = 'Not joined to a unit yet.'

/**
 * Start Firebase listeners only once the account's unit is known, and restart them if it
 * changes. `start(id)` attaches the listeners and returns a function that detaches them.
 * `onNone()` runs while there is no unit, so a page can show NO_UNIT_MESSAGE instead of
 * waiting forever. Stops when the calling component (or effect scope) is disposed.
 */
export function watchSystem(start, onNone) {
  let stop = null
  const halt = () => { if (stop) { try { stop() } catch { /* already detached */ } stop = null } }
  const unwatch = watch(systemId, (id) => {
    halt()
    if (id) stop = start(id) || null
    else if (onNone) onNone()
  }, { immediate: true })
  const dispose = () => { unwatch(); halt() }
  if (getCurrentScope()) onScopeDispose(dispose)
  return dispose
}