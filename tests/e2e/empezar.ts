import { expect } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { elegirCuantos, fijarSemilla, sortear, tocarSinEsperar } from './ayuda.ts'
import { foto } from './jugar.ts'
import { abrirNavegadores } from './red.ts'
import type { Playwright } from './red.ts'

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
const boton = (page: Page, name: string) => page.getByRole('button', { name })

interface Config {
  jugadores: number
  tablero: 'Inicial' | 'Al azar'
  puntos: number
  semilla: number
  sorteados?: boolean
}

/** Uno crea la sala, los demás entran por el enlace, y empiezan, salvo que se pida quedarse en la sala. */
export async function empezarOnline(
  playwright: Playwright,
  browser: Browser,
  { jugadores, tablero, puntos, semilla, sorteados }: Config,
  empezar = true,
) {
  const { paginas, cerrar } = await abrirNavegadores(playwright, browser, jugadores)
  const [ana, ...invitados] = paginas as [Page, ...Page[]]
  const errores: string[] = []
  for (const p of paginas) {
    p.on('pageerror', (e) => errores.push(e.message))
    await tocarSinEsperar(p)
  }
  await fijarSemilla(ana, semilla)

  await ana.goto('./')
  await foto(ana, 'online-inicio')
  await ana.getByLabel('Tu nombre').fill(NOMBRES[0]!)
  await boton(ana, 'Crear una sala').click()
  await expect(ana.getByRole('heading', { name: /^Sala / })).toBeVisible({ timeout: 30_000 })
  const enlace = await ana.getByText(/#sala=/).innerText()
  await elegirCuantos(ana, jugadores)
  await ana.getByText(tablero, { exact: true }).click()
  if (sorteados) await ana.getByText('Sorteados', { exact: true }).click()
  await ana.getByRole('group', { name: 'Puntos para ganar' }).getByText(String(puntos), { exact: true }).click()

  for (const [i, p] of invitados.entries()) {
    await p.goto(enlace)
    await p.getByLabel('Tu nombre').fill(NOMBRES[i + 1]!)
    await boton(p, 'Unirme').click()
    await expect(p.getByRole('heading', { name: /^Sala / })).toBeVisible({ timeout: 30_000 })
    await boton(p, 'Estoy listo').click()
  }
  if (sorteados) await expect(invitados[0]!.getByText(/^Juegan/)).toContainText('números sorteados')
  await expect(ana.getByText('✓ Listo')).toHaveCount(jugadores - 1)
  await foto(ana, `online-${jugadores}-sala-anfitrion`)
  await foto(invitados[0]!, `online-${jugadores}-sala-invitado`)
  if (empezar) {
    await boton(ana, 'Empezar partida').click()
    for (const p of paginas) await expect(p.getByRole('heading', { name: '¿Quién empieza?' })).toBeVisible()
    await foto(ana, `online-${jugadores}-sorteo`)
    await sortear(...paginas)
    for (const p of paginas) await expect(p.getByLabel(/^Mano de/)).toBeVisible()
  }
  return { paginas, ana, invitados, enlace, errores, cerrar }
}
