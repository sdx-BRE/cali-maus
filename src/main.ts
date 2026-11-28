import { createApp } from 'vue'
import App from './App.vue'
import { i18n, initLocale } from './i18n'
import router from './router'
import './assets/main.css'

// The active locale is loaded before the first render, so no page shows the wrong language.
async function start(): Promise<void> {
  await initLocale()

  const app = createApp(App)

  app.use(router)
  app.use(i18n)

  app.mount('#app')
}

void start()
