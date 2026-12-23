import { expect, test } from 'vitest'
import { legalActions } from '../../src/engine/index.ts'
import type { Action, Recurso, Recursos } from '../../src/engine/index.ts'
import { codigo, dar, edificar, esquinas, hacer, rec, vacio } from './ayuda.ts'

const ofrecer = (doy: Partial<Recursos>, pido: Partial<Recursos>): Action => ({ tipo: 'ofrecer', doy: rec(doy), pido: rec(pido) })
const banco = (doy: Recurso, pido: Recurso): Action => ({ tipo: 'comerciar-banco', doy, pido })
const mesa = () => {
  const s = vacio()
  dar(s, 0, { madera: 2, trigo: 1 })
  dar(s, 1, { lana: 2, mineral: 1 })
  dar(s, 2, { lana: 1 })
  return s
}

test('COM-1 y COM-2: el activo propone, acepta un rival y el activo elige con quién cerrar', () => {
  let s = hacer(mesa(), 0, ofrecer({ madera: 2 }, { lana: 1 }))
  const { id } = s.ofertas[0]!
  expect(codigo(s, 0, { tipo: 'cerrar-trato', oferta: id, con: 1 })).toBe('COM-2')
  expect(codigo(s, 3, { tipo: 'responder-oferta', oferta: id, acepta: true })).toBe('COM-3') // no tiene lana
  expect(codigo(s, 0, { tipo: 'responder-oferta', oferta: id, acepta: true })).toBe('TURNO')
  s = hacer(s, 1, { tipo: 'responder-oferta', oferta: id, acepta: true })
  s = hacer(s, 2, { tipo: 'responder-oferta', oferta: id, acepta: true })
  s = hacer(s, 3, { tipo: 'responder-oferta', oferta: id, acepta: false })
  expect(codigo(s, 1, { tipo: 'cerrar-trato', oferta: id, con: 2 })).toBe('TURNO')
  expect(codigo(s, 0, { tipo: 'cerrar-trato', oferta: id, con: 3 })).toBe('COM-2')
  s = hacer(s, 0, { tipo: 'cerrar-trato', oferta: id, con: 2 })
  expect(s.jugadores.map((j) => j.mano)).toEqual([
    rec({ trigo: 1, lana: 1 }), rec({ lana: 2, mineral: 1 }), rec({ madera: 2 }), rec(),
  ])
  expect(s.ofertas).toEqual([])
  // COM-9: los términos son públicos.
  expect(s.eventos).toEqual([
    { tipo: 'comercio', jugador: 0, con: 2, entrega: rec({ madera: 2 }), recibe: rec({ lana: 1 }) },
  ])
})

test('COM-2: contraoferta de un rival, que cierra el activo', () => {
  let s = hacer(mesa(), 0, ofrecer({ madera: 1 }, { lana: 1 }))
  s = hacer(s, 1, ofrecer({ lana: 1 }, { madera: 2 }))
  const contra = s.ofertas.find((o) => o.de === 1)!
  expect(codigo(s, 2, { tipo: 'responder-oferta', oferta: contra.id, acepta: true })).toBe('COM-1')
  expect(codigo(s, 0, { tipo: 'cerrar-trato', oferta: contra.id, con: 2 })).toBe('COM-2')
  s = hacer(s, 0, { tipo: 'cerrar-trato', oferta: contra.id, con: 1 })
  expect(s.jugadores[0]!.mano).toEqual(rec({ lana: 1, trigo: 1 }))
  expect(s.jugadores[1]!.mano).toEqual(rec({ madera: 2, lana: 1, mineral: 1 }))
})

test('COM-2: quien tiene el turno puede rechazar una propuesta ajena, y quien la hizo se entera', () => {
  let s = hacer(mesa(), 1, ofrecer({ lana: 1 }, { madera: 1 }))
  const { id } = s.ofertas[0]!
  const responder = (acepta: boolean): Action => ({ tipo: 'responder-oferta', oferta: id, acepta })
  expect(legalActions(s, 0).acciones).toContainEqual(responder(false))
  // Si la quiere, la cierra directamente.
  expect(legalActions(s, 0).acciones).not.toContainEqual(responder(true))
  expect(codigo(s, 0, responder(true))).toBe('TURNO')
  expect(codigo(s, 2, responder(false))).toBe('COM-1')
  s = hacer(s, 0, responder(false))
  expect(s.ofertas[0]!.respuestas).toEqual({ 0: false })
  // La propia no se rechaza: se retira.
  s = hacer(s, 0, ofrecer({ madera: 1 }, { lana: 1 }))
  expect(codigo(s, 0, { tipo: 'responder-oferta', oferta: s.ofertas[1]!.id, acepta: false })).toBe('TURNO')
})

test('COM-2: una oferta nueva reemplaza la anterior y no hereda aceptaciones', () => {
  let s = hacer(mesa(), 0, ofrecer({ madera: 1 }, { lana: 1 }))
  const vieja = s.ofertas[0]!.id
  s = hacer(s, 0, ofrecer({ madera: 2 }, { lana: 1 }))
  expect(s.ofertas).toHaveLength(1)
  expect(codigo(s, 1, { tipo: 'responder-oferta', oferta: vieja, acepta: true })).toBe('COM-2')
})

test('COM-2: se puede retirar, y terminar el turno borra las ofertas', () => {
  const s = hacer(mesa(), 1, ofrecer({ lana: 1 }, { madera: 1 }))
  expect(hacer(s, 1, { tipo: 'retirar-oferta' }).ofertas).toEqual([])
  expect(codigo(s, 0, { tipo: 'retirar-oferta' })).toBe('COM-2')
  expect(hacer(s, 0, { tipo: 'terminar-turno' }).ofertas).toEqual([])
})

test('COM-3: ambos entregan algo y nadie ofrece lo que no tiene', () => {
  const s = mesa()
  expect(codigo(s, 0, ofrecer({ madera: 1 }, {}))).toBe('COM-3')
  expect(codigo(s, 0, ofrecer({}, { lana: 1 }))).toBe('COM-3')
  expect(codigo(s, 0, ofrecer({ madera: 3 }, { lana: 1 }))).toBe('COM-3')
  expect(codigo(s, 0, ofrecer({ madera: 1, trigo: -1 }, { lana: 1 }))).toBe('COM-3')
  expect(codigo(s, 0, ofrecer({ madera: 0.5 }, { lana: 1 }))).toBe('COM-3')
  expect(codigo(s, 0, ofrecer({ madera: Number.NaN }, { lana: 1 }))).toBe('COM-3')
})

test('COM-3: si alguna parte ya no tiene las cartas, no se cierra', () => {
  let s = hacer(mesa(), 0, ofrecer({ madera: 2 }, { lana: 1 }))
  const { id } = s.ofertas[0]!
  s = hacer(s, 1, { tipo: 'responder-oferta', oferta: id, acepta: true })
  for (const [j, r] of [[0, 'madera'], [1, 'lana']] as const) {
    const t = structuredClone(s)
    t.banco[r] += t.jugadores[j]!.mano[r]
    t.jugadores[j]!.mano[r] = 0
    expect(codigo(t, 0, { tipo: 'cerrar-trato', oferta: id, con: 1 })).toBe('COM-3')
  }
})

test('COM-4: ningún recurso en los dos lados, tampoco en paquetes mixtos', () => {
  const s = vacio()
  dar(s, 0, { mineral: 3, madera: 1 })
  expect(codigo(s, 0, ofrecer({ mineral: 3 }, { mineral: 1 }))).toBe('COM-4')
  expect(codigo(s, 0, ofrecer({ mineral: 1, madera: 1 }, { mineral: 1 }))).toBe('COM-4')
  expect(codigo(s, 0, ofrecer({ mineral: 1, madera: 1 }, { lana: 1, trigo: 1 }))).toBeNull()
})

test('COM-6: 4 iguales por 1 distinta', () => {
  const s = vacio()
  dar(s, 0, { madera: 4, lana: 3 })
  expect(codigo(s, 0, banco('lana', 'trigo'))).toBe('COM-6')
  expect(codigo(s, 0, banco('madera', 'madera'))).toBe('COM-4')
  const t = hacer(s, 0, banco('madera', 'trigo'))
  expect(t.jugadores[0]!.mano).toEqual(rec({ lana: 3, trigo: 1 }))
  expect([t.banco.madera, t.banco.trigo]).toEqual([19, 18])
})

test('COM-7: puertos 3:1 y 2:1; el 2:1 no mejora los demás recursos', () => {
  const s = vacio()
  dar(s, 0, { madera: 3, lana: 3 })
  const general = structuredClone(s)
  edificar(general, 0, esquinas(s, '1.1')[5]!) // 1.1 NO, 3:1
  expect(hacer(general, 0, banco('madera', 'trigo')).jugadores[0]!.mano).toEqual(rec({ lana: 3, trigo: 1 }))

  const lana = structuredClone(s)
  edificar(lana, 0, esquinas(s, '1.2')[0]!, 'ciudad') // 1.2 NE, lana
  expect(codigo(lana, 0, banco('madera', 'trigo'))).toBe('COM-6')
  expect(hacer(lana, 0, banco('lana', 'trigo')).jugadores[0]!.mano).toEqual(rec({ madera: 3, lana: 1, trigo: 1 }))

  const ajeno = structuredClone(s)
  edificar(ajeno, 1, esquinas(s, '1.2')[0]!)
  expect(codigo(ajeno, 0, banco('lana', 'trigo'))).toBe('COM-6')
})

test('COM-8: el banco solo entrega lo que tiene', () => {
  const s = vacio()
  dar(s, 0, { madera: 4 })
  dar(s, 1, { trigo: 19 })
  expect(codigo(s, 0, banco('madera', 'trigo'))).toBe('COM-8')
  expect(legalActions(s, 0).acciones).not.toContainEqual(banco('madera', 'trigo'))
  expect(legalActions(s, 0).acciones).toContainEqual(banco('madera', 'lana'))
})

test('COM-1: solo el activo comercia con el banco', () => {
  const s = vacio()
  dar(s, 1, { madera: 4 })
  expect(codigo(s, 1, banco('madera', 'trigo'))).toBe('TURNO')
})
