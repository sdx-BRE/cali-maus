import { none } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import ShowcaseCard from '@/components/ShowcaseCard.vue'
import { setLocale } from '@/i18n'

describe('showcaseCard', () => {
  beforeEach(async () => {
    await setLocale('en', { storage: none() })
  })

  it('shows the heading, the story and the hero image with its alt text', () => {
    const wrapper = mount(ShowcaseCard)
    expect(wrapper.find('h2').text()).toBe('Why CaliMaus exists')
    expect(wrapper.find('.story').text()).toContain('Bluefy')
    expect(wrapper.find('.story').text()).toContain('MORE FOR Mouse Racer')
    expect(wrapper.find('img').attributes('alt')).toBe('A cat watching the grey toy mouse')
  })

  it.each([
    ['.product-link', 'https://www.fressnapf.de/p/more-app-gesteuerter-mouse-racer-1298037/'],
    ['.repository-link', 'https://github.com/sdx-BRE/cali-maus'],
  ])('opens %s in a new tab', (selector, href) => {
    const link = mount(ShowcaseCard).find(selector)
    expect(link.attributes('href')).toBe(href)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
  })

  it('translates the alt text', async () => {
    await setLocale('de', { storage: none() })
    expect(mount(ShowcaseCard).find('img').attributes('alt')).toBe('Eine Katze schaut auf die graue Spielzeugmaus')
  })
})
