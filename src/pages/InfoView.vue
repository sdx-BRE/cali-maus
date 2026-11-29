<template>
  <section class="info flex max-w-md flex-col gap-8">
    <header class="flex flex-col items-start gap-3">
      <button
        type="button"
        class="back-button inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border-0 bg-transparent px-0 text-base text-muted outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
        @click="onBack"
      >
        <svg
          viewBox="0 0 24 24"
          class="size-5"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
        {{ t('info.back') }}
      </button>
      <h1 class="text-3xl text-ink lg:text-4xl">
        {{ t('info.title') }}
      </h1>
    </header>
    <section class="what flex flex-col gap-2">
      <h2 class="text-xl text-ink">
        {{ t('info.whatTitle') }}
      </h2>
      <p class="m-0 text-ink">
        {{ t('info.what') }}
      </p>
    </section>
    <section class="name flex flex-col gap-2">
      <h2 class="text-xl text-ink">
        {{ t('info.nameTitle') }}
      </h2>
      <p class="m-0 text-ink">
        {{ t('info.name') }}
      </p>
    </section>
    <section class="browsers flex flex-col gap-2">
      <h2 class="text-xl text-ink">
        {{ t('info.browsersTitle') }}
      </h2>
      <p class="m-0 text-ink">
        {{ t('info.browsers') }}
      </p>
    </section>
    <section class="language flex flex-col gap-3 rounded-panel border border-line bg-surface p-4">
      <h2 class="text-xl text-ink">
        {{ t('info.languageTitle') }}
      </h2>
      <p class="m-0 text-ink">
        {{ t('info.languageIntro') }}
      </p>
      <ol class="steps m-0 flex list-decimal flex-col gap-2 pl-5 text-ink marker:font-display marker:font-semibold marker:text-accent">
        <li
          v-for="step in steps"
          :key="step"
          class="step pl-1"
        >
          {{ t(`info.languageStep${step}`) }}
        </li>
      </ol>
      <p class="m-0 text-sm text-muted">
        {{ t('info.languageNote') }}
      </p>
      <a
        :href="REPOSITORY_URL"
        class="repository-link inline-flex min-h-11 items-center self-start text-accent underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('info.repository') }}
      </a>
    </section>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const REPOSITORY_URL = 'https://github.com/sdx-BRE/cali-maus'
const steps = [1, 2, 3, 4]

const { t } = useI18n()
const router = useRouter()

// Without a previous page (the info page was opened directly) `back` would leave the app.
async function onBack(): Promise<void> {
  if (typeof router.options.history.state.back === 'string')
    router.back()
  else
    await router.push({ name: 'connect' })
}
</script>
