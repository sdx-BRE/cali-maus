<template>
  <aside class="showcase-card flex flex-col gap-4 overflow-hidden rounded-2xl border border-line bg-surface p-4 text-ink">
    <img
      :src="heroImage"
      :alt="t('showcase.imageAlt')"
      class="hero w-full rounded-xl"
      width="1280"
      height="720"
    >
    <h2 class="m-0 font-display text-xl font-semibold">
      {{ t('showcase.title') }}
    </h2>
    <p class="story m-0">
      {{ t('showcase.story') }}
    </p>
    <div class="flex flex-col gap-1">
      <a
        :href="PRODUCT_URL"
        class="product-link inline-flex min-h-11 items-center self-start text-accent underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('showcase.productLink') }}
      </a>
      <a
        :href="REPOSITORY_URL"
        class="repository-link inline-flex min-h-11 items-center self-start text-accent underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('showcase.repositoryLink') }}
      </a>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import heroImage from '@/assets/hero-cat-and-mouse.webp'

const PRODUCT_URL = 'https://www.fressnapf.de/p/more-app-gesteuerter-mouse-racer-1298037/'
const REPOSITORY_URL = 'https://github.com/sdx-BRE/cali-maus'

const { t } = useI18n()
</script>
