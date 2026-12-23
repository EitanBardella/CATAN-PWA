import { beforeEach, expect, test } from 'vitest'
import { RECURSOS } from '../../src/engine/index.ts'
import type { Action, Recursos } from '../../src/engine/index.ts'
import { useMesa } from '../../src/store/mesa.ts'

const mesa = () => useMesa.getState().mesa!
const enviar = (a: Action) => useMesa.getState().enviar(a)
const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']

beforeEach(() => useMesa.getState().salir())

const empezar = (jugadores: number, escenario: 'inicial' | 'variable', semilla = 'mesa') =>
  useMesa.getState().empezar({ jugadores, escenario }, NOMBRES.slice(0, jugadores), semilla)

/** Descarta lo primero que haya. */
function descartar(): void {
  const cartas: Recursos = { madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 }
  let faltan = mesa().pistas.descartar
  for (const r of RECURSOS) {
    cartas[r] = Math.min(faltan, mesa().vista.yo.mano[r])
    faltan -= cartas[r]
  }
  expect(enviar({ tipo: 'descartar', cartas })).toBe(true)
}

test('la mano se tapa al cambiar de jugador y tapada no se puede jugar', () => {
  empezar(4, 'inicial')
  expect(mesa().tapada).toBe('inicio')
  expect(enviar({ tipo: 'tirar' })).toBe(false)
  useMesa.getState().destapar()

  const primero = mesa().vista.yo.id
  expect(enviar({ tipo: 'terminar-turno' })).toBe(false)
  expect(useMesa.getState().aviso).toBe('Primero hay que tirar los dados.')
  while (mesa().vista.fase.tipo !== 'accion') {
    if (mesa().tapada) useMesa.getState().destapar()
    if (mesa().pistas.descartar > 0) descartar()
    else enviar(mesa().pistas.acciones.find((a) => a.tipo === 'tirar' || a.tipo === 'mover-ladron')!)
  }
  expect(enviar({ tipo: 'terminar-turno' })).toBe(true)
  expect(mesa().vista.yo.id).toBe((primero + 1) % 4)
  expect(mesa().tapada).toBe('pase')
})

test('en la preparación no se tapa: todavía no hay nada secreto', () => {
  empezar(3, 'variable')
  useMesa.getState().destapar()
  for (let i = 0; i < 12; i++) {
    expect(mesa().vista.yo.id).toBe(mesa().vista.turno.activo)
    expect(enviar(mesa().pistas.acciones[0]!)).toBe(true)
    if (i < 11) expect(mesa().tapada).toBe(false)
  }
  expect(mesa().vista.fase.tipo).toBe('tirar')
})

test('cada uno ve en el registro solo lo que puede saber, en partidas enteras', () => {
  let pases = 0
  let descartes = 0
  let robosAjenos = 0
  for (const [semilla, n] of [['a', 4], ['b', 5], ['c', 6]] as const) {
    empezar(n, 'inicial', semilla)
    for (let i = 0; i < 3000 && mesa().vista.fase.tipo !== 'fin'; i++) {
      const { vista, pistas, tapada, registro } = mesa()
      const yo = vista.yo.id
      if (tapada) {
        pases++
        useMesa.getState().destapar()
        continue
      }
      for (const e of registro) {
        if (e.tipo === 'robo' && e.jugador !== yo && e.victima !== yo) {
          robosAjenos++
          expect(e.secreto).toBeUndefined()
        }
        if (e.tipo === 'compra' && e.jugador !== yo) expect(e.secreto).toBeUndefined()
      }
      if (pistas.descartar > 0) {
        descartes++
        descartar()
        continue
      }
      // Quien tiene el celular siempre tiene algo para hacer.
      expect(pistas.acciones.length).toBeGreaterThan(0)
      const orden: Action['tipo'][] = ['tirar', 'mover-ladron', 'construir-ciudad', 'construir-poblado', 'comprar-carta', 'construir-camino', 'terminar-turno']
      expect(enviar(orden.map((t) => pistas.acciones.find((a) => a.tipo === t)).find(Boolean)!)).toBe(true)
    }
  }
  expect(Math.min(pases, descartes, robosAjenos)).toBeGreaterThan(0)
})
