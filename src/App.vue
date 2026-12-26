<template>
  <div class="font-sans text-garden-text">

    <!-- Top loading bar while a route resolves (auth check / lazy chunk) -->
    <div
      v-if="isNavigating"
      class="fixed top-0 left-0 right-0 h-0.5 z-[100] bg-garden-primary/20 overflow-hidden"
    >
      <div class="h-full w-1/3 bg-garden-primary animate-loading-bar" />
    </div>

    <div
      v-if="offline || loadProblem"
      role="alert"
      class="fixed bottom-0 inset-x-0 z-[90] flex flex-wrap items-center justify-center gap-3 px-4 py-3
             bg-garden-warn text-sm font-semibold text-garden-surface"
    >
      {{ offline ? 'No connection. Data may be missing or out of date.'
        : loadProblem === 'denied' ? 'This account does not have access to some of this data.'
        : 'Some data did not load. Reload to try again.' }}
      <button v-if="!offline" type="button" class="min-h-[44px] px-4 rounded-xl border border-current font-semibold" @click="reload">Reload</button>
    </div>

    <!-- Firebase not configured -->
    <template v-if="!isConfigured">
      <div class="min-h-screen flex items-center justify-center p-6 bg-garden-void">
        <div class="max-w-md text-center space-y-4">
          <div class="mx-auto w-14 h-14 rounded-2xl bg-garden-primary flex items-center justify-center"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg></div>
          <h1 class="font-display text-2xl font-bold text-garden-text">
            Firebase Not Configured
          </h1>
          <p class="text-garden-dim text-sm font-sans">
            Copy <code class="font-mono bg-garden-surface px-1 rounded">.env.example</code> to
            <code class="font-mono bg-garden-surface px-1 rounded">.env</code> in the project root,
            fill in your Firebase values, then restart the dev server.
          </p>
        </div>
      </div>
    </template>

    <!-- Signed in, but no unit to show data for -->
    <main v-else-if="showNav && unitStatus !== 'joined'" class="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center bg-garden-void">
      <p v-if="unitStatus === 'unknown'" class="text-sm font-medium text-garden-dim" aria-busy="true">Loading…</p>
      <template v-else>
        <h1 class="font-display text-2xl font-bold text-garden-text">
          {{ unitStatus === 'none' ? 'No unit on this account' : 'Could not load your account' }}
        </h1>
        <p v-if="unitStatus === 'none'" class="text-sm text-garden-dim">Ask the system owner to add it.</p>
        <button v-else type="button" :class="BUTTON" @click="reload">Reload</button>
      </template>
      <button type="button" :class="BUTTON" @click="signOut">Sign out</button>
    </main>

    <!-- App shell: sidebar + header -->
    <template v-else-if="showNav">
      <div class="flex h-dvh overflow-hidden bg-garden-void">
        <SidebarNav :mobile-open="sidebarOpen" @close="sidebarOpen = false" />

        <div class="flex-1 flex flex-col overflow-hidden">
          <AppNavBar @menu-click="sidebarOpen = true" />
          <main class="flex-1 overflow-y-auto" :class="{ 'pb-32': offline || loadProblem }">
            <router-view />
          </main>
        </div>
      </div>
    </template>

    <!-- Mid-logout: nav already hidden, /login still resolving -->
    <template v-else-if="loggingOut">
      <div class="min-h-screen flex items-center justify-center bg-garden-void">
        <div class="flex items-center gap-2.5 text-garden-dim text-sm font-medium">
          <svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10" stroke-opacity="0.25" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round" />
          </svg>
          Signing out…
        </div>
      </div>
    </template>

    <!-- Auth pages (login / register / reset-password) — no sidebar/header -->
    <template v-else>
      <router-view />
    </template>

  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppNavBar from '@/components/AppNavBar.vue'
import SidebarNav from '@/components/SidebarNav.vue'
import { isConfigured } from '@/firebase'
import { loggingOut, currentUser, registering, useAuth } from '@/auth/useAuth'
import { unitStatus } from '@/composables/useSystemId'
import { loadProblem, offline } from '@/composables/useLoadProblem'
import { isNavigating } from '@/router'

const route = useRoute()

const AUTH_ROUTES = ['login', 'register', 'reset-password']

// Tied to loggingOut so the shell hides the instant Sign Out is clicked.
const showNav = computed(() =>
  !AUTH_ROUTES.includes(route.name) && !loggingOut.value
)

const sidebarOpen = ref(false)

const BUTTON = 'min-h-[44px] px-4 rounded-xl border border-garden-border text-sm font-semibold text-garden-text'
const router = useRouter()
const { logout } = useAuth()
const reload = () => window.location.reload()
async function signOut() {
  await logout()
  router.push({ name: 'login' })
}
// A problem belongs to the session it happened in.
watch(currentUser, (user) => {
  loadProblem.value = null
  // Signed in or out elsewhere, such as in another tab.
  if (!user && route.meta.requiresAuth) router.push({ name: 'login' })
  if (user && route.meta.requiresGuest && !registering.value) router.push(route.query.redirect || '/dashboard')
})

</script>