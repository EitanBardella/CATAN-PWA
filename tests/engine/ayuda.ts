import { apply, createGame, RECURSOS } from '../../src/engine/index.ts'
import type { Action, GameConfig, GameState, JugadorId, Recursos } from '../../src/engine/index.ts'
import { crearAzar, entero } from '../../src/engine/azar.ts'
import { PIEZAS } from '../../src/engine/constantes.ts'
import { aristaEn, hexEn, topologia, verticeEn } from '../../src/engine/tablero.ts'

export const rec = (r: Partial<Recursos> = {}): Recursos => ({
  madera: 0,
  ladrillo: 0,
  lana: 0,
  trigo: 0,
  mineral: 0,
  ...r,
})
export const total = (r: Recursos) => RECURSOS.reduce((n, x) => n + r[x], 0)

export const hex = (s: GameState, ref: string) => hexEn(s.tablero.hexes, ref)
export const vert = (s: GameState, ref: string) => verticeEn(s.tablero.hexes, ref)
export const aris = (s: GameState, ref: string) => aristaEn(s.tablero.hexes, ref)
/** Lados de un hexágono desde el NE, en sentido horario. */
export const lados = (s: GameState, ref: string) => topologia(s.tablero.hexes).hexes[hex(s, ref)]!.aristas
/** Esquinas de un hexágono desde la de arriba, en sentido horario. */
export const esquinas = (s: GameState, ref: string) => topologia(s.tablero.hexes).hexes[hex(s, ref)]!.vertices

/** PREP-1: tira cada uno, en orden de asiento, y desempatan los que haga falta. */
export function sortear(s: GameState): GameState {
  while (s.fase.tipo === 'sorteo') s = hacer(s, s.fase.pendientes[0]!, { tipo: 'tirar-inicial' })
  return s
}

/** Tablero inicial, sin cartas en mano, con el asiento 0 en su fase de acción. */
export function enAccion(jugadores = 4, escenario: GameConfig['escenario'] = 'inicial'): GameState {
  const s = createGame({ jugadores, escenario }, 'prueba')
  s.turno = { numero: 1, de: 0, activo: 0, cartaJugada: false }
  s.fase = { tipo: 'accion' }
  for (const j of s.jugadores) {
    for (const r of RECURSOS) {
      s.banco[r] += j.mano[r]
      j.mano[r] = 0
    }
  }
  return s
}

/** Como `enAccion`, pero sin piezas en el tablero. */
export function vacio(jugadores = 4): GameState {
  const s = enAccion(jugadores)
  s.edificios = {}
  s.caminos = {}
  for (const j of s.jugadores) {
    j.piezas = { ...PIEZAS }
    j.ruta = 0
  }
  return s
}

export function dar(s: GameState, j: JugadorId, r: Partial<Recursos>): void {
  for (const x of RECURSOS) {
    s.banco[x] -= r[x] ?? 0
    s.jugadores[j]!.mano[x] += r[x] ?? 0
  }
}

export function edificar(s: GameState, j: JugadorId | null, vertice: number, tipo: 'poblado' | 'ciudad' = 'poblado'): void {
  s.edificios[vertice] = { jugador: j, tipo }
  if (j !== null) s.jugadores[j]!.piezas[tipo]--
}

export function trazar(s: GameState, j: JugadorId, aristas: readonly number[]): void {
  for (const a of aristas) {
    s.caminos[a] = j
    s.jugadores[j]!.piezas.camino--
  }
}

/** Deja el generador en un punto donde la próxima tirada suma lo pedido. */
export function cargarDados(s: GameState, suma: number): void {
  for (let i = 0; ; i++) {
    const azar = crearAzar(`dados-${i}`)
    s.azar = [...azar]
    if (entero(azar, 6) + entero(azar, 6) + 2 === suma) return
  }
}

export function congelar<T>(x: T): T {
  if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) {
    Object.freeze(x)
    Object.values(x).forEach(congelar)
  }
  return x
}

/** Aplica sobre una copia congelada: si el motor mutara la entrada, la prueba falla. */
export function hacer(s: GameState, j: JugadorId, accion: Action): GameState {
  const r = apply(congelar(structuredClone(s)), j, accion)
  if (!r.ok) throw new Error(`${accion.tipo} rechazada: ${r.error.codigo} ${r.error.mensaje}`)
  return r.state
}

/** Código del rechazo, o `null` si la acción fue aceptada. */
export function codigo(s: GameState, j: JugadorId, accion: Action): string | null {
  const r = apply(congelar(structuredClone(s)), j, accion)
  return r.ok ? null : r.error.codigo
}
