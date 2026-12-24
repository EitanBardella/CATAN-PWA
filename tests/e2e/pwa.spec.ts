import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { expect, test } from '@playwright/test'
import { APP_NAME } from '../../src/config.ts'

test.use({ serviceWorkers: 'allow' })

const TIPOS: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
}

/** Sirve el build en un servidor propio, que se puede apagar o hacer publicar una versión nueva. */
async function publicar() {
  let version = 1
  const servidor: Server = createServer((pedido, r) => {
    const ruta = new URL(pedido.url!, 'http://x').pathname.replace('/CATAN-PWA/', '') || 'index.html'
    readFile(`dist/${ruta}`).then(
      (b) => {
        r.setHeader('content-type', TIPOS[extname(ruta)] ?? 'text/plain')
        // Al navegador le alcanza con que cambie un byte.
        r.end(ruta === 'sw.js' ? `${b.toString()}\n// ${version}` : b)
      },
      () => r.writeHead(404).end(),
    )
  })
  await new Promise<void>((listo) => servidor.listen(0, 'localhost', listo))
  return {
    url: `http://localhost:${(servidor.address() as AddressInfo).port}/CATAN-PWA/`,
    nuevaVersion: () => void version++,
    apagar: () =>
      new Promise<void>((listo) => {
        servidor.close(() => listo())
        servidor.closeAllConnections()
      }),
  }
}

test('se puede instalar: manifiesto completo e íconos que existen', async ({ page, request }) => {
  await page.goto('./')
  const donde = await page.locator('link[rel=manifest]').evaluate((l: HTMLLinkElement) => l.href)
  const m = (await (await request.get(donde)).json()) as { name: string; start_url: string; display: string; icons: { src: string; purpose?: string }[] }
  expect(m).toMatchObject({ name: APP_NAME, start_url: '/CATAN-PWA/', display: 'standalone' })
  expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true)
  const apple = await page.locator('link[rel=apple-touch-icon]').evaluate((l: HTMLLinkElement) => l.href)
  for (const src of [...m.icons.map((i) => new URL(i.src, donde).href), apple]) {
    const r = await request.get(src)
    expect(r.headers()['content-type'], src).toMatch(/^image\//)
  }
  // Donde el navegador no lo ofrece, el botón explica cómo.
  await page.getByRole('button', { name: 'Instalar la app' }).click()
  await expect(page.getByRole('dialog', { name: 'Instalar la app' })).toBeVisible()
})

test('sin conexión abre, muestra el manual y deja jugar en un solo celular', async ({ page }) => {
  const servidor = await publicar()
  await page.goto(servidor.url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await servidor.apagar()
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.fonts.check('16px "IBM Plex Mono"'))).toBe(true)
  await page.getByRole('button', { name: 'Manual' }).click()
  await page.getByRole('button', { name: 'Producir recursos' }).click()
  await expect(page.getByRole('img', { name: /^Sale 8/ })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByText('Un solo celular', { exact: true }).click()
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await expect(page.getByRole('button', { name: /^Soy / })).toBeVisible()
})

test('una versión nueva espera: no toca la partida, y se activa cuando la persona quiere', async ({ page }) => {
  const servidor = await publicar()
  await page.goto(servidor.url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload() // desde acá la maneja el service worker
  await page.getByText('Un solo celular', { exact: true }).click()
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  const soy = page.getByRole('button', { name: /^Soy / })
  await expect(soy).toBeVisible()
  await page.evaluate(() => Object.assign(window, { sinRecargar: true }))

  servidor.nuevaVersion()
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting)).toBe(true)
  await expect(soy).toBeVisible()
  await expect(page.getByRole('button', { name: 'Actualizar' })).toHaveCount(0)
  expect(await page.evaluate(() => 'sinRecargar' in window)).toBe(true)

  // Sin partida guardada, el inicio la ofrece.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole('button', { name: 'Actualizar' })).toBeVisible()
  if (process.env['CAPTURAS']) await page.screenshot({ path: `${process.env['CAPTURAS']}/pwa-inicio.png` })
  const recargada = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Actualizar' }).click()
  await recargada
  await expect(page.getByText('Cómo juegan')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Actualizar' })).toHaveCount(0)
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting)).toBeNull()
  await servidor.apagar()
})
