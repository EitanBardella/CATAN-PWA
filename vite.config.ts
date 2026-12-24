import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { APP_NAME } from './src/config.ts'

// La versión que se ve en los ajustes: el día y el código del último commit. Cambia sola en cada publicación.
process.env['VITE_VERSION'] = execSync('git log -1 --date=format:%d/%m/%Y "--format=%cd · %h"', { encoding: 'utf8' }).trim()

export default defineConfig({
  base: '/CATAN-PWA/', // nombre del repo en GitHub Pages
  plugins: [
    react(),
    {
      name: 'nombre-de-la-app',
      transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME),
    },
    VitePWA({
      registerType: 'prompt', // la versión nueva espera: la activa `src/pwa/instalar.ts`
      injectRegister: false,
      workbox: { globPatterns: ['**/*.{html,js,css,woff2,svg,png}'] },
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'Partidas privadas de 3 a 6 amigos, cada uno en su dispositivo.',
        lang: 'es',
        display: 'standalone',
        theme_color: '#6b4427',
        background_color: '#6b4427',
        icons: [
          { src: 'icono.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    disableConsoleIntercept: true, // que se vea el resumen de las partidas simuladas
  },
})
