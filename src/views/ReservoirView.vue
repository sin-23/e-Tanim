<template>
  <div class="p-4 lg:p-6 space-y-5 pb-12">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- Each reservoir: title outside the card, like the other pages -->
      <div v-for="r in reservoirs" :key="r.id" class="grid row-span-2 grid-rows-subgrid gap-y-3">
        <h2 class="text-sm font-bold text-garden-text min-h-[1.75rem] flex flex-wrap items-center content-start gap-x-2 gap-y-1">
          <span class="text-base leading-none">{{ r.emoji }}</span>
          {{ r.label }}
          <span class="text-[0.75rem] font-medium text-garden-dim">· {{ r.subtitle }}</span>
          <StatusBadge v-if="isLocked(r)" tone="danger" class="inline-flex items-center gap-1 ml-auto">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            {{ lockText(r) }}
          </StatusBadge>
        </h2>
        <ReservoirCard :reservoir="r" @save-threshold="onSaveThreshold" />
      </div>
    </div>
  </div>
</template>

<script setup>
import ReservoirCard from '@/components/ReservoirCard.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { useReservoirs } from '@/composables/useReservoirs'

const { reservoirs, saveLowThreshold } = useReservoirs()

// Decision log item 4: low water locks the irrigation and misting pumps;
// low fertilizer locks only the fertilizer pump. Water does not affect fertilization.
const isLocked = (r) => r.low && !r.loading && !r.error
const lockText = (r) => (r.id === 'water' ? 'Irrigation and misting pumps locked' : 'Fertilizer pump locked')

// The card validates input and shows its own error, so it passes a callback
// that resolves on success and throws on failure.
function onSaveThreshold({ id, pct, done, fail }) {
  saveLowThreshold(id, pct).then(done).catch(fail)
}
</script>