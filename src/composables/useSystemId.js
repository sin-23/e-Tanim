// src/composables/useSystemId.js
// The unit this account belongs to. Everything except users and deviceAccessCodes
// lives under systems/{systemId}/ (decision log item 50).
import { ref, watch, getCurrentScope, onScopeDispose } from 'vue'
import { db } from '@/firebase'
import { ref as dbRef, get } from 'firebase/database'

export const systemId = ref(null)

export function setSystemId(id) {
  systemId.value = typeof id === 'string' && id ? id : null
}

/** Read users/{uid}/systemId once after sign-in. */
export async function loadSystemId(uid) {
  try {
    const snap = await get(dbRef(db, `users/${uid}/systemId`))
    setSystemId(snap.val())
  } catch {
    setSystemId(null)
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