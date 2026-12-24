// Juega una partida entera tocando la pantalla, en un solo celular o en varios navegadores a la vez.
import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { COSTOS, RECURSOS } from '../../src/engine/index.ts'
import type { Recursos } from '../../src/engine/index.ts'

/** Carpeta donde guardar capturas de cada pantalla. Sin la variable no se sacan. */
const CAPTURAS = process.env['CAPTURAS']

export async function foto(page: Page, nombre: string) {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' })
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
export async function leerMano(page: Page): Promise<Recursos> {
  const textos = await page.getByLabel(/^Mano de/).locator('li b').allInnerTexts()
  return Object.fromEntries(RECURSOS.map((r, i) => [r, Number(textos[i])])) as Recursos
}

const confirmar = (page: Page) => page.getByRole('button', { name: /acá$|^Robarle a/ }).first()

/** Qué tiene para hacer esa pantalla, o `null` si espera a otros o a que le contesten. */
const queToca = (page: Page) =>
  page.evaluate(() => {
    const hay = (selector: string) => document.querySelector(selector) !== null
    const boton = (texto: string) => [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === texto)
    if (hay('[aria-label="Final de la partida"]')) return 'final'
    if (hay('main[aria-busy=true]')) return null
    if (hay('[aria-label="Cambio de jugador"]')) return 'pase'
    if (hay('[aria-label="Descartar"]')) return 'descartar'
    if (hay('[data-lugar]')) return 'lugar'
    if (boton('Tirar dados')) return 'tirar'
    return boton('Terminar') ? 'accion' : null
  })

/** Toca lo que haya para tocar hasta que alguien gane. Devuelve cuántos turnos hicieron falta. */
export async function jugarHastaGanar(paginas: readonly Page[], prefijo: string): Promise<number> {
  const visto = new Set<string>()
  let turnos = 0
  /** Lo que ya no vale la pena intentar en esta parte del turno. */
  const hecho = new Set<string>()

  for (let paso = 0; paso < 20_000; paso++) {
    // Le toca a la primera pantalla que tenga algo para hacer.
    const pendientes = await Promise.all(paginas.map(queToca))
    if (pendientes.every((p) => p === 'final')) return turnos
    const cual = pendientes.findIndex((p) => p !== null && p !== 'final')
    if (cual < 0) continue // está viajando
    const page = paginas[cual]!
    const que = pendientes[cual]!
    const primera = async (nombre: string) => {
      if (visto.has(nombre)) return
      visto.add(nombre)
      await foto(page, `${prefijo}-${nombre}`)
    }
    const boton = (name: string | RegExp) => page.getByRole('button', { name })

    if (que === 'pase') {
      await primera('pase')
      await expect(page.getByLabel(/^Mano de/)).toHaveCount(0)
      await boton(/^Soy /).click()
      continue
    }

    if (que === 'descartar') {
      const zona = page.getByLabel('Descartar', { exact: true })
      while (await zona.getByRole('button', { name: /^Te falta/ }).isVisible()) {
        await zona.locator('button[aria-label^="Sumar"]:enabled').first().click()
      }
      await primera('descarte')
      await zona.getByRole('button', { name: /^Descartar/ }).click()
      continue
    }

    if (que === 'lugar') {
      const ladron = await page.getByText('Mové el ladrón').isVisible()
      await elegirLugar(page, paso * 7)
      await primera(ladron ? 'ladron' : 'colocar')
      await confirmar(page).click()
      continue
    }

    if (que === 'tirar') {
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
        while (await boton(/^Te falta elegir/).isVisible()) await page.locator('dialog button[aria-label^="Elegir"]:enabled').last().click()
        const jugar = page.locator('dialog').getByRole('button', { name: /^Jugar (abundancia|monopolio)$/ })
        if (await jugar.isVisible()) await jugar.click()
        await expect(page.locator('dialog')).toHaveCount(0)
      } else await boton('Cerrar').click()
      continue
    }

    const alcanza = (costo: Partial<Recursos>) => RECURSOS.every((r) => mano[r] >= (costo[r] ?? 0))
    const pieza = (['ciudad', 'poblado', 'desarrollo', 'camino'] as const).find((q) => !hecho.has(q) && alcanza(COSTOS[q]))
    if (pieza) {
      await boton('Construir').click()
      await primera('construir')
      const titulo = { ciudad: 'Ciudad', poblado: 'Poblado', desarrollo: 'Carta de desarrollo', camino: 'Camino' }[pieza]
      const opcion = page.locator('dialog li button').filter({ hasText: new RegExp(`^${titulo}`) })
      if ((await opcion.getAttribute('aria-disabled')) === 'false') {
        await opcion.click()
      } else {
        // Tiene los recursos pero no dónde ponerlo: la pantalla lo explica.
        hecho.add(pieza)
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
      await boton(/^Banco y puertos$/).click()
      await boton(new RegExp(`^Doy ${mas}`)).click()
      await boton(new RegExp(`^Recibo ${menos}`)).click()
      await primera('comerciar')
      await page.locator('dialog').getByRole('button', { name: /^Cambiar \d/ }).click()
      await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false') // online, el rechazo tarda en llegar
      if (await page.locator('dialog').getByRole('alert').isVisible()) hecho.add('comerciar') // el banco no tiene
      else await expect(page.locator('dialog').getByRole('status')).toContainText('Listo')
      await boton('Cerrar').click()
      continue
    }
    hecho.clear()
    await boton('Terminar').click()
  }
  throw new Error('La partida no terminó')
}

