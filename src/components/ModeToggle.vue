<template>
  <ToggleGroupRoot
    type="single"
    :model-value="settings.mode"
    :aria-label="t('mode.label')"
    class="mode-toggle inline-flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :aria-label="t(`mode.${option.value}`)"
      :title="t(`mode.${option.value}`)"
      class="mode-option inline-flex size-11 items-center justify-center rounded-full text-muted outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=on]:bg-accent data-[state=on]:text-accent-ink motion-reduce:transition-none"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <template v-if="option.value === 'light'">
          <circle
            cx="12"
            cy="12"
            r="4"
          />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </template>
        <path
          v-else-if="option.value === 'dark'"
          d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"
        />
        <template v-else>
          <circle
            cx="12"
            cy="12"
            r="9"
          />
          <path
            d="M12 3a9 9 0 0 1 0 18z"
            fill="currentColor"
          />
        </template>
      </svg>
    </ToggleGroupItem>
  </ToggleGroupRoot>
</template>

<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui'
import { useI18n } from 'vue-i18n'
import { useAppearance } from '@/composables/useAppearance'
import { APPEARANCE_MODES } from '@/settings/appearance-settings'
import { isAppearanceMode } from '@/settings/appearance-settings-guards'

const { t } = useI18n()
const { settings, setMode } = useAppearance()

const options = APPEARANCE_MODES.map(value => ({ value }))

// An empty update (the selected item pressed again) is ignored, so one mode always stays selected.
function onUpdate(value: AcceptableValue | AcceptableValue[] | undefined): void {
  if (isAppearanceMode(value))
    setMode(value)
}
</script>
