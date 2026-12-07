import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { resolveApiBaseUrl } from './src/api/config.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), 'VITE_')
  resolveApiBaseUrl(environment.VITE_API_BASE_URL, mode === 'production')

  return {
    plugins: [react(), tailwindcss()],
  }
})
