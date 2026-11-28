<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="dialog-overlay fixed inset-0 z-40 bg-black/50" />
      <DialogContent
        class="dialog-content fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel border border-line bg-surface p-5 text-ink"
        :aria-describedby="undefined"
      >
        <div class="mb-4 flex items-center justify-between gap-3">
          <DialogTitle class="font-display text-xl">
            {{ t('settings.title') }}
          </DialogTitle>
          <DialogClose
            class="close-button inline-flex size-11 items-center justify-center rounded-full text-muted outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
            :aria-label="t('settings.close')"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </DialogClose>
        </div>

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
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import {
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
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
} from 'reka-ui'
import { useI18n } from 'vue-i18n'
import { useAppearance } from '@/composables/useAppearance'
import { availableLocales, localeName, setLocale } from '@/i18n'
import { PALETTE_IDS } from '@/settings/appearance-settings'
import { isPaletteId } from '@/settings/appearance-settings-guards'

const open = defineModel<boolean>('open', { default: false })

const { t, locale } = useI18n()
const { settings, isDark, setPalette } = useAppearance()

const locales = availableLocales()

function onPalette(value: AcceptableValue | undefined): void {
  if (isPaletteId(value))
    setPalette(value)
}

async function onLanguage(value: AcceptableValue | AcceptableValue[] | undefined): Promise<void> {
  if (typeof value === 'string')
    await setLocale(value)
}
</script>

<style scoped>
@keyframes dialog-fade {
  from { opacity: 0; }
}

@keyframes dialog-pop {
  from {
    opacity: 0;
    transform: translate(-50%, -48%) scale(0.97);
  }
}

.dialog-overlay[data-state="open"] {
  animation: dialog-fade 150ms ease-out;
}

.dialog-content[data-state="open"] {
  animation: dialog-pop 180ms ease-out;
}

.dialog-overlay[data-state="closed"] {
  animation: dialog-fade 120ms ease-in reverse;
}

.dialog-content[data-state="closed"] {
  animation: dialog-pop 120ms ease-in reverse;
}

@media (prefers-reduced-motion: reduce) {
  .dialog-overlay,
  .dialog-content {
    animation: none !important;
  }
}
</style>
