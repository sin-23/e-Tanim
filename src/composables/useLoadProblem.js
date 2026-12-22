// src/composables/useLoadProblem.js
// One place for "something did not load", shown as a banner by App.vue.
import { ref } from 'vue'
import { auth } from '@/firebase'

export const loadProblem = ref(null)   // null | 'denied' | 'failed'
export const offline = ref(false)

// Time without a database connection before the banner shows (proposed).
export const OFFLINE_AFTER_MS = 10000

export function reportLoadProblem(err) {
  console.error(err)
  if (/permission.denied/i.test(err?.code ?? err?.message ?? '')) {
    // Signing out cuts off the open listeners; that is not a problem to show.
    if (auth?.currentUser) loadProblem.value = 'denied'
  } else loadProblem.value ??= 'failed'
}

/** Listeners never call back while offline, so watch the connection itself. */
export async function watchConnection(db, onReconnect) {
  const { ref: dbRef, onValue } = await import('firebase/database')
  let timer = null
  onValue(dbRef(db, '.info/connected'), (snap) => {
    clearTimeout(timer)
    if (snap.val() === true) {
      offline.value = false
      onReconnect()
    } else {
      timer = setTimeout(() => { offline.value = true }, OFFLINE_AFTER_MS)
    }
  })
}