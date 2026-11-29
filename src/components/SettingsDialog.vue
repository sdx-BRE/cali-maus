<template>
  <BottomSheet
    v-model:open="open"
    :title="t('settings.title')"
    :description="t('settings.description')"
  >
    <section class="mb-5">
      <h2
        id="settings-palette"
        class="mb-2 text-base"
      >
        {{ t('settings.palette') }}
      </h2>
      <RadioGroupRoot
        :model-value="settings.palette"
        aria-labelledby="settings-palette"
        class="palette-group grid grid-cols-2 gap-3"
        @update:model-value="onPalette"
      >
        <RadioGroupItem
          v-for="id in PALETTE_IDS"
          :key="id"
          :value="id"
          class="palette-tile flex min-h-11 items-center gap-3 rounded-control border border-line bg-bg p-3 text-left text-base outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:border-accent data-[state=checked]:ring-2 data-[state=checked]:ring-accent motion-reduce:transition-none"
        >
          <!-- The wrapper carries the tile's own palette (and the shown mode), so the swatches keep its colours whatever palette is active. -->
          <span
            :class="{ dark: isDark }"
            :data-palette="id"
            class="swatch flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface"
            aria-hidden="true"
          >
            <span class="size-4 rounded-full bg-accent" />
          </span>
          <span>{{ t(`palette.${id}`) }}</span>
        </RadioGroupItem>
      </RadioGroupRoot>
    </section>

    <section class="mb-5">
      <h2
        id="settings-pad-layout"
        class="mb-2 text-base"
      >
        {{ t('settings.padLayout') }}
      </h2>
      <RadioGroupRoot
        :model-value="settings.padLayout"
        aria-labelledby="settings-pad-layout"
        class="pad-layout-group grid grid-cols-2 gap-3"
        @update:model-value="onPadLayout"
      >
        <RadioGroupItem
          v-for="id in PAD_LAYOUTS"
          :key="id"
          :value="id"
          class="pad-layout-tile flex min-h-11 items-center gap-3 rounded-control border border-line bg-bg p-3 text-left text-base outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:border-accent data-[state=checked]:ring-2 data-[state=checked]:ring-accent motion-reduce:transition-none"
        >
          <svg
            v-if="id === 'cross'"
            viewBox="0 0 36 36"
            class="size-9 shrink-0 text-accent"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect
              x="13"
              y="3"
              width="10"
              height="10"
              rx="3"
            />
            <rect
              x="13"
              y="23"
              width="10"
              height="10"
              rx="3"
            />
            <rect
              x="3"
              y="13"
              width="10"
              height="10"
              rx="3"
            />
            <rect
              x="23"
              y="13"
              width="10"
              height="10"
              rx="3"
            />
          </svg>
          <svg
            v-else
            viewBox="0 0 36 36"
            class="size-9 shrink-0 text-accent"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect
              x="11"
              y="15"
              width="14"
              height="14"
              rx="5"
            />
            <circle
              cx="6"
              cy="13"
              r="3.5"
            />
            <circle
              cx="14"
              cy="6"
              r="3.5"
            />
            <circle
              cx="22"
              cy="6"
              r="3.5"
            />
            <circle
              cx="30"
              cy="13"
              r="3.5"
            />
          </svg>
          <span>{{ t(`padLayout.${id}`) }}</span>
        </RadioGroupItem>
      </RadioGroupRoot>
    </section>

    <section class="mb-5">
      <div class="debug-switch flex min-h-11 items-center justify-between gap-4">
        <label
          id="settings-debug"
          for="settings-debug-switch"
          class="text-base"
        >
          {{ t('settings.debug') }}
        </label>
        <SwitchRoot
          id="settings-debug-switch"
          class="debug-input relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-0 bg-line p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:bg-accent motion-safe:transition-colors"
          :model-value="mouse.settings.value.debug"
          @update:model-value="onDebug"
        >
          <SwitchThumb class="block size-6 rounded-full bg-surface data-[state=checked]:translate-x-6 motion-safe:transition-transform" />
        </SwitchRoot>
      </div>
    </section>

    <section>
      <h2
        id="settings-language"
        class="mb-2 text-base"
      >
        {{ t('settings.language') }}
      </h2>
      <SelectRoot
        :model-value="locale"
        @update:model-value="onLanguage"
      >
        <SelectTrigger
          aria-labelledby="settings-language"
          class="language-trigger flex min-h-11 w-full items-center justify-between gap-2 rounded-control border border-line bg-bg px-3 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SelectValue />
          <svg
            viewBox="0 0 24 24"
            class="size-4 text-muted"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </SelectTrigger>
        <SelectPortal>
          <SelectContent
            position="popper"
            :side-offset="6"
            class="language-content z-[60] w-(--reka-select-trigger-width) rounded-control border border-line bg-surface p-1 text-ink"
          >
            <SelectViewport>
              <SelectItem
                v-for="code in locales"
                :key="code"
                :value="code"
                class="language-item flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-base outline-none data-[highlighted]:bg-bg data-[state=checked]:text-accent"
              >
                <SelectItemText>{{ localeName(code) }}</SelectItemText>
                <SelectItemIndicator>
                  <svg
                    viewBox="0 0 24 24"
                    class="size-4"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </SelectItemIndicator>
              </SelectItem>
            </SelectViewport>
          </SelectContent>
        </SelectPortal>
      </SelectRoot>
    </section>
  </BottomSheet>
</template>

<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import {
  RadioGroupItem,
  RadioGroupRoot,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
  SwitchRoot,
  SwitchThumb,
} from 'reka-ui'
import { useI18n } from 'vue-i18n'
import BottomSheet from '@/components/BottomSheet.vue'
import { useAppearance } from '@/composables/useAppearance'
import { useMouse } from '@/composables/useMouse'
import { availableLocales, localeName, setLocale } from '@/i18n'
import { PAD_LAYOUTS, PALETTE_IDS } from '@/settings/appearance-settings'
import { isPadLayout, isPaletteId } from '@/settings/appearance-settings-guards'

const open = defineModel<boolean>('open', { default: false })

const { t, locale } = useI18n()
const { settings, isDark, setPadLayout, setPalette } = useAppearance()

const mouse = useMouse()

const locales = availableLocales()

function onPalette(value: AcceptableValue | undefined): void {
  if (isPaletteId(value))
    setPalette(value)
}

function onPadLayout(value: AcceptableValue | undefined): void {
  if (isPadLayout(value))
    setPadLayout(value)
}

function onDebug(value: boolean): void {
  mouse.updateSettings({ debug: value })
}

async function onLanguage(value: AcceptableValue | AcceptableValue[] | undefined): Promise<void> {
  if (typeof value === 'string')
    await setLocale(value)
}
</script>
