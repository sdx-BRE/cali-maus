<template>
  <div
    class="direction-pad mx-auto grid select-none touch-none"
    :class="isPaw ? 'w-[292px] grid-cols-[88px_108px_88px] grid-rows-[88px_108px_88px] gap-[4px]' : 'w-[276px] grid-cols-[repeat(3,88px)] grid-rows-[repeat(3,88px)] gap-[6px]'"
    role="group"
    :data-layout="layout"
    :aria-label="t('pad.label')"
  >
    <button
      v-for="button in BUTTONS"
      :key="button.direction"
      type="button"
      class="pad-button flex size-22 touch-none items-center justify-center rounded-[50%_50%_46%_46%/56%_56%_44%_44%] border transition-transform duration-100 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
      :class="[isPaw && 'place-self-center', isHeld(button.direction) ? 'held scale-95 border-b-2 border-accent bg-accent text-accent-ink' : 'border-b-[6px] border-line bg-surface text-ink']"
      :data-direction="button.direction"
      :style="{ gridRow: button.row, gridColumn: button.column }"
      :aria-label="t(`pad.${button.direction}`)"
      @pointerdown="onPointerDown($event, button.direction)"
      @pointerup="onRelease($event)"
      @pointercancel="onRelease($event)"
      @lostpointercapture="onRelease($event)"
      @contextmenu.prevent
    >
      <svg
        class="size-9 pointer-events-none"
        :style="{ transform: `rotate(${button.angle}deg)` }"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
    <div
      v-if="isPaw"
      class="pad-paw pointer-events-none rounded-[46%_46%_50%_50%/42%_42%_58%_58%] border border-b-[6px] border-line bg-line/30"
      style="grid-row: 2; grid-column: 2"
      aria-hidden="true"
    />
    <div
      v-else
      class="pad-paw pointer-events-none flex items-center justify-center text-line"
      style="grid-row: 2; grid-column: 2"
      aria-hidden="true"
    >
      <svg
        class="size-16"
        viewBox="0 0 64 64"
        fill="currentColor"
      >
        <ellipse
          cx="32"
          cy="42"
          rx="15"
          ry="12"
        />
        <ellipse
          cx="12"
          cy="28"
          rx="6"
          ry="8"
        />
        <ellipse
          cx="24"
          cy="16"
          rx="6"
          ry="8"
        />
        <ellipse
          cx="40"
          cy="16"
          rx="6"
          ry="8"
        />
        <ellipse
          cx="52"
          cy="28"
          rx="6"
          ry="8"
        />
      </svg>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { HeldDirection } from '@/controller/direction'
import type { PadLayout } from '@/settings/appearance-settings'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { resolveDirection } from '@/controller/direction'

interface PadButton {
  direction: HeldDirection
  angle: number
  row: number
  column: number
}

// Both layouts share the 3×3 grid and the buttons; the paw layout only changes the cell sizes
// (keys hug a larger centre pad at 4 px) and swaps the decorative centre.
const { layout = 'cross' } = defineProps<{
  layout?: PadLayout
}>()

const isPaw = computed(() => layout === 'paw')

// The 3×3 grid holds only the 4 basic directions; corners and centre stay empty.
const BUTTONS: readonly PadButton[] = [
  { direction: 'forward', angle: 0, row: 1, column: 2 },
  { direction: 'left', angle: 270, row: 2, column: 1 },
  { direction: 'right', angle: 90, row: 2, column: 3 },
  { direction: 'back', angle: 180, row: 3, column: 2 },
]

const { t } = useI18n()

// Direction bits of the buttons held on the pad (0 = nothing held).
const model = defineModel<number>({ default: 0 })

// Held button per pointer, oldest press first.
const pressed = shallowRef<ReadonlyMap<number, HeldDirection>>(new Map())

function heldDirections(map: ReadonlyMap<number, HeldDirection>): HeldDirection[] {
  return [...map.values()]
}

function isHeld(direction: HeldDirection): boolean {
  return heldDirections(pressed.value).includes(direction)
}

function update(next: ReadonlyMap<number, HeldDirection>): void {
  pressed.value = next
  model.value = resolveDirection(heldDirections(next))
}

function onPointerDown(event: PointerEvent, direction: HeldDirection): void {
  const target = event.currentTarget
  if (target instanceof HTMLElement && typeof target.setPointerCapture === 'function')
    target.setPointerCapture(event.pointerId)
  update(new Map(pressed.value).set(event.pointerId, direction))
}

function onRelease(event: PointerEvent): void {
  if (!pressed.value.has(event.pointerId))
    return
  const next = new Map(pressed.value)
  next.delete(event.pointerId)
  update(next)
}
</script>
