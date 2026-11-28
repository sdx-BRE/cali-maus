<template>
  <section class="controller flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-x-12">
    <div
      v-if="mouse.state.value === 'reconnecting'"
      class="banner flex items-center gap-4 rounded-panel bg-warn px-4 py-3 text-accent-ink lg:col-span-2"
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

    <header class="top flex items-center justify-between gap-4 lg:col-span-2">
      <h1 class="text-3xl text-ink lg:text-4xl">
        {{ t('controller.title') }}
      </h1>
      <ConnectionChip />
    </header>

    <div class="pad-area lg:row-start-3 lg:self-center">
      <DirectionPad v-model="padDirection" />
    </div>

    <div class="controls flex flex-col gap-4 lg:col-start-2 lg:row-start-3">
      <div class="speed flex flex-col gap-4 rounded-panel border border-line bg-surface p-5">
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

      <div class="debug-switch flex min-h-11 items-center justify-between gap-4 rounded-panel border border-line bg-surface px-5 py-3">
        <label
          for="debug-switch"
          class="text-ink"
        >
          {{ t('controller.debug') }}
        </label>
        <SwitchRoot
          id="debug-switch"
          class="debug-input relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-0 bg-line p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:bg-accent motion-safe:transition-colors"
          :model-value="settings.debug"
          @update:model-value="onDebug"
        >
          <SwitchThumb class="block size-6 rounded-full bg-surface data-[state=checked]:translate-x-6 motion-safe:transition-transform" />
        </SwitchRoot>
      </div>
    </div>

    <DebugPanel
      v-if="settings.debug"
      class="lg:col-span-2 lg:row-start-4"
    />
  </section>
</template>

<script setup lang="ts">
import type { DirectionSource } from '@/controller/direction'
import { wrapOption } from '@cat-racer/shared'
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, SwitchRoot, SwitchThumb } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { SPEED_MAX, SPEED_MIN } from '@/ble/mouse-protocol'
import ConnectionChip from '@/components/ConnectionChip.vue'
import DebugPanel from '@/components/DebugPanel.vue'
import DirectionPad from '@/components/DirectionPad.vue'
import { useDriveLoop } from '@/composables/useDriveLoop'
import { useKeyboardDrive } from '@/composables/useKeyboardDrive'
import { useMouse } from '@/composables/useMouse'
import { useWakeLock } from '@/composables/useWakeLock'
import { combineSources } from '@/controller/direction'

const { t } = useI18n()
const mouse = useMouse()
const router = useRouter()
const settings = computed(() => mouse.settings.value)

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

function onSpeed(value: number[] | undefined): void {
  // Reka emits `undefined` when the slider has no value.
  const speed = wrapOption(value?.[0])
  if (speed.exist)
    mouse.updateSettings({ speed: speed.value })
}

function onDebug(value: boolean): void {
  mouse.updateSettings({ debug: value })
}

async function onCancel(): Promise<void> {
  mouse.disconnect()
  await router.push({ name: 'connect' })
}
</script>
