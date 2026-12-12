import { defineConfig } from 'vite'
import { trafficAPI } from './scripts/traffic.mjs'
function route(server) {
  server.middlewares.use(trafficAPI)
}
export default defineConfig({
  plugins: [{ name: 'rome-traffic', configureServer: route, configurePreviewServer: route }],
  build: { chunkSizeWarningLimit: 800 },
})
