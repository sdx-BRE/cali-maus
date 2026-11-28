<template>
  <div
    class="direction-pad"
    role="group"
    aria-label="Richtungspad"
  >
    <button
      v-for="button in BUTTONS"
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
import { shallowRef } from 'vue'
import { resolveDirection } from '@/controller/direction'

interface PadButton {
  direction: HeldDirection
  label: string
  symbol: string
  row: number
  column: number
}

// The 3×3 grid holds only the 4 basic directions; corners and centre stay empty.
const BUTTONS: readonly PadButton[] = [
  { direction: 'forward', label: 'Vorwärts', symbol: '↑', row: 1, column: 2 },
  { direction: 'left', label: 'Links', symbol: '←', row: 2, column: 1 },
  { direction: 'right', label: 'Rechts', symbol: '→', row: 2, column: 3 },
  { direction: 'back', label: 'Rückwärts', symbol: '↓', row: 3, column: 2 },
]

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
