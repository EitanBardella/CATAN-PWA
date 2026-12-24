import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { abrirLocal, elegirCuantos, empezarPartida, fijarSemilla, tocarSuelto } from './ayuda.ts'

const CAPTURAS = process.env['CAPTURAS']
const foto = async (page: Page, nombre: string) => {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' })
}

/** Tablero inicial de 4, que es fijo, con la mano a la vista. */
async function abrir(page: Page) {
  await abrirLocal(page)
  await empezarPartida(page)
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

const dados = (page: Page) => page.getByRole('img', { name: /^Dados: \d y \d$/ })
const cubilete = (page: Page) => page.locator('[data-paso=agitando], [data-paso=levantando]')

/** Congela el cubilete en ese momento de la animación, en milisegundos. */
const congelar = (page: Page, en: number) =>
  cubilete(page).evaluate((d, t) => {
    for (const a of d.getAnimations({ subtree: true })) {
      a.pause()
      a.currentTime = t
    }
  }, en)

/** Con el reloj parado, el cubilete espera: la prueba no depende de lo rápida que sea la máquina. */
async function pararReloj(page: Page) {
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
}

test('el cubilete no frena nada: mientras se sacude, el tablero responde y ese toque lo saltea', async ({ page }) => {
  await fijarSemilla(page, 1) // no sale 7
  await abrir(page)
  await pararReloj(page)
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  await expect(cubilete(page)).toBeVisible()
  await page.clock.runFor(550) // un toque pegado al que tiró no cuenta
  await tocar(page, 0, 0.3)
  await expect(page.getByRole('tooltip')).toContainText('Colina, número 12')
  await expect(cubilete(page)).toHaveCount(0, { timeout: 300 })
  await expect(dados(page)).toBeVisible()
  // En el celular se van solos.
  await page.clock.runFor(2100)
  await expect(dados(page)).toHaveCount(0)
})

test('lo que trajo la tirada se ve recién al levantar el cubilete, y mientras tanto no se puede jugar', async ({ page }) => {
  await fijarSemilla(page, 1) // no sale 7
  await abrir(page)
  const estado = page.getByRole('status')
  const cartas = () => page.getByLabel(/^Mano de|^Rivales/).allInnerTexts()
  const antes = [await estado.innerText(), await cartas()]
  await pararReloj(page)
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  await expect(cubilete(page)).toBeVisible()
  await page.clock.runFor(1100)
  expect([await estado.innerText(), await cartas()]).toEqual(antes)
  await expect(page.getByText(/ sacó \d+\./)).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Tirando los dados' })).toBeVisible()
  // Los botones siguen dibujados, pero ni el dedo ni el teclado llegan.
  const llega = await page.evaluate(() =>
    [...document.querySelectorAll('main > div:nth-child(3) button')].filter((b) => {
      const { x, y, width, height } = b.getBoundingClientRect()
      ;(b as HTMLElement).focus()
      return b.contains(document.elementFromPoint(x + width / 2, y + height / 2)) || document.activeElement === b
    }).length,
  )
  expect(llega).toBe(0)
  await page.clock.runFor(150)
  await expect(estado).toContainText(/ sacó \d+\./)
  await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
  await page.getByRole('button', { name: 'Construir' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('un toque sobre un botón bloqueado solo saltea: muestra el resultado y no hace nada más', async ({ page }) => {
  await fijarSemilla(page, 1)
  await abrir(page)
  await pararReloj(page)
  const construir = (await page.getByRole('button', { name: 'Construir' }).boundingBox())!
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  await page.clock.runFor(550)
  await page.touchscreen.tap(construir.x + 20, construir.y + 20)
  await expect(cubilete(page)).toHaveCount(0, { timeout: 300 })
  await expect(page.getByRole('status')).toContainText(/ sacó \d+\./)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('el doble toque en “Tirar dados” no saltea el cubilete', async ({ page }) => {
  await abrir(page)
  await pararReloj(page)
  await page.getByRole('button', { name: 'Tirar dados' }).dblclick()
  await page.waitForTimeout(300)
  await expect(cubilete(page)).toBeVisible()
})

test('con “reducir movimiento” se ve directamente el resultado, y también se va solo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await abrir(page)
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  await expect(dados(page)).toBeVisible()
  await expect(cubilete(page)).toHaveCount(0, { timeout: 1 })
  await expect(dados(page)).toHaveCount(0)
})

for (const [width, height] of [[1280, 800], [1280, 640], [900, 600], [1920, 1080]] as const) {
  test(`en PC los dados quedan debajo de los jugadores hasta la tirada siguiente: ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await abrirLocal(page)
    await elegirCuantos(page, 6)
    await empezarPartida(page)
    await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
    const sorteo = page.getByRole('img', { name: /^Tirada para ver quién empieza/ })
    await expect(sorteo).toBeVisible()
    const { x, y, width: w, height: h } = (await sorteo.boundingBox())!
    const rivales = (await page.getByLabel('Rivales').boundingBox())!
    const tablero = (await page.getByRole('group', { name: 'Tablero' }).boundingBox())!
    expect(y).toBeGreaterThanOrEqual(rivales.y + 100)
    expect(x + w).toBeLessThanOrEqual(tablero.x + 1)
    expect(y + h).toBeLessThanOrEqual(height)
    await foto(page, `cubilete-pc-${width}x${height}`)
  })
}

test('en PC, la tirada de un turno sigue a la vista en el turno siguiente', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await fijarSemilla(page, 1) // no sale 7
  await abrir(page)
  await page.getByRole('button', { name: 'Tirar dados' }).click()
  await expect(cubilete(page)).toHaveCount(0)
  const nombre = await dados(page).getAttribute('aria-label')
  await tocarSuelto(page.getByRole('button', { name: 'Terminar' }))
  await tocarSuelto(page.getByRole('button', { name: /^Soy / }))
  await expect(page.getByRole('button', { name: 'Tirar dados' })).toBeVisible()
  await expect(dados(page)).toHaveAttribute('aria-label', nombre!)
  await expect(cubilete(page)).toHaveCount(0)
})

for (const [nombre, width, height] of [['celular', 412, 839], ['pc', 1280, 800]] as const) {
  test(`secuencia del cubilete para mirar: ${nombre}`, async ({ page }) => {
    test.skip(!CAPTURAS, 'solo guarda imágenes')
    await page.setViewportSize({ width, height })
    await abrir(page)
    await pararReloj(page)
    await page.getByRole('button', { name: 'Tirar dados' }).click()
    for (const en of [100, 200, 300, 760, 930, 1100, 1300, 1420]) {
      await congelar(page, en)
      await page.screenshot({ path: `${CAPTURAS}/cubilete-${nombre}-${String(en).padStart(4, '0')}.png` })
    }
    await page.clock.runFor(1600)
    await page.screenshot({ path: `${CAPTURAS}/cubilete-${nombre}-1500.png` })
  })
}
