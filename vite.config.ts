import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Configuración pensada para Tauri: puerto fijo y sin vigilar la carpeta de Rust.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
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
