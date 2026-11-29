<template>
  <div
    ref="root"
    class="direction-pad relative mx-auto aspect-square w-full max-w-[340px] touch-none select-none"
    role="group"
    :data-layout="layout"
    :aria-label="t('pad.label')"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onRelease"
    @pointercancel="onRelease"
    @lostpointercapture="onRelease"
    @contextmenu.prevent
  >
    <div
      v-for="sector in sectors"
      :key="sector.direction"
      class="pad-sector absolute transition-colors duration-100 motion-reduce:transition-none"
      :class="[isPaw ? 'rounded-full border border-b-[6px] border-line' : 'inset-0', isHeld(sector.direction) ? 'held bg-accent text-accent-ink' : 'bg-surface text-ink']"
      :data-direction="sector.direction"
      :style="sector.style"
      aria-hidden="true"
    />
    <svg
      v-for="sector in sectors"
      :key="`arrow-${sector.direction}`"
      class="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-1/2"
      :class="isHeld(sector.direction) ? 'text-accent-ink' : 'text-ink'"
      :style="{ left: `${sector.arrow[0]}%`, top: `${sector.arrow[1]}%`, rotate: `${sector.angle}deg` }"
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
    <div
      class="pad-paw pointer-events-none absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-line text-line"
      :class="isPaw ? 'rounded-[46%_46%_50%_50%/42%_42%_58%_58%] bg-line/30' : 'rounded-full bg-bg'"
      :style="{ width: STOP_DIAMETER, height: STOP_DIAMETER }"
      aria-hidden="true"
    >
      <svg
        v-if="!isPaw"
        class="size-6"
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
import type { Option } from '@cat-racer/shared'
import type { HeldDirection } from '@/controller/direction'
import type { PadLayout } from '@/settings/appearance-settings'
import { none, wrapOption } from '@cat-racer/shared'
import { computed, shallowRef, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { PAD_STOP_RADIUS, padSector, resolveDirection } from '@/controller/direction'

interface Sector {
  direction: HeldDirection
  angle: number
  // Placement of the sector inside the square: a clip-path wedge (cross) or a bean box (paw).
  style: Record<string, string>
  // arrow position (left, top) in percent of the square.
  arrow: readonly [number, number]
}

// The pad is one square touch surface; the layout only changes how its four sectors are drawn.
const { layout = 'cross' } = defineProps<{
  layout?: PadLayout
}>()

const isPaw = computed(() => layout === 'paw')

// The centre is drawn exactly as large as the stop circle, so a finger on it drives nothing.
const STOP_DIAMETER = `${PAD_STOP_RADIUS * 2}px`

function bean(left: number, top: number, width: number, height: number): Record<string, string> {
  return { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }
}

// Cross: four wedges meeting in the centre. Paw: four toe beans around a small main bean.
// Both only draw the look; the sector of a finger comes from its angle (`padSector`).
const sectors = computed<readonly Sector[]>(() => isPaw.value
  ? [
      { direction: 'forward', angle: 0, style: bean(31, 2, 38, 30), arrow: [50, 17] },
      { direction: 'left', angle: 270, style: bean(2, 33, 30, 34), arrow: [17, 50] },
      { direction: 'right', angle: 90, style: bean(68, 33, 30, 34), arrow: [83, 50] },
      { direction: 'back', angle: 180, style: bean(31, 68, 38, 30), arrow: [50, 83] },
    ]
  : [
      { direction: 'forward', angle: 0, style: { clipPath: 'polygon(1% 0, 99% 0, 50% 48%)' }, arrow: [50, 18] },
      { direction: 'left', angle: 270, style: { clipPath: 'polygon(0 1%, 48% 50%, 0 99%)' }, arrow: [18, 50] },
      { direction: 'right', angle: 90, style: { clipPath: 'polygon(100% 1%, 100% 99%, 52% 50%)' }, arrow: [82, 50] },
      { direction: 'back', angle: 180, style: { clipPath: 'polygon(1% 100%, 50% 52%, 99% 100%)' }, arrow: [50, 82] },
    ])

const { t } = useI18n()

// Direction bits of the sectors held on the pad (0 = nothing held).
const model = defineModel<number>({ default: 0 })

const root = useTemplateRef<HTMLElement>('root')

// Sector under each finger, oldest press first; none while a finger is in the stop circle.
const fingers = shallowRef<ReadonlyMap<number, Option<HeldDirection>>>(new Map())

function heldDirections(map: ReadonlyMap<number, Option<HeldDirection>>): HeldDirection[] {
  return [...map.values()].flatMap(sector => sector.exist ? [sector.value] : [])
}

function isHeld(direction: HeldDirection): boolean {
  return heldDirections(fingers.value).includes(direction)
}

function update(next: ReadonlyMap<number, Option<HeldDirection>>): void {
  fingers.value = next
  model.value = resolveDirection(heldDirections(next))
}

// Sector of a finger from its offset to the centre of the pad, wherever the finger is.
function sectorOf(event: PointerEvent): Option<HeldDirection> {
  const element = wrapOption(root.value)
  if (!element.exist)
    return none()
  const rect = element.value.getBoundingClientRect()
  return padSector(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2))
}

function onPointerDown(event: PointerEvent): void {
  const target = event.currentTarget
  if (target instanceof HTMLElement && typeof target.setPointerCapture === 'function')
    target.setPointerCapture(event.pointerId)
  update(new Map(fingers.value).set(event.pointerId, sectorOf(event)))
}

function onPointerMove(event: PointerEvent): void {
  if (!fingers.value.has(event.pointerId))
    return
  update(new Map(fingers.value).set(event.pointerId, sectorOf(event)))
}

function onRelease(event: PointerEvent): void {
  if (!fingers.value.has(event.pointerId))
    return
  const next = new Map(fingers.value)
  next.delete(event.pointerId)
  update(next)
}
</script>
