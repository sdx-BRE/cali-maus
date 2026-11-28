<template>
  <section class="connection flex max-w-md flex-col gap-6">
    <header class="flex flex-col items-start gap-3">
      <h1 class="text-3xl text-ink lg:text-4xl">
        {{ t('connection.title') }}
      </h1>
      <ConnectionChip status />
    </header>
    <p class="device m-0 rounded-panel border border-line bg-surface p-4 text-ink">
      {{ t('connection.device', { device: deviceLabel }) }}
    </p>
    <div class="actions flex flex-col gap-3">
      <button
        type="button"
        class="reconnect-button min-h-14 cursor-pointer rounded-control border-0 bg-accent px-8 font-display text-xl font-semibold text-accent-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-transform"
        :disabled="busy"
        :aria-busy="busy"
        @click="onReconnect"
      >
        {{ t('connection.reconnect') }}
      </button>
      <button
        type="button"
        class="disconnect-button min-h-14 cursor-pointer rounded-control border border-line bg-surface px-8 font-display text-xl font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 motion-safe:transition-transform"
        @click="onDisconnect"
      >
        {{ t('connection.disconnect') }}
      </button>
    </div>
    <div
      v-if="failure.exist"
      class="error-box flex flex-col gap-2 rounded-panel border border-danger bg-surface p-4"
    >
      <p
        class="error m-0 text-danger"
        role="alert"
      >
        {{ t(`connectError.${errorKey(failure.value)}`) }}
      </p>
      <p
        v-if="failure.value.kind === 'failed'"
        class="details m-0 text-sm text-muted"
      >
        {{ t('connectError.details', { step: failure.value.step, message: failure.value.message }) }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Option } from '@cat-racer/shared'
import type { ConnectError } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import ConnectionChip from '@/components/ConnectionChip.vue'
import { useMouse } from '@/composables/useMouse'

const { t } = useI18n()
const mouse = useMouse()
const router = useRouter()
const failure = shallowRef<Option<ConnectError>>(none())
const deviceLabel = computed(() => mouse.deviceName.value.exist ? mouse.deviceName.value.value : t('connection.unknownDevice'))
const busy = computed(() => mouse.state.value === 'connecting' || mouse.state.value === 'reconnecting')

// `no-device` is the only kind whose message key differs.
function errorKey(error: ConnectError): string {
  return error.kind === 'no-device' ? 'noDevice' : error.kind
}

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
