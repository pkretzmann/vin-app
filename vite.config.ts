import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// `npm run dev` proxyer /api til `wrangler pages dev` på port 8788
export default defineConfig({
  plugins: [svelte()],
  server: { proxy: { '/api': 'http://localhost:8788' } },
})
