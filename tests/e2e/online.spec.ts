import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { elegirCuantos, fijarSemilla, tocarSinEsperar } from './ayuda.ts'
import { RECURSOS } from '../../src/engine/index.ts'
import { foto, jugarHastaGanar, leerMano } from './jugar.ts'
import { abrirNavegadores, aislar, cortar, leLlego, perderLoQueManda, REAL } from './red.ts'
import type { Playwright } from './red.ts'

/** Criterio de la Fase 3: cada jugador en su navegador, conectados por WebRTC. */

test.describe.configure({ mode: 'parallel' })

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const estado = (page: Page) => page.getByRole('status')

interface Config {
  jugadores: number
  tablero: 'Inicial' | 'Al azar'
  puntos: number
  semilla: number
  sorteados?: boolean
}

/** Uno crea la sala, los demás entran por el enlace, y empiezan. */
async function empezarOnline(playwright: Playwright, browser: Browser, { jugadores, tablero, puntos, semilla, sorteados }: Config) {
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, jugadores)
  const [ana, ...invitados] = paginas as [Page, ...Page[]]
  const errores: string[] = []
  for (const p of paginas) {
    p.on('pageerror', (e) => errores.push(e.message))
    await tocarSinEsperar(p)
  }
  await fijarSemilla(ana, semilla)

  await ana.goto('./')
  await foto(ana, 'online-inicio')
  await ana.getByLabel('Tu nombre').fill(NOMBRES[0]!)
  await boton(ana, 'Crear una sala').click()
  await expect(ana.getByRole('heading', { name: /^Sala / })).toBeVisible({ timeout: 30_000 })
  const enlace = await ana.getByText(/#sala=/).innerText()
  await elegirCuantos(ana, jugadores)
  await ana.getByText(tablero, { exact: true }).click()
  if (sorteados) await ana.getByText('Sorteados', { exact: true }).click()
  await ana.getByRole('group', { name: 'Puntos para ganar' }).getByText(String(puntos), { exact: true }).click()

  for (const [i, p] of invitados.entries()) {
    await p.goto(enlace)
    await p.getByLabel('Tu nombre').fill(NOMBRES[i + 1]!)
    await boton(p, 'Unirme').click()
    await expect(p.getByRole('heading', { name: /^Sala / })).toBeVisible({ timeout: 30_000 })
    await boton(p, 'Estoy listo').click()
  }
  if (sorteados) await expect(invitados[0]!.getByText(/^Juegan/)).toContainText('números sorteados')
  await expect(ana.getByText('✓ Listo')).toHaveCount(jugadores - 1)
  await foto(ana, `online-${jugadores}-sala-anfitrion`)
  await foto(invitados[0]!, `online-${jugadores}-sala-invitado`)
  await boton(ana, 'Empezar partida').click()
  for (const p of paginas) await expect(p.getByLabel(/^Mano de/)).toBeVisible()
  return { paginas, ana, invitados, enlace, errores, cerrar }
}

for (const config of [
  { jugadores: 4, tablero: 'Inicial', puntos: 10, semilla: 3 },
  { jugadores: 6, tablero: 'Al azar', puntos: 10, semilla: 6, sorteados: true },
] as const) {
  test(`partida online completa con ${config.jugadores} navegadores`, async ({ playwright, browser }) => {
    test.setTimeout(480_000)
    const { paginas, ana, invitados, errores, cerrar } = await empezarOnline(playwright, browser, config)
    const turnos = await jugarHastaGanar(paginas, `online-${config.jugadores}`)
    console.log(`${config.jugadores} navegadores${REAL ? ' con el PeerServer real' : ''}: ganó alguien en ${turnos} turnos`)
    await foto(ana, `online-${config.jugadores}-final`)

    const ganador = await ana.getByRole('heading', { name: /^Ganó|Ganó / }).innerText()
    for (const p of invitados) await expect(p.getByRole('heading', { name: /Ganó / })).toHaveText(ganador)
    for (const [i, p] of invitados.entries()) {
      const llegado = await leLlego(p)
      const vistas = llegado.map((t) => JSON.parse(t)).filter((m) => m.tipo === 'view')
      expect(vistas.length).toBeGreaterThan(50)
      expect(new Set(vistas.map((m) => m.vista.yo.id))).toEqual(new Set([i + 1]))
      expect(vistas.every((m) => m.vista.jugadores.every((j: object) => !('mano' in j)) && typeof m.vista.mazo === 'number')).toBe(true)
      for (const secreto of ['semilla', '"azar"', 'token', Array(4).fill(config.semilla).join('-')]) expect(llegado.join()).not.toContain(secreto)
    }
    expect(errores).toEqual([])

    await expect(boton(invitados[0]!, /revancha/)).toHaveCount(0)
    await boton(ana, 'Volver a la sala para la revancha').click()
    for (const p of paginas) await expect(p.getByRole('heading', { name: /^Sala / })).toBeVisible()
    await cerrar()
  })
}

const TRES = { jugadores: 3, tablero: 'Inicial', puntos: 6 } as const
const doyPido = (page: Page, lado: 'Doy' | 'Pido', r: string) =>
  page.getByRole('group', { name: lado }).getByRole('button', { name: `Sumar ${r}` }).click()

/** Tira quien empieza y devuelve su pantalla y las otras dos. */
async function tirar(paginas: readonly Page[]) {
  const suyo = await Promise.all(paginas.map((p) => boton(p, 'Tirar dados').isVisible()))
  const activo = paginas[suyo.indexOf(true)]!
  await boton(activo, 'Tirar dados').click()
  await expect(boton(activo, 'Terminar')).toBeVisible()
  return { activo, otros: paginas.filter((p) => p !== activo) as [Page, Page] }
}

test('comercio online: ofrecer, aceptar, contraofertar y cerrar', async ({ playwright, browser }) => {
  const { paginas, cerrar } = await empezarOnline(playwright, browser, { ...TRES, semilla: 2 })
  const { activo, otros: [uno, dos] } = await tirar(paginas)
  const [mia, suya] = [await leerMano(activo), await leerMano(uno)]
  const doy = RECURSOS.find((r) => mia[r] > 0)!
  const pido = RECURSOS.find((r) => r !== doy && suya[r] > 0)!
  const antes = (await uno.getByRole('group', { name: 'Tablero' }).boundingBox())!

  await boton(activo, 'Comerciar').click()
  await doyPido(activo, 'Doy', doy)
  await doyPido(activo, 'Pido', pido)
  await foto(activo, 'comercio-armar')
  await boton(activo, 'Ofrecer a todos').click()
  await expect(activo.getByLabel('Tu oferta')).toContainText('está pensando…')

  // A los demás les aparece sin que se mueva el tablero.
  await expect(estado(uno)).toContainText('Tocá para responder')
  expect(await uno.getByRole('group', { name: 'Tablero' }).boundingBox()).toEqual(antes)
  await foto(uno, 'comercio-aviso')
  await estado(uno).click()
  await foto(uno, 'comercio-responder')
  await boton(uno, 'Aceptar').click()
  // Se cierra el panel y queda a la vista qué se espera.
  await expect(uno.getByRole('dialog')).toHaveCount(0)
  await expect(estado(uno)).toContainText(/Aceptaste. Falta que .* cierre el cambio/)
  await expect(uno.getByRole('alert')).toHaveCount(0)
  await foto(uno, 'comercio-esperar')
  await estado(dos).click()
  await boton(dos, 'No, gracias').click()
  await expect(dos.getByRole('dialog')).toHaveCount(0)
  await expect(estado(dos)).not.toContainText('Tocá para responder')
  await expect(activo.getByLabel('Tu oferta')).toContainText('no quiere')
  await foto(activo, 'comercio-cerrar')
  await activo.getByRole('button', { name: /^Cambiar con/ }).click()

  await expect(activo.getByRole('dialog')).toHaveCount(0)
  await expect(estado(activo)).toContainText('cambió')
  expect(await leerMano(activo)).toEqual({ ...mia, [doy]: mia[doy] - 1, [pido]: mia[pido] + 1 })
  expect(await leerMano(uno)).toEqual({ ...suya, [doy]: suya[doy] + 1, [pido]: suya[pido] - 1 })

  // Piden algo que nadie tiene: no se puede aceptar y se dice qué falta.
  const manoDos = await leerMano(dos)
  const queda = await leerMano(activo)
  const da = RECURSOS.find((r) => queda[r] > 0)!
  const caro = RECURSOS.find((r) => r !== da)!
  await boton(activo, 'Comerciar').click()
  await doyPido(activo, 'Doy', da)
  for (let i = 0; i <= manoDos[caro]; i++) await doyPido(activo, 'Pido', caro)
  await boton(activo, 'Ofrecer a todos').click()
  await expect(estado(dos)).toContainText('Tocá para responder')
  await estado(dos).click()
  await expect(dos.getByRole('dialog')).toContainText(`Te falta 1 ${caro}.`)
  await expect(boton(dos, 'Aceptar')).toBeDisabled()
  await foto(dos, 'comercio-falta')
  await boton(dos, 'No, gracias').click()
  await expect(dos.getByRole('dialog')).toHaveCount(0)
  await boton(activo, 'Retirar la oferta').click()
  await activo.keyboard.press('Escape')

  // Un rival propone y quien tiene el turno no quiere.
  const proponer = async () => {
    await doyPido(uno, 'Doy', doy)
    await doyPido(uno, 'Pido', pido)
    await uno.getByRole('button', { name: /^Proponerle a/ }).click()
  }
  await boton(uno, 'Comerciar').click()
  await proponer()
  await expect(estado(activo)).toContainText('Tocá para ver')
  await estado(activo).click()
  await boton(activo, 'No, gracias').click()
  await expect(activo.getByRole('dialog')).toHaveCount(0)
  await expect(estado(activo)).not.toContainText('Tocá para ver')
  await expect(uno.getByLabel('Tu oferta')).toContainText('no quiere')
  await boton(uno, 'Retirar la oferta').click()

  // Propone de nuevo, y esta vez cierra.
  await proponer()
  await expect(estado(activo)).toContainText('Tocá para ver')
  await estado(activo).click()
  await activo.getByRole('button', { name: /^Cambiar con/ }).click()
  await expect(activo.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => leerMano(activo)).toEqual(mia)
  await cerrar()
})

test('si a alguien se le corta, los demás lo ven y vuelve a su lugar con sus cartas', async ({ playwright, browser }) => {
  const { paginas, cerrar } = await empezarOnline(playwright, browser, { ...TRES, semilla: 2 })
  const [ana, beto] = paginas as [Page, Page]
  const mano = await leerMano(beto)
  await cortar(beto)
  await expect(beto.getByLabel('Sin conexión')).toBeVisible()
  await expect(ana.getByLabel('Rivales')).toContainText('Sin conexión')
  await foto(ana, 'corte-anfitrion')
  await foto(beto, 'corte-invitado')
  await boton(beto, 'Volver a conectarme').click()
  await expect(beto.getByLabel('Mano de Beto')).toBeVisible({ timeout: 30_000 })
  expect(await leerMano(beto)).toEqual(mano)
  await expect(ana.getByLabel('Rivales')).not.toContainText('Sin conexión')

  // Y si se va quien hospeda, a todos se les explica.
  await estado(ana).click()
  await boton(ana, 'Abandonar la partida').click()
  await boton(ana, 'Abandonar').click()
  await expect(beto.getByLabel('Sin conexión')).toContainText('la cerró')
  await beto.waitForTimeout(1000) // la sala tarda un instante en darse de baja
  await boton(beto, 'Volver a conectarme').click()
  await expect(beto.getByRole('alert')).toContainText('No hay ninguna sala abierta')
  await cerrar()
})

test('si la red se cae justo al jugar, al volver se puede jugar, y también en la revancha', async ({ playwright, browser }) => {
  // Con esta semilla empieza Caro, que es invitada, y no saca 7.
  const { paginas, errores, cerrar } = await empezarOnline(playwright, browser, { ...TRES, semilla: 4 })
  const [ana, beto, caro] = paginas as [Page, Page, Page]
  await expect(boton(caro, 'Tirar dados')).toBeVisible()
  const pantalla = caro.locator('main')

  // La tirada se pierde: nadie la ve, y Caro queda esperando hasta que nota el corte.
  await perderLoQueManda(caro)
  await boton(caro, 'Tirar dados').click()
  await expect(pantalla).toHaveAttribute('aria-busy', 'true')
  await cortar(caro)
  await boton(caro, 'Volver a conectarme').click()
  await expect(boton(caro, 'Tirar dados')).toBeVisible({ timeout: 30_000 })
  await expect(pantalla).toHaveAttribute('aria-busy', 'false')
  await expect(ana.getByRole('img', { name: /^Dados:/ })).toHaveCount(0)
  await boton(caro, 'Tirar dados').click()
  for (const p of paginas) await expect(p.getByRole('img', { name: /^Dados:/ })).toBeVisible()
  await expect(boton(caro, 'Terminar')).toBeVisible()

  // Se corta otra vez, los demás vuelven a la sala sin ella, y entra para la revancha.
  await cortar(caro)
  await expect(ana.getByLabel('Rivales')).toContainText('Sin conexión')
  await estado(ana).click()
  await boton(ana, 'Abandonar la partida').click()
  await boton(ana, 'Terminarla y volver todos a la sala').click()
  await expect(ana.getByRole('list', { name: 'Jugadores' })).not.toContainText('Caro')
  await boton(caro, 'Volver a conectarme').click()
  for (const p of [beto, caro]) await boton(p, 'Estoy listo').click({ timeout: 30_000 })
  await expect(ana.getByText('✓ Listo')).toHaveCount(2)
  await boton(ana, 'Empezar partida').click()
  await boton(caro, 'Tirar dados').click()
  for (const p of paginas) await expect(p.getByRole('img', { name: /^Dados:/ })).toBeVisible()
  await expect(boton(caro, 'Terminar')).toBeVisible()
  expect(errores).toEqual([])
  await cerrar()
})

test('no se entra con un código mal escrito ni con uno que no existe', async ({ playwright, browser }) => {
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, 1)
  const [p] = paginas as [Page]
  await p.goto('./')
  await p.getByLabel('Código de la sala').fill('abc')
  await boton(p, 'Unirme').click()
  await expect(p.getByRole('alert')).toContainText('El código tiene 6')
  await p.getByLabel('Código de la sala').fill('zzzz99')
  await boton(p, 'Unirme').click()
  await expect(p.getByRole('alert')).toContainText('No hay ninguna sala abierta')
  await cerrar()
})

test('si las redes no se dejan conectar, se explica qué probar', async ({ playwright, browser }) => {
  test.setTimeout(60_000)
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, 2)
  const [ana, beto] = paginas as [Page, Page]
  await aislar(beto)
  await ana.goto('./')
  await boton(ana, 'Crear una sala').click()
  await beto.goto(await ana.getByText(/#sala=/).innerText({ timeout: 30_000 }))
  await boton(beto, 'Unirme').click()
  await expect(boton(beto, 'Conectando…')).toBeVisible()
  await expect(beto.getByRole('alert')).toContainText('Probá cambiando de red', { timeout: 30_000 })
  await expect(boton(beto, 'Unirme')).toBeVisible()
  await cerrar()
})
