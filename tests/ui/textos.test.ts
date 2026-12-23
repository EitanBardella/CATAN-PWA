import { expect, test } from 'vitest'
import { createGame, legalActions, viewFor } from '../../src/engine/index.ts'
import type { Evento } from '../../src/engine/index.ts'
import { alrededor, detalleDe } from '../../src/ui/board/Detalle.tsx'
import { porQueNo } from '../../src/ui/panels/Construir.tsx'
import { faltaPara, listar, mientrasEsperabas, narrar } from '../../src/ui/textos.ts'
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
  expect(faltaPara(rec({ trigo: 1 }), { trigo: 2, mineral: 3 })).toBe('Te faltan 1 trigo y 3 minerales.')
  expect(motivo('desarrollo')).toBe('Te faltan 1 lana, 1 trigo y 1 mineral.')
  dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 1 })
  expect(motivo('camino')).toBeNull()
  expect(motivo('poblado')).toBe('Tus caminos no llegan a un lugar libre. Entre dos poblados tiene que haber al menos dos tramos de camino.')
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

test('los recursos van en plural cuando son más de uno', () => {
  expect(listar(rec({ madera: 2, ladrillo: 1, mineral: 3 }))).toBe('2 maderas, 1 ladrillo y 3 minerales')
  expect(faltaPara(rec(), { trigo: 1 })).toBe('Te falta 1 trigo.')
  const s = enAccion()
  expect(narrar({ tipo: 'monopolio', jugador: 0, recurso: 'mineral', cantidades: [0, 3, 1, 0] }, NOMBRES, s)).toBe('Ana se llevó 4 minerales de los demás.')
  expect(narrar({ tipo: 'abundancia', jugador: 0, recursos: ['lana', 'lana'] }, NOMBRES, s)).toBe('Ana tomó 2 lanas del banco.')
})

test('lo que rodea a un poblado dice qué recurso da cada terreno', () => {
  const s = enAccion()
  expect(alrededor(s, vert(s, '1.2 1.3 2.3'))).toBe('Campo 8 (trigo), Pastura 11 (lana) y Bosque 4 (madera)')
  expect(alrededor(s, vert(s, '1.1 1.2 2.2'))).toContain('Desierto,')
})

test('al volver el turno se cuenta lo que pasó desde el anterior, y nada más', () => {
  const turno = (jugador: number, fase: 'tirar' | 'accion-emparejada' = 'tirar') => ({ tipo: 'turno', jugador, fase }) as const
  const cobra = (n: number) => ({ tipo: 'produccion', cobros: [rec({ lana: n }), rec({ trigo: 5 })], faltantes: [] }) satisfies Evento
  const tirada = (jugador: number) => ({ tipo: 'tirada', jugador, dados: [1, 2] }) as Evento
  const robo: Evento = { tipo: 'robo', jugador: 1, victima: 0, cantidad: 1, secreto: { para: [0, 1], carta: 'mineral' } }
  const propio: Evento[] = [turno(0), tirada(0), cobra(4)]
  const ajeno: Evento[] = [turno(1), tirada(1), cobra(1), robo, turno(2), tirada(2), cobra(1)]
  const monopolio: Evento = { tipo: 'monopolio', jugador: 2, recurso: 'madera', cantidades: [3, 0, 0] }

  expect(mientrasEsperabas([...propio, ...ajeno, turno(0)], 0, NOMBRES)).toBe('Beto te robó 1 mineral. Cobraste 2 lanas.')
  expect(mientrasEsperabas([...propio, turno(1), monopolio, turno(0)], 0, NOMBRES)).toBe('Caro te sacó 3 maderas con monopolio. No cobraste nada.')
  // En el primer turno no cuenta lo que se cobró al colocar, pero sí las tiradas de los demás.
  expect(mientrasEsperabas([cobra(3), turno(1), tirada(1), cobra(1), turno(0)], 0, NOMBRES)).toBe('Cobraste 1 lana.')
  expect(mientrasEsperabas([cobra(3), turno(0)], 0, NOMBRES)).toBe('')
  // La segunda parte (5 y 6 jugadores) también es un turno propio.
  expect(mientrasEsperabas([...propio, ...ajeno, turno(0, 'accion-emparejada'), turno(1), tirada(1), cobra(1), turno(0)], 0, NOMBRES)).toBe('Cobraste 1 lana.')
})
