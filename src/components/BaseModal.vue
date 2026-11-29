<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      @click="onBackdrop"
    >
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        ref="panel"
        role="dialog"
        tabindex="-1"
        aria-modal="true"
        :aria-label="title"
        class="relative z-10 w-full max-h-[92vh] overflow-y-auto rounded-2xl border bg-garden-surface shadow-2xl outline-none"
        :class="[widthClass, borderClass]"
        @click.stop
      >
        <div class="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-garden-border bg-garden-surface">
          <div class="min-w-0">
            <div v-if="eyebrow" class="text-[0.75rem] uppercase tracking-widest text-garden-dim font-bold">{{ eyebrow }}</div>
            <h2 class="text-base font-semibold text-garden-text truncate">{{ title }}</h2>
          </div>
          <button
            type="button"
            class="w-8 h-8 rounded-full bg-garden-base flex items-center justify-center text-garden-dim hover:bg-garden-border transition-colors flex-shrink-0"
            aria-label="Close"
            @click="$emit('close')"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, onUnmounted } from 'vue'

const props = defineProps({
  open:       { type: Boolean, default: false },
  title:      { type: String, required: true },
  eyebrow:    { type: String, default: '' },
  widthClass: { type: String, default: 'max-w-md' },
  borderClass: { type: String, default: 'border-garden-border' },
  // false for confirmations: a click outside must not dismiss them
  // (Escape and the Close button still do).
  closeOnBackdrop: { type: Boolean, default: true },
})
const emit = defineEmits(['close'])

const panel = ref(null)
let returnTo = null

function onBackdrop() { if (props.closeOnBackdrop) emit('close') }

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function onKey(e) {
  if (e.key === 'Escape') { emit('close'); return }
  if (e.key !== 'Tab' || !panel.value) return
  // Keep keyboard focus inside the dialog.
  const items = [...panel.value.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
  if (items.length === 0) { e.preventDefault(); panel.value.focus(); return }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === panel.value)) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
  else if (!panel.value.contains(active)) { e.preventDefault(); first.focus() }
}

watch(() => props.open, async (o) => {
  if (o) {
    returnTo = document.activeElement
    document.addEventListener('keydown', onKey)
    await nextTick()
    panel.value?.focus()
  } else {
    document.removeEventListener('keydown', onKey)
    // Give focus back to whatever opened the dialog.
    if (returnTo && typeof returnTo.focus === 'function' && document.contains(returnTo)) returnTo.focus()
    returnTo = null
  }
}, { immediate: true })
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>