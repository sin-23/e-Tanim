<template>
  <div>
    <!-- Drag a marker, tap the track, or focus a marker and use the arrow keys -->
    <div
      ref="track"
      class="relative h-11 mx-2 touch-none select-none cursor-pointer"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onEnd"
      @pointercancel="onEnd"
    >
      <div class="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-garden-border overflow-hidden">
        <slot name="fill" :pos="pos" />
      </div>
      <span v-if="now !== null" class="absolute top-1 bottom-1 w-0.5 -translate-x-1/2 bg-garden-text" :style="{ left: pos(now) }" />
      <span
        v-for="h in shown" :key="h.key"
        :ref="(el) => (handleEls[h.key] = el)"
        role="slider"
        tabindex="0"
        :aria-label="h.label"
        :aria-valuemin="h.lo"
        :aria-valuemax="h.hi"
        :aria-valuenow="h.value"
        :aria-valuetext="`${h.value}%`"
        class="group absolute top-1/2 w-8 h-11 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center cursor-grab active:cursor-grabbing outline-none"
        :style="{ left: pos(h.value) }"
        @keydown="onKey($event, h)"
      >
        <span class="w-4 h-4 border-2 border-garden-surface shadow group-focus-visible:ring-2 group-focus-visible:ring-garden-primary" :class="h.class" />
      </span>
    </div>
    <div class="flex justify-between text-xs text-garden-dim font-mono">
      <span>{{ min }}%</span>
      <span v-if="now !== null" class="text-garden-text">Now {{ now }}%</span>
      <span>{{ max }}%</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

// A percent scale whose markers can be dragged. Each handle is
// { key, value, label, class, lo, hi }: lo and hi are how far it may move.
const props = defineProps({
  min:     { type: Number, required: true },
  max:     { type: Number, required: true },
  handles: { type: Array, required: true },
  now:     { type: Number, default: null },
})
const emit = defineEmits(['change'])

const track = ref(null)
const handleEls = {}

// A typed value outside the scale (or an empty field) has no marker.
const shown = computed(() => props.handles.filter(
  h => typeof h.value === 'number' && h.value >= props.min && h.value <= props.max
))

const pos = (v) => typeof v === 'number'
  ? `${Math.min(100, Math.max(0, (v - props.min) / (props.max - props.min) * 100))}%`
  : '0%'

function set(h, v) {
  const next = Math.min(h.hi, Math.max(h.lo, Math.round(v)))
  if (next !== h.value) emit('change', h.key, next)
}

function valueAt(e) {
  const box = track.value.getBoundingClientRect()
  return props.min + (e.clientX - box.left) / box.width * (props.max - props.min)
}

// Handles under the pointer at the start of a drag. More than one only when
// they share a value: the first move then decides which one follows.
let picked = []

function onDown(e) {
  if (e.button !== 0 || !shown.value.length) return
  e.preventDefault()
  const v = valueAt(e)
  const best = Math.min(...shown.value.map(h => Math.abs(h.value - v)))
  const nearest = shown.value.filter(h => Math.abs(h.value - v) === best)
  picked = nearest.filter(h => h.value === nearest[0].value).map(h => h.key)
  track.value.setPointerCapture(e.pointerId)
  onMove(e)
}

function onMove(e) {
  if (!picked.length) return
  const v = valueAt(e)
  if (picked.length > 1) {
    const at = shown.value.find(h => h.key === picked[0]).value
    if (Math.round(v) === at) return
    // Lower handle goes left, upper handle goes right.
    picked = [v < at ? picked[0] : picked[picked.length - 1]]
  }
  const h = shown.value.find(x => x.key === picked[0])
  if (!h) return
  handleEls[h.key]?.focus({ preventScroll: true })
  set(h, v)
}

function onEnd() { picked = [] }

function onKey(e, h) {
  const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }
  let v
  if (e.key in steps) v = h.value + steps[e.key]
  else if (e.key === 'Home') v = h.lo
  else if (e.key === 'End') v = h.hi
  else return
  e.preventDefault()
  set(h, v)
}
</script>