import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createRouter, createWebHistory } from 'vue-router'
import InfoView from '@/pages/InfoView.vue'

async function mountInfo(pushFirst: boolean) {
  const stub = { template: '<div />' }
  const router = createRouter({
    history: createWebHistory('/'),
    routes: [
      { path: '/', name: 'connect', component: stub },
      { path: '/controller', name: 'controller', component: stub },
      { path: '/info', name: 'info', component: InfoView },
    ],
  })
  if (pushFirst) {
    await router.push('/controller')
    await router.push('/info')
  }
  else {
    await router.push('/info')
  }
  await router.isReady()
  const wrapper = mount(InfoView, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('infoView', () => {
  it('shows what the app is, the browsers and four language steps', async () => {
    const { wrapper } = await mountInfo(false)
    const text = wrapper.text()
    expect(text).toContain('Über CaliMaus')
    expect(text).toContain('Web Bluetooth')
    expect(text).toContain('Warum CaliMaus?')
    expect(text).toContain('Wegen Cali, unserer dreifarbigen Glückskatze.')
    expect(wrapper.findAll('.step')).toHaveLength(4)
  })

  it('links to the repository', async () => {
    const { wrapper } = await mountInfo(false)
    const link = wrapper.get('.repository-link')
    expect(link.attributes('href')).toBe('https://github.com/sdx-BRE/cali-maus')
    expect(link.attributes('rel')).toContain('noopener')
  })

  it('goes back to the previous page', async () => {
    const { wrapper, router } = await mountInfo(true)
    await wrapper.get('.back-button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('controller')
  })

  it('goes to connect when there is no previous page', async () => {
    const { wrapper, router } = await mountInfo(false)
    await wrapper.get('.back-button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('connect')
  })
})
