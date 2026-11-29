<template>
  <section class="controller -mb-2 flex min-h-full flex-1 flex-col gap-6 lg:mb-0 lg:pb-4 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr_auto] lg:items-start lg:gap-x-12">
    <div class="top-area flex flex-col gap-6 lg:col-span-2">
      <div
        v-if="mouse.state.value === 'reconnecting'"
        class="banner flex items-center gap-4 rounded-panel bg-warn px-4 py-3 text-accent-ink"
        role="alert"
      >
        <span class="flex-1">{{ t('controller.lostConnection') }}</span>
        <button
          type="button"
          class="cancel-button min-h-11 cursor-pointer rounded-control border-2 border-current bg-transparent px-4 font-display font-semibold text-inherit outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 motion-safe:transition-transform"
          @click="onCancel"
        >
          {{ t('controller.cancel') }}
        </button>
      </div>

      <header class="top flex items-center justify-between gap-4">
        <h1 class="text-3xl text-ink lg:text-4xl">
          {{ t('controller.title') }}
        </h1>
        <ConnectionChip />
      </header>
    </div>

    <div class="speed flex flex-col gap-4 rounded-panel border border-line bg-surface p-5 lg:col-start-2 lg:row-start-2">
      <div class="flex items-baseline justify-between gap-4">
        <span
          id="speed-label"
          class="text-xl text-ink"
        >
          {{ t('controller.speed') }}
        </span>
        <output
          class="speed-value font-display text-4xl font-semibold text-accent tabular-nums"
          aria-labelledby="speed-label"
        >
          {{ settings.speed }}
        </output>
      </div>
      <SliderRoot
        class="speed-input relative flex h-11 w-full touch-none items-center select-none"
        :model-value="[settings.speed]"
        :min="SPEED_MIN"
        :max="SPEED_MAX"
        :step="1"
        @update:model-value="onSpeed"
      >
        <SliderTrack class="relative h-3 grow rounded-full bg-line">
          <SliderRange class="absolute h-full rounded-full bg-accent" />
        </SliderTrack>
        <SliderThumb
          class="block size-7 cursor-grab rounded-full border-4 border-accent bg-surface outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-110 active:cursor-grabbing motion-safe:transition-transform"
          :aria-label="t('controller.speed')"
        />
      </SliderRoot>
    </div>

    <div class="bottom mt-auto flex flex-col gap-6 lg:contents">
      <LogTicker
        v-if="settings.debug"
        class="lg:col-start-2 lg:row-start-3"
        @open="debugOpen = true"
      />
      <DirectionPad
        v-model="padDirection"
        :layout="padLayout"
        class="lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:self-end"
      />
    </div>

    <BottomSheet
      v-model:open="debugOpen"
      :title="t('debug.title')"
      :description="t('debug.description')"
    >
      <DebugPanel />
    </BottomSheet>
  </section>
</template>

<script setup lang="ts">
import type { DirectionSource } from '@/controller/direction'
import { wrapOption } from '@cat-racer/shared'
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { SPEED_MAX, SPEED_MIN } from '@/ble/mouse-protocol'
import BottomSheet from '@/components/BottomSheet.vue'
import ConnectionChip from '@/components/ConnectionChip.vue'
import DebugPanel from '@/components/DebugPanel.vue'
import DirectionPad from '@/components/DirectionPad.vue'
import LogTicker from '@/components/LogTicker.vue'
import { useAppearance } from '@/composables/useAppearance'
import { useDriveLoop } from '@/composables/useDriveLoop'
import { useKeyboardDrive } from '@/composables/useKeyboardDrive'
import { useMouse } from '@/composables/useMouse'
import { useNoZoom } from '@/composables/useNoZoom'
import { useWakeLock } from '@/composables/useWakeLock'
import { combineSources } from '@/controller/direction'

const { t } = useI18n()
const mouse = useMouse()
const router = useRouter()
const settings = computed(() => mouse.settings.value)
const padLayout = computed(() => useAppearance().settings.value.padLayout)

// The debug log lives in a sheet that the ticker opens; turning debug off closes it.
const debugOpen = ref(false)
watch(() => settings.value.debug, (on) => {
  if (!on)
    debugOpen.value = false
})

const padDirection = ref(0)
const keyboard = useKeyboardDrive()
// Which source changed last; it decides when pad and keyboard are held together.
const newest = ref<DirectionSource>('pad')
watch(padDirection, () => {
  newest.value = 'pad'
}, { flush: 'sync' })
watch(keyboard.direction, () => {
  newest.value = 'keyboard'
}, { flush: 'sync' })
const direction = computed(() => combineSources(padDirection.value, keyboard.direction.value, newest.value))

useDriveLoop({ direction: () => direction.value })
useWakeLock()
useNoZoom()

function onSpeed(value: number[] | undefined): void {
  // Reka emits `undefined` when the slider has no value.
  const speed = wrapOption(value?.[0])
  if (speed.exist)
    mouse.updateSettings({ speed: speed.value })
}

async function onCancel(): Promise<void> {
  mouse.disconnect()
  await router.push({ name: 'connect' })
}
</script>
