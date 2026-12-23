import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { legalActions, viewFor } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import type { Mesa } from '../../src/store/mesa.ts'
import { Partida } from '../../src/ui/screens/Partida.tsx'
import { dar, enAccion } from '../engine/ayuda.ts'

const pantalla = (s: GameState, id: number, enLinea: Partial<NonNullable<Mesa['enLinea']>> = {}) =>
  renderToStaticMarkup(
    <Partida
      mesa={{
        nombres: ['Ana', 'Beto', 'Caro', 'Dani'],
        vista: viewFor(s, id),
        pistas: legalActions(s, id),
        registro: [],
        tapada: false,
        enLinea: { soyAnfitrion: id === 0, ausentes: [], esperando: false, cortada: null, ...enLinea },
      }}
    />,
  )

test('LAD-3: online, quien tiró el 7 espera a que descarten los demás', () => {
  const s = enAccion()
  dar(s, 1, { madera: 8 })
  s.fase = { tipo: 'descartar', pendientes: { 1: 4 } }
  expect(pantalla(s, 0)).toContain('Falta que descarte Beto.')
  expect(pantalla(s, 0)).not.toContain('Terminar')
  expect(pantalla(s, 1)).toContain('Beto descarta 4 cartas')
  expect(pantalla(s, 0, { ausentes: [1] })).toContain('Sin conexión: Beto.')
})

test('online, a quien no le toca no se le ofrece jugar por otro', () => {
  const s = enAccion()
  expect(pantalla(s, 0)).toContain('Terminar')
  expect(pantalla(s, 1)).not.toContain('Terminar')
  expect(pantalla(s, 1)).toContain('Esperá tu turno')
  s.fase = { tipo: 'mover-ladron', volverA: 'accion' }
  expect(pantalla(s, 0)).toContain('data-lugar')
  expect(pantalla(s, 1)).not.toContain('data-lugar')
  expect(pantalla(s, 1)).toContain('Ana está moviendo el ladrón.')
})
