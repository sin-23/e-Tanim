<template>
  <div>
    <label :for="id" class="block text-[0.75rem] font-bold tracking-widest uppercase text-garden-dim mb-1.5">{{ label }}</label>
    <div class="flex items-center gap-1.5">
      <button
        v-for="b in buttons" :key="b.dir" type="button"
        :class="[b.order, 'w-11 h-11 flex-shrink-0 rounded-xl border border-garden-border text-xl font-bold text-garden-text hover:bg-garden-base disabled:opacity-40 disabled:cursor-not-allowed select-none touch-manipulation']"
        :aria-label="b.name" :disabled="disabled || atEnd(b.dir)"
        @pointerdown="press($event, b.dir)" @pointerup="release" @pointerleave="release" @pointercancel="release"
        @click="keyClick($event, b.dir)" @contextmenu.prevent
      >{{ b.text }}</button>
      <div class="relative order-2 min-w-0 flex-1">
      <input
        :id="id" ref="input" :value="modelValue" type="number" inputmode="numeric" step="1" :min="min" :max="max"
        :disabled="disabled" :aria-invalid="invalid ? 'true' : 'false'" :aria-describedby="invalid ? `${id}-hint` : undefined"
        class="w-full h-11 pl-2 pr-9 rounded-xl border text-center text-lg font-mono text-garden-text bg-garden-void
               focus:outline-none focus:ring-2 focus:ring-garden-primary/20 disabled:opacity-60 [appearance:textfield]
               [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        :class="invalid ? 'border-garden-danger' : 'border-garden-border'"
        @input="onInput" @keydown.up.prevent="step(1)" @keydown.down.prevent="step(-1)" @keydown.enter.prevent
      />
        <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-garden-dim" aria-hidden="true">sec</span>
      </div>
    </div>
    <p v-if="invalid" :id="`${id}-hint`" role="alert" class="text-[0.75rem] leading-4 mt-1.5 text-garden-danger">
      Use a whole number from {{ min }} to {{ max }} seconds.
    </p>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { inRange, RUN_SECONDS_RANGE } from '@/utils/configRanges'

const props = defineProps({
  modelValue: { type: [Number, String], default: '' },
  label:      { type: String, default: 'Run for' },
  disabled:   { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const { min, max } = RUN_SECONDS_RANGE
const id = `run-seconds-${Math.random().toString(36).slice(2, 8)}`
const input = ref(null)
const buttons = [
  { dir: -1, text: '−', name: 'One second less', order: 'order-1' },
  { dir: 1,  text: '+', name: 'One second more', order: 'order-3' },
]

const valid = (v) => Number.isInteger(v) && inRange(v, RUN_SECONDS_RANGE)
const invalid = computed(() => !valid(props.modelValue))
const atEnd = (dir) => props.modelValue === (dir > 0 ? max : min)

function onInput(e) {
  const raw = e.target.value
  emit('update:modelValue', raw === '' ? '' : Number(raw))
}

// Kept here as well as in the prop so held repeats never read a stale value.
let current = null
function step(dir) {
  if (props.disabled) return
  const v = current ?? props.modelValue
  let next
  if (v === '') next = min
  else if (!valid(v)) next = Math.min(max, Math.max(min, Math.round(v)))
  else next = Math.min(max, Math.max(min, v + dir))
  if (current !== null) current = next
  emit('update:modelValue', next)
}

let delay = null
let repeat = null
function release() {
  clearTimeout(delay)
  clearInterval(repeat)
  current = null
}
function press(e, dir) {
  if (e.button !== 0) return
  release()
  step(dir)
  delay = setTimeout(() => {
    current = props.modelValue
    repeat = setInterval(() => {
      step(dir)
      if (current === min || current === max) release()
    }, 100)
  }, 400)
}
// Pointer presses are handled above; a click with detail 0 came from the keyboard.
function keyClick(e, dir) { if (e.detail === 0) step(dir) }

onUnmounted(release)
defineExpose({ focus: () => input.value?.focus() })
</script>