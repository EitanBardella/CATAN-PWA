import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { tocarSinEsperar } from './ayuda.ts'
import { SECCIONES } from '../../src/ui/manual/contenido.ts'

/** Recorre todas las páginas del libro y todas las secciones del celular, y mide lo que se ve. */

const boton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** Con menos renglones que esto, sin contar el título, una página queda casi vacía. En una ventana baja entran pocos. */
const minimoRenglones = (alto: number) => (alto >= 700 ? 5 : 3)
/** Aire alrededor de cada dibujo, en píxeles. */
const MARGEN = 4

async function abrir(page: Page, reducedMotion: 'reduce' | 'no-preference' = 'reduce') {
  await tocarSinEsperar(page)
  await page.emulateMedia({ reducedMotion })
  await page.goto('./')
  await page.evaluate(() => document.fonts.ready)
  await boton(page, 'Manual').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
}

/** Qué dibujos tienen algo cortado o pegado al borde, o son demasiado grandes o chicos. */
const dibujosMal = (page: Page, minimo: number) =>
  page.evaluate(
    ([margen, chico]) => {
      // En una tablet vertical las hojas van agrandadas enteras.
      const escala = Number(getComputedStyle(document.documentElement).getPropertyValue('--escala')) || 1
      return [...document.querySelectorAll<SVGSVGElement>('dialog figure svg')].flatMap((svg) => {
        const nombre = svg.getAttribute('aria-label')!
        const caja = svg.getBoundingClientRect()
        const dentro = svg.closest('dialog')!.getBoundingClientRect()
        const cortadas = [...svg.querySelectorAll<SVGGraphicsElement>('path, circle, rect, ellipse, polygon, text, use')].filter((e) => {
          if (e.closest('defs, clipPath, [clip-path]')) return false
          const r = e.getBoundingClientRect()
          return r.width + r.height > 0 && (r.left < caja.left + margen! || r.top < caja.top + margen! || r.right > caja.right - margen! || r.bottom > caja.bottom - margen!)
        })
        const mal = []
        if (cortadas.length > 0) mal.push(`${nombre}: ${cortadas.length} partes cortadas`)
        if (caja.width > dentro.width || caja.height > 260 * escala || caja.height < chico!) mal.push(`${nombre}: mide ${caja.width}x${caja.height}`)
        return mal
      })
    },
    [MARGEN, minimo],
  )

/** Lo que se ve de cada una de las dos páginas abiertas. */
const mirar = (page: Page) =>
  page.evaluate(() => {
    const alto = document.querySelector('[data-lado]')!.parentElement!.getBoundingClientRect()
    return [...document.querySelectorAll('[data-lado]')].map((pagina) => {
      const p = pagina.getBoundingClientRect()
      const entera = Math.abs(p.top - alto.top) < 1 && Math.abs(p.bottom - alto.bottom) < 1
      const articulo = pagina.querySelector('article')
      if (!articulo) return { entera, texto: false, renglones: 0, dibujos: 0, sigue: false, viene: false, cortado: [] as string[] }
      const v = articulo.parentElement!.getBoundingClientRect()
      const renglones = new Set<number>()
      const cortado: string[] = []
      let sigue = false
      let viene = false
      let dibujos = 0
      for (const e of articulo.querySelectorAll('h2, p, li, figure')) {
        for (const r of e.getClientRects()) {
          if (r.left >= v.right) sigue = true
          else if (r.right <= v.left) viene = true
          else if (r.bottom > v.bottom + 1 || r.right > v.right + 1 || r.top < v.top - 1) cortado.push(e.textContent)
          else if (e.tagName === 'FIGURE') dibujos++
        }
        if (e.tagName === 'H2') continue
        const texto = document.createRange()
        texto.selectNodeContents(e)
        for (const r of texto.getClientRects()) if (r.left >= v.left - 1 && r.right <= v.right + 1) renglones.add(Math.round(r.bottom / 8))
      }
      return { entera, texto: true, renglones: renglones.size, dibujos, sigue, viene, cortado }
    })
  })

for (const [width, height] of [[1280, 800], [1920, 1080], [1024, 600], [900, 510]] as const) {
  test.describe(`libro de ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: false, hasTouch: false })

    test('cada hoja ocupa todo el alto, ninguna queda casi vacía y no se corta nada', async ({ page }) => {
      await abrir(page)
      const vistos = new Set<string>()
      let seguia = false
      for (let n = 1; ; n += 2) {
        for (const [i, p] of (await mirar(page)).entries()) {
          const cual = `página ${n + i}`
          expect(p.entera, `${cual}: alto`).toBe(true)
          expect(p.cortado, cual).toEqual([])
          expect(p.viene, `${cual}: empieza donde terminó la anterior`).toBe(seguia)
          if (p.texto && p.dibujos === 0) expect(p.renglones, `${cual}: renglones`).toBeGreaterThanOrEqual(minimoRenglones(height))
          seguia = p.sigue
        }
        expect(await dibujosMal(page, 140), `páginas ${n} y ${n + 1}`).toEqual([])
        for (const t of await page.locator('[data-lado] article h2').allInnerTexts()) vistos.add(t)
        if ((await boton(page, 'Página siguiente').count()) === 0) break
        await boton(page, 'Página siguiente').click()
        await expect(page.locator('[data-lado] > p:last-child').first()).toHaveText(String(n + 2))
      }
      expect(seguia).toBe(false)
      expect([...vistos].toSorted()).toEqual(SECCIONES.map((s) => s.titulo).toSorted())
    })
  })
}

test.describe('mientras gira', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('la hoja que pasa también ocupa todo el alto', async ({ page }) => {
    await abrir(page, 'no-preference')
    await boton(page, 'Página siguiente').click()
    const altos = await page.evaluate(() => {
      const libro = document.querySelector('[data-hacia]')!.parentElement as HTMLElement
      return [...libro.querySelectorAll<HTMLElement>('[data-lado]')].map((p) => p.offsetHeight - libro.clientHeight)
    })
    expect(altos).toEqual([0, 0, 0, 0])
  })
})

for (const [width, height] of [[412, 839], [360, 640], [863, 360], [768, 1024], [1024, 1366]] as const) {
  test(`en un celular o tablet vertical de ${width}x${height} los dibujos se ven enteros, con margen y sin ocupar toda la pantalla`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await abrir(page)
    let dibujos = 0
    for (const { titulo } of SECCIONES) {
      await page.getByRole('dialog').getByRole('button', { name: titulo, exact: true }).click()
      await expect(page.getByRole('dialog', { name: titulo, exact: true })).toBeVisible()
      expect(await dibujosMal(page, 140), titulo).toEqual([])
      // Los íconos sueltos, como los de recursos y costos, tampoco se achican ni se salen.
      const sueltos = await page.locator('dialog article li svg').evaluateAll((todos) =>
        todos.filter((s) => {
          const [a, b] = [s.getBoundingClientRect(), s.closest('article')!.getBoundingClientRect()]
          return a.width < 24 || a.height < 24 || a.left < b.left || a.right > b.right
        }).length,
      )
      expect(sueltos, titulo).toBe(0)
      dibujos += await page.locator('dialog figure svg').count()
      await boton(page, 'Ver todo el manual').click()
    }
    expect(dibujos).toBe(7)
  })
}
