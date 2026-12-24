import { expect, test } from 'vitest'
import { createGame, topologia, viewFor } from '../../src/engine/index.ts'
import { cargarDados, dar, edificar, enAccion, hacer, rec, vacio } from './ayuda.ts'

test('PREP-4: lo que se cobra al empezar cuenta como producido', () => {
  const s = createGame({ jugadores: 4, escenario: 'inicial' }, 'a')
  expect(s.estadisticas.producido).toEqual(s.jugadores.map((j) => j.mano))
  expect(s.estadisticas.tiradas).toEqual(Array(13).fill(0))
})

test('PROD-1: se cuentan las tiradas por suma y lo que cobró cada uno, sin tocar el estado anterior', () => {
  const s = vacio()
  s.estadisticas.producido = s.jugadores.map(() => rec())
  const i = s.tablero.hexes.findIndex((h) => h.ficha === 8 && h.terreno !== 'desierto')
  edificar(s, 1, topologia(s.tablero.hexes).hexes[i]!.vertices[0]!, 'ciudad')
  s.fase = { tipo: 'tirar' }
  cargarDados(s, 8)
  const t = hacer(s, 0, { tipo: 'tirar' })
  expect(t.estadisticas.tiradas[8]).toBe(1)
  expect(s.estadisticas.tiradas[8]).toBe(0)
  expect(t.estadisticas.producido[1]).toEqual(t.jugadores[1]!.mano)
  expect(viewFor(t, 0).estadisticas).toEqual(t.estadisticas)
})

test('lo que se consigue comerciando no es producción', () => {
  const s = enAccion()
  dar(s, 0, { madera: 4 })
  const antes = s.estadisticas
  expect(hacer(s, 0, { tipo: 'comerciar-banco', doy: 'madera', pido: 'mineral' }).estadisticas).toEqual(antes)
})
