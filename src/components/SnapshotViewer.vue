<template>
  <BaseModal :open="open" :title="`Snapshot · ${fruitId}`" :eyebrow="cropLabel" @close="$emit('close')">
    <div class="p-5 space-y-4">
      <div class="text-[0.75rem] text-garden-dim">
        {{ entryLabelText }} · {{ formatDateTime(entry.timestamp) }}
      </div>

      <!-- Image area: sized for a small crop (640 px at most), no bounding box -->
      <div class="flex items-center justify-center min-h-40 rounded-xl border border-garden-border bg-garden-base p-3">
        <div v-if="state === 'loading'" class="text-xs text-garden-dim animate-pulse" aria-busy="true">Loading snapshot…</div>
        <img
          v-else-if="state === 'loaded'"
          :src="url"
          :alt="`${cropLabel} ${fruitId}, ${entry.stage}`"
          class="max-h-72 max-w-full rounded-lg object-contain"
          @error="state = 'error'"
        />
        <div v-else class="text-center max-w-xs">
          <div class="text-sm font-bold" :class="isProblem ? 'text-garden-danger' : 'text-garden-text'">{{ headline }}</div>
          <p class="text-xs text-garden-dim mt-1">{{ detail }}</p>
        </div>
      </div>

      <div v-if="canRequest || state === 'requesting'" class="space-y-2">
        <button
          type="button"
          class="w-full py-2.5 rounded-xl bg-garden-primary text-white text-xs font-bold disabled:opacity-50"
          :disabled="!requestAllowed || state === 'requesting'"
          @click="sendRequest"
        >{{ state === 'requesting' ? 'Requesting…' : state === 'timedout' || state === 'failed' ? 'Request snapshot again' : 'Request snapshot' }}</button>
        <p v-if="blockedReason" class="text-[0.75rem] text-garden-warn-ink">{{ blockedReason }}</p>
        <p v-else-if="quotaText" class="text-[0.75rem] text-garden-dim">{{ quotaText }}</p>
      </div>
    </div>
  </BaseModal>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from '@/components/BaseModal.vue'
import { formatDateTime } from '@/utils/formatTime'
import { loadSnapshotUrl, requestSnapshot, entryLabel, requestTimedOut } from '@/composables/useSnapshots'

const props = defineProps({
  open:          { type: Boolean, default: false },
  crop:          { type: String, required: true },     // crop id, e.g. tomato
  cropLabel:     { type: String, default: '' },
  fruitId:       { type: String, required: true },
  entries:       { type: Array,  default: () => [] },  // the fruit's entries, oldest first
  entry:         { type: Object, required: true },     // the entry being viewed
  requestsByPath: { type: Object, default: () => ({}) },
  miniPc:        { type: Object, default: () => ({ loaded: false, online: false }) },
})
defineEmits(['close'])

// loading | loaded | missing | pending | timedout | requesting | failed | error | unavailable | none
const state = ref('loading')
const url = ref('')

const entryLabelText = computed(() => {
  const i = props.entries.findIndex(e => e.id === props.entry.id)
  return i >= 0 ? entryLabel(props.entries, i) : 'Snapshot'
})

const request = computed(() => (props.entry.framePath ? props.requestsByPath[props.entry.framePath] : null))
const timedOut = (r) => requestTimedOut(r.requestedAt, props.miniPc.lastCycleAt)

async function load() {
  url.value = ''
  if (!props.entry.framePath) { state.value = 'none'; return }
  state.value = 'loading'
  const res = await loadSnapshotUrl(props.entry.framePath)
  if (res.status === 'loaded') { url.value = res.url; state.value = 'loaded'; return }
  state.value = res.status === 'missing' ? 'missing' : res.status
}

watch(() => [props.open, props.entry.id, props.entry.framePath], ([o]) => { if (o) load() }, { immediate: true })

// While the image is missing, follow the request: pending, timed out, or done.
const missingState = computed(() => {
  if (!request.value) return 'missing'
  return timedOut(request.value) ? 'timedout' : 'pending'
})
watch(missingState, (next, prev) => {
  // The Mini PC deletes the request after uploading, so pending -> missing means try again.
  if (prev === 'pending' && next === 'missing' && ['missing', 'pending'].includes(state.value)) load()
  if (['missing', 'pending', 'timedout'].includes(state.value)) state.value = next
})
watch(state, (s) => {
  if (s === 'missing') state.value = missingState.value
})

const canRequest = computed(() => ['missing', 'timedout', 'failed'].includes(state.value) && !!props.entry.framePath)
const miniPcDown = computed(() => props.miniPc.loaded && !props.miniPc.online)
// null when the Mini PC has not reported a count for today; then nothing is shown or blocked.
const requestsLeft = computed(() => props.miniPc.requestsLeft ?? null)
const limitReached = computed(() => requestsLeft.value === 0)
const quotaText = computed(() => {
  const n = requestsLeft.value
  if (n === null) return ''
  const asOf = miniPcDown.value && props.miniPc.lastCycleAt ? ` (as of ${formatDateTime(props.miniPc.lastCycleAt)})` : ''
  return `${n} ${n === 1 ? 'request' : 'requests'} left today${asOf}`
})
// Requests still waiting, so one person cannot use up the daily uploads at once.
const MAX_WAITING = 5
const tooMany = computed(() => Object.values(props.requestsByPath)
  .filter(r => !timedOut(r)).length >= MAX_WAITING)
const requestAllowed = computed(() => !limitReached.value && !tooMany.value)
const blockedReason = computed(() => {
  if (limitReached.value) return 'No requests left today, so this cannot be sent. Try again tomorrow.'
  if (tooMany.value) return `${MAX_WAITING} requests are waiting. Try again when one arrives.`
  return ''
})

const isProblem = computed(() => ['timedout', 'failed', 'error', 'unavailable'].includes(state.value))
const headline = computed(() => ({
  missing:     'Not in the cloud',
  pending:     'Snapshot requested',
  timedout:    'The request timed out',
  failed:      'Could not send the request',
  error:       'Could not load the snapshot',
  unavailable: 'Snapshots are not available',
  none:        'No snapshot for this event',
}[state.value] || ''))
const detail = computed(() => ({
  missing:     'This image was not uploaded automatically, or it was removed to save space. Request it from the Mini PC.',
  pending:     `${request.value ? `Requested ${formatDateTime(request.value.requestedAt)}. ` : ''}${miniPcDown.value
    ? 'The Mini PC is offline and will upload it when it is back.'
    : 'It appears here when the Mini PC has uploaded it.'}`,
  timedout:    'The Mini PC is running but did not upload the image. Request it again.',
  failed:      'Check the connection and try again.',
  error:       'Check the connection and try again.',
  unavailable: 'Cloud Storage is not set up for this unit.',
  none:        'This event has no image path.',
}[state.value] || ''))

async function sendRequest() {
  if (!requestAllowed.value) return
  state.value = 'requesting'
  const ok = await requestSnapshot({
    crop: props.crop,
    fruitId: props.fruitId,
    entryId: props.entry.id,
    framePath: props.entry.framePath,
  })
  state.value = ok ? 'pending' : 'failed'
}
</script>