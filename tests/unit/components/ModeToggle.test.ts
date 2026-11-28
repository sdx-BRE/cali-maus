import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ModeToggle from '@/components/ModeToggle.vue'
import { resetAppearanceForTesting } from '@/composables/useAppearance'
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

function setup() {
  const storage = memoryStorage()
  resetAppearanceForTesting(some({ storage: some(storage), systemScheme: none() }))
  const wrapper = mount(ModeToggle, { attachTo: document.body })
  return { storage, wrapper }
}

function savedMode(storage: ReturnType<typeof memoryStorage>): unknown {
  const raw = storage.data.get(APPEARANCE_SETTINGS_KEY)
  return raw === undefined ? undefined : (JSON.parse(raw) as { mode: string }).mode
}

describe('modeToggle', () => {
  beforeEach(() => {
    document.documentElement.className = ''
  })

  afterEach(() => {
    resetAppearanceForTesting()
    document.body.innerHTML = ''
  })

  it('shows three labelled choices with system selected by default', () => {
    const { wrapper } = setup()
    const items = wrapper.findAll('button')
    expect(items.map(item => item.attributes('aria-label'))).toEqual(['Hell', 'Dunkel', 'Automatisch'])
    expect(items.map(item => item.attributes('data-state'))).toEqual(['off', 'off', 'on'])
  })

  it('saves and applies dark, then light, then system', async () => {
    const { storage, wrapper } = setup()
    const [light, dark, system] = wrapper.findAll('button')

    await dark!.trigger('click')
    expect(savedMode(storage)).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(dark!.attributes('data-state')).toBe('on')

    await light!.trigger('click')
    expect(savedMode(storage)).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await system!.trigger('click')
    expect(savedMode(storage)).toBe('system')
  })

  it('ignores an empty update and keeps the mode', async () => {
    const { storage, wrapper } = setup()
    const [, dark] = wrapper.findAll('button')
    await dark!.trigger('click')
    // Pressing the selected item again asks the group to unselect it.
    await dark!.trigger('click')
    expect(savedMode(storage)).toBe('dark')
    expect(dark!.attributes('data-state')).toBe('on')
  })
})
