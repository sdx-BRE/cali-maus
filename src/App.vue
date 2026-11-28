<template>
  <RouterView />
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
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
