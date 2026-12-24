import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** Fija el azar de la semilla para que la partida sea siempre la misma. */
export const fijarSemilla = (page: Page, n: number) =>
  page.addInitScript((valor) => {
    const original = crypto.getRandomValues.bind(crypto)
    // El resto, como el código de la sala, sigue al azar.
    crypto.getRandomValues = (a) => (a instanceof Uint32Array ? (a.fill(valor), a) : original(a))
  }, n)

/** “Terminar” y “Soy X” ignoran los toques pegados a otro (`src/ui/toques.ts`): hay que esperar, como una persona. */
export async function tocarSuelto(boton: Locator) {
  await boton.page().waitForTimeout(550)
  await boton.click()
}

/** Para partidas enteras: la app cree que pasa un segundo entre toque y toque, y no hace falta esperar de verdad. */
export const tocarSinEsperar = (page: Page) =>
  page.addInitScript(() => {
    let ahora = 0
    Object.defineProperty(Event.prototype, 'timeStamp', { get: () => (ahora += 1000) })
  })

/** Con pantalla táctil, que es como corre todo acá: con mouse, las apaisadas se ven como en una PC. */
export const TABLETS = [[768, 1024], [800, 1200], [820, 1180], [1024, 1366], [1024, 768], [1180, 820], [1366, 1024]] as const

/** Abre la app y elige jugar en un solo celular. */
export async function abrirLocal(page: Page) {
  await page.goto('./')
  await page.getByText('Un solo celular', { exact: true }).click()
}

export const elegirCuantos = (page: Page, jugadores: number) =>
  page.getByRole('group', { name: 'Cuántos juegan' }).getByText(String(jugadores), { exact: true }).click()

/** El manual en plena partida: se abre desde los ajustes, en la sección de lo que se está haciendo. */
export async function abrirManual(page: Page) {
  await page.getByRole('button', { name: 'Ajustes' }).click()
  await page.getByRole('dialog', { name: 'Ajustes' }).getByRole('button', { name: 'Manual' }).click()
}

/** Tira cada uno los suyos, con los desempates que hagan falta, hasta que se sabe quién empieza (PREP-1). */
export async function sortear(...paginas: Page[]) {
  const termino = (p: Page) => p.getByRole('button', { name: /^(Seguir|Soy )/ })
  await expect(async () => {
    for (const p of paginas) {
      // Desde adentro: entre mirar y tocar, el botón puede haber pasado al que sigue.
      await p.evaluate(() => {
        if (document.querySelector('main[aria-busy=true]')) return
        ;[...document.querySelectorAll('button')].find((b) => /tirar los dados$/i.test(b.innerText) && !b.closest('[inert]'))?.click()
      })
    }
    for (const p of paginas) expect(await termino(p).count()).toBe(1)
  }).toPass({ intervals: [20], timeout: 30_000 })
  for (const p of paginas) {
    const seguir = p.getByRole('button', { name: 'Seguir', exact: true })
    if (await seguir.isVisible()) await seguir.click()
  }
}

/** Empieza y sortea sin esperar el cubilete de cada uno. El sorteo animado lo prueba `online.spec.ts`. */
export async function empezarPartida(page: Page) {
  const seMueve = await page.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches)
  if (seMueve) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await sortear(page)
  if (seMueve) await page.emulateMedia({ reducedMotion: 'no-preference' })
}
