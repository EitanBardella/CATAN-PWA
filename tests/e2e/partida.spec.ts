import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { COSTOS, RECURSOS } from '../../src/engine/index.ts'
import type { Recursos } from '../../src/engine/index.ts'
import { fijarSemilla, tocarSinEsperar } from './ayuda.ts'

/** Criterio de la Fase 2: una partida entera, solo tocando la pantalla. */

test.describe.configure({ mode: 'parallel' })
test.use({ contextOptions: { reducedMotion: 'reduce' } })

/** Carpeta donde guardar capturas de cada pantalla. Sin la variable no se sacan. */
const CAPTURAS = process.env['CAPTURAS']

async function foto(page: Page, nombre: string) {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' })
}

async function empezar(page: Page, jugadores: number, tablero: 'Inicial' | 'Al azar') {
  await page.goto('./')
  await page.getByText(String(jugadores), { exact: true }).click()
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
  for (let i = 0; i < jugadores; i++) await page.getByLabel(`Nombre del jugador ${i + 1}`).fill(nombres[i]!)
  await page.getByText(tablero, { exact: true }).click()
  await foto(page, `${jugadores}-inicio`)
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await foto(page, `${jugadores}-quien-empieza`)
}

/** Toca varios lugares y se queda con el de más probabilidad, según lo que dice la pantalla. */
async function elegirLugar(page: Page, azar: number) {
  const lugares = page.locator('[data-lugar]')
  const n = await lugares.count()
  expect(n).toBeGreaterThan(0)
  const tocar = async (i: number) => {
    // Un toque de verdad en el centro del dibujo: pasa por la misma cuenta que un dedo.
    const caja = (await lugares.nth(i).boundingBox())!
    await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
    await expect(lugares.nth(i)).toHaveAttribute('aria-pressed', 'true')
    const texto = await page.getByRole('status').innerText()
    return [...texto.matchAll(/ (\d+)/g)].reduce((suma, m) => suma + 6 - Math.abs(7 - Number(m[1])), 0)
  }
  const pruebas = [...new Set([0, 1, 2, 3, 4].map((k) => (azar + k * 11) % n))]
  let mejor = { i: -1, valor: -1 }
  let ultimo = -1
  for (const i of pruebas) {
    const valor = await tocar(i)
    ultimo = i
    if (valor > mejor.valor) mejor = { i, valor }
  }
  if (ultimo !== mejor.i) await tocar(mejor.i)
}

/** Lo que hay en la mano, leído de la pantalla. */
async function leerMano(page: Page): Promise<Recursos> {
  const textos = await page.getByLabel(/^Mano de/).locator('li b').allInnerTexts()
  return Object.fromEntries(RECURSOS.map((r, i) => [r, Number(textos[i])])) as Recursos
}

const confirmar = (page: Page) => page.getByRole('button', { name: /acá$|^Robarle a/ }).first()

/** Toca lo que haya para tocar hasta que alguien gane. Devuelve cuántos turnos hicieron falta. */
async function jugarHastaGanar(page: Page, prefijo: string): Promise<number> {
  const visto = new Set<string>()
  const primera = async (que: string) => {
    if (visto.has(que)) return
    visto.add(que)
    await foto(page, `${prefijo}-${que}`)
  }
  const boton = (name: string | RegExp) => page.getByRole('button', { name })
  let turnos = 0
  /** Lo que ya no vale la pena intentar en esta parte del turno. */
  const hecho = new Set<string>()

  for (let paso = 0; paso < 6000; paso++) {
    if (await page.getByLabel('Final de la partida').isVisible()) return turnos

    if (await page.getByLabel('Cambio de jugador').isVisible()) {
      await primera('pase')
      await expect(page.getByLabel(/^Mano de/)).toHaveCount(0)
      await boton(/^Soy /).click()
      continue
    }

    if (await page.getByLabel('Descartar', { exact: true }).isVisible()) {
      const zona = page.getByLabel('Descartar', { exact: true })
      while (await zona.getByRole('button', { name: /^Te falta/ }).isVisible()) {
        await zona.locator('button[aria-label^="Sumar"]:enabled').first().click()
      }
      await primera('descarte')
      await zona.getByRole('button', { name: /^Descartar/ }).click()
      continue
    }

    if ((await page.locator('[data-lugar]').count()) > 0) {
      const ladron = await page.getByText('Mové el ladrón').isVisible()
      await elegirLugar(page, paso * 7)
      await primera(ladron ? 'ladron' : 'colocar')
      await confirmar(page).click()
      continue
    }

    if (await boton('Tirar dados').isVisible()) {
      await boton('Tirar dados').click()
      turnos++
      continue
    }

    // Fase de acción: una carta, construir lo que se pueda, cambiar con el banco y terminar.
    await primera('accion')
    const mano = await leerMano(page)
    if (!hecho.has('cartas')) {
      hecho.add('cartas')
      if (await boton('Cartas (0)').isVisible()) continue
      await boton(/^Cartas/).click()
      await primera('cartas')
      const jugable = page.locator('dialog button[aria-label^="Jugar"][aria-disabled=false]').first()
      if (await jugable.isVisible()) {
        await jugable.click()
        while (await boton(/^Te falta elegir/).isVisible()) await page.locator('dialog button[aria-label^="Sumar"]:enabled').last().click()
        const jugar = page.locator('dialog').getByRole('button', { name: /^Jugar (abundancia|monopolio)$/ })
        if (await jugar.isVisible()) await jugar.click()
        await expect(page.locator('dialog')).toHaveCount(0)
      } else await boton('Cerrar').click()
      continue
    }

    const alcanza = (costo: Partial<Recursos>) => RECURSOS.every((r) => mano[r] >= (costo[r] ?? 0))
    const que = (['ciudad', 'poblado', 'desarrollo', 'camino'] as const).find((q) => !hecho.has(q) && alcanza(COSTOS[q]))
    if (que) {
      await boton('Construir').click()
      await primera('construir')
      const titulo = { ciudad: 'Ciudad', poblado: 'Poblado', desarrollo: 'Carta de desarrollo', camino: 'Camino' }[que]
      const opcion = page.locator('dialog li button').filter({ hasText: new RegExp(`^${titulo}`) })
      if ((await opcion.getAttribute('aria-disabled')) === 'false') {
        await opcion.click()
      } else {
        // Tiene los recursos pero no dónde ponerlo: la pantalla lo explica.
        hecho.add(que)
        await opcion.click({ force: true }) // Playwright no toca un `aria-disabled` si no se lo fuerza
        await expect(page.locator('dialog').getByRole('alert')).toBeVisible()
        await boton('Cerrar').click()
      }
      continue
    }

    const [mas] = RECURSOS.toSorted((a, b) => mano[b] - mano[a])
    const [menos] = RECURSOS.toSorted((a, b) => mano[a] - mano[b])
    if (mano[mas!] >= 4 && !hecho.has('comerciar')) {
      await boton('Comerciar').click()
      await boton(new RegExp(`^Doy ${mas}`)).click()
      await boton(new RegExp(`^Recibo ${menos}`)).click()
      await primera('comerciar')
      await page.locator('dialog').getByRole('button', { name: /^Cambiar \d/ }).click()
      if (await page.locator('dialog').getByRole('alert').isVisible()) hecho.add('comerciar') // el banco no tiene
      await boton('Cerrar').click()
      continue
    }
    hecho.clear()
    await boton('Terminar').click()
  }
  throw new Error('La partida no terminó')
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
    await empezar(page, jugadores, tablero)
    const turnos = await jugarHastaGanar(page, String(jugadores))
    await foto(page, `${jugadores}-final`)
    await expect(page.getByRole('heading', { name: /Ganó / })).toBeVisible()
    await revisarGirado(page, `${jugadores}-final-girado`)
    console.log(`${jugadores} jugadores: ganó alguien en ${turnos} turnos`)
    expect(errores).toEqual([])

    await page.getByRole('button', { name: 'Jugar la revancha' }).click()
    await expect(page.getByRole('heading', { name: /Empieza / })).toBeVisible()
  })
}
