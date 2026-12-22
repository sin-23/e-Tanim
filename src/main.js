import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import { initAuth } from './auth/useAuth'
import { isConfigured, db } from './firebase'
import { currentUser } from './auth/useAuth'
import { loadSystemId, unitStatus } from './composables/useSystemId'
import { reportLoadProblem, watchConnection } from './composables/useLoadProblem'
import { initDarkMode } from './composables/useDarkMode'
import { initTempUnit } from './composables/useTempUnit'

async function bootstrap() {
  initDarkMode()
  initTempUnit()

  const app = createApp(App)
  app.use(router)

  // Anything not handled closer to its source, including a page or library that fails to download.
  app.config.errorHandler = reportLoadProblem
  window.addEventListener('unhandledrejection', (e) => reportLoadProblem(e.reason))
  router.onError(reportLoadProblem)

  if (isConfigured) {
    watchConnection(db, () => {
      if (unitStatus.value === 'error' && currentUser.value) loadSystemId(currentUser.value.uid)
    })
    // An account that was still being linked in another tab is read again on return.
    window.addEventListener('focus', () => {
      if (unitStatus.value === 'none' && currentUser.value) loadSystemId(currentUser.value.uid)
    })
    // Block render until Firebase Auth fires its first state change.
    // Prevents the login page from flashing for already-logged-in users.
    // Never wait forever: if Firebase is unreachable the app still renders.
    await Promise.race([initAuth(), new Promise(r => setTimeout(r, 10000))])
  }

  app.mount('#app')
}

bootstrap()