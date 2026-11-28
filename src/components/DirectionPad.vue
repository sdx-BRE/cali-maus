<template>
  <div
    class="direction-pad"
    role="group"
    aria-label="Richtungspad"
  >
    <button
      v-for="button in visibleButtons"
      :key="button.direction"
      type="button"
      class="pad-button"
      :class="{ held: isHeld(button.direction) }"
      :data-direction="button.direction"
      :style="{ gridRow: button.row, gridColumn: button.column }"
      :aria-label="button.label"
      @pointerdown="onPointerDown($event, button.direction)"
      @pointerup="onRelease($event)"
      @pointercancel="onRelease($event)"
      @lostpointercapture="onRelease($event)"
      @contextmenu.prevent
    >
      {{ button.symbol }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { HeldDirection } from '@/controller/direction'
import { computed, shallowRef } from 'vue'
import { resolveDirection } from '@/controller/direction'

interface PadButton {
  direction: HeldDirection
  label: string
  symbol: string
  row: number
  column: number
  diagonal: boolean
}

const { diagonals = true } = defineProps<{ diagonals?: boolean }>()

const BUTTONS: readonly PadButton[] = [
  { direction: 'forwardLeft', label: 'Vorwärts links', symbol: '↖', row: 1, column: 1, diagonal: true },
  { direction: 'forward', label: 'Vorwärts', symbol: '↑', row: 1, column: 2, diagonal: false },
  { direction: 'forwardRight', label: 'Vorwärts rechts', symbol: '↗', row: 1, column: 3, diagonal: true },
  { direction: 'left', label: 'Links', symbol: '←', row: 2, column: 1, diagonal: false },
  { direction: 'right', label: 'Rechts', symbol: '→', row: 2, column: 3, diagonal: false },
  { direction: 'backLeft', label: 'Rückwärts links', symbol: '↙', row: 3, column: 1, diagonal: true },
  { direction: 'back', label: 'Rückwärts', symbol: '↓', row: 3, column: 2, diagonal: false },
  { direction: 'backRight', label: 'Rückwärts rechts', symbol: '↘', row: 3, column: 3, diagonal: true },
]

// Direction bits of the buttons held on the pad (0 = nothing held).
const model = defineModel<number>({ default: 0 })

// Held button per pointer, oldest press first.
const pressed = shallowRef<ReadonlyMap<number, HeldDirection>>(new Map())

const visibleButtons = computed(() => BUTTONS.filter(button => diagonals || !button.diagonal))

function heldDirections(map: ReadonlyMap<number, HeldDirection>): HeldDirection[] {
  return [...map.values()]
}

function isHeld(direction: HeldDirection): boolean {
  return heldDirections(pressed.value).includes(direction)
}

function update(next: ReadonlyMap<number, HeldDirection>): void {
  pressed.value = next
  model.value = resolveDirection(heldDirections(next), diagonals)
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

<style scoped>
.direction-pad {
  display: grid;
  grid-template-columns: repeat(3, minmax(72px, 1fr));
  grid-template-rows: repeat(3, minmax(72px, 1fr));
  gap: 8px;
  max-width: 360px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.pad-button {
  min-width: 72px;
  min-height: 72px;
  font-size: 2rem;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.pad-button.held {
  background: #444;
  color: #fff;
}
</style>
