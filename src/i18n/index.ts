import type { AsyncResult, Option } from '@cat-racer/shared'
import type { SettingsStorage } from '@/settings/controller-settings'
import { err, findOption, none, ok, safeAsync, wrapOption, wrapSafe } from '@cat-racer/shared'
import { createI18n } from 'vue-i18n'
import { defaultSettingsStorage } from '@/settings/controller-settings'
import en from './locales/en.json'

export type LocaleMessages = typeof en

export type LocaleError
  = | { kind: 'unknown', code: string }
    | { kind: 'load', cause: unknown }
    | { kind: 'superseded', code: string }

export interface LocaleOptions {
  storage?: Option<SettingsStorage>
  // `navigator.languages` of the browser; a test passes its own.
  languages?: readonly string[]
}

export const FALLBACK_LOCALE = 'en'
export const LOCALE_STORAGE_KEY = 'cat-racer.locale'

// Every locale but English is a file of its own, loaded only when chosen; adding a language is adding a file.
const loaders = import.meta.glob<{ default: LocaleMessages }>(['./locales/*.json', '!./locales/en.json'])

const FILE_CODE = /\/([^/]+)\.json$/

export const i18n = createI18n<[LocaleMessages], string, false>({
  legacy: false,
  locale: FALLBACK_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
  messages: { en },
})

function codeOfFile(path: string): Option<string> {
  const match = wrapOption(FILE_CODE.exec(path))
  return match.exist ? wrapOption(match.value[1]) : none()
}

// English first, the others sorted by code.
export function availableLocales(): string[] {
  const codes = Object.keys(loaders).flatMap((path) => {
    const code = codeOfFile(path)
    return code.exist ? [code.value] : []
  })
  return [FALLBACK_LOCALE, ...codes.sort()]
}

function findLocale(code: string, available: readonly string[]): Option<string> {
  const wanted = code.toLowerCase()
  return findOption(available, candidate => candidate.toLowerCase() === wanted)
}

// A browser language matches a locale by its full tag first, then by its primary subtag (`de-AT` finds `de`).
export function matchLocale(tag: string, available: readonly string[] = availableLocales()): Option<string> {
  const full = findLocale(tag, available)
  if (full.exist)
    return full
  const primary = wrapOption(tag.split('-')[0])
  return primary.exist ? findLocale(primary.value, available) : none()
}

// The first browser language that has a locale, else English.
export function detectLocale(
  languages: readonly string[] = globalThis.navigator.languages,
  available: readonly string[] = availableLocales(),
): string {
  for (const tag of languages) {
    const found = matchLocale(tag, available)
    if (found.exist)
      return found.value
  }
  return FALLBACK_LOCALE
}

function readStoredLocale(storage: Option<SettingsStorage>): Option<string> {
  if (!storage.exist)
    return none()
  const backend = storage.value
  const stored = wrapSafe(() => backend.getItem(LOCALE_STORAGE_KEY))
  const code = stored.ok ? wrapOption(stored.value) : none()
  return code.exist ? findLocale(code.value, availableLocales()) : none()
}

function storeLocale(code: string, storage: Option<SettingsStorage>): void {
  if (!storage.exist)
    return
  const backend = storage.value
  // A blocked storage only means the choice lasts until reload.
  wrapSafe(() => backend.setItem(LOCALE_STORAGE_KEY, code))
}

async function loadMessages(code: string): AsyncResult<void, LocaleError> {
  if (i18n.global.availableLocales.includes(code))
    return ok()
  const loader = wrapOption(loaders[`./locales/${code}.json`])
  if (!loader.exist)
    return err({ kind: 'unknown', code })
  const loaded = await safeAsync(
    async () => loader.value(),
    (cause): LocaleError => ({ kind: 'load', cause }),
  )
  if (!loaded.ok)
    return loaded
  i18n.global.setLocaleMessage(code, loaded.value.default)
  return ok()
}

// Counts the activations; a load that finishes after a newer one started must not switch the locale back.
let latestActivation = 0

async function activate(code: string): AsyncResult<void, LocaleError> {
  latestActivation += 1
  const activation = latestActivation
  const loaded = await loadMessages(code)
  if (!loaded.ok)
    return loaded
  if (activation !== latestActivation)
    return err({ kind: 'superseded', code })
  i18n.global.locale.value = code
  document.documentElement.lang = code
  return ok()
}

// The language the app starts in: the stored choice, else the browser's, else English.
export async function initLocale(options: LocaleOptions = {}): AsyncResult<string, LocaleError> {
  const storage = options.storage ?? defaultSettingsStorage()
  const stored = readStoredLocale(storage)
  const code = stored.exist ? stored.value : detectLocale(options.languages)
  const activated = await activate(code)
  if (activated.ok)
    return ok(code)
  // The bundled English cannot fail to load, so the page and the texts agree even when the chosen locale did not load.
  // A superseded start leaves the newer choice in place.
  if (activated.error.kind !== 'superseded')
    await activate(FALLBACK_LOCALE)
  return activated
}

// A choice from the settings dialog: loads the locale, switches to it and stores it.
export async function setLocale(code: string, options: LocaleOptions = {}): AsyncResult<void, LocaleError> {
  const activated = await activate(code)
  if (activated.ok)
    storeLocale(code, options.storage ?? defaultSettingsStorage())
  return activated
}

// A language written in itself ("Deutsch", "English"); the code when the browser does not know it.
export function localeName(code: string): string {
  const names = wrapSafe(() => new Intl.DisplayNames([code], { type: 'language' }))
  const name = names.ok ? wrapOption(names.value.of(code)) : none()
  return name.exist ? name.value.charAt(0).toLocaleUpperCase(code) + name.value.slice(1) : code
}

export function currentLocale(): string {
  return i18n.global.locale.value
}
