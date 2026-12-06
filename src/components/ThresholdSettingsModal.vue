<template>
  <BaseModal :open="open" :title="title" :eyebrow="eyebrow" :width-class="widthClass" @close="$emit('close')">
    <div class="p-5 space-y-5">
      <slot />
      <p v-if="saveError" role="alert" class="text-sm text-garden-danger-ink">{{ saveError }}</p>
    </div>

    <div class="flex flex-wrap items-center gap-2 px-5 pb-5 sticky bottom-0 bg-garden-surface pt-2">
      <button type="button" class="px-3 py-2.5 rounded-xl text-garden-primary font-medium text-sm hover:bg-garden-base transition-colors" @click="$emit('restore')">Restore defaults</button>
      <div class="flex gap-2 ml-auto">
        <button type="button" class="px-4 py-2.5 rounded-xl border border-garden-border bg-garden-surface text-garden-text font-medium text-sm hover:bg-garden-base transition-colors" @click="$emit('close')">Cancel</button>
        <button type="button" class="px-4 py-2.5 rounded-xl text-white font-medium text-sm hover:opacity-90 transition disabled:opacity-60" :style="{ backgroundColor: accent }" :disabled="saving" @click="$emit('save')">{{ saving ? 'Saving…' : 'Save changes' }}</button>
      </div>
    </div>
  </BaseModal>
</template>

<script setup>
import BaseModal from '@/components/BaseModal.vue'

// Shell of every threshold settings dialog: the fields go in the default slot;
// this adds the inline save error and the footer. It validates and saves
// nothing itself: the owner listens to `restore`, `save` and `close`.
defineProps({
  open:       { type: Boolean, required: true },
  title:      { type: String, required: true },
  eyebrow:    { type: String, default: '' },
  widthClass: { type: String, default: 'max-w-sm' },
  saving:     { type: Boolean, default: false },
  saveError:  { type: String, default: '' },
  accent:     { type: String, default: 'rgb(var(--garden-primary))' },
})
defineEmits(['close', 'restore', 'save'])
</script>