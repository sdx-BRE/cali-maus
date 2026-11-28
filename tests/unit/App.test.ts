import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import App from '@/App.vue'

describe('app', () => {
  it('renders the heading', () => {
    const wrapper = mount(App)

    expect(wrapper.get('h1').text()).toBe('You did it!')
  })
})
