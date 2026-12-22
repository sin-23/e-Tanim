<template>
  <!-- Mobile overlay -->
  <div
    v-if="mobileOpen"
    aria-hidden="true"
    class="fixed inset-0 z-20 bg-black/40 lg:hidden"
    @click="$emit('close')"
  />

  <!-- Sidebar -->
  <aside
    :inert="!mobileOpen && !isDesktop ? true : undefined"
    class="fixed top-0 left-0 z-30 h-full w-64 flex flex-col bg-garden-sidebar text-white
           sidebar-transition lg:relative lg:translate-x-0 lg:z-auto lg:flex-shrink-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
  >
    <!-- Logo -->
    <div class="flex items-center justify-between px-5 pt-6 pb-5 border-b border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-garden-primary flex items-center justify-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/>
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
          </svg>
        </div>
        <div>
          <div class="text-lg font-extrabold tracking-tight leading-none">e-Tanim</div>
          <div class="text-[0.75rem] text-white/70 font-medium tracking-widest uppercase mt-0.5">
            Smart Garden AI
          </div>
        </div>
      </div>
      <button
        ref="closeBtn"
        type="button"
        aria-label="Close menu"
        class="lg:hidden p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
        @click="$emit('close')"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>

    <!-- Nav -->
    <nav aria-label="Main" class="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
      <router-link
        v-for="item in navItems"
        :key="item.id"
        :to="item.to"
        :aria-current="isActive(item.id) ? 'page' : undefined"
        class="w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 text-left"
        :class="isActive(item.id)
          ? 'bg-white/20 dark:bg-garden-primary text-white shadow-sm'
          : 'text-white/75 hover:text-white hover:bg-white/10'"
        @click="$emit('close')"
      >
        <span :class="isActive(item.id) ? 'text-white' : 'text-white/70'" v-html="item.icon" />
        {{ item.label }}
      </router-link>

    </nav>
  </aside>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  mobileOpen: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])

// Mobile drawer: Escape closes it, and focus moves to its close button
// when it opens (it is a plain slide-in panel on desktop, so nothing there).
// Below the lg breakpoint the closed drawer is off-screen, so it must not be
// reachable by Tab either (inert). On desktop it is always visible.
const mq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null
const isDesktop = ref(mq ? mq.matches : true)
function onMq(e) { isDesktop.value = e.matches }
onMounted(() => mq?.addEventListener('change', onMq))
onUnmounted(() => mq?.removeEventListener('change', onMq))
const closeBtn = ref(null)
function onKey(e) { if (e.key === 'Escape' && props.mobileOpen) emit('close') }
onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => document.removeEventListener('keydown', onKey))
watch(() => props.mobileOpen, async (o) => {
  if (!o) return
  await nextTick()
  closeBtn.value?.focus()
})

const route = useRoute()
function isActive(id) {
  return route.name === id
}

const ICON = {
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  droplet: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
  settings: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  leaf: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
  database: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
  activity: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  reports: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M22 19V3"/></svg>',
}

// Real, working routes — order follows the Figma design's sidebar
const navItems = [
  { id: 'dashboard', to: '/dashboard', label: 'Dashboard', icon: ICON.home },
  { id: 'crop-monitor', to: '/crop-monitor', label: 'Crop Monitor', icon: ICON.leaf },
  { id: 'irrigation', to: '/irrigation', label: 'Water & Fertilizer', icon: ICON.droplet },
  { id: 'reservoir', to: '/reservoir', label: 'Reservoir Levels', icon: ICON.database },
  { id: 'activity-log', to: '/activity-log', label: 'Activity Log', icon: ICON.activity },
  { id: 'reports', to: '/reports', label: 'Reports', icon: ICON.reports },
  { id: 'settings', to: '/settings', label: 'Settings', icon: ICON.settings },
]
</script>