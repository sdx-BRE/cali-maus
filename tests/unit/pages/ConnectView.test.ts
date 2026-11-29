import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import ShowcaseCard from '@/components/ShowcaseCard.vue'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import ConnectView from '@/pages/ConnectView.vue'

const storage: SettingsStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

function fakeBluetooth(requestDevice: MouseBluetooth['requestDevice']): MouseBluetooth {
  return { requestDevice }
}

function workingDevice() {
  const characteristic: MouseCharacteristic = {
    properties: { write: true, writeWithoutResponse: false, notify: true },
    writeValueWithResponse: async () => {},
    writeValueWithoutResponse: async () => {},
    startNotifications: async () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const gatt: MouseGatt = {
    connected: false,
    connect: async () => {
      gatt.connected = true
      return gatt
    },
    disconnect: () => {
      gatt.connected = false
    },
    getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }),
  }
  return { name: 'pets', gatt, addEventListener: () => {}, removeEventListener: () => {} }
}

function use(bluetooth: MouseBluetooth | undefined): void {
  resetMouseForTesting(some({ bluetooth: bluetooth ? some(bluetooth) : none(), storage: some(storage) }))
}

describe('connectView', () => {
  beforeEach(() => {
    resetMouseForTesting()
  })

  it('shows the button and no hint when Web Bluetooth is supported', () => {
    use(fakeBluetooth(async () => workingDevice()))
    const wrapper = mount(ConnectView)

    expect(wrapper.get('h1').text()).toBe('CaliMaus')
    expect(wrapper.get('.subtitle').text()).toBe('Du lenkst, deine Katze jagt. Steuere den MORE FOR Mouse Racer direkt von hier.')
    expect(wrapper.findAll('.step').map(step => step.find('span:last-child').text())).toEqual([
      'Schalte die Maus ein.',
      'Tippe auf „Verbinden“.',
      'Such „pets“ in der Liste und tippe darauf.',
    ])
    expect(wrapper.get('button').text()).toBe('Verbinden')
    expect(wrapper.find('.hint').exists()).toBe(false)
    expect(wrapper.find('.error').exists()).toBe(false)
    expect(wrapper.findComponent(ShowcaseCard).exists()).toBe(true)
  })

  it('shows the hint and no button without Web Bluetooth', () => {
    use(undefined)
    const wrapper = mount(ConnectView)

    expect(wrapper.get('.hint').text()).toBe('Hier klappt es leider nicht: Dieser Browser kennt kein Web Bluetooth. Nimm Chrome oder Edge, auf dem iPhone die kostenlose App Bluefy.')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.findComponent(ShowcaseCard).exists()).toBe(true)
  })

  it('shows the connecting state while the connection is being made', async () => {
    let release: (device: ReturnType<typeof workingDevice>) => void = () => {}
    use(fakeBluetooth(async () => new Promise((resolve) => {
      release = resolve
    })))
    const wrapper = mount(ConnectView)

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').text()).toBe('Verbinde …')
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()

    release(workingDevice())
    await flushPromises()

    expect(wrapper.find('.error').exists()).toBe(false)
    expect(wrapper.find('.error').exists()).toBe(false)
  })

  it('shows the failed text with the details line when the connect fails', async () => {
    use(fakeBluetooth(async () => {
      throw new Error('boom')
    }))
    const wrapper = mount(ConnectView)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('.error').text()).toBe('Das hat leider nicht geklappt. Schalte die Maus kurz aus und wieder ein, dann versuch es nochmal.')
    expect(wrapper.get('.details').text()).toBe('Details: chooser: boom')
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
  })

  it('shows the busy text when a connection is already made', async () => {
    use(fakeBluetooth(async () => workingDevice()))
    await useMouse().connect()
    const wrapper = mount(ConnectView)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('.error').text()).toBe('Einen Moment, die Verbindung wird schon aufgebaut.')
    expect(wrapper.find('.details').exists()).toBe(false)
  })

  it('shows the cancelled text when the attempt is cancelled', async () => {
    let release: (device: ReturnType<typeof workingDevice>) => void = () => {}
    use(fakeBluetooth(async () => new Promise((resolve) => {
      release = resolve
    })))
    const wrapper = mount(ConnectView)

    await wrapper.get('button').trigger('click')
    useMouse().disconnect()
    release(workingDevice())
    await flushPromises()

    expect(wrapper.get('.error').text()).toBe('Du hast keine Maus ausgewählt. Tipp nochmal auf „Verbinden“ und wähl „pets“ aus der Liste.')
  })

  it('clears the error on the next attempt', async () => {
    let attempts = 0
    use(fakeBluetooth(async () => {
      attempts += 1
      if (attempts === 1)
        throw new Error('first')
      return workingDevice()
    }))
    const wrapper = mount(ConnectView)

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.error').exists()).toBe(true)

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.error').exists()).toBe(false)
  })
})
