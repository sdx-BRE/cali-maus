<template>
  <div class="connect-page flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
    <section class="connect flex max-w-md flex-col gap-6">
      <header class="flex flex-col gap-2">
        <h1 class="text-3xl text-ink lg:text-4xl">
          {{ t('connect.title') }}
        </h1>
        <p class="subtitle text-xl text-muted">
          {{ t('connect.subtitle') }}
        </p>
      </header>
      <p
        v-if="!mouse.supported"
        class="hint rounded-panel border border-line bg-surface p-4 text-ink"
      >
        {{ t('connect.unsupported') }}
      </p>
      <template v-else>
        <ol class="steps m-0 flex list-none flex-col gap-3 p-0">
          <li
            v-for="step in steps"
            :key="step"
            class="step flex items-center gap-4 rounded-panel border border-line bg-surface px-4 py-3"
          >
            <span
              class="step-number grid size-9 shrink-0 place-items-center rounded-full bg-accent font-display text-base font-semibold text-accent-ink"
              aria-hidden="true"
            >
              {{ step }}
            </span>
            <span class="text-ink">{{ t(`connect.step${step}`) }}</span>
          </li>
        </ol>
        <button
          type="button"
          class="connect-button min-h-14 cursor-pointer rounded-control border-0 bg-accent px-8 font-display text-xl font-semibold text-accent-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-transform"
          :disabled="connecting"
          :aria-busy="connecting"
          @click="onConnect"
        >
          {{ connecting ? t('connect.connecting') : t('connect.button') }}
        </button>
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
      </template>
    </section>
    <ShowcaseCard class="max-w-md lg:max-w-none" />
  </div>
</template>

<script setup lang="ts">
import type { Option } from '@cat-racer/shared'
import type { ConnectError } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ShowcaseCard from '@/components/ShowcaseCard.vue'
import { useMouse } from '@/composables/useMouse'

const { t } = useI18n()
const mouse = useMouse()
const steps = [1, 2, 3]
const failure = shallowRef<Option<ConnectError>>(none())
const connecting = computed(() => mouse.state.value === 'connecting')

// `no-device` is the only kind whose message key differs.
function errorKey(error: ConnectError): string {
  return error.kind === 'no-device' ? 'noDevice' : error.kind
}

// Navigation to the controller is done by the router guard once the state is `connected`.
async function onConnect(): Promise<void> {
  failure.value = none()
  const result = await mouse.connect()
  if (!result.ok)
    failure.value = some(result.error)
}
</script>
