import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { legalActions, viewFor } from '../../src/engine/index.ts'
import { Final } from '../../src/ui/screens/Final.tsx'
import { desglose } from '../../src/ui/cuentas.ts'
import { hacer, vacio } from '../engine/ayuda.ts'

test('VIC-2: el final pone primero al ganador, aunque otro tenga más puntos fuera de su turno', () => {
  const s = vacio()
  s.turno = { numero: 9, de: 2, activo: 2, cartaJugada: false }
  // Ana llega a 11 con la ruta más larga; Dani, a 10.
  s.jugadores[0]!.piezas = { camino: 9, poblado: 4, ciudad: 0 }
  s.premios.ruta = 0
  s.jugadores[3]!.piezas = { camino: 15, poblado: 3, ciudad: 0 }
  const fin = hacer(s, 2, { tipo: 'terminar-turno' })
  expect(fin.fase).toEqual({ tipo: 'fin', ganador: 3 })

  const nombres = ['Ana', 'Beto', 'Caro', 'Dani']
  const mesa = { vista: viewFor(fin, 3), pistas: legalActions(fin, 3), nombres, registro: [], tapada: false } as const
  const lista = renderToStaticMarkup(<Final mesa={mesa} ganador={3} />).split('<ol')[1]!
  expect([...lista.matchAll(/>(\w+)<\/span><b>(\d+) puntos/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual([
    'Dani 10', 'Ana 11', 'Beto 0', 'Caro 0',
  ])
})

test('VIC-1: el desglose suma los puntos, y las cartas de punto solo se ven en quien ganó', () => {
  const s = vacio()
  s.turno = { numero: 9, de: 2, activo: 2, cartaJugada: false }
  s.jugadores[3]!.piezas = { camino: 15, poblado: 3, ciudad: 2 } // 2 + 4
  s.premios = { ruta: 3, ejercito: 0 }
  s.jugadores[3]!.desarrollo.punto = 2
  s.jugadores[0]!.desarrollo.punto = 1
  const fin = viewFor(hacer(s, 2, { tipo: 'terminar-turno' }), 1)
  expect(fin.fase).toEqual({ tipo: 'fin', ganador: 3 })
  expect(desglose(fin, 3)).toEqual({ poblados: 2, ciudades: 4, ruta: 2, ejercito: 0, cartas: 2 })
  expect(desglose(fin, 0)).toEqual({ poblados: 0, ciudades: 0, ruta: 0, ejercito: 2, cartas: 0 })
})
