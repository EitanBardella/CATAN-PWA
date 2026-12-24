import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { topologia } from '../../src/engine/index.ts'
import type { Evento, GameState } from '../../src/engine/index.ts'
import { VERSION } from '../../src/net/protocolo.ts'
import { cobrosDe, salidaDe } from '../../src/ui/salio.ts'
import { cargarDados, enAccion, hacer, vacio } from '../engine/ayuda.ts'
import { TABLETS, tocarSuelto } from './ayuda.ts'

/** Qué salió y quién cobra: se arma una partida justo antes de tirar, con los dados ya elegidos. */

const CAPTURAS = process.env['CAPTURAS']
const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const TAMAÑOS = [['celular', 412, 839], ['celular-chico', 360, 640], ['apaisado', 863, 360], ['pc', 1280, 800], ['pc-baja', 1280, 640], ['pc-grande', 1920, 1080]] as const
const DE_TABLET = TABLETS.map(([w, h]) => [`tablet-${w}x${h}`, w, h] as const)

/** Sale un número con dos terrenos, uno con el ladrón, donde cobran quien tira (con una ciudad) y algún rival. */
function porCobrar(jugadores: number): GameState {
  for (const suma of [4, 5, 6, 8, 9, 10, 3, 11]) {
    const s = enAccion(jugadores)
    const suyos = s.tablero.hexes.flatMap((h, i) => (h.ficha === suma ? [i] : []))
    for (const ladron of suyos) {
      s.ladron = ladron
      for (const h of suyos) {
        if (h === ladron) continue
        const quienes = topologia(s.tablero.hexes).hexes[h]!.vertices.flatMap((v) => (s.edificios[v] ? [s.edificios[v]] : []))
        const mio = quienes.find((e) => e.jugador === 0)
        if (!mio || quienes.every((e) => e.jugador === 0)) continue
        mio.tipo = 'ciudad'
        s.fase = { tipo: 'tirar' }
        cargarDados(s, suma)
        return s
      }
    }
  }
  throw new Error('No hay un número que sirva')
}

async function abrir(page: Page, partida: GameState) {
  const registros: Evento[][] = partida.jugadores.map(() => [])
  const guardado = { tipo: 'local', partida, registros, nombres: NOMBRES.slice(0, partida.jugadores.length), mira: 0, tapada: false, version: VERSION }
  await page.addInitScript((g) => localStorage.setItem('mesa-de-hexagonos-partida', g), JSON.stringify(guardado))
  await page.goto('./')
  const seguir = boton(page, /^Seguir/)
  await expect(seguir.or(boton(page, /^Soy /)).first()).toBeVisible()
  if (await seguir.isVisible()) await seguir.click()
  await tocarSuelto(boton(page, /^Soy /))
}

/** Lo que tiene que verse, según el motor. */
function esperado(s: GameState) {
  const t = hacer(s, 0, { tipo: 'tirar' })
  const salida = salidaDe(t, t.eventos)!
  return { salida, cobros: cobrosDe(t, t.eventos, salida) }
}

const marcas = (page: Page) =>
  page.locator('[data-salio]').evaluateAll((es) => es.map((e) => ({ hex: Number(e.getAttribute('data-salio')), frenado: e.getAttribute('data-frenado') === 'true' })))
const totales = (page: Page) => page.locator('[data-cobro]')

for (const jugadores of [3, 4, 6]) {
  for (const [nombre, width, height] of [...TAMAÑOS, ...DE_TABLET]) {
    if ((jugadores === 3) !== nombre.startsWith('tablet') && jugadores !== 6) continue
    test(`vuela lo que cobra cada uno, con ${jugadores}: ${nombre}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const s = porCobrar(jugadores)
      const { salida, cobros } = esperado(s)
      await abrir(page, s)
      await expect(page.locator('[data-salio]')).toHaveCount(0)
      await page.clock.install()
      await page.clock.pauseAt(Date.now() + 60_000)
      const congelar = async (cual: string, en: number, foto: string | null) => {
        await page.locator(cual).first().waitFor({ state: 'attached' })
        await page.evaluate(({ quien, t }) => {
          for (const a of document.getAnimations()) {
            const el = (a.effect as KeyframeEffect).target
            if (!el?.closest(quien)) continue
            a.pause()
            a.currentTime = t
          }
        }, { quien: cual, t: en })
        if (CAPTURAS && foto) await page.screenshot({ path: `${CAPTURAS}/cobro-${jugadores}-${nombre}-${foto}.png` })
      }
      await boton(page, 'Tirar dados').click()

      // El cubilete no tapa a los rivales ni al tablero en ningún momento.
      if (width >= 900 && height > 500 && width > height) {
        for (const en of [100, 200, 300, 400, 500, 600, 700, 760, 810, 930, 1100, 1250, 1320]) {
          await congelar('[data-paso]', en, nombre === 'pc' || nombre === 'tablet-1024x768' ? `cubilete-${en}` : null)
          const pasa = await page.evaluate(({ t, deTablet }) => {
            const cajas = [...document.querySelectorAll('[data-paso] > div:last-child > svg')]
              .filter((e) => getComputedStyle(e).opacity !== '0')
              .flatMap((e) => {
                // El contorno de verdad: la caja de algo girado es más grande que lo que se ve.
                const cuerpo = [...e.querySelectorAll<SVGPathElement>(':scope > path')][0]!
                const largo = cuerpo.getTotalLength()
                return Array.from({ length: 60 }, (_, i) => cuerpo.getPointAtLength((largo * i) / 60).matrixTransform(cuerpo.getScreenCTM()!))
              })
            const tablero = document.querySelector('[data-mesa]')!.getBoundingClientRect()
            // En una tablet los dados tienen su lugar en otro lado: alcanza con que no pise nada.
            const tapa = ['[data-mesa]', '[aria-label=Rivales]', '[data-mano]', 'main button'].filter((cual) =>
              [...document.querySelectorAll(cual)].some((e) => {
                const r = e.getBoundingClientRect()
                return cajas.some((c) => c.x > r.left && c.x < r.right && c.y > r.top && c.y < r.bottom)
              }))
            const rivales = document.querySelector('[data-testid=leyenda]')!.getBoundingClientRect()
            // Apoyado, tapa los dados: si asomaran, se sabría qué salió.
            const caras = [...document.querySelectorAll('[data-paso] > div:first-child svg')].map((d) => d.getBoundingClientRect())
            const asoman = Math.max(
              Math.min(...cajas.map((c) => c.x)) - Math.min(...caras.map((c) => c.left)),
              Math.max(...caras.map((c) => c.right)) - Math.max(...cajas.map((c) => c.x)),
            )
            return {
              ...(t >= 1000 && t <= 1150 && { dados: asoman }),
              ...(deTablet
                ? { [`tapa ${tapa.join()}`]: tapa.length, derecha: Math.max(...cajas.map((c) => c.x)) - innerWidth }
                : { derecha: Math.max(...cajas.map((c) => c.x)) - tablero.left, arriba: rivales.bottom - Math.min(...cajas.map((c) => c.y)) }),
              izquierda: -Math.min(...cajas.map((c) => c.x)),
              abajo: Math.max(...cajas.map((c) => c.y)) - innerHeight,
            }
          }, { t: en, deTablet: nombre.startsWith('tablet') })
          for (const [lado, cuanto] of Object.entries(pasa)) expect(cuanto, `${lado} a los ${en} ms`).toBeLessThanOrEqual(0)
        }
      }
      await page.clock.runFor(1250)
      await page.clock.runFor(50) // el cuadro en que se mide

      await page.clock.runFor(300) // se va el cubilete
      await expect(page.locator('[data-vuelo]')).toHaveCount(cobros.length)
      expect(await marcas(page)).toEqual(salida.hexes)
      expect(salida.hexes.some((h) => h.frenado)).toBe(true)
      await congelar('[data-vuelo]', 450, 'vuela')
      await congelar('[data-vuelo]', 5000, 'vuelo')
      // El motor manda: los números de la pantalla suman lo que pagó.
      const suman = (await totales(page).allInnerTexts()).join(' ').match(/\d+/g)!.reduce((n, x) => n + Number(x), 0)
      expect(suman).toBe(cobros.reduce((n, c) => n + c.n, 0))
      await expect(totales(page).filter({ hasText: '+2' }).first()).toBeAttached()
      await congelar('[data-cobro]', 5000, 'total')
      // Enteros en la pantalla.
      for (const c of await totales(page).all()) {
        const { x, y, width: w, height: h } = (await c.boundingBox())!
        expect(Math.min(x, y, width - x - w, height - y - h)).toBeGreaterThanOrEqual(0)
      }
      // No frena nada, y al irse queda solo lo marcado.
      await boton(page, 'Construir').click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await page.clock.runFor(4000)
      await expect(totales(page)).toHaveCount(0)
      await expect(page.locator('[data-vuelo]')).toHaveCount(0)
      expect(await marcas(page)).toEqual(salida.hexes)
      if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/cobro-${jugadores}-${nombre}-queda.png` })
    })
  }
}

test('lo marcado sigue en el turno siguiente, y se borra con la próxima tirada', async ({ page }) => {
  await abrir(page, porCobrar(4))
  await boton(page, 'Tirar dados').click()
  await expect(page.locator('[data-salio]').first()).toBeAttached()
  const antes = await marcas(page)
  await tocarSuelto(boton(page, 'Terminar'))
  // Con el celular en manos de otro no queda ningún número sobre su pantalla.
  await expect(boton(page, /^Soy /)).toBeVisible()
  await expect(totales(page)).toHaveCount(0)
  await tocarSuelto(boton(page, /^Soy /))
  await expect(boton(page, 'Tirar dados')).toBeVisible()
  expect(await marcas(page)).toEqual(antes)
  await boton(page, 'Tirar dados').click()
  // Mientras se sacude, todavía están los de antes.
  expect(await marcas(page)).toEqual(antes)
  await expect.poll(() => marcas(page)).not.toEqual(antes)
})

test('con “reducir movimiento” no vuela nada: solo los bordes y los números', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const s = porCobrar(4)
  await abrir(page, s)
  await boton(page, 'Tirar dados').click()
  await expect(totales(page).first()).toBeVisible()
  await expect(page.locator('[data-vuelo]')).toHaveCount(0)
  expect(await marcas(page)).toEqual(esperado(s).salida.hexes)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/cobro-reducido.png` })
  await expect(totales(page)).toHaveCount(0)
})

test('si nadie cobra se ve solo el borde', async ({ page }) => {
  const s = vacio(4)
  s.fase = { tipo: 'tirar' }
  cargarDados(s, 8)
  await abrir(page, s)
  await boton(page, 'Tirar dados').click()
  await expect(page.locator('[data-salio]').first()).toBeAttached()
  await page.waitForTimeout(200)
  await expect(page.locator('[data-vuelo], [data-cobro]')).toHaveCount(0)
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/cobro-nadie.png` })
})
