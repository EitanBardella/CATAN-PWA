import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { RECURSOS } from '../../src/engine/index.ts'
import { abrirLocal, elegirCuantos, fijarSemilla, tocarSinEsperar } from './ayuda.ts'
import { foto, jugarHastaGanar, leerMano } from './jugar.ts'

/** Criterio de la Fase 2: una partida entera, solo tocando la pantalla. */

test.describe.configure({ mode: 'parallel' })
test.use({ contextOptions: { reducedMotion: 'reduce' } })

async function empezar(page: Page, jugadores: number, tablero: 'Inicial' | 'Al azar', sorteados = false) {
  await abrirLocal(page)
  await elegirCuantos(page, jugadores)
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
  for (let i = 0; i < jugadores; i++) await page.getByLabel(`Nombre del jugador ${i + 1}`).fill(nombres[i]!)
  await page.getByText(tablero, { exact: true }).click()
  await expect(page.getByRole('group', { name: 'Números' })).toHaveCount(tablero === 'Inicial' ? 0 : 1)
  if (sorteados) await page.getByText('Sorteados', { exact: true }).click()
  await foto(page, `${jugadores}-inicio`)
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await foto(page, `${jugadores}-quien-empieza`)
}

/** Gira el celular, controla que el tablero se vea y todos los botones entren, y lo vuelve a poner derecho. */
async function revisarGirado(page: Page, nombre: string) {
  const derecho = page.viewportSize()!
  await page.setViewportSize({ width: 863, height: 360 })
  await foto(page, nombre)
  const { alto, afuera } = await page.evaluate(() => ({
    alto: document.querySelector('[aria-label=Tablero]')!.getBoundingClientRect().height,
    afuera: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().bottom > innerHeight - 4).map((b) => b.innerText),
  }))
  expect(alto).toBeGreaterThan(300)
  expect(afuera).toEqual([])
  await page.setViewportSize(derecho)
}

for (const [jugadores, tablero, semilla] of [[3, 'Inicial', 3], [4, 'Al azar', 13], [6, 'Al azar', 6]] as const) {
  test(`partida completa de ${jugadores} en el tablero ${tablero.toLowerCase()}`, async ({ page }) => {
    test.setTimeout(300_000)
    const errores: string[] = []
    page.on('pageerror', (e) => errores.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errores.push(m.text()))
    await fijarSemilla(page, semilla)
    await tocarSinEsperar(page)
    await empezar(page, jugadores, tablero, jugadores === 4)
    const turnos = await jugarHastaGanar([page], String(jugadores))
    await foto(page, `${jugadores}-final`)
    await expect(page.getByRole('heading', { name: /Ganó / })).toBeVisible()
    await revisarGirado(page, `${jugadores}-final-girado`)
    console.log(`${jugadores} jugadores: ganó alguien en ${turnos} turnos`)
    expect(errores).toEqual([])

    await page.getByRole('button', { name: 'Jugar la revancha' }).click()
    await expect(page.getByRole('heading', { name: /Empieza / })).toBeVisible()
  })
}

test('en un solo celular se puede cambiar con otro jugador sin pasar el celular', async ({ page }) => {
  await fijarSemilla(page, 1) // la primera tirada es un 4
  await tocarSinEsperar(page)
  await empezar(page, 4, 'Inicial')
  await page.getByRole('button', { name: /^Soy / }).click()
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  const antes = await leerMano(page)
  const doy = RECURSOS.find((r) => antes[r] > 0)!
  const pido = RECURSOS.find((r) => r !== doy)!
  await page.getByRole('button', { name: 'Comerciar' }).click()
  for (const [lado, r] of [['Doy', doy], ['Pido', pido]] as const) {
    await page.getByRole('group', { name: lado }).getByRole('button', { name: `Sumar ${r}` }).click()
  }
  await page.getByRole('button', { name: 'Ofrecer a todos' }).click()
  await foto(page, 'comercio-un-celular')
  // Se prueba con cada uno hasta dar con quien tenga la carta.
  for (const rival of await page.getByRole('button', { name: /^Cambiar con/ }).all()) {
    await rival.click()
    if (!(await page.getByRole('dialog').isVisible())) break
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('no tiene esas cartas')
  }
  expect(await leerMano(page)).toEqual({ ...antes, [doy]: antes[doy] - 1, [pido]: antes[pido] + 1 })
})
