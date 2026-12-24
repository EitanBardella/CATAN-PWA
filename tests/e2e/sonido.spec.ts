import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, fijarSemilla, tocarSuelto } from './ayuda.ts'

/** Cuenta lo que empieza a sonar. */
const contarSonidos = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(window, { sonaron: 0 })
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a) {
      ;(window as unknown as { sonaron: number }).sonaron++
      return original.apply(this, a)
    }
  })
const sonaron = (page: Page) => page.evaluate(() => (window as unknown as { sonaron: number }).sonaron)

test('los dados suenan; con el sonido apagado no, y se recuerda al recargar', async ({ page }) => {
  await contarSonidos(page)
  await fijarSemilla(page, 1)
  const tirar = async () => {
    await abrirLocal(page)
    await page.getByRole('button', { name: 'Empezar partida' }).click()
    await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
    await page.getByRole('button', { name: 'Tirar dados' }).click()
    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
  }
  await tirar()
  await expect.poll(() => sonaron(page)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Ver qué pasó' }).click()
  await tocarSuelto(page.getByRole('button', { name: 'Sonido: sí' }))
  await tocarSuelto(page.getByRole('button', { name: 'Abandonar la partida' }))
  await tocarSuelto(page.getByRole('button', { name: 'Abandonar', exact: true }))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sonido: no' })).toBeVisible()
  await tirar()
  expect(await sonaron(page)).toBe(0)
})
