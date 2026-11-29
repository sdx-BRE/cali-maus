<template>
  <footer
    class="app-footer mx-auto flex w-full max-w-[28rem] flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-line px-4 py-3 text-sm text-muted lg:max-w-5xl"
    :aria-label="t('footer.label')"
  >
    <img
      :src="logoUrl"
      alt=""
      class="footer-logo h-8 w-auto"
    >
    <RouterLink
      :to="{ name: 'info' }"
      class="footer-info inline-flex min-h-11 items-center outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {{ t('footer.info') }}
    </RouterLink>
    <a
      :href="REPOSITORY_URL"
      target="_blank"
      rel="noopener noreferrer"
      class="footer-github inline-flex min-h-11 items-center outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {{ t('footer.github') }}
    </a>
    <a
      :href="REPOSITORY_ISSUES_URL"
      target="_blank"
      rel="noopener noreferrer"
      class="footer-contribute inline-flex min-h-11 items-center outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {{ t('footer.contribute') }}
    </a>
  </footer>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import logoUrl from '@/assets/brand/calimaus-small.svg'
import { REPOSITORY_ISSUES_URL, REPOSITORY_URL } from '@/repository'

const { t } = useI18n()
</script>
