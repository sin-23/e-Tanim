<template>
  <div :class="embedded ? 'space-y-3' : 'p-4 lg:p-6 space-y-5 pb-12'">
    <!-- Dashboard card: the compact chip row only (the card and title come from the Dashboard) -->
    <div v-if="embedded" class="flex items-center gap-2 flex-wrap">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-garden-dim flex-shrink-0" aria-hidden="true">
        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
      </svg>
      <button
        v-for="f in CATEGORIES"
        :key="f.id"
        type="button"
        :aria-pressed="filters.category === f.id"
        @click="filters.category = f.id"
        class="touch-44 px-3 py-1 rounded-full text-xs font-bold transition-colors"
        :class="filters.category === f.id
          ? 'bg-garden-primary text-white'
          : 'bg-garden-base text-garden-dim hover:bg-garden-border'"
      >
        {{ f.label }}
      </button>
    </div>

    <!-- Full page: search and the two view settings on one row, categories as chips, the rest underneath -->
    <section v-else class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm p-3 sm:p-4 space-y-3" aria-label="Filter the activity log">
      <div class="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div :class="[FIELD_CLS, 'lg:flex-1']">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="ml-3 flex-shrink-0 text-garden-dim" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg>
          <input
            ref="searchEl"
            v-model="filters.search"
            type="search"
            autocomplete="off"
            aria-label="Search the messages"
            placeholder="Search the messages"
            class="min-w-0 flex-1 rounded-xl bg-transparent py-2 pl-2 pr-2 text-xs font-semibold text-garden-text placeholder:text-garden-dim focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button
            v-if="filters.search"
            type="button"
            class="mr-1 p-1.5 rounded-full text-garden-dim hover:text-garden-text hover:bg-garden-base"
            aria-label="Clear search"
            @click="clearSearch"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2 lg:flex">
          <DateRangePicker v-model="range" inline class="lg:w-[15rem]" />
          <label :class="[FIELD_CLS, 'lg:w-[12.5rem]']">
            <span :class="PREFIX_CLS">Sort</span>
            <select v-model="filters.sort" :class="SELECT_CLS">
              <option v-for="s in SORTS" :key="s.id" :value="s.id">{{ s.label }}</option>
            </select>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :class="CHEVRON_CLS" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </label>
        </div>
      </div>

      <div role="group" aria-label="Category" class="flex flex-wrap gap-2">
        <button
          v-for="c in CATEGORIES"
          :key="c.id"
          type="button"
          :aria-pressed="filters.category === c.id"
          class="touch-44 px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors"
          :class="filters.category === c.id
            ? 'bg-garden-primary border-garden-primary text-white'
            : 'bg-garden-surface border-garden-border text-garden-dim hover:text-garden-text hover:bg-garden-base'"
          @click="filters.category = c.id"
        >{{ c.label }}</button>
      </div>

      <!-- Who and how, then the result count and Clear on the right -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-garden-border">
        <div class="flex items-center gap-2">
          <span class="text-[0.75rem] font-bold text-garden-dim">Type</span>
          <SegmentedToggle v-model="filters.type" :options="TYPES" aria-label="Type" />
        </div>
        <label v-if="byOptions.length" :class="[FIELD_CLS, 'sm:w-[14rem]']">
          <span :class="PREFIX_CLS">By</span>
          <select v-model="filters.by" :class="SELECT_CLS">
            <option value="all">Anyone</option>
            <option v-for="name in byOptions" :key="name" :value="name">{{ name }}</option>
          </select>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :class="CHEVRON_CLS" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </label>

        <div class="flex w-full items-center justify-between gap-3 sm:w-auto sm:ml-auto">
          <span role="status" aria-atomic="true" class="text-[0.75rem] font-semibold text-garden-dim">{{ countText }}</span>
          <button
            v-if="hasFilters"
            type="button"
            class="touch-44 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[0.75rem] font-bold text-garden-primary hover:bg-garden-base"
            @click="clearAll"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            Clear filters
          </button>
        </div>
      </div>
      <p v-if="atLimit" class="text-[0.75rem] text-garden-dim">Only the newest {{ LOAD_LIMIT }} events are loaded, so older events cannot be filtered or searched here.</p>
    </section>

    <!-- Loading -->
    <div v-if="!activityLogLoaded" class="space-y-2">
      <div v-for="i in 6" :key="i" class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm p-4">
        <div class="flex items-start gap-3">
          <div class="w-9 h-9 rounded-xl bg-garden-base animate-pulse flex-shrink-0" />
          <div class="min-w-0 flex-1 space-y-2">
            <div class="h-3 w-2/3 rounded bg-garden-base animate-pulse" />
            <div class="h-2.5 w-1/3 rounded bg-garden-base animate-pulse" />
          </div>
        </div>
      </div>
    </div>

    <!-- Log entries grouped by date -->
    <div v-else class="space-y-5">
      <div v-for="[date, entries] in grouped" :key="date">
        <div class="flex items-center gap-3 mb-3">
          <span class="text-xs font-extrabold text-garden-dim uppercase tracking-widest">{{ date }}</span>
          <div class="flex-1 h-px bg-garden-border" />
          <span class="text-[0.75rem] font-semibold text-garden-dim bg-garden-base px-2 py-0.5 rounded-full">
            {{ entries.length }} event{{ entries.length !== 1 ? 's' : '' }}
          </span>
        </div>

        <div class="space-y-2">
          <div
            v-for="entry in entries"
            :key="entry.id"
            class="bg-garden-surface rounded-2xl border border-garden-border shadow-sm p-4 hover:shadow-md transition-shadow"
          >
            <div class="flex items-start gap-3">
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 text-lg border"
                :class="EVENT_STYLE[entry.eventType].cls"
              >{{ EVENT_STYLE[entry.eventType].icon }}</div>

              <div class="min-w-0 flex-1">
                <div class="text-sm text-garden-text leading-snug">{{ entry.message }}</div>

                <div v-if="entry.by" class="text-[0.75rem] text-garden-dim mt-1 font-medium">by {{ entry.by }}</div>

                <!-- One tag row: category, Manual/Auto, then the time pushed to the right -->
                <div class="flex items-center gap-1.5 mt-2 flex-wrap">
                  <StatusBadge size="sm">{{ typeLabel(entry.eventType) }}</StatusBadge>

                  <span
                    class="text-[0.75rem] px-2 py-0.5 rounded-full"
                    :class="entry.isManual ? MANUAL_TAG_CLS : AUTO_TAG_CLS"
                  >{{ entry.isManual ? '🖐️ Manual' : '⚙️ Auto' }}</span>

                  <span class="text-[0.75rem] font-mono text-garden-dim ml-auto whitespace-nowrap">
                    {{ formatLogTime(entry.timestamp) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty state -->
      <div v-if="filtered.length === 0" class="flex flex-col items-center gap-3 py-16 text-garden-dim text-center">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="opacity-30" aria-hidden="true">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
        <template v-if="activityLog.length === 0">
          <span class="text-sm font-semibold">No activity yet — manual overrides, timer shutoffs, threshold changes, and schedule changes will appear here as they happen.</span>
        </template>
        <template v-else>
          <span class="text-sm font-semibold">No events match these filters.</span>
          <button
            v-if="hasFilters"
            type="button"
            class="touch-44 px-4 py-2 rounded-xl border border-garden-border text-xs font-bold text-garden-primary hover:bg-garden-base"
            @click="clearAll"
          >Clear filters</button>
        </template>
      </div>

      <!-- Load more -->
      <div v-if="hasMore && !embedded" class="flex justify-center">
        <button
          type="button"
          @click="page++"
          class="px-6 py-3 rounded-2xl bg-garden-surface border border-garden-border text-sm font-bold text-garden-primary hover:bg-garden-base transition-colors shadow-sm"
        >
          Load more ({{ filtered.length - paginated.length }} remaining)
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import StatusBadge from '@/components/StatusBadge.vue'
import DateRangePicker from '@/components/DateRangePicker.vue'
import SegmentedToggle from '@/components/SegmentedToggle.vue'
import { formatDateTime } from '@/utils/formatTime'
import { useActivityFeed } from '@/composables/useActivityLog'

// `embedded` = the compact version shown inside the Dashboard's Activity Log card.
const props = defineProps({
  embedded: { type: Boolean, default: false },
})

// The filters run on the loaded entries, so the Dashboard card loads more
// than it shows (200 fetched, 25 displayed) or a filter like Reservoir would
// only search the 25 newest entries and come up empty.
const LOAD_LIMIT = props.embedded ? 200 : 500
const { entries: activityLog, loaded: activityLogLoaded } = useActivityFeed(LOAD_LIMIT)

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'irrigation', label: 'Irrigation' },
  { id: 'fertilization', label: 'Fertilization' },
  { id: 'misting', label: 'Misting' },
  { id: 'detection', label: 'Detections' },
  { id: 'reservoir', label: 'Reservoir' },
]
const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'manual', label: 'Manual' },
  { id: 'auto', label: 'Auto' },
]
const SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
]
// Toolbar fields: the label sits inside the field so the bar stays one or two rows tall.
// DateRangePicker (inline) uses the same look.
const FIELD_CLS = 'relative flex w-full items-center min-h-10 rounded-xl border border-garden-border bg-garden-surface focus-within:ring-2 focus-within:ring-garden-primary-text'
const PREFIX_CLS = 'pl-3 text-[0.75rem] font-bold text-garden-dim whitespace-nowrap'
const SELECT_CLS = 'min-w-0 flex-1 appearance-none rounded-xl bg-garden-surface py-2 pl-2 pr-8 text-xs font-semibold text-garden-text truncate cursor-pointer focus:outline-none'
const CHEVRON_CLS = 'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-garden-dim'

// Tailwind classes (bg + text + border) with dark: variants, so the tags follow dark mode.
const EVENT_STYLE = {
  irrigation:    { icon: '💧', cls: 'bg-garden-base text-garden-dim border-garden-border' },
  fertilization: { icon: '⚗️', cls: 'bg-garden-base text-garden-dim border-garden-border' },
  misting:       { icon: '☁️', cls: 'bg-garden-base text-garden-dim border-garden-border' },
  detection:     { icon: '📷', cls: 'bg-garden-base text-garden-dim border-garden-border' },
  reservoir:     { icon: '🛢️', cls: 'bg-garden-base text-garden-dim border-garden-border' },
  other:         { icon: '⚙️', cls: 'bg-garden-base text-garden-dim border-garden-border' },
}

// Manual vs Auto is a classification, not a good/bad status, so both tags share
// one neutral style from the theme's own tokens (the label and emoji tell them apart).
const MANUAL_TAG_CLS = 'bg-garden-base text-garden-text border border-garden-border'
const AUTO_TAG_CLS = MANUAL_TAG_CLS

// Order matters: reservoir wording is checked first because reservoir entries
// often also name the liquid ("Fertilizer reservoir low", "Water tank refilled"),
// which would otherwise be filed under Fertilization / Irrigation.
const RESERVOIR_WORDS = ['reservoir', 'tank', 'refill', 'water level', 'fertilizer level', 'liquid level', 'level sensor']

function guessCategory(e) {
  const msg = (e.message || '').toLowerCase()
  const type = String(e.type || '').toLowerCase()
  if (type.includes('reservoir') || RESERVOIR_WORDS.some(w => msg.includes(w))) return 'reservoir'
  if (msg.includes('misting')) return 'misting'
  if (msg.includes('fertiliz')) return 'fertilization'
  if (msg.includes('irrigation')) return 'irrigation'
  if (msg.includes('detect') || msg.includes('harvest') || msg.includes('ripe')) return 'detection'
  return 'other'
}

// Uses the explicit `category` / `manual` fields when present (case and
// whitespace tolerant); otherwise guesses from the type and message, which is
// what older or imported entries need.
function classifyEntry(e) {
  const cat = String(e.category || '').trim().toLowerCase()
  const eventType = EVENT_STYLE[cat] && cat !== 'other' ? cat : guessCategory(e)
  const msg = (e.message || '').toLowerCase()
  const isManual = e.manual !== undefined
    ? e.manual
    : msg.includes('manually') || msg.includes('schedule updated') || msg.includes('thresholds updated') || msg.includes('threshold set to')
  return { ...e, eventType, isManual }
}

function typeLabel(type) {
  return type.charAt(0).toUpperCase() + type.slice(1)
}

const formatLogTime = (ts) => formatDateTime(ts, { seconds: true })

const PAGE_SIZE = props.embedded ? 25 : 8
const page = ref(1)
const filters = reactive({ category: 'all', type: 'all', by: 'all', search: '', sort: 'newest' })
// The range uses the same component and garden-time dates as the Reports page.
const range = ref({ preset: 'all', from: null, to: null })
const GARDEN_OFFSET = '+08:00'

const classified = computed(() => activityLog.value.map(classifyEntry))

// Users who appear in the loaded entries (the `by` field). Automatic events have none.
const byOptions = computed(() =>
  [...new Set(classified.value.map((e) => e.by).filter(Boolean))].sort((a, b) => a.localeCompare(b))
)

const rangeStart = computed(() => range.value.from ? new Date(`${range.value.from}T00:00:00${GARDEN_OFFSET}`).getTime() : null)
const rangeEnd = computed(() => range.value.to ? new Date(`${range.value.to}T23:59:59.999${GARDEN_OFFSET}`).getTime() : null)

const filtered = computed(() => {
  const q = filters.search.trim().toLowerCase()
  const from = rangeStart.value
  const to = rangeEnd.value
  const list = classified.value.filter((e) => {
    if (filters.category !== 'all' && e.eventType !== filters.category) return false
    if (filters.type === 'manual' && !e.isManual) return false
    if (filters.type === 'auto' && e.isManual) return false
    if (filters.by !== 'all' && e.by !== filters.by) return false
    const t = Number(e.timestamp)
    if (from !== null && !(t >= from)) return false
    if (to !== null && !(t <= to)) return false
    if (q && !String(e.message || '').toLowerCase().includes(q)) return false
    return true
  })
  const dir = filters.sort === 'oldest' ? 1 : -1
  return [...list].sort((a, b) => dir * (Number(a.timestamp) - Number(b.timestamp)))
})

// Every control shows its own value, so the bar only needs to know whether anything is set.
const hasFilters = computed(() =>
  filters.category !== 'all' || filters.type !== 'all' || filters.by !== 'all' ||
  range.value.preset !== 'all' || !!filters.search.trim()
)

const searchEl = ref(null)
function clearSearch() { filters.search = ''; searchEl.value?.focus() }

function clearAll() {
  filters.category = 'all'; filters.type = 'all'; filters.by = 'all'; filters.search = ''
  range.value = { preset: 'all', from: null, to: null }
}

const plural = (n) => `${n} event${n !== 1 ? 's' : ''}`
const countText = computed(() =>
  hasFilters.value ? `${filtered.value.length} of ${plural(classified.value.length)}` : plural(filtered.value.length)
)
const atLimit = computed(() => !props.embedded && activityLog.value.length >= LOAD_LIMIT)

// Any change to a filter, the range or the sort starts again from the first page.
watch([filters, range], () => { page.value = 1 }, { deep: true })

const paginated = computed(() => filtered.value.slice(0, page.value * PAGE_SIZE))
const hasMore = computed(() => paginated.value.length < filtered.value.length)

const grouped = computed(() => {
  const map = new Map()
  for (const entry of paginated.value) {
    const d = new Date(entry.timestamp)
    const dateLabel = d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
    if (!map.has(dateLabel)) map.set(dateLabel, [])
    map.get(dateLabel).push(entry)
  }
  return map
})
</script>