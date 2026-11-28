<template>
  <main class="controller">
    <div
      v-if="mouse.state.value === 'reconnecting'"
      class="banner"
      role="alert"
    >
      <span>Verbindung verloren – verbinde neu …</span>
      <button
        type="button"
        class="cancel-button"
        @click="onCancel"
      >
        Abbrechen
      </button>
    </div>

    <header class="top">
      <h1>Steuerung</h1>
      <RouterLink
        class="connection-link"
        :to="{ name: 'connection' }"
      >
        Verbindung
      </RouterLink>
    </header>

    <DirectionPad
      v-model="padDirection"
      :diagonals="settings.diagonals"
    />

    <label class="speed">
      Geschwindigkeit: {{ settings.speed }}
      <input
        class="speed-input"
        type="range"
        :min="SPEED_MIN"
        :max="SPEED_MAX"
        step="1"
        :value="settings.speed"
        @input="onSpeed"
      >
    </label>

    <label class="debug-switch">
      <input
        class="debug-input"
        type="checkbox"
        :checked="settings.debug"
        @change="onDebug"
      >
      Debug
    </label>

    <DebugPanel v-if="settings.debug" />
  </main>
</template>

<script setup lang="ts">
import type { DirectionSource } from '@/controller/direction'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { SPEED_MAX, SPEED_MIN } from '@/ble/mouse-protocol'
import DebugPanel from '@/components/DebugPanel.vue'
import DirectionPad from '@/components/DirectionPad.vue'
import { useDriveLoop } from '@/composables/useDriveLoop'
import { useKeyboardDrive } from '@/composables/useKeyboardDrive'
import { useMouse } from '@/composables/useMouse'
import { combineSources } from '@/controller/direction'

const mouse = useMouse()
const router = useRouter()
const settings = computed(() => mouse.settings.value)

const padDirection = ref(0)
const keyboard = useKeyboardDrive({ diagonals: () => settings.value.diagonals })
// Which source changed last; with diagonals off it decides when pad and keyboard are held together.
const newest = ref<DirectionSource>('pad')
watch(padDirection, () => {
  newest.value = 'pad'
}, { flush: 'sync' })
watch(keyboard.direction, () => {
  newest.value = 'keyboard'
}, { flush: 'sync' })
const direction = computed(() => combineSources(padDirection.value, keyboard.direction.value, newest.value, settings.value.diagonals))

useDriveLoop({ direction: () => direction.value })

function onSpeed(event: Event): void {
  if (event.target instanceof HTMLInputElement)
    mouse.updateSettings({ speed: event.target.valueAsNumber })
}

function onDebug(event: Event): void {
  if (event.target instanceof HTMLInputElement)
    mouse.updateSettings({ debug: event.target.checked })
}

async function onCancel(): Promise<void> {
  mouse.disconnect()
  await router.push({ name: 'connect' })
}
</script>

<style scoped>
.controller {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
}

.banner {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  background: #f5c542;
  color: #000;
}

.top {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.speed {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;
  max-width: 360px;
}
</style>
