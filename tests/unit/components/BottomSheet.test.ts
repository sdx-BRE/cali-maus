import { none } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import BottomSheet from '@/components/BottomSheet.vue'
import { setLocale } from '@/i18n'

async function setup(open = true) {
  const wrapper = mount(BottomSheet, {
    attachTo: document.body,
    props: { open, title: 'Sheet title', description: 'Sheet description' },
    slots: { default: '<p class="sheet-body">Hello sheet</p>' },
  })
  await flushPromises()
  return wrapper
}

function sheet(): HTMLElement | null {
  return document.body.querySelector('.bottom-sheet-content')
}

describe('bottomSheet', () => {
  beforeEach(async () => {
    await setLocale('en', { storage: none() })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders nothing while closed and opens through v-model:open', async () => {
    const wrapper = await setup(false)
    expect(sheet()).toBeNull()

    await wrapper.setProps({ open: true })
    expect(sheet()).not.toBeNull()
    expect(sheet()!.getAttribute('role')).toBe('dialog')

    await wrapper.setProps({ open: false })
    await flushPromises()
    expect(sheet()).toBeNull()
  })

  it('renders the title and the slot content', async () => {
    await setup()
    expect(document.body.querySelector('[role="dialog"]')!.textContent).toContain('Sheet title')
    expect(sheet()!.querySelector('.sheet-body')!.textContent).toBe('Hello sheet')
  })

  it('closes with the close button and emits update:open', async () => {
    const wrapper = await setup()
    const button = document.body.querySelector<HTMLElement>('.close-button')!
    expect(button.getAttribute('aria-label')).toBe('Close')
    button.click()
    await flushPromises()

    expect(wrapper.emitted('update:open')).toEqual([[false]])
    expect(sheet()).toBeNull()
  })

  it('closes with Escape', async () => {
    const wrapper = await setup()
    sheet()!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }))
    await flushPromises()

    expect(wrapper.emitted('update:open')).toEqual([[false]])
  })
})
