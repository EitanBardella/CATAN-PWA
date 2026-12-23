import type { Locator, Page } from '@playwright/test'

/** Fija el azar de la semilla para que la partida sea siempre la misma. */
export const fijarSemilla = (page: Page, n: number) =>
  page.addInitScript((valor) => {
    crypto.getRandomValues = (a) => {
      if (a instanceof Uint32Array) a.fill(valor)
      return a
    }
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
