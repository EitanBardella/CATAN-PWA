import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { APP_NAME } from './src/config.ts'

export default defineConfig({
  base: '/CATAN-PWA/', // nombre del repo en GitHub Pages
  plugins: [
    react(),
    {
      name: 'nombre-de-la-app',
      transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME),
    },
  ],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    disableConsoleIntercept: true, // que se vea el resumen de las partidas simuladas
  },
})
