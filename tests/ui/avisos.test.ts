import { expect, test } from 'vitest'
import { legalActions, viewFor } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import type { Mesa } from '../../src/store/mesa.ts'
import { llamadoDe, sonidosDe } from '../../src/ui/avisos.ts'
import { dar, enAccion, hacer, rec } from '../engine/ayuda.ts'

const mesa = (s: GameState, id: number, cortada: string | null = null): Mesa => ({
  nombres: ['Ana', 'Beto', 'Caro', 'Dani'],
  vista: viewFor(s, id),
  pistas: legalActions(s, id),
  registro: [],
  tapada: false,
  enLinea: { soyAnfitrion: id === 0, ausentes: [], esperando: false, cortada, chat: [] },
})

test('se llama solo a quien tiene algo que hacer', () => {
  const s = enAccion()
  expect(llamadoDe(mesa(s, 0))).toBe('Te toca')
  expect(llamadoDe(mesa(s, 1))).toBeNull()
  expect(llamadoDe(mesa(s, 0, 'Se cortó'))).toBeNull()
  expect(llamadoDe({ ...mesa(s, 0), enLinea: undefined } as unknown as Mesa)).toBeNull()
  dar(s, 0, { madera: 1 })
  dar(s, 1, { lana: 1 })
  const t = hacer(s, 0, { tipo: 'ofrecer', doy: rec({ madera: 1 }), pido: rec({ lana: 1 }) })
  expect(llamadoDe(mesa(t, 1))).toBe('Te ofrecen un cambio')
  const no = hacer(t, 1, { tipo: 'responder-oferta', oferta: t.ofertas[0]!.id, acepta: false })
  expect(llamadoDe(mesa(no, 1))).toBeNull()
  s.fase = { tipo: 'descartar', pendientes: { 1: 4 } }
  expect(llamadoDe(mesa(s, 1))).toBe('Tenés que descartar')
  expect(llamadoDe(mesa(s, 0))).toBeNull()
})

test('el cobro suena solo para quien cobra, y el 7 suena distinto', () => {
  const eventos = [
    { tipo: 'tirada', jugador: 0, dados: [2, 3] },
    { tipo: 'produccion', cobros: [rec({ lana: 1 }), rec()], faltantes: [] },
  ] as const
  expect(sonidosDe(eventos as never, 0)).toEqual(['dados', 'cobro'])
  expect(sonidosDe(eventos as never, 1)).toEqual(['dados'])
  expect(sonidosDe([{ tipo: 'tirada', jugador: 0, dados: [3, 4] }], 1)).toEqual(['dados', 'ladron'])
})
