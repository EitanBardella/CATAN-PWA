import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { TABLETS, abrirLocal, abrirManual, elegirCuantos, fijarSemilla, sortear, tocarSinEsperar } from './ayuda.ts'

/** Lo que se tiene que ver y entender en cada tamaño de celular, sobre el tablero al azar. */

test.use({ contextOptions: { reducedMotion: 'reduce' } })

const CAPTURAS = process.env['CAPTURAS']
const foto = async (page: Page, nombre: string) => {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' })
}
const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const lugares = (page: Page) => page.locator('[data-lugar]')
const tablero = async (page: Page) => (await page.getByRole('group', { name: 'Tablero' }).boundingBox())!
const NOMBRES = ['Maximiliano', 'Bernardita', 'Caro', 'Dani', 'Euge', 'Fede']

/** Que no salga un 7 en la primera tirada. */
const SEMILLA = (jugadores: number) => (jugadores === 3 ? 1 : 5)

async function abrir(page: Page, jugadores: number, semilla: number, letraAncha = false) {
  await fijarSemilla(page, semilla)
  await tocarSinEsperar(page)
  await abrirLocal(page)
  if (letraAncha) await page.addStyleTag({ content: "body, button { font-family: 'DejaVu Sans', Verdana !important }" })
  await elegirCuantos(page, jugadores)
  for (let i = 0; i < jugadores; i++) await page.getByLabel(`Nombre del jugador ${i + 1}`).fill(NOMBRES[i]!)
  await page.getByText('Al azar', { exact: true }).click()
  await boton(page, 'Empezar partida').click()
  await revisarPantalla(page, jugadores - 1)
  await sortear(page)
}

async function elegir(page: Page, i: number) {
  const lugar = lugares(page).nth((i * 7) % (await lugares(page).count()))
  const { x, y, width, height } = (await lugar.boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(lugar).toHaveAttribute('aria-pressed', 'true')
}

async function colocar(page: Page, veces: number) {
  for (let i = 0; i < veces; i++) {
    await elegir(page, i)
    await boton(page, /acá$/).click()
  }
}

/** Nada se sale de la pantalla, los botones se pueden tocar y se ve a todos los rivales enteros. */
async function revisarPantalla(page: Page, rivales: number) {
  const medidas = await page.evaluate(() => {
    const entra = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5
    }
    const botones = [...document.querySelectorAll('button')]
    return {
      desborda: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
      chicos: botones.filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).map((b) => b.innerText),
      afuera: botones.filter((b) => !entra(b)).map((b) => b.innerText),
      cortados: botones.filter((b) => {
        const r = b.getBoundingClientRect()
        return b.scrollWidth > b.clientWidth || [...b.querySelectorAll('*')].some((e) => e.getBoundingClientRect().right > r.right + 0.5)
      }).map((b) => b.innerText),
      rivales: document.querySelectorAll('[aria-label=Rivales] li').length,
    }
  })
  expect(medidas).toEqual({ desborda: false, chicos: [], afuera: [], cortados: [], rivales })
}

interface Tamaño { nombre: string; width: number; height: number; minimo: number; letraAncha?: boolean; cuantos?: number[] }

const TAMAÑOS: Tamaño[] = [
  { nombre: 'apaisado', width: 863, height: 360, minimo: 300 },
  { nombre: 'apaisado-chico', width: 640, height: 360, minimo: 230 },
  { nombre: '360x640', width: 360, height: 640, minimo: 260 },
  { nombre: 'pixel7', width: 412, height: 839, minimo: 390 },
  // Cada celular trae su tipografía: con una más ancha, los botones tampoco se cortan.
  { nombre: 'apaisado-letra-ancha', width: 863, height: 360, minimo: 300, letraAncha: true },
  { nombre: '360x640-letra-ancha', width: 360, height: 640, minimo: 240, letraAncha: true },
  // En vertical, casi todo el ancho; apaisada, casi todo el alto.
  ...TABLETS.map(([width, height]) => ({ nombre: `tablet-${width}x${height}`, width, height, minimo: Math.min(width, height) * (width < height ? 0.78 : 0.85), cuantos: [3, 6] })),
  { nombre: 'tablet-letra-ancha', width: 768, height: 1024, minimo: 600, letraAncha: true, cuantos: [6] },
  { nombre: 'tablet-apaisada-letra-ancha', width: 1024, height: 768, minimo: 600, letraAncha: true, cuantos: [6] },
]

for (const { nombre, width, height, minimo, letraAncha, cuantos = [4, 5, 6] } of TAMAÑOS) {
  for (const jugadores of cuantos) {
    test(`${nombre} con ${jugadores}: el tablero se ve grande y entra todo`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await abrir(page, jugadores, SEMILLA(jugadores), letraAncha)
      await foto(page, `${nombre}-${jugadores}-empieza`)
      await boton(page, /^Soy /).click()
      await elegir(page, 2)
      await foto(page, `${nombre}-${jugadores}-colocar`)
      await revisarPantalla(page, jugadores - 1)
      const antes = await tablero(page)
      await colocar(page, 4 * jugadores)
      await boton(page, 'Tirar dados').click()
      await foto(page, `${nombre}-${jugadores}-tirada`)
      await revisarPantalla(page, jugadores - 1)
      const { width: w, height: h } = await tablero(page)
      expect(Math.min(w, h)).toBeGreaterThanOrEqual(minimo)
      expect(await tablero(page)).toEqual(antes)
      await boton(page, 'Terminar').click()
      await expect(page.getByRole('heading', { name: /^Turno de |segunda parte/i }).or(boton(page, /^Soy /)).first()).toBeVisible()
      expect(await tablero(page)).toEqual(antes)
    })
  }
}

test('girar el celular agranda el tablero y conserva el lugar elegido', async ({ page }) => {
  await abrir(page, 4, 5)
  await boton(page, /^Soy /).click()
  await elegir(page, 3)
  const antes = await page.getByRole('status').innerText()
  await page.setViewportSize({ width: 863, height: 360 })
  await expect(page.getByRole('status')).toHaveText(antes)
  expect((await tablero(page)).height).toBeGreaterThan(300)
})

for (const jugadores of [3, 6]) {
  test(`girar la tablet en plena partida no pierde nada, con ${jugadores}`, async ({ page }) => {
    const girar = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo))))
    }
    // La primera, acostada, es tan larga que usa las tres columnas de PC.
    const [corto, largo] = jugadores === 3 ? [800, 1200] : [820, 1180]
    const vertical = () => girar(corto, largo)
    const apaisada = () => girar(largo, corto)
    await vertical()
    await abrir(page, jugadores, SEMILLA(jugadores))
    await boton(page, /^Soy /).click()
    await elegir(page, 3)
    const antes = await page.getByRole('status').innerText()
    await apaisada()
    await expect(page.getByRole('status')).toHaveText(antes)
    await expect(page.locator('[data-lugar][aria-pressed=true]')).toHaveCount(1)
    await revisarPantalla(page, jugadores - 1)
    await colocar(page, 4 * jugadores)
    await boton(page, 'Tirar dados').click()
    const dados = page.getByRole('img', { name: /^Dados: / })
    const salio = await dados.getAttribute('aria-label')
    await vertical()
    await revisarPantalla(page, jugadores - 1)
    await apaisada()
    await expect(dados).toHaveAttribute('aria-label', salio!)
    await expect(dados).toBeInViewport({ ratio: 1 })
    await vertical()
    await revisarPantalla(page, jugadores - 1)

    // Las hojas siguen abiertas y entran enteras.
    for (const [nombre, hoja] of [['Ajustes', 'ajustes'], ['Construir', 'construir'], ['Comerciar', 'comerciar'], [/^Cartas/, 'cartas'], [/Ver qué pasó/, 'registro'], [/Bernardita/, 'jugadores'], [null, 'manual']] as const) {
      if (nombre) await boton(page, nombre).first().click()
      else await abrirManual(page)
      for (const [gira, forma] of [[apaisada, 'apaisada'], [vertical, 'vertical']] as const) {
        await gira()
        await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
        await foto(page, `tablet-${jugadores}-${hoja}-${forma}`)
      }
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
}

for (const [width, height] of [[412, 839], [360, 640], [863, 360], [768, 1024], [1024, 768]] as const) {
  test(`el tablero no se corre al elegir ni con un aviso: ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await abrir(page, 5, 5)
    await boton(page, /^Soy /).click()
    const antes = await tablero(page)
    await boton(page, 'Tocá un lugar del tablero').click({ force: true })
    await expect(page.getByRole('alert')).toBeVisible()
    await foto(page, `aviso-${width}`)
    expect(await tablero(page)).toEqual(antes)
    for (let i = 0; i < 12; i++) {
      await elegir(page, i)
      expect(await tablero(page)).toEqual(antes)
    }
  })
}

test('en la colocación avisa a quién pasarle el celular, sin pasos de más', async ({ page }) => {
  await abrir(page, 3, 5)
  const orden = [(await page.getByRole('heading', { name: /Empieza / }).innerText()).replace('Empieza ', '').trim()]
  await boton(page, /^Soy /).click()
  const estado = page.getByRole('status')
  await expect(estado).not.toContainText('Pasale')
  await colocar(page, 2)
  for (let i = 1; i < 3; i++) {
    const nombre = NOMBRES[(NOMBRES.indexOf(orden[0]!) + i) % 3]!
    orden.push(nombre)
    await expect(estado).toContainText(`Pasale el celular a ${nombre}`)
    if (i === 1) await foto(page, 'colocacion-pase')
    await elegir(page, i)
    await expect(boton(page, `${nombre}: construir poblado acá`)).toBeVisible()
    await colocar(page, 2)
  }
  // El último coloca dos veces seguidas: no hay que pasar nada.
  await expect(estado).not.toContainText('Pasale')
  await expect(estado).toContainText(`${orden[2]}: seguís vos`)
  await colocar(page, 2)
  await expect(estado).toContainText(`Pasale el celular a ${orden[1]}`)
})

test('el 7 explica qué pasa, y los dados viejos no quedan para el siguiente', async ({ page }) => {
  await abrir(page, 5, 3) // con esta semilla la primera tirada es un 7
  await boton(page, /^Soy /).click()
  await colocar(page, 20)
  await boton(page, 'Tirar dados').click()
  const estado = page.getByRole('status')
  await expect(estado).toContainText('Salió 7: nadie cobra. Mové el ladrón')
  await foto(page, 'siete')
  await elegir(page, 1)
  await expect(estado).toContainText(/^El ladrón va a .+ \d+ \(\w+\): deja de producir\.$/)
  await foto(page, 'siete-elegido')
  await boton(page, /acá$|^Robarle a/).first().click()

  const dados = page.getByRole('img', { name: /^Dados:/ })
  await boton(page, 'Terminar').click()
  await boton(page, /^Soy /).click() // segunda parte
  await boton(page, 'Terminar').click()
  await expect(dados).toHaveCount(0)
  await boton(page, /^Soy /).click()
  await expect(boton(page, 'Tirar dados')).toBeVisible()
  await expect(dados).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText(/^Te toca\. .*(Cobraste|No cobraste)/)
  await foto(page, 'turno-resumen')
})

test('los íconos de los rivales tienen nombre a la vista', async ({ page }) => {
  await abrir(page, 4, 5)
  for (const palabra of ['cartas', 'desarrollo', 'caballeros', 'ruta', 'Tocá']) {
    await expect(page.getByTestId('leyenda')).toContainText(palabra)
  }
})
