<template>
  <section class="debug-panel flex flex-col gap-6 rounded-panel border border-line bg-surface p-5">
    <h2 class="text-2xl text-ink">
      {{ t('debug.title') }}
    </h2>

    <div class="flex flex-col gap-3">
      <div class="log-header flex items-center justify-between gap-4">
        <h3 class="text-xl text-ink">
          {{ t('debug.log') }}
        </h3>
        <button
          type="button"
          class="clear-button min-h-11 cursor-pointer rounded-control border border-line bg-bg px-4 text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 motion-safe:transition-transform"
          @click="mouse.clearLog()"
        >
          {{ t('debug.clear') }}
        </button>
      </div>
      <ul class="log m-0 max-h-48 list-none overflow-y-auto rounded-control border border-line bg-bg p-3 font-mono text-sm">
        <li
          v-for="(entry, index) in entries"
          :key="index"
          class="log-entry flex flex-wrap gap-x-3 text-ink"
        >
          <span class="log-time text-muted">{{ formatLogTime(entry.time) }}</span>
          <span class="log-kind font-semibold text-accent">{{ entry.kind }}</span>
          <span class="log-bytes">{{ formatHex(entry.bytes) }}</span>
          <span
            v-if="entry.durationMs.exist"
            class="log-duration text-muted"
          >{{ entry.durationMs.value }} ms</span>
          <span
            v-if="entry.message.exist"
            class="log-message text-muted"
          >{{ entry.message.value }}</span>
        </li>
      </ul>
    </div>

    <div class="flex flex-col gap-2">
      <form
        class="raw flex items-end gap-3"
        @submit.prevent="onSend"
      >
        <label class="flex min-w-0 flex-1 flex-col gap-1 text-ink">
          {{ t('debug.rawBytes') }}
          <input
            v-model="rawText"
            class="raw-input min-h-11 w-full rounded-control border border-line bg-bg px-3 font-mono text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="text"
            placeholder="5a 01 0c"
          >
        </label>
        <button
          type="submit"
          class="send-button min-h-11 cursor-pointer rounded-control border-0 bg-accent px-5 font-display font-semibold text-accent-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 motion-safe:transition-transform"
        >
          {{ t('debug.send') }}
        </button>
      </form>
      <p
        v-if="rawError !== ''"
        class="raw-error m-0 text-danger"
        role="alert"
      >
        {{ rawError }}
      </p>
    </div>

    <div class="flex flex-col gap-4">
      <h3 class="text-xl text-ink">
        {{ t('debug.parameters') }}
      </h3>
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="flex flex-col gap-1 text-ink">
          {{ t('debug.interval') }}
          <input
            class="interval-input min-h-11 w-full rounded-control border border-line bg-bg px-3 text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="number"
            :min="INTERVAL_MS_MIN"
            :max="INTERVAL_MS_MAX"
            :value="intervalText"
            @input="onIntervalInput"
            @change="onInterval"
          >
        </label>
        <label class="flex flex-col gap-1 text-ink">
          {{ t('debug.extraByte') }}
          <input
            class="extra-input min-h-11 w-full rounded-control border border-line bg-bg px-3 text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="number"
            :min="EXTRA_BYTE_MIN"
            :max="EXTRA_BYTE_MAX"
            :value="extraText"
            @input="onExtraInput"
            @change="onExtraByte"
          >
        </label>
      </div>
      <div class="flex flex-col gap-1 text-ink">
        <span id="debug-write-mode">{{ t('debug.writeMode') }}</span>
        <SelectRoot
          :model-value="shownWriteMode"
          @update:model-value="onWriteMode"
        >
          <SelectTrigger
            aria-labelledby="debug-write-mode"
            class="write-mode-select flex min-h-11 w-full items-center justify-between gap-2 rounded-control border border-line bg-bg px-3 text-base text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <SelectValue />
            <svg
              viewBox="0 0 24 24"
              class="size-4 text-muted"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </SelectTrigger>
          <SelectPortal>
            <SelectContent
              position="popper"
              :side-offset="6"
              class="write-mode-content z-[60] w-(--reka-select-trigger-width) rounded-control border border-line bg-surface p-1 text-ink"
            >
              <SelectViewport>
                <SelectItem
                  v-for="mode in writeModes"
                  :key="mode.value"
                  :value="mode.value"
                  :disabled="!mode.supported"
                  class="write-mode-item flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-base outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-muted data-[disabled]:opacity-60 data-[highlighted]:bg-bg data-[state=checked]:text-accent"
                >
                  <SelectItemText>{{ t(mode.label) }}</SelectItemText>
                  <SelectItemIndicator>
                    <svg
                      viewBox="0 0 24 24"
                      class="size-4"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </SelectItemIndicator>
                </SelectItem>
              </SelectViewport>
            </SelectContent>
          </SelectPortal>
        </SelectRoot>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <h3 class="text-xl text-ink">
        {{ t('debug.properties') }}
      </h3>
      <p
        v-if="properties.exist"
        class="properties m-0 font-mono text-sm text-ink"
      >
        write: {{ yesNo(properties.value.write) }},
        writeWithoutResponse: {{ yesNo(properties.value.writeWithoutResponse) }},
        notify: {{ yesNo(properties.value.notify) }}
      </p>
      <p
        v-else
        class="properties m-0 text-muted"
      >
        {{ t('debug.unknownProperties') }}
      </p>
    </div>

    <div class="flex flex-col gap-2">
      <button
        type="button"
        class="reset-button min-h-11 cursor-pointer self-start rounded-control border border-line bg-bg px-4 text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 motion-safe:transition-transform"
        @click="onReset"
      >
        {{ t('debug.reset') }}
      </button>
      <p
        v-if="storageError !== ''"
        class="storage-error m-0 text-danger"
        role="alert"
      >
        {{ storageError }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Result } from '@cat-racer/shared'
import type { AcceptableValue } from 'reka-ui'
import type { SettingsStorageError } from '@/settings/controller-settings'
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatLogTime } from '@/ble/byte-log'
import { formatHex, parseHex } from '@/ble/hex'
import { supportedWriteMode } from '@/ble/mouse-connection'
import { EXTRA_BYTE_MAX, EXTRA_BYTE_MIN } from '@/ble/mouse-protocol'
import { useMouse } from '@/composables/useMouse'
import { isExtraByte, isIntervalMs, isWriteMode } from '@/settings/controller-settings-guards'
import { INTERVAL_MS_MAX, INTERVAL_MS_MIN } from '@/settings/controller-settings-types'

const { t } = useI18n()
const mouse = useMouse()
const rawText = shallowRef('')
const rawError = shallowRef('')
const storageError = shallowRef('')
// The number fields keep their own text, so a re-render caused by a log entry never overwrites what is typed.
const intervalText = shallowRef(String(mouse.settings.value.intervalMs))
const extraText = shallowRef(String(mouse.settings.value.extraByte))

const entries = computed(() => mouse.logEntries.value)
const properties = computed(() => mouse.characteristicProperties.value)
// Without known properties nothing is disabled, so the setting stays usable before connecting.
const withResponseSupported = computed(() => !properties.value.exist || properties.value.value.write)
const withoutResponseSupported = computed(() => !properties.value.exist || properties.value.value.writeWithoutResponse)
const writeModes = computed(() => [
  { value: 'with-response', label: 'debug.withResponse', supported: withResponseSupported.value },
  { value: 'without-response', label: 'debug.withoutResponse', supported: withoutResponseSupported.value },
])
// The mode that is really written, so a disabled mode never shows as selected.
const shownWriteMode = computed(() => properties.value.exist
  ? supportedWriteMode(mouse.settings.value.writeMode, properties.value.value)
  : mouse.settings.value.writeMode)

watch(() => mouse.settings.value.intervalMs, (value) => {
  intervalText.value = String(value)
})
watch(() => mouse.settings.value.extraByte, (value) => {
  extraText.value = String(value)
})

function yesNo(flag: boolean): string {
  return flag ? t('debug.yes') : t('debug.no')
}

// An empty text is not a number (Number('') would be 0).
function parseNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text)
}

function showStorage(result: Result<void, SettingsStorageError>): void {
  storageError.value = result.ok ? '' : t('debug.notSaved', { kind: result.error.kind })
}

function onSend(): void {
  const parsed = parseHex(rawText.value)
  if (!parsed.ok) {
    rawError.value = t('debug.invalidHex')
    return
  }
  rawError.value = ''
  mouse.sendOrdered(parsed.value)
}

function onIntervalInput(event: Event): void {
  if (event.target instanceof HTMLInputElement)
    intervalText.value = event.target.value
}

function onExtraInput(event: Event): void {
  if (event.target instanceof HTMLInputElement)
    extraText.value = event.target.value
}

function onInterval(): void {
  const value = parseNumber(intervalText.value)
  if (isIntervalMs(value))
    showStorage(mouse.updateSettings({ intervalMs: value }))
  // Invalid or out of range: show the saved number again.
  intervalText.value = String(mouse.settings.value.intervalMs)
}

function onExtraByte(): void {
  const value = parseNumber(extraText.value)
  if (isExtraByte(value))
    showStorage(mouse.updateSettings({ extraByte: value }))
  extraText.value = String(mouse.settings.value.extraByte)
}

function onWriteMode(value: AcceptableValue | undefined): void {
  if (isWriteMode(value))
    showStorage(mouse.updateSettings({ writeMode: value }))
}

function onReset(): void {
  showStorage(mouse.resetSettings())
}
</script>
