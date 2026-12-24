import { execSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Evento } from '../../src/engine/index.ts'
import { VERSION } from '../../src/net/protocolo.ts'
import { cobrosDe, salidaDe } from '../../src/ui/salio.ts'
import { cargarDados, enAccion, hacer } from '../engine/ayuda.ts'
import { TABLETS, tocarSuelto } from './ayuda.ts'

/** El botón del engranaje: dónde está en cada pantalla, qué trae y qué se recuerda. */

test.use({ contextOptions: { reducedMotion: 'reduce' } })

const CAPTURAS = process.env['CAPTURAS']
const boton = (page: Page, name: string | RegExp) => page.getByRole('button', { name })

/** Una partida de 4 justo antes de una tirada en la que cobra quien mira. */
async function abrir(page: Page) {
  const partida = [4, 5, 6, 8, 9, 10].map((suma) => {
    const s = enAccion(4)
    s.fase = { tipo: 'tirar' }
    cargarDados(s, suma)
    return s
  }).find((s) => {
    const t = hacer(s, 0, { tipo: 'tirar' })
    return cobrosDe(t, t.eventos, salidaDe(t, t.eventos)!).some((c) => c.jugador === 0)
  })!
  const registros: Evento[][] = partida.jugadores.map(() => [])
  const guardado = { tipo: 'local', partida, registros, nombres: ['Ana', 'Beto', 'Caro', 'Dani'], mira: 0, tapada: false, version: VERSION }
  await page.addInitScript((g) => {
    localStorage.setItem('mesa-de-hexagonos-partida', g)
    Object.assign(window, { vibro: [] })
    if ('vibrate' in navigator) navigator.vibrate = (p) => (window as unknown as { vibro: unknown[] }).vibro.push(p) > 0
  }, JSON.stringify(guardado))
  await page.goto('./')
  await expect(boton(page, /^(Seguir|Soy )/).first()).toBeVisible()
  if (await boton(page, /^Seguir/).isVisible()) await boton(page, /^Seguir/).click()
  await tocarSuelto(boton(page, /^Soy /))
}
const vibro = (page: Page) => page.evaluate(() => (window as unknown as { vibro: unknown[] }).vibro)

const PANTALLAS = [[412, 839], [360, 640], [863, 360], [640, 360], [900, 510], [1280, 640], [1280, 800], [1920, 1080], ...TABLETS] as const

test('el engranaje va arriba a la derecha en apaisado y abajo a la izquierda en vertical, sin taparse con nada', async ({ page }) => {
  await abrir(page)
  await expect(boton(page, /^(Ayuda|Manual)/)).toHaveCount(0)
  for (const [width, height] of PANTALLAS) {
    await page.setViewportSize({ width, height })
    const donde = `${width}x${height}`
    const m = await page.evaluate(() => {
      const caja = (e: Element) => e.getBoundingClientRect()
      const b = caja(document.querySelector('[aria-label=Ajustes]')!)
      const mesa = caja(document.querySelector('[data-mesa]')!)
      const pisa = [...document.querySelectorAll('main button, [data-mano], [role=status], [data-testid=leyenda]')].filter((e) => {
        const r = caja(e)
        return e.getAttribute('aria-label') !== 'Ajustes' && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
      })
      // Que en ese lugar no haya nada de la isla: lo de abajo del botón es la mesa.
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, derecha: innerWidth - b.right, arriba: b.top, mesa: { derecha: mesa.right, alto: mesa.bottom }, ancho: b.width, pisa: pisa.length }
    })
    expect(m.pisa, donde).toBe(0)
    expect(m.ancho, donde).toBeGreaterThanOrEqual(44)
    if (width > height) {
      expect(m.arriba, donde).toBeLessThanOrEqual(16)
      expect(Math.min(m.derecha, Math.abs(m.mesa.derecha - m.x)), donde).toBeLessThanOrEqual(50)
    } else {
      expect(m.x, donde).toBeLessThan(width * 0.15)
      expect(m.mesa.alto - m.y, donde).toBeLessThan(60)
    }
    await boton(page, 'Ajustes').click()
    await expect(page.getByRole('dialog', { name: 'Ajustes' })).toBeInViewport({ ratio: 1 })
    if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/ajustes-${donde}.png` })
    await page.keyboard.press('Escape')
  }
})

test('trae la versión publicada, el manual, y el sonido y la vibración se recuerdan', async ({ page }) => {
  await abrir(page)
  await boton(page, 'Ajustes').click()
  await expect(page.getByText(/^Versión /)).toContainText(execSync('git log -1 --format=%h', { encoding: 'utf8' }).trim())
  await tocarSuelto(boton(page, 'Sonido: sí'))
  await tocarSuelto(boton(page, 'Vibración: sí'))
  await page.reload()
  await tocarSuelto(boton(page, /^Soy /))
  await boton(page, 'Ajustes').click()
  await expect(boton(page, 'Sonido: no')).toBeVisible()
  await expect(boton(page, 'Vibración: no')).toBeVisible()
  await tocarSuelto(page.getByRole('dialog').getByRole('button', { name: 'Manual' }))
  await expect(page.getByRole('dialog', { name: 'Tu turno, paso a paso' })).toBeVisible()
  await boton(page, 'Cerrar').click()
  await tocarSuelto(boton(page, 'Tirar dados'))
  await expect(boton(page, 'Terminar')).toBeVisible()
  expect(await vibro(page)).toEqual([])
})

test('al cobrar vibra una vez, y corto', async ({ page }) => {
  await abrir(page)
  await boton(page, 'Tirar dados').click()
  await expect(boton(page, 'Terminar')).toBeVisible()
  await expect.poll(() => vibro(page)).toEqual([[50]])
})

test('si el equipo no puede vibrar, como un iPhone, la opción no aparece', async ({ page }) => {
  await page.addInitScript(() => void delete (Navigator.prototype as Partial<Navigator>).vibrate)
  await abrir(page)
  await boton(page, 'Ajustes').click()
  await expect(boton(page, /^Sonido/)).toBeVisible()
  await expect(boton(page, /^Vibración/)).toHaveCount(0)
})

test.describe('en una PC', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })
  test('tampoco aparece, aunque el navegador diga que puede', async ({ page }) => {
    await abrir(page)
    expect(await page.evaluate(() => 'vibrate' in navigator)).toBe(true)
    await boton(page, 'Ajustes').click()
    await expect(boton(page, /^Sonido/)).toBeVisible()
    await expect(boton(page, /^Vibración/)).toHaveCount(0)
  })
})
