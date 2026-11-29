import type { ByteLogEntry } from '@/ble/byte-log'
import { none } from '@cat-racer/shared'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LogTicker from '@/components/LogTicker.vue'
import { setLocale } from '@/i18n'

const state = vi.hoisted(() => ({ entries: undefined as unknown as { value: readonly ByteLogEntry[] } }))

vi.mock('@/composables/useMouse', async () => {
  const { shallowRef: make } = await import('vue')
  state.entries = make<readonly ByteLogEntry[]>([])
  return { useMouse: () => ({ logEntries: state.entries }) }
})

function entry(kind: ByteLogEntry['kind'], bytes: number[]): ByteLogEntry {
  return { kind, bytes: Uint8Array.from(bytes), time: 0, durationMs: none(), message: none() }
}

describe('logTicker', () => {
  beforeEach(async () => {
    await setLocale('en', { storage: none() })
    state.entries.value = []
  })

  it('shows the newest entry as time, kind and bytes', () => {
    state.entries.value = [entry('TX', [0x01]), entry('RX', [0x5A, 0x0C])]

    const text = mount(LogTicker).get('.log-ticker').text()

    expect(text).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3} RX 5A 0C$/)
  })

  it('shows the empty text while the log is empty', () => {
    expect(mount(LogTicker).get('.log-ticker').text()).toBe('No radio chatter yet')
  })

  it('labels the button and emits open on click', async () => {
    const wrapper = mount(LogTicker)

    await wrapper.get('.log-ticker').trigger('click')

    expect(wrapper.get('.log-ticker').attributes('aria-label')).toBe('Open debug log')
    expect(wrapper.emitted('open')).toHaveLength(1)
  })
})
