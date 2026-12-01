import { readFileSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const certDirectory = path.resolve(process.cwd(), '.certs')

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    https: {
      key: readFileSync(path.join(certDirectory, 'localhost-key.pem')),
      cert: readFileSync(path.join(certDirectory, 'localhost.pem')),
    },
    proxy: {
      '/api': {
        target: 'https://127.0.0.1:5001',
        secure: false,
      },
    },
  },
})
