import type { VueWrapper } from '@vue/test-utils'
import { none } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { DIRECTION } from '@/ble/mouse-protocol'
import DirectionPad from '@/components/DirectionPad.vue'
import { setLocale } from '@/i18n'

const LAYOUTS = ['cross', 'paw'] as const

function lastValue(wrapper: VueWrapper): unknown {
  const events = wrapper.emitted('update:modelValue') ?? []
  return events.at(-1)?.[0]
}

async function press(wrapper: VueWrapper, direction: string, pointerId = 1): Promise<void> {
  await wrapper.get(`[data-direction="${direction}"]`).trigger('pointerdown', { pointerId })
}

describe('directionPad', () => {
  afterEach(async () => {
    await setLocale('de', { storage: none() })
  })

  it('labels the pad and its buttons in English after switching locale', async () => {
    await setLocale('en', { storage: none() })
    const wrapper = mount(DirectionPad)
    expect(wrapper.get('.direction-pad').attributes('aria-label')).toBe('Direction pad')
    const labels = wrapper.findAll('button').map(button => button.attributes('aria-label'))
    expect(labels).toEqual(['Forward', 'Left', 'Right', 'Back'])
  })

  it('renders 4 labelled buttons for the basic directions', () => {
    const wrapper = mount(DirectionPad)
    const labels = wrapper.findAll('button').map(button => [button.attributes('data-direction'), button.attributes('aria-label')])
    expect(labels).toEqual([
      ['forward', 'Vorwärts'],
      ['left', 'Links'],
      ['right', 'Rechts'],
      ['back', 'Rückwärts'],
    ])
  })

  it('shows a decorative paw in the centre that is hidden from assistive tech and not a button', () => {
    const wrapper = mount(DirectionPad)
    const paw = wrapper.get('.pad-paw')
    expect(paw.attributes('aria-hidden')).toBe('true')
    expect(paw.element.tagName).not.toBe('BUTTON')
    expect(wrapper.findAll('button')).toHaveLength(4)
  })

  it('sets data-layout to cross by default and to paw when passed', () => {
    expect(mount(DirectionPad).get('.direction-pad').attributes('data-layout')).toBe('cross')
    const paw = mount(DirectionPad, { props: { layout: 'paw' } })
    expect(paw.get('.direction-pad').attributes('data-layout')).toBe('paw')
  })

  it.each(LAYOUTS)('holds a direction on pointerdown and releases on pointerup (%s)', async (layout) => {
    const wrapper = mount(DirectionPad, { props: { layout } })
    await press(wrapper, 'forward')
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
    expect(wrapper.get('[data-direction="forward"]').classes()).toContain('held')
    await wrapper.get('[data-direction="forward"]').trigger('pointerup', { pointerId: 1 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    expect(wrapper.get('[data-direction="forward"]').classes()).not.toContain('held')
  })

  it.each(LAYOUTS)('releases on pointercancel and lostpointercapture (%s)', async (layout) => {
    const wrapper = mount(DirectionPad, { props: { layout } })
    await press(wrapper, 'left')
    await wrapper.get('[data-direction="left"]').trigger('pointercancel', { pointerId: 1 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    await press(wrapper, 'right', 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await wrapper.get('[data-direction="right"]').trigger('lostpointercapture', { pointerId: 2 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
  })

  it.each(LAYOUTS)('ignores a release of an unknown pointer (%s)', async (layout) => {
    const wrapper = mount(DirectionPad, { props: { layout } })
    await press(wrapper, 'back')
    await wrapper.get('[data-direction="back"]').trigger('pointerup', { pointerId: 9 })
    expect(lastValue(wrapper)).toBe(DIRECTION.back)
  })

  it.each(LAYOUTS)('lets the newest of two held buttons drive (%s)', async (layout) => {
    const wrapper = mount(DirectionPad, { props: { layout } })
    await press(wrapper, 'forward', 1)
    await press(wrapper, 'right', 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await wrapper.get('[data-direction="right"]').trigger('pointerup', { pointerId: 2 })
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
  })

  it('draws the paw layout with a non-interactive centre pad and four keys that keep their directions', () => {
    const wrapper = mount(DirectionPad, { props: { layout: 'paw' } })
    const centre = wrapper.get('.pad-paw')
    expect(centre.attributes('aria-hidden')).toBe('true')
    expect(centre.element.tagName).not.toBe('BUTTON')
    const directions = wrapper.findAll('button').map(button => button.attributes('data-direction'))
    expect(directions).toEqual(['forward', 'left', 'right', 'back'])
  })

  it('draws the paw cluster only for the paw layout and the cross otherwise', () => {
    const cross = mount(DirectionPad)
    expect(cross.get('.direction-pad').classes()).toContain('w-[276px]')
    expect(cross.get('.pad-paw').find('svg').exists()).toBe(true)

    const paw = mount(DirectionPad, { props: { layout: 'paw' } })
    expect(paw.get('.direction-pad').classes()).toContain('w-[292px]')
    expect(paw.get('.pad-paw').find('svg').exists()).toBe(false)
  })
})
