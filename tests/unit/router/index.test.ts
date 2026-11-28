import { describe, expect, it } from 'vitest'
import router from '@/router'

describe('router', () => {
  it('starts without routes', () => {
    expect(router.getRoutes()).toEqual([])
  })
})
