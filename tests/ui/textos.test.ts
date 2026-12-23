import { expect, test } from 'vitest'
import { createGame, legalActions, viewFor } from '../../src/engine/index.ts'
import { detalleDe } from '../../src/ui/board/Detalle.tsx'
import { porQueNo } from '../../src/ui/panels/Construir.tsx'
import { faltaPara, narrar } from '../../src/ui/textos.ts'
import { dar, enAccion, hex, rec, vert } from '../engine/ayuda.ts'

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge']

test('el robo se cuenta con la carta solo a quien la puede saber', () => {
  const s = enAccion()
  const robo = { tipo: 'robo', jugador: 0, victima: 1, cantidad: 1 } as const
  expect(narrar({ ...robo, secreto: { para: [0, 1], carta: 'trigo' } }, NOMBRES, s)).toBe('Ana le robó 1 trigo a Beto.')
  expect(narrar(robo, NOMBRES, s)).toBe('Ana le robó 1 carta a Beto.')
})

test('cada pieza explica por qué no se puede construir', () => {
  const s = enAccion()
  const motivo = (que: 'camino' | 'poblado' | 'ciudad' | 'desarrollo') => porQueNo(que, viewFor(s, 0), legalActions(s, 0))
  expect(faltaPara(rec({ trigo: 1 }), { trigo: 2, mineral: 3 })).toBe('Te falta 1 trigo y 3 mineral.')
  expect(motivo('desarrollo')).toBe('Te falta 1 lana, 1 trigo y 1 mineral.')
  dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 1 })
  expect(motivo('camino')).toBeNull()
  expect(motivo('poblado')).toContain('Ningún camino tuyo llega')
  s.jugadores[0]!.piezas.camino = 0
  expect(motivo('camino')).toBe('No te quedan piezas de camino.')
})

test('el detalle cuenta doble a la ciudad y no le cobra al color ausente (D5)', () => {
  const s = enAccion()
  s.edificios[vert(s, '1.2 1.3 2.3')] = { jugador: 0, tipo: 'ciudad' }
  expect(detalleDe({ tipo: 'hex', id: hex(s, '1.2') }, s, NOMBRES).renglones).toContain('Cobran: Ana (2).')

  const cinco = createGame({ jugadores: 5, escenario: 'inicial' }, 'cinco')
  const ausente = Object.entries(cinco.edificios).find(([, e]) => e.jugador === null)!
  const detalle = detalleDe({ tipo: 'edificio', id: Number(ausente[0]) }, cinco, NOMBRES)
  expect(detalle.titulo).toBe('Poblado de un color que no juega')
})
