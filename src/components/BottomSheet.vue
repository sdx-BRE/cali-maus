<template>
  <DrawerRoot v-model:open="open">
    <DrawerPortal>
      <DrawerOverlay class="bottom-sheet-overlay fixed inset-0 z-40 bg-black/50" />
      <DrawerContent class="bottom-sheet bottom-sheet-content fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-y-auto rounded-t-panel border border-b-0 border-line bg-surface px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-ink">
        <DrawerHandle class="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-line" />
        <div class="mb-4 flex items-center justify-between gap-3">
          <DrawerTitle class="font-display text-xl">
            {{ title }}
          </DrawerTitle>
          <DrawerClose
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
          </DrawerClose>
        </div>
        <DrawerDescription class="sr-only">
          {{ description }}
        </DrawerDescription>
        <slot />
      </DrawerContent>
    </DrawerPortal>
  </DrawerRoot>
</template>

<script setup lang="ts">
import {
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHandle,
  DrawerOverlay,
  DrawerPortal,
  DrawerRoot,
  DrawerTitle,
} from 'reka-ui'
import { useI18n } from 'vue-i18n'

defineProps<{ title: string, description: string }>()

const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
</script>

<style scoped>
.bottom-sheet {
  transform: translateY(var(--drawer-swipe-movement-y, 0px));
}

@media (prefers-reduced-motion: no-preference) {
  @keyframes sheet-fade {
    from { opacity: 0; }
  }

  @keyframes sheet-slide {
    from { transform: translateY(100%); }
  }

  .bottom-sheet:not([data-swiping]) {
    transition: transform 200ms ease-out;
  }

  .bottom-sheet-overlay[data-state="open"] {
    animation: sheet-fade 200ms ease-out;
  }

  .bottom-sheet[data-state="open"] {
    animation: sheet-slide 240ms ease-out;
  }

  .bottom-sheet-overlay[data-state="closed"] {
    animation: sheet-fade 160ms ease-in reverse;
  }

  .bottom-sheet[data-state="closed"] {
    animation: sheet-slide 160ms ease-in reverse;
  }
}
</style>
