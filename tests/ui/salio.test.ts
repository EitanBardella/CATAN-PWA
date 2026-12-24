import { expect, test } from 'vitest'
import { PRODUCE, RECURSOS, topologia } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import { cobrosDe, salidaDe } from '../../src/ui/salio.ts'
import { cargarDados, dar, edificar, enAccion, hacer, vacio } from '../engine/ayuda.ts'

/** Tira `suma` y devuelve el estado y lo que muestra la pantalla. */
function tirar(s: GameState, suma: number) {
  s.fase = { tipo: 'tirar' }
  cargarDados(s, suma)
  const t = hacer(s, 0, { tipo: 'tirar' })
  const salida = salidaDe(t, t.eventos)!
  return { t, salida, cobros: cobrosDe(t, t.eventos, salida) }
}

test('PROD-1 y PROD-2: con cualquier número, lo que se muestra es lo que pagó el motor, sin el terreno del ladrón', () => {
  for (const jugadores of [4, 6]) {
    for (const suma of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) {
      const s = enAccion(jugadores)
      s.ladron = s.tablero.hexes.findIndex((h) => h.ficha === suma)
      Object.values(s.edificios)[0]!.tipo = 'ciudad'
      const { t, salida, cobros } = tirar(s, suma)
      expect(salida.hexes.map((h) => h.hex)).toEqual(s.tablero.hexes.flatMap((h, i) => (h.ficha === suma ? [i] : [])))
      expect(salida.hexes.filter((h) => h.frenado)).toEqual([{ hex: s.ladron, frenado: true }])
      expect(cobros.some((c) => c.hex === s.ladron)).toBe(false)
      t.jugadores.forEach((j, i) => {
        for (const r of RECURSOS) {
          expect(cobros.filter((c) => c.jugador === i && c.recurso === r).reduce((n, c) => n + c.n, 0)).toBe(j.mano[r])
        }
      })
    }
  }
})

test('PROD-3 y PROD-4: si al banco no le alcanza, se muestra lo que se cobró y no lo que tocaba', () => {
  for (const dos of [false, true]) {
    const s = vacio()
    const campo = s.tablero.hexes.findIndex((h) => PRODUCE[h.terreno] === 'trigo')
    const { ficha } = s.tablero.hexes[campo]!
    const lugares = topologia(s.tablero.hexes).hexes[campo]!.vertices
    edificar(s, 0, lugares[0]!, 'ciudad')
    if (dos) edificar(s, 1, lugares[2]!)
    dar(s, 3, { trigo: s.banco.trigo - 1 })
    const { cobros } = tirar(s, ficha!)
    expect(cobros.filter((c) => c.recurso === 'trigo')).toEqual(dos ? [] : [{ hex: campo, jugador: 0, recurso: 'trigo', n: 1 }])
  }
})

test('LAD-1: con un 7 no se marca nada', () => {
  const { salida, cobros } = tirar(enAccion(), 7)
  expect([salida.hexes, cobros]).toEqual([[], []])
})

test('si el ladrón se mueve después de tirar, lo marcado no cambia', () => {
  const s = enAccion()
  const [uno, otro] = s.tablero.hexes.flatMap((h, i) => (h.ficha === 9 ? [i] : [])) as [number, number]
  const antes = [{ tipo: 'ladron', jugador: 1, hex: uno }] as const
  const despues = [...antes, { tipo: 'tirada', jugador: 0, dados: [4, 5] }, { tipo: 'ladron', jugador: 0, hex: otro }] as never
  expect(salidaDe({ tablero: s.tablero, ladron: otro }, despues)!.hexes).toEqual([
    { hex: uno, frenado: true },
    { hex: otro, frenado: false },
  ])
})

test('antes de la primera tirada no hay nada marcado', () => {
  expect(salidaDe(enAccion(), [])).toBeNull()
})
