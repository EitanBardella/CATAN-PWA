import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, elegirCuantos, fijarSemilla, tocarSinEsperar, tocarSuelto } from './ayuda.ts'
import { SECCIONES } from '../../src/ui/manual/contenido.ts'

const carpeta = process.env['CAPTURAS']
const foto = async (page: Page, nombre: string) => {
  if (carpeta) await page.screenshot({ path: `${carpeta}/manual-${nombre}.png` })
}
const boton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const hoja = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })
/** Nada se sale de costado. */
const entra = (page: Page) => page.evaluate(() => [...document.querySelectorAll('dialog')].every((d) => d.scrollWidth <= d.clientWidth))

test('desde el inicio: índice, buscador y todas las secciones entran a lo ancho', async ({ page }) => {
  await tocarSinEsperar(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('./')
  await boton(page, 'Manual').click()
  await foto(page, 'indice')
  await page.getByRole('searchbox').fill('LADRON')
  await foto(page, 'buscar')
  await boton(page, 'El 7 y el ladrón').click()
  await expect(hoja(page, 'El 7 y el ladrón')).toBeVisible()
  await boton(page, 'Ver todo el manual').click()
  await page.getByRole('searchbox').fill('zzz')
  await expect(page.getByText('No hay nada con “zzz”')).toBeVisible()
  await page.getByRole('searchbox').fill('')
  for (const { id, titulo } of SECCIONES) {
    await page.getByRole('dialog').getByRole('button', { name: titulo, exact: true }).click()
    await expect(hoja(page, titulo)).toBeVisible()
    expect(await entra(page), titulo).toBe(true)
    expect(await page.getByRole('dialog').evaluate((d) => d.scrollTop), titulo).toBe(0)
    if (carpeta) {
      // La sección entera en una sola imagen.
      await page.setViewportSize({ width: 360, height: 1500 })
      await foto(page, id)
      await page.setViewportSize({ width: 360, height: 640 })
    }
    await boton(page, 'Ver todo el manual').click()
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('en plena partida el “?” abre lo que se está haciendo, y al cerrar todo sigue igual', async ({ page }) => {
  await fijarSemilla(page, 1)
  await abrirLocal(page)
  await boton(page, 'Empezar partida').click()
  await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
  await boton(page, 'Ayuda: Tu turno, paso a paso').click()
  await expect(hoja(page, 'Tu turno, paso a paso')).toBeVisible()
  // El índice deja afuera lo de 5 y 6, salvo que se pida todo.
  await boton(page, 'Ver todo el manual').click()
  await expect(boton(page, 'La segunda parte del turno')).toHaveCount(0)
  await page.getByLabel('Solo lo de esta partida').uncheck()
  await expect(boton(page, 'La segunda parte del turno')).toBeVisible()
  await boton(page, 'Cerrar').click()

  await boton(page, 'Tirar dados').click()
  await expect(boton(page, 'Terminar')).toBeVisible()
  await foto(page, 'partida')
  await page.getByRole('button', { name: /^Comerciar/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Ayuda: / }).click()
  await expect(hoja(page, 'Comerciar con jugadores')).toBeVisible()
  await hoja(page, 'Comerciar con jugadores').getByRole('button', { name: 'Cerrar' }).click()
  await expect(hoja(page, 'Comerciar')).toBeVisible()
  await hoja(page, 'Comerciar').getByRole('button', { name: 'Cerrar' }).click()

  await page.getByRole('button', { name: /Cartas/ }).click()
  await foto(page, 'cartas-hoja')
  await expect(boton(page, 'Ayuda: Comprar y jugar cartas')).toBeVisible()
})

test('con 5 jugadores el índice trae su capítulo', async ({ page }) => {
  await fijarSemilla(page, 1)
  await abrirLocal(page)
  await elegirCuantos(page, 5)
  await boton(page, 'Empezar partida').click()
  await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
  await page.getByRole('button', { name: /^Ayuda: / }).first().click()
  await boton(page, 'Ver todo el manual').click()
  await expect(boton(page, 'La segunda parte del turno')).toBeVisible()
})
