<template>
  <div class="space-y-1">
    <label :for="id" class="flex items-center gap-2 text-sm font-medium text-garden-text">
      <slot name="marker" />
      {{ label }}
    </label>
    <div class="relative">
      <input
        :id="id"
        :value="modelValue"
        type="number"
        inputmode="decimal"
        :min="min"
        :max="max"
        :step="step"
        :aria-invalid="error ? 'true' : 'false'"
        :aria-describedby="`${id}-msg`"
        class="w-full pl-3 py-2 rounded-xl border font-mono text-sm text-garden-text bg-garden-void focus:outline-none"
        :class="[padClass, error ? 'border-garden-danger focus:border-garden-danger' : 'border-garden-border focus:border-garden-primary']"
        @input="onInput"
        @blur="$emit('blur')"
        @keyup.enter="$emit('enter')"
      />
      <span class="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-garden-dim pointer-events-none">{{ unit }}</span>
    </div>
    <p :id="`${id}-msg`" class="text-xs leading-snug" :class="error ? 'text-garden-danger-ink' : 'text-garden-dim'">
      {{ error || hint }}
    </p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

// One number field of a threshold settings form: label (with an optional
// marker shape), the input with its unit inside, and one line that shows the
// hint, or the error when there is one. The parent decides when an error is
// shown (after blur or after the first Save), so it passes `error` already
// filtered.
const props = defineProps({
  id:         { type: String, required: true },
  label:      { type: String, required: true },
  modelValue: { type: [Number, String], default: '' },
  unit:       { type: String, default: '' },
  hint:       { type: String, default: '' },
  error:      { type: String, default: '' },
  min:        { type: [Number, String], default: undefined },
  max:        { type: [Number, String], default: undefined },
  step:       { type: [Number, String], default: undefined },
})
const emit = defineEmits(['update:modelValue', 'blur', 'enter'])

// Same result as v-model.number: a number, or '' when the field is empty.
function onInput(e) {
  const raw = e.target.value
  emit('update:modelValue', raw === '' ? '' : Number(raw))
}

const padClass = computed(() => (props.unit.length <= 1 ? 'pr-10' : props.unit.length === 2 ? 'pr-12' : 'pr-14'))
</script>