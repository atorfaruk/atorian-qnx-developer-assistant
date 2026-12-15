
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dotenv from 'dotenv'
import path from 'node:path'

dotenv.config({
  path: path.resolve(process.cwd(), 'backend/.env')
})

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            const secret = process.env.ATORIAN_BACKEND_SECRET

            if (secret) {
              proxyReq.setHeader('x-atorian-secret', secret)
            }
          })
        }
      }
    }
  }
})
