<template>
  <header class="app-header flex items-center justify-between gap-2 border-b border-line bg-bg px-4 py-2">
    <img
      :src="logoUrl"
      :alt="t('header.logo')"
      class="logo h-9 w-auto"
    >
    <div class="flex items-center gap-1">
      <ModeToggle />
      <button
        type="button"
        class="settings-button inline-flex size-11 items-center justify-center rounded-full text-muted outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
        :aria-label="t('header.settings')"
        :title="t('header.settings')"
        @click="settingsOpen = true"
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
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle
            cx="15"
            cy="7"
            r="2"
          />
          <circle
            cx="9"
            cy="17"
            r="2"
          />
        </svg>
      </button>
      <RouterLink
        to="/info"
        class="info-link inline-flex size-11 items-center justify-center rounded-full text-muted no-underline outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
        :aria-label="t('header.info')"
        :title="t('header.info')"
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
          <circle
            cx="12"
            cy="12"
            r="9"
          />
          <path d="M12 11v5M12 7.5v.01" />
        </svg>
      </RouterLink>
    </div>
    <SettingsDialog v-model:open="settingsOpen" />
  </header>
</template>

<script setup lang="ts">
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import logoUrl from '@/assets/brand/calimaus.svg'
import ModeToggle from '@/components/ModeToggle.vue'
import SettingsDialog from '@/components/SettingsDialog.vue'

const { t } = useI18n()

const settingsOpen = shallowRef(false)
</script>
