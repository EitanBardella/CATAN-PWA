import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { apply, createGame, legalActions, RECURSOS, viewFor } from '../../src/engine/index.ts'
import type { Action, GameState } from '../../src/engine/index.ts'
import { crearAzar, entero } from '../../src/engine/azar.ts'
import { rec } from '../engine/ayuda.ts'
import { abrirSala, llegar, SEMILLA } from './ayuda.ts'
import type { Jugador } from './ayuda.ts'

// El anfitrión limita los mensajes por segundo y acá se juega más rápido que una persona: el reloj corre aparte.
beforeEach(() => {
  let ahora = 0
  vi.spyOn(Date, 'now').mockImplementation(() => (ahora += 100))
})
afterEach(() => void vi.restoreAllMocks())

const ida = <T>(x: T): T => JSON.parse(JSON.stringify(x))

/** Elige con lo que sabe ese jugador: su vista y sus pistas, nada más. */
function elegir({ estado }: Jugador, azar: ReturnType<typeof crearAzar>): Action | null {
  const { vista, pistas } = estado.partida!
  const { mano, id } = vista.yo
  if (pistas.descartar > 0) {
    const cartas = rec()
    let faltan = pistas.descartar
    for (const r of RECURSOS) {
      cartas[r] = Math.min(faltan, mano[r])
      faltan -= cartas[r]
    }
    return { tipo: 'descartar', cartas }
  }
  const doy = RECURSOS.find((r) => mano[r] > 0)
  if (pistas.ofrecer && doy && !vista.ofertas.some((o) => o.de === id) && entero(azar, 15) === 0) {
    const pido = RECURSOS.find((r) => mano[r] === 0) ?? RECURSOS.find((r) => r !== doy)!
    return { tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [pido]: 1 }) }
  }
  if (pistas.acciones.length === 0) return null
  const tipos = [...new Set(pistas.acciones.map((a) => a.tipo))]
  const tipo = tipos[entero(azar, tipos.length)]
  const de = pistas.acciones.filter((a) => a.tipo === tipo)
  return de[entero(azar, de.length)]!
}

/** Va un archivo por combinación, para que Vitest las corra en paralelo. */
export function jugarEnRed(jugadores: number, escenario: 'inicial' | 'variable'): void {
  test(`partida online de ${jugadores} (${escenario}): a cada uno le llega su vista y nada más`, { timeout: 120_000 }, async () => {
    const sala = abrirSala()
    await sala.completar({ jugadores, escenario, puntosParaGanar: 10, ...(escenario === 'variable' && { numeros: 'sorteados' }) }, false)
    const js = sala.jugadores
    const azar = crearAzar(`online-${jugadores}-${escenario}`)

    // La misma partida, aparte: dice qué tendría que haber visto cada uno.
    let s: GameState = createGame(ida(js[0]!.estado.partida!.vista.config), SEMILLA)
    const registros = js.map((_, i) => ida(viewFor(s, i).eventos))
    const revisar = () => {
      js.forEach(({ estado, recibido }, i) => {
        const esperado = { vista: ida(viewFor(s, i)), pistas: ida(legalActions(s, i)) }
        // Lo que viajó por el cable, sin pasar por la validación, y lo que quedó después de validarlo.
        const { version, ...resto } = JSON.parse(recibido.findLast((t) => t.startsWith('{"tipo":"view"'))!)
        expect(resto).toEqual({ tipo: 'view', recibida: expect.any(Number), ...esperado })
        expect(estado.partida).toEqual({ version, ...esperado, registro: registros[i] })
      })
    }
    revisar()

    let comercios = 0
    let acciones = 0
    for (; s.fase.tipo !== 'fin' && acciones < 20_000; acciones++) {
      const orden = [s.turno.activo, ...js.keys()].slice(entero(azar, 4) === 0 ? 1 + entero(azar, jugadores) : 0)
      const paso = [...orden, ...js.keys()].map((id) => ({ id, accion: elegir(js[id]!, azar) })).find((p) => p.accion)!
      expect(js[paso.id]!.invitado.enviar(paso.accion!)).toBe(true)
      await llegar()
      const r = apply(s, paso.id, paso.accion!)
      if (!r.ok) throw new Error(r.error.mensaje)
      s = r.state
      comercios += r.events.filter((e) => e.tipo === 'comercio' && e.con !== 'banco').length
      js.forEach((_, i) => registros[i]!.push(...ida(viewFor(s, i).eventos)))
      if (acciones % 20 === 0 || s.fase.tipo !== 'accion') revisar()
    }
    expect(s.fase.tipo).toBe('fin')
    expect(comercios).toBeGreaterThan(0)
    revisar()

    for (const { recibido, avisos } of js) {
      expect(avisos).toEqual([])
      const todo = recibido.join('\n')
      for (const secreto of [SEMILLA, 'semilla', '"azar"', 'token']) expect(todo).not.toContain(secreto)
    }
    sala.anfitrion.cerrar()
  })
}
