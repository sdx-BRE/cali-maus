import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { SliderRoot } from 'reka-ui'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SPEED_MAX, SPEED_MIN } from '@/ble/mouse-protocol'
import SettingsDialog from '@/components/SettingsDialog.vue'
import { resetAppearanceForTesting, useAppearance } from '@/composables/useAppearance'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import { setLocale } from '@/i18n'
import { APPEARANCE_SETTINGS_KEY } from '@/settings/appearance-settings'

function memoryStorage(): SettingsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

async function setup(open = true) {
  const storage = memoryStorage()
  resetAppearanceForTesting(some({ storage: some(storage), systemScheme: none() }))
  resetMouseForTesting(some({ bluetooth: none(), storage: some(memoryStorage()) }))
  const wrapper = mount(SettingsDialog, { attachTo: document.body, props: { open } })
  await flushPromises()
  return { storage, wrapper }
}

function dialog(): HTMLElement | null {
  return document.body.querySelector('.bottom-sheet-content')
}

describe('settingsDialog', () => {
  beforeEach(async () => {
    document.documentElement.className = ''
    await setLocale('de', { storage: none() })
  })

  afterEach(() => {
    resetAppearanceForTesting()
    resetMouseForTesting()
    document.body.innerHTML = ''
  })

  it('renders nothing while closed and the titled sheet once open', async () => {
    const { wrapper } = await setup(false)
    expect(dialog()).toBeNull()

    await wrapper.setProps({ open: true })
    expect(dialog()).not.toBeNull()
    expect(document.body.textContent).toContain('Einstellungen')
  })

  it('shows the four palettes with the default selected', async () => {
    await setup()
    const tiles = [...document.body.querySelectorAll('.palette-tile')]
    expect(tiles.map(tile => tile.textContent.trim())).toEqual(['Katzenminze', 'Wollknäuel', 'Siam', 'Tigerkatze'])
    expect(tiles.map(tile => tile.getAttribute('data-state'))).toEqual(['checked', 'unchecked', 'unchecked', 'unchecked'])
  })

  it('applies and saves the chosen palette', async () => {
    const { storage } = await setup()
    const tiles = document.body.querySelectorAll<HTMLElement>('.palette-tile')
    tiles[2]!.click()
    await flushPromises()

    expect(document.documentElement.dataset.palette).toBe('siam')
    expect(JSON.parse(storage.data.get(APPEARANCE_SETTINGS_KEY) ?? '{}')).toMatchObject({ palette: 'siam' })
    expect(tiles[2]!.getAttribute('data-state')).toBe('checked')
  })

  it('applies and saves the chosen pad layout', async () => {
    const { storage } = await setup()
    const tiles = document.body.querySelectorAll<HTMLElement>('.pad-layout-tile')
    expect(tiles).toHaveLength(2)
    expect(tiles[0]!.getAttribute('data-state')).toBe('checked')
    tiles[1]!.click()
    await flushPromises()

    expect(useAppearance().settings.value.padLayout).toBe('paw')
    expect(JSON.parse(storage.data.get(APPEARANCE_SETTINGS_KEY) ?? '{}')).toMatchObject({ padLayout: 'paw' })
    expect(tiles[1]!.getAttribute('data-state')).toBe('checked')
  })

  it('shows the stored speed and stores the speed from the slider', async () => {
    const { wrapper } = await setup()
    const output = document.body.querySelector('.speed-value')!
    expect(output.textContent?.trim()).toBe(String(useMouse().settings.value.speed))

    wrapper.getComponent(SliderRoot).vm.$emit('update:modelValue', [20])
    await flushPromises()
    expect(useMouse().settings.value.speed).toBe(20)
    expect(output.textContent?.trim()).toBe('20')

    wrapper.getComponent(SliderRoot).vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(useMouse().settings.value.speed).toBe(20)
  })

  it('puts the speed between the pad layout and the debug switch and keeps swipes off the slider', async () => {
    await setup()
    const layout = document.body.querySelector('.pad-layout-group')!
    const speed = document.body.querySelector('.speed-input')!
    const debug = document.body.querySelector('.debug-switch')!

    expect(layout.compareDocumentPosition(speed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(speed.compareDocumentPosition(debug) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(speed.hasAttribute('data-reka-swipe-ignore')).toBe(true)
  })

  it('labels the speed and limits the slider to the protocol range', async () => {
    const { wrapper } = await setup()
    const heading = document.body.querySelector('#settings-speed')!
    expect(heading.textContent?.trim()).toBe('Geschwindigkeit')
    expect(document.body.querySelector('.speed-value')!.getAttribute('aria-labelledby')).toBe('settings-speed')
    expect(document.body.querySelector('.speed-input [role="slider"]')!.getAttribute('aria-label')).toBe('Geschwindigkeit')
    expect(wrapper.getComponent(SliderRoot).props()).toMatchObject({ min: SPEED_MIN, max: SPEED_MAX, step: 1 })
  })

  it('switches the debug mode on and off', async () => {
    await setup()
    const toggle = document.body.querySelector<HTMLElement>('.debug-input')!
    expect(useMouse().settings.value.debug).toBe(false)

    toggle.click()
    await flushPromises()
    expect(useMouse().settings.value.debug).toBe(true)
    expect(toggle.getAttribute('data-state')).toBe('checked')

    toggle.click()
    await flushPromises()
    expect(useMouse().settings.value.debug).toBe(false)
  })

  it('switches the texts to English when English is chosen', async () => {
    await setup()
    const trigger = document.body.querySelector<HTMLElement>('.language-trigger')!
    expect(trigger.textContent).toContain('Deutsch')

    trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse', ctrlKey: false }))
    await flushPromises()
    const english = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(item => item.textContent.includes('English'))
    english!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' }))
    english!.click()
    await flushPromises()

    expect(document.body.textContent).toContain('Settings')
    expect(document.body.textContent).toContain('Yarn')
  })

  it('closes with the close button', async () => {
    const { wrapper } = await setup()
    document.body.querySelector<HTMLElement>('.close-button')!.click()
    await flushPromises()

    expect(wrapper.emitted('update:open')).toEqual([[false]])
    expect(dialog()).toBeNull()
  })
})
