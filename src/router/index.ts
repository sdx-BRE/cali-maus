import type { Option } from '@cat-racer/shared'
import type { RouteRecordNameGeneric, RouterHistory } from 'vue-router'
import type { ConnectionState } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { createRouter, createWebHistory } from 'vue-router'
import { useMouse } from '@/composables/useMouse'

export type AppRouteName = 'connect' | 'controller' | 'connection' | 'info'

// The route the app has to be on instead of `name` for this connection state; none when `name` is fine.
export function guardTarget(name: RouteRecordNameGeneric, state: ConnectionState): Option<AppRouteName> {
  if (name === 'info')
    return none()
  if (name !== 'connect')
    return state === 'idle' ? some('connect') : none()
  return state === 'connected' || state === 'reconnecting' ? some('controller') : none()
}

export function createAppRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    routes: [
      { path: '/', name: 'connect', component: async () => import('@/pages/ConnectView.vue') },
      { path: '/controller', name: 'controller', component: async () => import('@/pages/ControllerView.vue') },
      { path: '/connection', name: 'connection', component: async () => import('@/pages/ConnectionView.vue') },
      { path: '/info', name: 'info', component: async () => import('@/pages/InfoView.vue') },
    ],
  })

  router.beforeEach((to) => {
    const target = guardTarget(to.name, useMouse().state.value)
    return target.exist ? { name: target.value } : true
  })

  return router
}

export default createAppRouter(createWebHistory(import.meta.env.BASE_URL))
