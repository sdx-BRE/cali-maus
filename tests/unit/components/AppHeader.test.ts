import { none, some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import { resetAppearanceForTesting } from '@/composables/useAppearance'

async function setup() {
  resetAppearanceForTesting(some({ storage: none(), systemScheme: none() }))
  // A stub router: the real `info` route arrives with its own task.
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/info', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  const wrapper = mount(AppHeader, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

describe('appHeader', () => {
  beforeEach(() => {
    document.documentElement.className = ''
  })

  afterEach(() => {
    resetAppearanceForTesting()
    document.body.innerHTML = ''
  })

  it('shows the logo, the mode toggle, the settings button and the info link', async () => {
    const { wrapper } = await setup()
    const logo = wrapper.find('img.logo')
    expect(logo.attributes('alt')).toBe('CaliMaus')
    expect(wrapper.find('.wordmark').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Cat Racer')
    expect(wrapper.findAll('.mode-option')).toHaveLength(3)
    expect(wrapper.find('.settings-button').attributes('aria-label')).toBe('Einstellungen')
    const info = wrapper.find('a.info-link')
    expect(info.attributes('href')).toBe('/info')
    expect(info.attributes('aria-label')).toBe('Info')
  })

  it('opens the settings dialog from the settings button', async () => {
    const { wrapper } = await setup()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    await wrapper.find('.settings-button').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('navigates to the info page', async () => {
    const { router, wrapper } = await setup()
    await wrapper.find('a.info-link').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/info')
  })
})
