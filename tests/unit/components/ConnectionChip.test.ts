import type { ConnectionState } from '@/ble/mouse-connection'
import { none } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ConnectionChip from '@/components/ConnectionChip.vue'
import { setLocale } from '@/i18n'

const state = vi.hoisted(() => ({ ref: undefined as unknown as { value: ConnectionState } }))

vi.mock('@/composables/useMouse', async () => {
  const { shallowRef: make } = await import('vue')
  state.ref = make<ConnectionState>('idle')
  return { useMouse: () => ({ state: state.ref }) }
})

interface ChipProps {
  status?: boolean
}

function mountChip(props: ChipProps = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/connection', name: 'connection', component: { template: '<div />' } }],
  })
  return mount(ConnectionChip, { props, global: { plugins: [router] } })
}

describe('connectionChip', () => {
  beforeEach(async () => {
    await setLocale('de', { storage: none() })
    state.ref.value = 'idle'
  })

  it.each([
    ['connected', 'Verbunden', 'bg-accent'],
    ['connecting', 'Verbinde …', 'bg-warn'],
    ['reconnecting', 'Verbinde neu …', 'bg-warn'],
    ['idle', 'Getrennt', 'bg-muted'],
  ] as const)('shows the %s state', (value, label, colour) => {
    state.ref.value = value
    const wrapper = mountChip()
    expect(wrapper.text()).toBe(label)
    expect(wrapper.attributes('data-state')).toBe(value)
    expect(wrapper.find('.dot').classes()).toContain(colour)
  })

  it('links to the connection page by default', () => {
    const wrapper = mountChip()
    expect(wrapper.find('a').exists()).toBe(true)
    expect(wrapper.attributes('href')).toBe('/connection')
  })

  it('is a plain status without a link in status mode', () => {
    const wrapper = mountChip({ status: true })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.attributes('href')).toBeUndefined()
  })

  it('follows the connection state', async () => {
    const wrapper = mountChip()
    state.ref.value = 'connected'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toBe('Verbunden')
  })
})
