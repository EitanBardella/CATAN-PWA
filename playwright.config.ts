import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173/CATAN-PWA/'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true, // cada prueba abre su propio navegador y no comparte nada
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: url, actionTimeout: 5_000, serviceWorkers: 'block' /* se prueba en `pwa.spec.ts` */ },
  projects: [{ name: 'celular', use: { ...devices['Pixel 7'] } }],
  // Prueba el build real (hay que correr `npm run build` antes).
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: false },
})
