import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, empezarPartida, tocarSinEsperar } from './ayuda.ts'
import { SECCIONES } from '../../src/ui/manual/contenido.ts'

/** El manual en PC: un libro de dos páginas. En el celular es otra pantalla (`manual.spec.ts`). */

test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

const CAPTURAS = process.env['CAPTURAS']
const foto = async (page: Page, nombre: string) => {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/libro-${nombre}.png` })
}
const boton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const titulo = (page: Page, name: string) => page.getByRole('heading', { name, exact: true, level: 2 })
/** Los números al pie de las dos páginas a la vista, cuando ninguna hoja está girando. */
async function alPie(page: Page) {
  await expect(page.locator('[data-hacia]')).toHaveCount(0)
  return page.locator('[data-lado] > p:last-child').allInnerTexts()
}

async function abrir(page: Page, reducedMotion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ reducedMotion })
  await page.goto('./')
  await boton(page, 'Manual').click()
  await expect(titulo(page, 'Manual')).toBeVisible()
}

test('cada botón del índice lleva a su sección, y todo el texto entra en las páginas', async ({ page }) => {
  await abrir(page, 'reduce')
  await foto(page, 'indice')
  const dialogo = page.getByRole('dialog')
  for (const s of SECCIONES) {
    await dialogo.getByRole('button', { name: s.titulo, exact: true }).click()
    await expect(page.getByRole('dialog', { name: s.titulo, exact: true })).toBeVisible()
    await expect(titulo(page, s.titulo)).toBeInViewport({ ratio: 1 })
    // Ninguna parte se sale por abajo de su página.
    expect(await page.locator('[data-lado] article').evaluateAll((a) => a.every((x) => x.scrollHeight <= x.clientHeight + 1)), s.titulo).toBe(true)
    await boton(page, 'Índice').click()
  }
  // Lo que no entra en una página sigue en otra: el final de la sección más larga se llega a ver.
  await boton(page, 'Palabras del juego').click()
  const seVe = () =>
    page.locator('[data-lado] li').filter({ hasText: 'Segunda parte: con 5 y 6' }).evaluateAll((lis) =>
      lis.some((li) => {
        const [a, b] = [li, li.closest('article')!.parentElement!].map((e) => e.getBoundingClientRect())
        return a!.left >= b!.left - 1 && a!.right <= b!.right + 1 && a!.bottom <= b!.bottom + 1
      }),
    )
  if (!(await seVe())) await boton(page, 'Página siguiente').click()
  expect(await seVe()).toBe(true)
})

/** Lo que hay que deslizar en cada página del índice, en píxeles. */
const sobra = (page: Page) => page.locator('[data-indice=true]').evaluateAll((v) => v.map((x) => x.scrollHeight - x.clientHeight))

test('el índice entra entero, sin desplazar, también en plena partida', async ({ page }) => {
  await tocarSinEsperar(page)
  await abrir(page, 'reduce')
  expect(await sobra(page)).toEqual([0, 0])
  await expect(page.locator('[data-indice=true] li button')).toHaveCount(SECCIONES.length)
  await page.keyboard.press('Escape')
  await abrirLocal(page)
  await empezarPartida(page)
  await page.getByRole('button', { name: /^Soy / }).click()
  await page.getByRole('button', { name: /^Ayuda: / }).click()
  await boton(page, 'Índice').click()
  expect(await sobra(page)).toEqual([0, 0])
  await page.getByRole('checkbox', { name: 'Solo lo de esta partida' }).uncheck()
  await expect(page.locator('[data-indice=true] li button')).toHaveCount(SECCIONES.length)
  expect(await sobra(page)).toEqual([0, 0])
})

test('se pasa página por página con los botones y con las flechas, y la hoja gira', async ({ page }) => {
  await abrir(page, 'no-preference')
  expect(await alPie(page)).toEqual(['1', '2'])
  await expect(boton(page, 'Página anterior')).toHaveCount(0)
  await boton(page, 'Página siguiente').click()
  await expect(page.locator('[data-hacia=adelante]')).toHaveCount(1)
  expect(await alPie(page)).toEqual(['3', '4'])
  await foto(page, 'pagina')
  // Pasar rápido no pierde páginas.
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await alPie(page)).toEqual(['7', '8'])
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('[data-hacia=atras]')).toHaveCount(1)
  expect(await alPie(page)).toEqual(['5', '6'])
  await boton(page, 'Índice').click()
  expect(await alPie(page)).toEqual(['1', '2'])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('con “reducir movimiento” la página cambia sin girar', async ({ page }) => {
  await abrir(page, 'reduce')
  await page.evaluate(() => {
    const giros: number[] = []
    Object.assign(window, { giros })
    new MutationObserver(() => document.querySelector('[data-hacia]') && giros.push(1)).observe(document.body, { childList: true, subtree: true })
  })
  await boton(page, 'Página siguiente').click()
  expect(await alPie(page)).toEqual(['3', '4'])
  expect(await page.evaluate(() => (window as unknown as { giros: number[] }).giros)).toEqual([])
})

test('se busca, y al achicar la ventana sigue abierto en lo mismo', async ({ page }) => {
  await abrir(page, 'reduce')
  await page.getByRole('searchbox').fill('LADRON')
  await expect(boton(page, 'Preparación')).toHaveCount(0)
  await boton(page, 'El 7 y el ladrón').click()
  await page.setViewportSize({ width: 920, height: 520 })
  await expect(titulo(page, 'El 7 y el ladrón')).toBeInViewport({ ratio: 1 })
  // Más chica que eso, es la pantalla del celular.
  await page.setViewportSize({ width: 412, height: 839 })
  await expect(page.locator('[data-lado]')).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Manual' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
