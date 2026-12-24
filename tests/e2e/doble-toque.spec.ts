import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { abrirLocal, empezarPartida, fijarSemilla, tocarSuelto } from './ayuda.ts'

/** Ningún doble toque puede mostrar otra mano ni terminar un turno. */

test.use({ contextOptions: { reducedMotion: 'reduce' } })

const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const mano = (page: Page) => page.getByLabel(/^Mano de/)
const pase = (page: Page) => page.getByLabel('Cambio de jugador')

/** Con esta semilla empieza el jugador 3 y saca 9. */
async function abrir(page: Page) {
  await fijarSemilla(page, 4)
  await abrirLocal(page)
  await empezarPartida(page)
  await expect(pase(page)).toBeVisible()
}

/** Dos toques en el mismo punto de la pantalla, sin importar qué haya quedado ahí. */
async function dobleToque(page: Page, donde: Locator) {
  const { x, y, width, height } = (await donde.boundingBox())!
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await page.waitForTimeout(150)
  await page.touchscreen.tap(x + width / 2, y + height / 2)
}

test('en “Tirar dados” no termina el turno', async ({ page }) => {
  await abrir(page)
  await tocarSuelto(boton(page, /^Soy /))
  await dobleToque(page, boton(page, 'Tirar dados'))
  await expect(boton(page, 'Terminar')).toBeVisible()
  await expect(mano(page)).toHaveAccessibleName('Mano de Jugador 3')
})

test('en “Terminar” no muestra la mano del siguiente, y un toque suelto sí', async ({ page }) => {
  await abrir(page)
  await tocarSuelto(boton(page, /^Soy /))
  await boton(page, 'Tirar dados').click()
  await page.waitForTimeout(550)
  await dobleToque(page, boton(page, 'Terminar'))
  await expect(pase(page)).toBeVisible()
  await expect(mano(page)).toHaveCount(0)
  await tocarSuelto(boton(page, 'Soy Jugador 4, mostrar mis cartas'))
  await expect(mano(page)).toHaveAccessibleName('Mano de Jugador 4')
})

test('en “Descartar” no muestra la mano del siguiente', async ({ page }) => {
  test.setTimeout(120_000)
  await abrir(page)
  const zona = page.getByLabel('Descartar', { exact: true })
  for (let i = 0; i < 300; i++) {
    if (await pase(page).isVisible()) await tocarSuelto(boton(page, /^Soy /))
    else if (await zona.isVisible()) {
      while (await zona.getByRole('button', { name: /^Te falta/ }).isVisible()) {
        await zona.locator('button[aria-label^="Sumar"]:enabled').first().click()
      }
      if (await zona.getByText(/^También descarta/).isVisible()) break
      await zona.getByRole('button', { name: /^Descartar/ }).click()
    } else if ((await page.locator('[data-lugar]').count()) > 0) {
      const { x, y, width, height } = (await page.locator('[data-lugar]').first().boundingBox())!
      await page.mouse.click(x + width / 2, y + height / 2)
      await boton(page, /acá$|^Robarle a/).first().click()
    } else if (await boton(page, 'Tirar dados').isVisible()) await boton(page, 'Tirar dados').click()
    else await tocarSuelto(boton(page, 'Terminar'))
  }
  await dobleToque(page, zona.getByRole('button', { name: /^Descartar/ }))
  await expect(pase(page)).toBeVisible()
  await expect(zona).toHaveCount(0)
})

test('al sortear quién empieza no destapa la primera mano, caiga donde caiga', async ({ page }) => {
  await fijarSemilla(page, 1)
  await abrirLocal(page)
  // Los dos toques salen de la página: desde afuera, con la máquina ocupada, el segundo puede llegar tarde y contar como suelto.
  await page.evaluate(async () => {
    const tocar = (texto: string) => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText.startsWith(texto))
      b?.click()
      return b !== undefined
    }
    tocar('Empezar partida')
    const tirar = () => tocar('Jugador 1: ') || tocar('Jugador 2: ') || tocar('Jugador 3: ') || tocar('Jugador 4: ')
    while (tirar() || !tocar('Soy ')) await new Promise(requestAnimationFrame)
  })
  await expect(pase(page)).toBeVisible()
  await expect(mano(page)).toHaveCount(0)
})

test('al cerrar una hoja no termina el turno con el botón que queda debajo', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrir(page)
  await tocarSuelto(boton(page, /^Soy /))
  await boton(page, 'Tirar dados').click()
  const { x, y, width, height } = (await boton(page, 'Terminar').boundingBox())!
  await boton(page, 'Construir').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.mouse.dblclick(x + width / 2, y + height / 2, { delay: 40 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(mano(page)).toHaveAccessibleName('Mano de Jugador 3')
})

test('dejar apretado Enter en “Tirar dados” no termina el turno', async ({ page }) => {
  await abrir(page)
  await tocarSuelto(boton(page, /^Soy /))
  await boton(page, 'Tirar dados').focus()
  await page.keyboard.down('Enter')
  await page.waitForTimeout(600) // lo que tarda en empezar a repetir
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(boton(page, 'Terminar')).toBeVisible()
  await expect(mano(page)).toHaveAccessibleName('Mano de Jugador 3')
})

test('en “Soy X” no abre la hoja del botón que queda debajo', async ({ page }) => {
  await abrir(page)
  const soy = boton(page, /^Soy /)
  const { x, y, width, height } = (await soy.boundingBox())!
  await page.waitForTimeout(550)
  await page.evaluate(() => {
    const abrio: string[] = []
    Object.assign(window, { abrio })
    const original = HTMLDialogElement.prototype.showModal
    HTMLDialogElement.prototype.showModal = function () {
      abrio.push(this.getAttribute('aria-label') ?? '')
      original.call(this)
    }
  })
  await page.mouse.dblclick(x + width / 3, y + height / 2, { delay: 40 })
  await expect(mano(page)).toHaveAccessibleName('Mano de Jugador 3')
  const debajo = await page.evaluate(([a, b]) => document.elementFromPoint(a!, b!)?.closest('button') !== null, [x + width / 3, y + height / 2])
  expect(debajo).toBe(true) // si no, la prueba no probaría nada
  expect(await page.evaluate(() => (window as unknown as { abrio: string[] }).abrio)).toEqual([])
  // Un toque aparte sí la abre.
  await page.waitForTimeout(550)
  await page.mouse.click(x + width / 3, y + height / 2)
  await expect(page.getByRole('dialog')).toBeVisible()
})
