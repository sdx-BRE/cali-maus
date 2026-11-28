<template>
  <section class="debug-panel">
    <h2>Debug</h2>

    <div class="log-header">
      <h3>Protokoll</h3>
      <button
        type="button"
        class="clear-button"
        @click="mouse.clearLog()"
      >
        Leeren
      </button>
    </div>
    <ul class="log">
      <li
        v-for="(entry, index) in entries"
        :key="index"
        class="log-entry"
      >
        <span class="log-time">{{ formatLogTime(entry.time) }}</span>
        <span class="log-kind">{{ entry.kind }}</span>
        <span class="log-bytes">{{ formatHex(entry.bytes) }}</span>
        <span
          v-if="entry.durationMs.exist"
          class="log-duration"
        >{{ entry.durationMs.value }} ms</span>
        <span
          v-if="entry.message.exist"
          class="log-message"
        >{{ entry.message.value }}</span>
      </li>
    </ul>

    <form
      class="raw"
      @submit.prevent="onSend"
    >
      <label>
        Rohbytes (Hex)
        <input
          v-model="rawText"
          class="raw-input"
          type="text"
          placeholder="5a 01 0c"
        >
      </label>
      <button
        type="submit"
        class="send-button"
      >
        Senden
      </button>
    </form>
    <p
      v-if="rawError !== ''"
      class="raw-error"
      role="alert"
    >
      {{ rawError }}
    </p>

    <h3>Parameter</h3>
    <label>
      Intervall (ms)
      <input
        class="interval-input"
        type="number"
        :min="INTERVAL_MS_MIN"
        :max="INTERVAL_MS_MAX"
        :value="mouse.settings.value.intervalMs"
        @change="onInterval"
      >
    </label>
    <label>
      Zusatzbyte
      <input
        class="extra-input"
        type="number"
        :min="EXTRA_BYTE_MIN"
        :max="EXTRA_BYTE_MAX"
        :value="mouse.settings.value.extraByte"
        @change="onExtraByte"
      >
    </label>
    <label>
      Schreibmodus
      <select
        class="write-mode-select"
        :value="shownWriteMode"
        @change="onWriteMode"
      >
        <option
          value="with-response"
          :disabled="!withResponseSupported"
        >
          Mit Antwort
        </option>
        <option
          value="without-response"
          :disabled="!withoutResponseSupported"
        >
          Ohne Antwort
        </option>
      </select>
    </label>
    <label>
      <input
        class="diagonals-input"
        type="checkbox"
        :checked="mouse.settings.value.diagonals"
        @change="onDiagonals"
      >
      Diagonalen
    </label>

    <h3>Eigenschaften 0xAE01</h3>
    <p
      v-if="properties.exist"
      class="properties"
    >
      write: {{ yesNo(properties.value.write) }},
      writeWithoutResponse: {{ yesNo(properties.value.writeWithoutResponse) }},
      notify: {{ yesNo(properties.value.notify) }}
    </p>
    <p
      v-else
      class="properties"
    >
      unbekannt (nicht verbunden)
    </p>

    <button
      type="button"
      class="reset-button"
      @click="onReset"
    >
      Zurücksetzen
    </button>
    <p
      v-if="storageError !== ''"
      class="storage-error"
      role="alert"
    >
      {{ storageError }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { Result } from '@cat-racer/shared'
import type { SettingsStorageError } from '@/settings/controller-settings'
import { computed, shallowRef } from 'vue'
import { formatLogTime } from '@/ble/byte-log'
import { formatHex, parseHex } from '@/ble/hex'
import { supportedWriteMode } from '@/ble/mouse-connection'
import { EXTRA_BYTE_MAX, EXTRA_BYTE_MIN } from '@/ble/mouse-protocol'
import { useMouse } from '@/composables/useMouse'
import { isExtraByte, isIntervalMs, isWriteMode } from '@/settings/controller-settings-guards'
import { INTERVAL_MS_MAX, INTERVAL_MS_MIN } from '@/settings/controller-settings-types'

const mouse = useMouse()
const rawText = shallowRef('')
const rawError = shallowRef('')
const storageError = shallowRef('')

const entries = computed(() => mouse.logEntries.value)
const properties = computed(() => mouse.characteristicProperties.value)
// Without known properties nothing is disabled, so the setting stays usable before connecting.
const withResponseSupported = computed(() => !properties.value.exist || properties.value.value.write)
const withoutResponseSupported = computed(() => !properties.value.exist || properties.value.value.writeWithoutResponse)
// The mode that is really written, so a disabled mode never shows as selected.
const shownWriteMode = computed(() => properties.value.exist
  ? supportedWriteMode(mouse.settings.value.writeMode, properties.value.value)
  : mouse.settings.value.writeMode)

function yesNo(flag: boolean): string {
  return flag ? 'ja' : 'nein'
}

function inputOf(event: Event): HTMLInputElement | HTMLSelectElement {
  return event.target as HTMLInputElement | HTMLSelectElement
}

function showStorage(result: Result<void, SettingsStorageError>): void {
  storageError.value = result.ok ? '' : `Einstellungen nicht gespeichert (${result.error.kind})`
}

function onSend(): void {
  const parsed = parseHex(rawText.value)
  if (!parsed.ok) {
    rawError.value = 'Ungültige Hex-Eingabe: erlaubt sind Byte-Paare wie "5a 01 0c" oder "5A010C"'
    return
  }
  rawError.value = ''
  mouse.sendOrdered(parsed.value)
}

function onInterval(event: Event): void {
  const value = Number(inputOf(event).value)
  if (isIntervalMs(value))
    showStorage(mouse.updateSettings({ intervalMs: value }))
}

function onExtraByte(event: Event): void {
  const value = Number(inputOf(event).value)
  if (isExtraByte(value))
    showStorage(mouse.updateSettings({ extraByte: value }))
}

function onWriteMode(event: Event): void {
  const value = inputOf(event).value
  if (isWriteMode(value))
    showStorage(mouse.updateSettings({ writeMode: value }))
}

function onDiagonals(event: Event): void {
  showStorage(mouse.updateSettings({ diagonals: (event.target as HTMLInputElement).checked }))
}

function onReset(): void {
  showStorage(mouse.resetSettings())
}
</script>

<style scoped>
.debug-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.log {
  max-height: 12rem;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: monospace;
  font-size: 0.8rem;
}

.log-entry {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.raw {
  display: flex;
  gap: 0.5rem;
  align-items: end;
}

.raw-error,
.storage-error {
  color: #c0392b;
}
</style>
