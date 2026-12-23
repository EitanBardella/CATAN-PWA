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

/** Llega a la fase de acción con el tablero inicial, donde todos tienen cartas. */
function hastaAccion(): void {
  empezar(4, 'inicial')
  while (mesa().vista.fase.tipo !== 'accion') {
    if (mesa().tapada) useMesa.getState().destapar()
    if (mesa().pistas.descartar > 0) descartar()
    else enviar(mesa().pistas.acciones.find((a) => a.tipo === 'tirar' || a.tipo === 'mover-ladron')!)
  }
}
const rec = (r: Partial<Recursos>): Recursos => ({ madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0, ...r })

test('en un solo celular se cierra un trato hablado, y no si el otro no tiene las cartas', () => {
  hastaAccion()
  const { acordar } = useMesa.getState()
  const { yo } = mesa().vista
  const doy = RECURSOS.find((r) => yo.mano[r] > 0)!
  const otros = [0, 1, 2, 3].filter((i) => i !== yo.id)
  expect(acordar(otros[0]!)).toBe(false) // todavía no ofreció nada

  // Nadie tiene tantas.
  const pido = RECURSOS.find((r) => r !== doy)!
  expect(enviar({ tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [pido]: 15 }) })).toBe(true)
  expect(mesa().vista.yo.id).toBe(yo.id) // no hay que pasar el celular
  for (const con of otros) {
    expect(acordar(con)).toBe(false)
    expect(useMesa.getState().aviso).toBe(`${NOMBRES[con]} no puede: no tiene esas cartas.`)
  }
  expect(mesa().vista.yo.mano).toEqual(yo.mano)

  const cerrado = RECURSOS.filter((r) => r !== doy).some((r) => {
    enviar({ tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [r]: 1 }) })
    const con = otros.find(acordar)
    if (con === undefined) return false
    expect(mesa().vista.yo.mano).toEqual({ ...yo.mano, [doy]: yo.mano[doy] - 1, [r]: yo.mano[r] + 1 })
    expect(mesa().vista.eventos).toEqual([
      { tipo: 'comercio', jugador: yo.id, con, entrega: rec({ [doy]: 1 }), recibe: rec({ [r]: 1 }) },
    ])
    return true
  })
  expect(cerrado).toBe(true)
})
