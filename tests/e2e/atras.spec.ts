import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { TABLETS, abrirLocal, empezarPartida, tocarSinEsperar, tocarSuelto } from './ayuda.ts'
import { empezarOnline } from './empezar.ts'
import { foto, leerMano } from './jugar.ts'

/** Salir al menú sin perder la partida, y que “atrás” no saque de la app sin querer. */

test.use({ contextOptions: { reducedMotion: 'reduce' } })

const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const hoja = (page: Page, name: string) => page.getByRole('dialog', { name })
/** Lo que hacen el botón y el gesto. Los que saltea cada navegador se prueban a mano: acá se da siempre un paso. */
const atras = (page: Page) => page.evaluate(() => history.back())
const sinHojas = (page: Page) => expect(page.getByRole('dialog')).toHaveCount(0)

async function jugar(page: Page) {
  await tocarSinEsperar(page)
  await abrirLocal(page)
  await empezarPartida(page)
  await tocarSuelto(boton(page, /^Soy /))
}

test('en un solo celular: salir al menú, con confirmación, y volver a la misma partida', async ({ page }) => {
  await jugar(page)
  const mano = await leerMano(page)
  await boton(page, 'Ajustes').click()
  await foto(page, 'salir-ajustes')
  await boton(page, 'Salir al menú').click()
  await expect(hoja(page, '¿Salir al menú?')).toContainText('queda guardada en este dispositivo')
  await foto(page, 'salir-local')
  await boton(page, 'Seguir jugando').click()
  await expect(page.getByLabel(/^Mano de/)).toBeVisible()

  await boton(page, 'Ajustes').click()
  await boton(page, 'Salir al menú').click()
  await boton(page, 'Salir al menú').click()
  await expect(boton(page, 'Volver a la partida')).toBeVisible()
  await foto(page, 'salir-menu')
  // En el menú, los ajustes no ofrecen salir de una partida.
  await boton(page, 'Ajustes').click()
  await expect(boton(page, /^Sonido/)).toBeVisible()
  await expect(boton(page, 'Salir al menú')).toHaveCount(0)
  await boton(page, 'Cerrar').click()
  await boton(page, 'Volver a la partida').click()
  await boton(page, /^Soy /).click()
  expect(await leerMano(page)).toEqual(mano)
})

test('“atrás” cierra lo que esté abierto; en la partida pregunta, y en el menú también', async ({ page }) => {
  await jugar(page)
  for (const [abre, titulo] of [['Ajustes', 'Ajustes'], ['Construir', 'Construir'], ['Comerciar', 'Comerciar'], [/^Cartas/, 'Cartas'], [/Ver qué pasó/, 'Qué pasó']] as const) {
    await boton(page, abre).first().click()
    await expect(page.getByRole('dialog', { name: titulo })).toBeVisible()
    await atras(page)
    await sinHojas(page)
    await expect(page.getByLabel(/^Mano de/)).toBeVisible()
  }
  // De a uno: el manual se abre encima de Comerciar.
  await boton(page, 'Comerciar').click()
  await boton(page, /^Ayuda: /).click()
  await expect(page.getByRole('dialog')).toHaveCount(2)
  await atras(page)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await atras(page)
  await sinHojas(page)

  // Varias veces seguidas sin tocar nada: abre y cierra la pregunta, sin salir.
  for (let i = 0; i < 4; i++) {
    await atras(page)
    await expect(hoja(page, '¿Salir al menú?')).toBeVisible()
    await atras(page)
    await sinHojas(page)
  }
  await atras(page)
  await boton(page, 'Salir al menú').click()
  await expect(boton(page, 'Volver a la partida')).toBeVisible()

  await atras(page)
  await expect(hoja(page, '¿Salir de la aplicación?')).toBeVisible()
  await foto(page, 'atras-app')
  await boton(page, 'Quedarme').click()
  await expect(boton(page, 'Volver a la partida')).toBeVisible()

  // Recargar no lo desarma.
  await page.reload()
  await expect(boton(page, /^Soy /)).toBeVisible()
  await atras(page)
  await expect(hoja(page, '¿Salir al menú?')).toBeVisible()
})

test('salir de la app: vuelve a la página de antes, y si no hay ninguna lo explica y deja pasar el próximo “atrás”', async ({ page, context }) => {
  await page.goto('./manifest.webmanifest')
  await page.goto('./')
  await page.getByText('Un solo celular', { exact: true }).click()
  await atras(page)
  await boton(page, 'Salir').click()
  await page.waitForURL(/manifest/)

  // Una pestaña sin nada antes: se reemplaza la página en blanco con la que nace.
  const otra = await context.newPage()
  const aca = page.url().replace('manifest.webmanifest', '')
  await otra.evaluate((url) => location.replace(url), aca)
  await otra.waitForURL(aca)
  expect(await otra.evaluate(() => history.length)).toBe(1)
  await otra.evaluate(() => (window.close = () => {})) // como donde el navegador no deja cerrarla
  await otra.getByText('Un solo celular', { exact: true }).click()
  await atras(otra)
  await boton(otra, 'Salir').click()
  await expect(otra.getByRole('alert')).toContainText('no se puede cerrar sola')
  await foto(otra, 'atras-no-se-cierra')
  expect(await otra.evaluate(() => history.state as unknown)).toBeNull() // sin pasos propios: el próximo es del navegador
  // Si en cambio sigue usándola, vuelve a preguntar.
  await otra.getByText('Online', { exact: true }).click()
  await atras(otra)
  await expect(hoja(otra, '¿Salir de la aplicación?')).toBeVisible()
})

test('la pregunta entra en todas las pantallas', async ({ page }) => {
  await jugar(page)
  for (const [width, height] of [[412, 839], [360, 640], [863, 360], [640, 360], [1280, 800], ...TABLETS] as const) {
    await page.setViewportSize({ width, height })
    await boton(page, 'Ajustes').click()
    await expect(hoja(page, 'Ajustes')).toBeInViewport({ ratio: 1 })
    // Entra todo, sin desplazar.
    await expect(boton(page, 'Salir al menú')).toBeInViewport({ ratio: 1 })
    expect(await hoja(page, 'Ajustes').evaluate((d) => d.scrollHeight - d.clientHeight), `${width}x${height}`).toBeLessThanOrEqual(1)
    await foto(page, `salir-ajustes-${width}x${height}`)
    await boton(page, 'Salir al menú').click()
    await expect(hoja(page, '¿Salir al menú?')).toBeInViewport({ ratio: 1 })
    await foto(page, `salir-${width}x${height}`)
    await atras(page)
    await sinHojas(page)
  }
})

test('online: “atrás” cierra el chat, y quien sale recupera su lugar', async ({ playwright, browser }) => {
  test.setTimeout(150_000)
  const { paginas, errores, cerrar } = await empezarOnline(playwright, browser, { jugadores: 3, tablero: 'Inicial', puntos: 6, semilla: 4 })
  const [ana, beto, caro] = paginas as [Page, Page, Page]
  const antes = await Promise.all(paginas.map(leerMano))
  const LARGO = { timeout: 60_000 }

  await boton(beto, /^Chat/).click()
  await expect(beto.getByLabel('Mensaje', { exact: true })).toBeVisible()
  await atras(beto)
  await expect(beto.getByLabel('Mensaje', { exact: true })).toHaveCount(0)
  await sinHojas(beto)

  // Sale un invitado: los demás siguen, y él vuelve a lo suyo.
  await atras(beto)
  await expect(hoja(beto, '¿Salir al menú?')).toContainText('Tu lugar y tus cartas quedan guardados')
  await foto(beto, 'salir-invitado')
  await boton(beto, 'Salir al menú').click()
  await expect(ana.getByLabel('Rivales')).toContainText('Sin conexión')
  await boton(caro, 'Tirar dados').click()
  await expect(boton(caro, 'Terminar')).toBeVisible()
  await boton(beto, 'Volver a la partida').click()
  await expect(beto.getByLabel('Mano de Beto')).toBeVisible(LARGO)
  await expect(ana.getByLabel('Rivales')).not.toContainText('Sin conexión')

  // Sale quien hospeda: se avisa antes, los demás quedan en pausa y vuelven solos cuando vuelve.
  await boton(ana, 'Ajustes').click()
  await boton(ana, 'Salir al menú').click()
  await expect(hoja(ana, '¿Salir al menú?')).toContainText('se pausa para todos')
  await foto(ana, 'salir-anfitrion')
  await boton(ana, 'Salir al menú').click()
  for (const p of [beto, caro]) await expect(p.getByLabel('Sin conexión')).toContainText('en pausa')
  await foto(beto, 'salir-pausa')
  await foto(ana, 'salir-menu-anfitrion')
  await boton(ana, 'Volver a la partida').click()
  for (const p of paginas) await expect(p.getByLabel(/^Mano de/)).toBeVisible(LARGO)
  await expect(ana.getByLabel('Rivales')).not.toContainText('Sin conexión', LARGO)
  expect(Object.keys((await Promise.all(paginas.map(leerMano)))[0]!)).toEqual(Object.keys(antes[0]!))
  await tocarSuelto(boton(caro, 'Terminar'))
  await expect(boton(ana, 'Tirar dados')).toBeVisible()
  expect(errores).toEqual([])
  await cerrar()
})

test('en la sala de espera, “atrás” también pregunta', async ({ playwright, browser }) => {
  const { paginas, cerrar } = await empezarOnline(playwright, browser, { jugadores: 3, tablero: 'Inicial', puntos: 6, semilla: 4 }, false)
  const [ana, beto] = paginas as [Page, Page]
  await atras(ana)
  await expect(hoja(ana, '¿Salir de la sala?')).toContainText('se cierra para todos')
  await boton(ana, 'Quedarme').click()
  await atras(beto)
  await hoja(beto, '¿Salir de la sala?').getByRole('button', { name: 'Salir de la sala' }).click()
  await expect(ana.getByRole('list', { name: 'Jugadores' })).not.toContainText('Beto')
  await cerrar()
})
