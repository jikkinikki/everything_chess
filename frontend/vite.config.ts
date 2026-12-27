import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

/** Where `npm run dev` in the root folder starts PocketBase. */
const POCKETBASE_URL = 'http://127.0.0.1:8090'

// https://vite.dev/config/
export default defineConfig({
  // The page calls PocketBase on its own origin, so it works from any device that can open the page.
  server: { proxy: { '/api': POCKETBASE_URL } },
  preview: { proxy: { '/api': POCKETBASE_URL } },
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
