import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, tocarSuelto } from './ayuda.ts'

const CAPTURAS = process.env['CAPTURAS']
const foto = async (page: Page, nombre: string) => {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' })
}

/** Tablero inicial de 4, que es fijo, con la mano a la vista. */
async function abrir(page: Page) {
  await abrirLocal(page)
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
}

/** Toca la ficha o el lugar que esté a esa distancia del centro, en lados de hexágono. */
async function tocar(page: Page, x: number, y: number) {
  const caja = (await page.getByRole('group', { name: 'Tablero' }).boundingBox())!
  const lado = caja.width / (5 * Math.sqrt(3) + 2 * 1.3)
  await page.touchscreen.tap(caja.x + caja.width / 2 + x * lado, caja.y + caja.height / 2 + y * lado)
}

test('tocar un hexágono, un poblado o un puerto muestra su detalle', async ({ page }) => {
  await abrir(page)
  const detalle = page.getByRole('tooltip')

  await tocar(page, 0, 0.3) // el centro: colina 12
  await expect(detalle).toContainText('Colina, número 12')
  await expect(detalle).toContainText('1 de cada 36')

  await tocar(page, -Math.sqrt(3), -2.7) // desierto, con el ladrón
  await expect(detalle).toContainText('Está el ladrón')

  await tocar(page, 0, -2.7) // campo 8: lo cobra el rojo
  await expect(detalle).toContainText('Da trigo. Sale en 5 de cada 36 tiradas (14 %).')
  await expect(detalle).toContainText('Cobran: Jugador 1 (1).')
  await foto(page, 'detalle-hexagono')

  await tocar(page, Math.sqrt(3) / 2, -2.5) // vértice 1.2 / 1.3 / 2.3
  await expect(detalle).toContainText('Poblado de Jugador 1')
  await expect(detalle).toContainText('Campo 8 (trigo), Pastura 11 (lana) y Bosque 4 (madera)')
  await foto(page, 'detalle-poblado')

  await tocar(page, 2.5 * Math.sqrt(3) + 0.84, 0) // puerto del este
  await expect(detalle).toContainText('Puerto 3:1')
})

test('sin recursos o fuera de fase, la app explica por qué no se puede', async ({ page }) => {
  await abrir(page)
  await page.getByRole('button', { name: 'Construir' }).click()
  await page.getByRole('button', { name: /^Ciudad/ }).click({ force: true })
  await expect(page.getByRole('alert')).toHaveText('Primero hay que tirar los dados.')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('la rueda acerca, arrastrar mueve sin tocar y “Ver todo” vuelve', async ({ page }) => {
  await abrir(page)
  const tablero = page.getByRole('group', { name: 'Tablero' })
  const antes = await tablero.getAttribute('viewBox')
  const caja = (await tablero.boundingBox())!
  await page.mouse.move(caja.x + 100, caja.y + 200)
  await page.mouse.wheel(0, -300)
  await expect(tablero).not.toHaveAttribute('viewBox', antes!)
  const cerca = await tablero.getAttribute('viewBox')
  await page.mouse.down()
  await page.mouse.move(caja.x + 40, caja.y + 120, { steps: 4 })
  await page.mouse.up()
  await expect(tablero).not.toHaveAttribute('viewBox', cerca!)
  await page.getByRole('button', { name: 'Ver todo' }).click()
  await expect(tablero).toHaveAttribute('viewBox', antes!)
})

for (const [nombre, width, height] of [['celular-chico', 360, 640], ['pc', 1280, 800]] as const) {
  test(`entra sin desbordar y con botones de 44 px: ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await abrir(page)
    await foto(page, nombre)
    const { ancho, alto, chicos } = await page.evaluate(() => ({
      ancho: document.documentElement.scrollWidth,
      alto: document.documentElement.scrollHeight,
      chicos: [...document.querySelectorAll('button')]
        .filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44)
        .map((b) => b.innerText),
    }))
    expect({ ancho, alto, chicos }).toEqual({ ancho: width, alto: height, chicos: [] })
    if (nombre === 'pc') {
      // Todos los rivales a la vista, sin deslizar.
      expect(await page.getByLabel('Rivales').evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true)
    }
    // El tablero no queda aplastado por los paneles.
    expect((await page.getByRole('group', { name: 'Tablero' }).boundingBox())!.height).toBeGreaterThan(250)
  })
}

test('los dados ruedan por la mesa sin frenar nada: mientras, el tablero y los botones responden', async ({ page }) => {
  await abrir(page)
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  const dados = page.getByRole('img', { name: /^Dados: \d y \d$/ })
  await expect(dados).toBeVisible()
  // Se congelan a mitad de camino, encima de la isla.
  const rodando = await dados.evaluate((d) => {
    const suyas = d.getAnimations({ subtree: true })
    for (const a of suyas) {
      a.pause()
      a.currentTime = 250
    }
    return suyas.length
  })
  expect(rodando).toBe(4)
  await foto(page, 'dados-rodando')
  await tocar(page, 0, 0.3)
  await expect(page.getByRole('tooltip')).toContainText('Colina, número 12')
  await page.getByRole('button', { name: /^Cartas/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
