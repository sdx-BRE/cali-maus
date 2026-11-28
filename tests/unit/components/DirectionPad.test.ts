import type { VueWrapper } from '@vue/test-utils'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { DIRECTION } from '@/ble/mouse-protocol'
import DirectionPad from '@/components/DirectionPad.vue'

function lastValue(wrapper: VueWrapper): unknown {
  const events = wrapper.emitted('update:modelValue') ?? []
  return events.at(-1)?.[0]
}

async function press(wrapper: VueWrapper, direction: string, pointerId = 1): Promise<void> {
  await wrapper.get(`[data-direction="${direction}"]`).trigger('pointerdown', { pointerId })
}

describe('directionPad', () => {
  it('renders 8 labelled buttons with diagonals on', () => {
    const wrapper = mount(DirectionPad)
    expect(wrapper.findAll('button')).toHaveLength(8)
    expect(wrapper.get('[data-direction="forward"]').attributes('aria-label')).toBe('Vorwärts')
  })

  it('holds a direction on pointerdown and releases on pointerup', async () => {
    const wrapper = mount(DirectionPad)
    await press(wrapper, 'forward')
    expect(lastValue(wrapper)).toBe(DIRECTION.forward)
    expect(wrapper.get('[data-direction="forward"]').classes()).toContain('held')
    await wrapper.get('[data-direction="forward"]').trigger('pointerup', { pointerId: 1 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    expect(wrapper.get('[data-direction="forward"]').classes()).not.toContain('held')
  })

  it('holds a diagonal button as combined bits', async () => {
    const wrapper = mount(DirectionPad)
    await press(wrapper, 'forwardLeft')
    expect(lastValue(wrapper)).toBe(DIRECTION.forwardLeft)
  })

  it('releases on pointercancel and lostpointercapture', async () => {
    const wrapper = mount(DirectionPad)
    await press(wrapper, 'left')
    await wrapper.get('[data-direction="left"]').trigger('pointercancel', { pointerId: 1 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
    await press(wrapper, 'right', 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.right)
    await wrapper.get('[data-direction="right"]').trigger('lostpointercapture', { pointerId: 2 })
    expect(lastValue(wrapper)).toBe(DIRECTION.stop)
  })

  it('ignores a release of an unknown pointer', async () => {
    const wrapper = mount(DirectionPad)
    await press(wrapper, 'back')
    await wrapper.get('[data-direction="back"]').trigger('pointerup', { pointerId: 9 })
    expect(lastValue(wrapper)).toBe(DIRECTION.back)
  })

  it('combines two pointers on different buttons', async () => {
    const wrapper = mount(DirectionPad)
    await press(wrapper, 'forward', 1)
    await press(wrapper, 'right', 2)
    expect(lastValue(wrapper)).toBe(DIRECTION.forwardRight)
  })

  it('hides the 4 diagonal buttons with diagonals off', () => {
    const wrapper = mount(DirectionPad, { props: { diagonals: false } })
    expect(wrapper.findAll('button')).toHaveLength(4)
    expect(wrapper.find('[data-direction="forwardLeft"]').exists()).toBe(false)
  })
})
