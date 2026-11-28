<template>
  <component
    :is="status ? 'span' : RouterLink"
    v-bind="status ? {} : { to: { name: 'connection' } }"
    class="connection-chip inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-ink no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    :data-state="mouse.state.value"
  >
    <span
      class="dot size-2.5 shrink-0 rounded-full"
      :class="dotClass"
      aria-hidden="true"
    />
    <span>{{ t(`chip.${mouse.state.value}`) }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useMouse } from '@/composables/useMouse'

// `status` renders a plain label (on the connection page itself); otherwise the chip links there.
defineProps<{ status?: boolean }>()

const { t } = useI18n()
const mouse = useMouse()

const dotClass = computed(() => {
  switch (mouse.state.value) {
    case 'connected':
      return 'bg-accent'
    case 'idle':
      return 'bg-muted'
    default:
      return 'bg-warn motion-safe:animate-pulse'
  }
})
</script>
