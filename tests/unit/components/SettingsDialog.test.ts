import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import SettingsDialog from '@/components/SettingsDialog.vue'
import { resetAppearanceForTesting, useAppearance } from '@/composables/useAppearance'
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
