import { expect, test } from 'vitest'
import { createGame, topologia } from '../../src/engine/index.ts'
import { acercar, aPantalla, aTablero, distancia, geometria, masCercano } from '../../src/ui/board/geometria.ts'

test.each([4, 6])('el dibujo de %i jugadores coincide con las adyacencias del motor', (jugadores) => {
  const { tablero } = createGame({ jugadores, escenario: 'inicial' }, 'geo')
  const t = topologia(tablero.hexes)
  const geo = geometria(tablero)
  // Cada vértice queda a un lado de distancia de todos los hexágonos y vértices que toca.
  t.vertices.forEach((v, i) => {
    for (const h of v.hexes) expect(distancia(geo.vertices[i]!, geo.centros[h]!)).toBeCloseTo(1)
    for (const w of v.vecinos) expect(distancia(geo.vertices[i]!, geo.vertices[w]!)).toBeCloseTo(1)
  })
  // Los puertos caen en el mar: más lejos de cualquier centro que el borde de un hexágono.
  for (const p of geo.puertos) expect(masCercano(p, geo.centros, geo.centros.keys(), 1.2)).toBeNull()
})

test('pantalla y tablero se convierten ida y vuelta, y el zoom deja quieto el punto que se toca', () => {
  const el = { x: 10, y: 60, w: 400, h: 560 }
  const total = { x: -5, y: -5, w: 10, h: 10 }
  const dedo = { x: 150, y: 300 }
  const cerca = acercar(el, total, total, 2, dedo, dedo)
  expect(cerca.w).toBe(5)
  expect(distancia(aTablero(el, cerca, dedo), aTablero(el, total, dedo))).toBeCloseTo(0)
  expect(distancia(aPantalla(el, cerca, aTablero(el, cerca, dedo)), dedo)).toBeCloseTo(0)
  // Ni se pasa del máximo ni se sale del tablero.
  expect(acercar(el, cerca, total, 100, dedo, dedo).w).toBe(2.5)
  expect(acercar(el, cerca, total, 0.01, dedo, { x: 0, y: 0 })).toEqual(total)
})
