import { none } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import logoUrl from '@/assets/brand/calimaus-small.svg'
import AppFooter from '@/components/AppFooter.vue'
import { setLocale } from '@/i18n'

async function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/info', name: 'info', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  const wrapper = mount(AppFooter, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('appFooter', () => {
  beforeEach(async () => {
    await setLocale('de', { storage: none() })
  })

  it('is a labelled footer with a decorative logo', async () => {
    const wrapper = await setup()
    expect(wrapper.get('footer.app-footer').attributes('aria-label')).toBe('Fußzeile')
    const logo = wrapper.get('img.footer-logo')
    expect(logo.attributes('alt')).toBe('')
    expect(logo.attributes('src')).toBe(logoUrl)
  })

  it('links to the info page', async () => {
    const wrapper = await setup()
    const link = wrapper.get('.footer-info')
    expect(link.attributes('href')).toBe('/info')
    expect(link.text()).toBe('Info')
  })

  it('opens the repository and the issues in a new tab', async () => {
    const wrapper = await setup()
    const github = wrapper.get('.footer-github')
    expect(github.attributes('href')).toBe('https://github.com/sdx-BRE/cali-maus')
    expect(github.attributes('target')).toBe('_blank')
    expect(github.attributes('rel')).toBe('noopener noreferrer')
    expect(github.text()).toBe('GitHub')

    const contribute = wrapper.get('.footer-contribute')
    expect(contribute.attributes('href')).toBe('https://github.com/sdx-BRE/cali-maus/issues')
    expect(contribute.attributes('target')).toBe('_blank')
    expect(contribute.attributes('rel')).toBe('noopener noreferrer')
    expect(contribute.text()).toBe('Mitmachen erwünscht')
  })
})
