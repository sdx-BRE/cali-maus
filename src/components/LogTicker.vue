<template>
  <button
    type="button"
    class="log-ticker flex min-h-11 w-full min-w-0 cursor-pointer items-center rounded-control border border-line bg-surface px-4 text-left font-mono text-sm text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 motion-safe:transition-transform"
    :aria-label="t('ticker.open')"
    @click="emit('open')"
  >
    <span class="ticker-line min-w-0 flex-1 truncate">{{ line }}</span>
  </button>
</template>

<script setup lang="ts">
import { wrapOption } from '@cat-racer/shared'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatLogTime } from '@/ble/byte-log'
import { formatHex } from '@/ble/hex'
import { useMouse } from '@/composables/useMouse'

const emit = defineEmits<{
  open: []
}>()

const { t } = useI18n()
const mouse = useMouse()

// The log is oldest first, so the newest entry is the last one.
const line = computed(() => {
  const entry = wrapOption(mouse.logEntries.value.at(-1))
  return entry.exist
    ? `${formatLogTime(entry.value.time)} ${entry.value.kind} ${formatHex(entry.value.bytes)}`
    : t('ticker.empty')
})
</script>
