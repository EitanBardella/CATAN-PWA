import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { RECURSOS } from '../../src/engine/index.ts'
import { abrirLocal, elegirCuantos, fijarSemilla, sortear, tocarSinEsperar } from './ayuda.ts'
import { foto, jugarHastaGanar, leerMano } from './jugar.ts'

/** Criterio de la Fase 2: una partida entera, solo tocando la pantalla. */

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
  await foto(page, `${jugadores}-sorteo`)
  await sortear(page)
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
    await page.getByRole('button', { name: 'Estadísticas' }).click()
    const hoja = page.getByRole('dialog')
    await foto(page, `${jugadores}-estadisticas`)
    expect(await hoja.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
    await expect(hoja.getByRole('img', { name: /^En \d+ tiradas/ })).toBeVisible()
    await hoja.getByRole('img', { name: /^En \d+ tiradas/ }).scrollIntoViewIfNeeded()
    await foto(page, `${jugadores}-tiradas`)
    await hoja.getByRole('button', { name: 'Cerrar' }).click()
    console.log(`${jugadores} jugadores: ganó alguien en ${turnos} turnos`)
    expect(errores).toEqual([])

    await page.getByRole('button', { name: 'Jugar la revancha' }).click()
    await expect(page.getByRole('heading', { name: '¿Quién empieza?' })).toBeVisible()
  })
}

test('en un solo celular, el otro confirma el cambio y quien propone no sabe si podía', async ({ page }) => {
  await fijarSemilla(page, 1) // la primera tirada es un 8
  await tocarSinEsperar(page)
  await empezar(page, 4, 'Inicial')
  const boton = (name: string | RegExp) => page.getByRole('button', { name })
  await boton(/^Soy /).click()
  await boton('Tirar dados').click()
  const antes = await leerMano(page)
  const suMano = (await page.getByLabel(/^Mano de/).getAttribute('aria-label'))!
  const doy = RECURSOS.find((r) => antes[r] > 0)!

  const ofrecer = async (pido: string, cuantas: number) => {
    await page.getByRole('group', { name: 'Doy' }).getByRole('button', { name: `Sumar ${doy}` }).click()
    for (let i = 0; i < cuantas; i++) await page.getByRole('group', { name: 'Pido' }).getByRole('button', { name: `Sumar ${pido}` }).click()
    await boton('Ofrecer a todos').click()
  }
  /** Le pasa el celular al primero que no contestó, que responde y lo devuelve. Dice si aceptó. */
  const preguntar = async (pido: (typeof RECURSOS)[number], cuantas: number) => {
    const elegir = boton(/^Preguntarle a/).first()
    const nombre = (await elegir.innerText()).replace('Preguntarle a ', '').trim()
    await elegir.click()
    // Se tapa todo, tenga o no las cartas.
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByLabel(/^Mano de/)).toHaveCount(0)
    await expect(page.getByLabel('Cambio de jugador')).toContainText('le propone un cambio')
    await foto(page, 'comercio-un-celular-pase')
    await boton(`Soy ${nombre}, mostrar mis cartas`).click()
    const puede = (await leerMano(page))[pido] >= cuantas
    await page.getByRole('status').click()
    await expect(boton('Aceptar')).toBeEnabled({ enabled: puede })
    await foto(page, `comercio-un-celular-${puede ? 'puede' : 'no-puede'}`)
    await boton(puede ? 'Aceptar' : 'No, gracias').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByLabel(/^Mano de/)).toHaveCount(0)
    await boton(/^Soy /).click()
    await expect(page.getByLabel(/^Mano de/)).toHaveAccessibleName(suMano)
    await expect(page.getByRole('alert')).toHaveCount(0)
    return puede
  }

  // Nadie tiene 9: quien propone solo se entera de que no quieren.
  const pido = RECURSOS.find((r) => r !== doy)!
  await boton('Comerciar').click()
  await ofrecer(pido, 9)
  await foto(page, 'comercio-un-celular')
  expect(await preguntar(pido, 9)).toBe(false)
  expect(await leerMano(page)).toEqual(antes)
  await expect(page.getByRole('status')).toContainText('no quiere')
  await foto(page, 'comercio-un-celular-vuelta')
  await page.getByRole('status').click()
  await expect(boton(/^Preguntarle a/)).toHaveCount(2)
  await boton('Retirar la oferta').click()

  // Se prueba con cada uno hasta dar con quien tenga la carta.
  await ofrecer(pido, 1)
  while (!(await preguntar(pido, 1))) await page.getByRole('status').click()
  expect(await leerMano(page)).toEqual({ ...antes, [doy]: antes[doy] - 1, [pido]: antes[pido] + 1 })
})
