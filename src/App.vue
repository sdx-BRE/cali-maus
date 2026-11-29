<template>
  <div class="app-shell flex min-h-dvh flex-col bg-bg pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-ink">
    <AppHeader />
    <main class="app-main mx-auto w-full max-w-[28rem] flex flex-col flex-1 px-4 py-6 lg:max-w-5xl">
      <RouterView />
    </main>
    <AppFooter v-if="route.name !== 'controller'" />
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppFooter from '@/components/AppFooter.vue'
import AppHeader from '@/components/AppHeader.vue'
import { useMouse } from '@/composables/useMouse'
import { guardTarget } from '@/router'

const router = useRouter()
const route = useRoute()
const { state } = useMouse()

// The guard only runs on navigation; this moves the app when the state changes while a page is open.
watch(state, async (next) => {
  const target = guardTarget(route.name, next)
  if (target.exist)
    await router.replace({ name: target.value })
})
</script>
