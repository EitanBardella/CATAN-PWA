import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirNavegadores, aislar, REAL } from './red.ts'

/** Prueba el TURN configurado en el build (`VITE_TURN`), sin conexión directa posible. Pasos en docs/turn.md. */
test('dos dispositivos que solo se ven a través del TURN', async ({ playwright, browser }) => {
  test.skip(!process.env['TURN_REAL'], 'Usa el proveedor de verdad: TURN_REAL=1 y PEER_REAL=1')
  test.setTimeout(90_000)
  expect(REAL, 'Falta PEER_REAL=1: sin eso, las pruebas no salen a internet').toBe(true)
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, 2)
  const [ana, beto] = paginas as [Page, Page]
  for (const p of paginas) await aislar(p, true)
  await ana.goto('./')
  await ana.getByRole('button', { name: 'Crear una sala' }).click()
  await beto.goto(await ana.getByText(/#sala=/).innerText({ timeout: 30_000 }))
  await beto.getByRole('button', { name: 'Unirme' }).click()
  await expect(beto.getByRole('heading', { name: /^Sala / })).toBeVisible({ timeout: 40_000 })
  await cerrar()
})
