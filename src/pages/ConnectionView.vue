<template>
  <main class="connection">
    <h1>Verbindung</h1>
    <p class="device">
      Gerät: {{ deviceLabel }}
    </p>
    <p class="state">
      Status: {{ stateLabel }}
    </p>
    <div class="actions">
      <button
        type="button"
        class="disconnect-button"
        @click="onDisconnect"
      >
        Trennen
      </button>
      <button
        type="button"
        class="reconnect-button"
        :disabled="busy"
        @click="onReconnect"
      >
        Neu verbinden
      </button>
    </div>
    <p
      v-if="failure.exist"
      class="error"
      role="alert"
    >
      Verbindung fehlgeschlagen: {{ failure.value.kind === 'failed' ? failure.value.message : failure.value.kind }}
    </p>
  </main>
</template>

<script setup lang="ts">
import type { Option } from '@cat-racer/shared'
import type { ConnectError, ConnectionState } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { computed, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { useMouse } from '@/composables/useMouse'

const stateLabels: Record<ConnectionState, string> = {
  idle: 'Getrennt',
  connecting: 'Verbinde …',
  connected: 'Verbunden',
  reconnecting: 'Verbinde neu …',
}

const mouse = useMouse()
const router = useRouter()
const failure = shallowRef<Option<ConnectError>>(none())
const deviceLabel = computed(() => mouse.deviceName.value.exist ? mouse.deviceName.value.value : 'unbekannt')
const stateLabel = computed(() => stateLabels[mouse.state.value])
const busy = computed(() => mouse.state.value === 'connecting' || mouse.state.value === 'reconnecting')

async function onDisconnect(): Promise<void> {
  mouse.disconnect()
  await router.push({ name: 'connect' })
}

async function onReconnect(): Promise<void> {
  failure.value = none()
  const result = await mouse.reconnect()
  if (result.ok)
    await router.push({ name: 'controller' })
  else
    failure.value = some(result.error)
}
</script>

<style scoped>
.connection {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 2rem 1rem;
}

.actions {
  display: flex;
  gap: 1rem;
}

.actions button {
  min-height: 3rem;
  padding: 0 1.5rem;
}

.error {
  color: #c0392b;
}
</style>
