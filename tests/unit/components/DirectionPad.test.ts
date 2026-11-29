import type { VueWrapper } from '@vue/test-utils'
import { none } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { DIRECTION } from '@/ble/mouse-protocol'
import DirectionPad from '@/components/DirectionPad.vue'
import { PAD_STOP_RADIUS } from '@/controller/direction'
import { setLocale } from '@/i18n'

// The pad is 300 × 300 at the origin in these tests, so its centre is (150, 150).
const LAYOUTS = ['cross', 'paw'] as const
const CENTRE = 150
// The centre is drawn as large as the stop circle and stays within the 64 px bound.
const STOP_DIAMETER = 2 * PAD_STOP_RADIUS
const RECT = { left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0 }

function mountPad(layout?: 'cross' | 'paw'): VueWrapper {
  const wrapper = mount(DirectionPad, { props: { layout } })
  wrapper.get('.direction-pad').element.getBoundingClientRect = () => ({ ...RECT, toJSON: () => RECT })
  return wrapper
}

function lastValue(wrapper: VueWrapper): unknown {
  const events = wrapper.emitted('update:modelValue') ?? []
  return events.at(-1)?.[0]
}

// Finger positions as an offset from the centre of the pad.
const UP = [0, -100] as const
const DOWN = [0, 100] as const
const LEFT = [-100, 0] as const
const RIGHT = [100, 0] as const

async function touch(wrapper: VueWrapper, event: string, [dx, dy]: readonly [number, number], pointerId = 1): Promise<void> {
  await wrapper.trigger(event, { pointerId, clientX: CENTRE + dx, clientY: CENTRE + dy })
}

describe('directionPad', () => {
  afterEach(async () => {
    await setLocale('de', { storage: none() })
  })

  it('labels the pad as a group in English after switching locale', async () => {
    await setLocale('en', { storage: none() })
    const wrapper = mountPad()
    expect(wrapper.attributes('aria-label')).toBe('Direction pad')
    expect(wrapper.attributes('role')).toBe('group')
  })

  it('has no buttons, four hidden sectors and a hidden centre of at most 64 px', () => {
    const wrapper = mountPad()
    expect(wrapper.findAll('button')).toHaveLength(0)
    const sectors = wrapper.findAll('.pad-sector')
    expect(sectors.map(sector => sector.attributes('data-direction'))).toEqual(['forward', 'left', 'right', 'back'])
    expect(sectors.every(sector => sector.attributes('aria-hidden') === 'true')).toBe(true)
    const centre = wrapper.get('.pad-paw')
    expect(centre.attributes('aria-hidden')).toBe('true')
    expect(centre.attributes('style')).toContain(`width: ${STOP_DIAMETER}px`)
    expect(centre.attributes('style')).toContain(`height: ${STOP_DIAMETER}px`)
    expect(STOP_DIAMETER).toBeLessThanOrEqual(64)
  })

  it('drives nothing on the drawn centre and drives just past its edge', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', [0, -(STOP_DIAMETER / 2 - 1)])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await touch(wrapper, 'pointermove', [0, -(STOP_DIAMETER / 2 + 1)])
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
  })

  it('is a square of up to 340 px', () => {
    expect(mountPad().classes()).toEqual(expect.arrayContaining(['aspect-square', 'w-full', 'max-w-[340px]', 'touch-none', 'select-none']))
  })

  it('draws the paw look on the same surface with four beans and a small hidden centre', () => {
    const wrapper = mountPad('paw')
    expect(wrapper.attributes('data-layout')).toBe('paw')
    expect(wrapper.findAll('.pad-sector').map(sector => sector.attributes('data-direction'))).toEqual(['forward', 'left', 'right', 'back'])
    expect(wrapper.findAll('.pad-sector').every(sector => sector.classes().includes('rounded-full'))).toBe(true)
    const centre = wrapper.get('.pad-paw')
    expect(centre.attributes('aria-hidden')).toBe('true')
    expect(centre.attributes('style')).toContain(`width: ${STOP_DIAMETER}px`)
    expect(centre.find('svg').exists()).toBe(false)
    expect(wrapper.classes()).toContain('max-w-[340px]')
  })

  it('sets data-layout to cross by default', () => {
    expect(mountPad().attributes('data-layout')).toBe('cross')
  })

  it.each(LAYOUTS.flatMap(layout => [
    [layout, 'forward', UP, DIRECTION.forward],
    [layout, 'left', LEFT, DIRECTION.left],
    [layout, 'right', RIGHT, DIRECTION.right],
    [layout, 'back', DOWN, DIRECTION.back],
  ] as const))('(%s) drives %s from a finger on that side and lights its sector', async (layout, direction, offset, bit) => {
    const wrapper = mountPad(layout)
    await touch(wrapper, 'pointerdown', offset)
    expect(lastValue(wrapper)).toBe(bit)
    expect(wrapper.get(`[data-direction="${direction}"]`).classes()).toContain('held')
    expect(wrapper.findAll('.held')).toHaveLength(1)
  })

  it('follows a finger that moves between sectors', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', UP)
    await touch(wrapper, 'pointermove', RIGHT)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await touch(wrapper, 'pointermove', DOWN)
    expect(lastValue(wrapper)).toBe(DIRECTION.back)
  })

  it.each(LAYOUTS)('keeps driving when the finger slides far past the edge of the pad (%s)', async (layout) => {
    const wrapper = mountPad(layout)
    await touch(wrapper, 'pointerdown', UP)
    await touch(wrapper, 'pointermove', [900, 40])
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await touch(wrapper, 'pointermove', [-30, -2000])
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
  })

  it('drives nothing in the stop circle, also when the finger starts there', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', [3, -3])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.findAll('.held')).toHaveLength(0)
    await touch(wrapper, 'pointermove', LEFT)
    expect(lastValue(wrapper)).toBe(DIRECTION.left)
    await touch(wrapper, 'pointermove', [-4, 4])
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    expect(wrapper.findAll('.held')).toHaveLength(0)
  })

  it('ignores moves of a finger that is not on the pad', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointermove', UP)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('releases on %s', async (event) => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', UP)
    await touch(wrapper, event, UP)
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    expect(wrapper.findAll('.held')).toHaveLength(0)
  })

  it('ignores a release of an unknown pointer', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', DOWN)
    await touch(wrapper, 'pointerup', DOWN, 9)
    expect(lastValue(wrapper)).toBe(DIRECTION.back)
  })

  it.each(LAYOUTS)('lets the newest of two fingers drive and falls back when it lifts (%s)', async (layout) => {
    const wrapper = mountPad(layout)
    await touch(wrapper, 'pointerdown', UP, 1)
    await touch(wrapper, 'pointerdown', RIGHT, 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await touch(wrapper, 'pointerup', RIGHT, 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
  })

  it('keeps the press order of a finger that passes through the stop circle', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', UP, 1)
    await touch(wrapper, 'pointerdown', RIGHT, 2)
    await touch(wrapper, 'pointermove', [0, 0], 1)
    await touch(wrapper, 'pointermove', UP, 1)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
  })

  it('lets an older finger drive while the newest one is in the stop circle', async () => {
    const wrapper = mountPad()
    await touch(wrapper, 'pointerdown', UP, 1)
    await touch(wrapper, 'pointerdown', [0, 0], 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
    await touch(wrapper, 'pointermove', LEFT, 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.left)
  })
})
