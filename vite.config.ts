import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// En el iPhone, `tauri ios dev` pone aquí la IP de la Mac para que el teléfono cargue la app por la red
const host = process.env.TAURI_DEV_HOST

// Configuración pensada para Tauri: puerto fijo y sin vigilar la carpeta de Rust.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 5183 } : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  build: {
    target: 'es2022',
    // La app se carga desde el disco, no por internet: un paquete grande no afecta la velocidad
    chunkSizeWarningLimit: 1500,
  },
})
