<template>
  <main class="connect">
    <h1>Cat Racer</h1>
    <p
      v-if="!mouse.supported"
      class="hint"
    >
      Dieser Browser kann kein Web Bluetooth – bitte Chrome oder Edge nutzen, auf dem iPhone die App Bluefy
    </p>
    <template v-else>
      <button
        type="button"
        class="connect-button"
        :disabled="connecting"
        @click="onConnect"
      >
        Verbinden
      </button>
      <p
        v-if="connecting"
        class="status"
      >
        Verbinde …
      </p>
      <p
        v-if="failure.exist"
        class="error"
        role="alert"
      >
        {{ errorText(failure.value) }}
      </p>
    </template>
  </main>
</template>

<script setup lang="ts">
import type { Option } from '@cat-racer/shared'
import type { ConnectError } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { computed, shallowRef } from 'vue'
import { useMouse } from '@/composables/useMouse'

const mouse = useMouse()
const failure = shallowRef<Option<ConnectError>>(none())
const connecting = computed(() => mouse.state.value === 'connecting')

function errorText(error: ConnectError): string {
  switch (error.kind) {
    case 'busy':
      return 'Es läuft bereits ein Verbindungsversuch.'
    case 'no-device':
      return 'Kein Gerät gefunden.'
    case 'cancelled':
      return 'Verbindung abgebrochen.'
    case 'failed':
      return `Verbindung fehlgeschlagen (${error.step}): ${error.message}`
  }
}

// Navigation to the controller is done by the router guard once the state is `connected`.
async function onConnect(): Promise<void> {
  failure.value = none()
  const result = await mouse.connect()
  if (!result.ok)
    failure.value = some(result.error)
}
</script>

<style scoped>
.connect {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 2rem 1rem;
}

.connect-button {
  min-height: 3rem;
  padding: 0 2rem;
  font-size: 1.1rem;
}

.error {
  color: #c0392b;
}
</style>
