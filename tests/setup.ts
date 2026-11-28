import { none } from '@cat-racer/shared'
import { config } from '@vue/test-utils'
import { beforeAll } from 'vitest'
import { i18n, setLocale } from '@/i18n'

// Every mounted component gets the app's real i18n, in German, without touching the stored choice.
beforeAll(async () => {
  await setLocale('de', { storage: none() })
})
config.global.plugins = [i18n]
