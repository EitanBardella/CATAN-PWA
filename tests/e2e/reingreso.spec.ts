import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, tocarSuelto } from './ayuda.ts'
import { VERSION } from '../../src/net/protocolo.ts'
import { empezarOnline } from './empezar.ts'
import { foto, leerMano } from './jugar.ts'
import { abrirNavegadores } from './red.ts'

/** Criterio de la Fase 4: recargar anfitrión o invitado no pierde nada. */

test.describe.configure({ mode: 'parallel' })

const TRES = { jugadores: 3, tablero: 'Inicial', puntos: 6, semilla: 4 } as const // empieza Caro y no saca 7
const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const manos = (paginas: readonly Page[]) => Promise.all(paginas.map(leerMano))
const LARGO = { timeout: 90_000 }

test('recarga un invitado, después quien hospeda y después todos a la vez, y la partida sigue igual', async ({ playwright, browser }) => {
  test.setTimeout(240_000)
  const { paginas, errores, cerrar } = await empezarOnline(playwright, browser, TRES)
  const [ana, beto, caro] = paginas as [Page, Page, Page]
  await boton(caro, 'Tirar dados').click()
  for (const p of paginas) await expect(p.getByRole('img', { name: /^Dados:/ })).toBeVisible()
  const antes = await manos(paginas)
  const estan = async () => {
    for (const p of paginas) await expect(p.getByLabel(/^Mano de/)).toBeVisible(LARGO)
    for (const p of paginas) await expect(p.getByLabel('Rivales')).not.toContainText('Sin conexión', LARGO)
    expect(await manos(paginas)).toEqual(antes)
  }

  await caro.reload()
  await estan()
  await ana.reload()
  await estan()
  await Promise.all([ana.reload(), beto.reload(), caro.reload()])
  // Si un invitado llega antes que la sala, puede probar de nuevo con un botón.
  for (const p of [beto, caro]) {
    const mano = p.getByLabel(/^Mano de/)
    await expect(async () => {
      if (await mano.isVisible()) return
      await boton(p, 'Volver a la partida').click({ timeout: 500 })
      await expect(mano).toBeVisible({ timeout: 5_000 })
    }).toPass(LARGO)
  }
  await estan()

  // Y se sigue jugando desde donde estaba.
  await tocarSuelto(boton(caro, 'Terminar'))
  await expect(boton(ana, 'Tirar dados')).toBeVisible()
  await boton(ana, 'Tirar dados').click()
  await expect(ana.getByRole('img', { name: /^Dados:/ })).toBeVisible()
  expect(errores).toEqual([])
  await cerrar()
})

test('en la sala, recargar conserva el código y las opciones', async ({ playwright, browser }) => {
  test.setTimeout(120_000)
  const { paginas, cerrar } = await empezarOnline(playwright, browser, TRES, false)
  const [ana] = paginas as [Page]
  const titulo = await ana.getByRole('heading', { name: /^Sala / }).innerText()
  await ana.reload()
  await expect(ana.getByRole('heading', { name: titulo })).toBeVisible(LARGO)
  await expect(ana.getByRole('list', { name: 'Jugadores' }).getByRole('listitem')).toHaveCount(3)
  for (const n of ['Beto', 'Caro']) await expect(ana.getByRole('list', { name: 'Jugadores' })).toContainText(n, LARGO)
  await expect(ana.getByRole('radio', { name: '6', exact: true }).last()).toBeChecked()
  await cerrar()
})

test('en un solo celular, recargar tapa la mano y sigue la partida', async ({ page }) => {
  await abrirLocal(page)
  await boton(page, 'Empezar partida').click()
  await tocarSuelto(boton(page, /^Soy /))
  const mano = await leerMano(page)
  await page.reload()
  await expect(page.getByLabel(/^Mano de/)).toHaveCount(0)
  await tocarSuelto(boton(page, /^Soy /))
  expect(await leerMano(page)).toEqual(mano)
})

test('si la sala ya no está, se puede probar de nuevo o dejarla, con una confirmación', async ({ playwright, browser }) => {
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, 1)
  const [p] = paginas as [Page]
  await p.goto('./')
  await p.evaluate((version) => {
    localStorage.setItem('mesa-de-hexagonos-partida', JSON.stringify({ version, tipo: 'invitado', codigo: 'ZZZZ99', alias: 'Beto' }))
  }, VERSION)
  await p.reload()
  await expect(p.getByRole('alert')).toContainText('No hay ninguna sala abierta', { timeout: 30_000 })
  await expect(boton(p, 'Volver a la partida')).toBeVisible()
  await foto(p, 'reingreso-sin-sala')
  await boton(p, 'Dejarla y hacer otra cosa').click()
  await boton(p, 'Sí, dejarla').click()
  await expect(boton(p, 'Crear una sala')).toBeVisible()
  await p.reload()
  await expect(boton(p, 'Crear una sala')).toBeVisible()
  await cerrar()
})
