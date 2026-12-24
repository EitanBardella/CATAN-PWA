import { describe, expect, test } from 'vitest'
import { createGame, legalActions, PRODUCE } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import { crearAzar } from '../../src/engine/azar.ts'
import { topologia } from '../../src/engine/tablero.ts'
import { cargarDados, codigo, dar, edificar, enAccion, esquinas, hacer, hex, rec, sortear, total, vacio, vert } from './ayuda.ts'

const porTirar = (s: GameState, suma: number) => {
  s.fase = { tipo: 'tirar' }
  cargarDados(s, suma)
  return s
}
const primera = (s: GameState, tipo: string) => {
  const a = legalActions(s, s.turno.activo).acciones.find((x) => x.tipo === tipo)
  if (!a) throw new Error(`Sin ${tipo}`)
  return a
}

describe('Preparación', () => {
  const nueva = (jugadores: number, escenario: 'inicial' | 'variable') => createGame({ jugadores, escenario }, 'sorteo')
  /** Cada par es quién tira y cuánto saca. */
  const tirar = (s: GameState, ...pares: [number, number][]) =>
    pares.reduce((x, [j, suma]) => {
      cargarDados(x, suma)
      return hacer(x, j, { tipo: 'tirar-inicial' })
    }, s)
  const sumas = (s: GameState) => s.tiradaInicial.map((t) => t.map(([a, b]) => a + b))

  test('PREP-1: cada uno tira una vez, en cualquier orden, y empieza la tirada más alta', () => {
    let s = nueva(4, 'variable')
    expect(s.fase).toEqual({ tipo: 'sorteo', pendientes: [0, 1, 2, 3] })
    expect(sumas(s)).toEqual([[], [], [], []])
    for (const j of [0, 1, 2, 3]) expect(legalActions(s, j).acciones).toEqual([{ tipo: 'tirar-inicial' }])
    s = tirar(s, [2, 5])
    expect(sumas(s)).toEqual([[], [], [5], []])
    expect(codigo(s, 2, { tipo: 'tirar-inicial' })).toBe('PREP-1')
    expect(legalActions(s, 2).acciones).toEqual([])
    expect(codigo(s, 0, { tipo: 'construir-poblado', vertice: 0 })).toBe('FASE')
    s = tirar(s, [3, 11], [0, 5], [1, 8])
    // Los dos 5 empatan, pero no por el primer lugar: no hace falta que tiren de nuevo.
    expect(sumas(s)).toEqual([[5], [8], [5], [11]])
    expect(s.fase).toEqual({ tipo: 'poblado-inicial', paso: 0 })
    expect(s.turno).toMatchObject({ numero: 0, de: 3, activo: 3 })
    expect(s.eventos.at(-1)).toEqual({ tipo: 'empieza', jugador: 3 })
  })

  test('PREP-1: si empatan los más altos, vuelven a tirar solo ellos, todas las veces que haga falta', () => {
    let s = tirar(nueva(4, 'inicial'), [0, 9], [1, 4], [2, 9], [3, 9])
    expect(s.fase).toEqual({ tipo: 'sorteo', pendientes: [0, 2, 3] })
    expect(codigo(s, 1, { tipo: 'tirar-inicial' })).toBe('PREP-1')
    s = tirar(s, [0, 6], [2, 3], [3, 6])
    expect(s.fase).toEqual({ tipo: 'sorteo', pendientes: [0, 3] })
    s = tirar(s, [3, 2], [0, 12])
    expect(sumas(s)).toEqual([[9, 6, 12], [4], [9, 3], [9, 6, 2]])
    // Con el tablero inicial se juega directamente.
    expect(s.fase).toEqual({ tipo: 'tirar' })
    expect(s.turno).toMatchObject({ numero: 1, de: 0, activo: 0 })
    // No son tiradas de producción: no van a las estadísticas.
    expect(s.estadisticas.tiradas.every((n) => n === 0)).toBe(true)
  })

  test.each([3, 4, 5, 6])('PREP-2 y PREP-6: serpiente con %i jugadores y arranca el inicial', (n) => {
    let s = sortear(createGame({ jugadores: n, escenario: 'variable' }, 'serpiente'))
    const orden: number[] = []
    while (s.turno.numero === 0) {
      orden.push(s.turno.activo)
      s = hacer(s, s.turno.activo, primera(s, 'construir-poblado'))
      s = hacer(s, s.turno.activo, primera(s, 'construir-camino'))
    }
    const ida = Array.from({ length: n }, (_, i) => (s.turno.de + i) % n)
    expect(orden).toEqual([...ida, ...ida.toReversed()])
    expect(s.turno).toMatchObject({ numero: 1, activo: orden[0], de: orden[0] })
    expect(s.fase).toEqual({ tipo: 'tirar' })
  })

  test('PREP-3: distancia, y el camino toca al poblado recién puesto', () => {
    let s = sortear(createGame({ jugadores: 3, escenario: 'variable' }, 'a'))
    const t = topologia(s.tablero.hexes)
    const [v0, v1, v2, , v4] = esquinas(s, '3.3')
    const j = s.turno.activo
    expect(codigo(s, j, { tipo: 'construir-camino', arista: 0 })).toBe('FASE')
    s = hacer(s, j, { tipo: 'construir-poblado', vertice: v0! })
    expect(codigo(s, j, { tipo: 'construir-camino', arista: t.vertices[v2!]!.aristas[0]! })).toBe('PREP-3')
    expect(legalActions(s, j).acciones).toHaveLength(3)
    s = hacer(s, j, { tipo: 'construir-camino', arista: t.vertices[v0!]!.aristas[0]! })
    expect(codigo(s, s.turno.activo, { tipo: 'construir-poblado', vertice: v1! })).toBe('CONS-4')
    expect(codigo(s, s.turno.activo, { tipo: 'construir-poblado', vertice: v0! })).toBe('CONS-3')
    // Sin conexión con nada propio.
    expect(codigo(s, s.turno.activo, { tipo: 'construir-poblado', vertice: v4! })).toBeNull()
  })

  test('PREP-3: en la segunda vuelta el camino no puede salir del primer poblado', () => {
    let s = sortear(createGame({ jugadores: 3, escenario: 'variable' }, 'a'))
    const primero = primera(s, 'construir-poblado')
    const j = s.turno.activo
    while (!(s.fase.tipo === 'camino-inicial' && s.fase.paso === 5)) {
      s = hacer(s, s.turno.activo, primera(s, s.fase.tipo === 'poblado-inicial' ? 'construir-poblado' : 'construir-camino'))
    }
    if (primero.tipo !== 'construir-poblado') throw new Error('tipo')
    const libre = topologia(s.tablero.hexes).vertices[primero.vertice]!.aristas.find((a) => s.caminos[a] === undefined)
    expect(s.turno.activo).toBe(j)
    expect(codigo(s, j, { tipo: 'construir-camino', arista: libre! })).toBe('PREP-3')
  })

  test('PREP-4: solo el segundo poblado entrega 1 por hexágono vecino que produzca', () => {
    let s = sortear(createGame({ jugadores: 4, escenario: 'variable' }, 'b'))
    while (s.turno.numero === 0) {
      const { activo, numero } = s.turno
      const paso = s.fase.tipo === 'poblado-inicial' ? s.fase.paso : null
      const a = primera(s, paso === null ? 'construir-camino' : 'construir-poblado')
      s = hacer(s, activo, a)
      if (a.tipo !== 'construir-poblado' || paso === null) continue
      const debido = rec()
      if (paso >= 4) {
        for (const h of topologia(s.tablero.hexes).vertices[a.vertice]!.hexes) {
          const r = PRODUCE[s.tablero.hexes[h]!.terreno]
          if (r) debido[r]++
        }
      }
      expect(numero).toBe(0)
      expect(s.jugadores[activo]!.mano).toEqual(debido)
    }
  })
})

describe('Turno', () => {
  test('TURNO-1 y TURNO-3: antes de tirar no se construye, comercia ni termina', () => {
    const s = porTirar(enAccion(), 4)
    dar(s, 0, { madera: 4, ladrillo: 1, lana: 1, trigo: 1, mineral: 1 })
    expect(codigo(s, 0, { tipo: 'terminar-turno' })).toBe('FASE')
    expect(codigo(s, 0, { tipo: 'comprar-carta' })).toBe('FASE')
    expect(codigo(s, 0, { tipo: 'comerciar-banco', doy: 'madera', pido: 'trigo' })).toBe('FASE')
    expect(codigo(s, 0, { tipo: 'ofrecer', doy: rec({ madera: 1 }), pido: rec({ trigo: 1 }) })).toBe('FASE')
    expect(codigo(s, 1, { tipo: 'tirar' })).toBe('TURNO')
    const t = hacer(s, 0, { tipo: 'tirar' })
    expect(t.fase).toEqual({ tipo: 'accion' })
    expect(codigo(t, 0, { tipo: 'tirar' })).toBe('FASE')
  })

  test('TURNO-2: un puerto recién ocupado sirve en el mismo turno', () => {
    const s = vacio()
    const v = esquinas(s, '1.1')[0]! // puerto 3:1 en 1.1 NO
    s.caminos[topologia(s.tablero.hexes).vertices[v]!.aristas[0]!] = 0
    dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 1, mineral: 3 })
    expect(codigo(s, 0, { tipo: 'comerciar-banco', doy: 'mineral', pido: 'lana' })).toBe('COM-6')
    const t = hacer(hacer(s, 0, { tipo: 'construir-poblado', vertice: v }), 0, {
      tipo: 'comerciar-banco', doy: 'mineral', pido: 'lana',
    })
    expect(t.jugadores[0]!.mano).toEqual(rec({ lana: 1 }))
  })

  test('El turno pasa al asiento siguiente y da la vuelta', () => {
    let s = enAccion(3)
    for (const j of [1, 2, 0]) {
      s = hacer(s, s.turno.activo, { tipo: 'terminar-turno' })
      expect([s.turno.activo, s.turno.de, s.fase.tipo]).toEqual([j, j, 'tirar'])
      s = { ...s, fase: { tipo: 'accion' } }
    }
    expect(s.turno.numero).toBe(4)
  })

  test('Un jugador inexistente o una acción desconocida se rechazan sin romper', () => {
    const s = enAccion()
    expect(codigo(s, 9, { tipo: 'terminar-turno' })).toBe('TURNO')
    expect(codigo(s, -1, { tipo: 'ofrecer', doy: rec({ lana: 1 }), pido: rec({ trigo: 1 }) })).toBe('TURNO')
    for (const tipo of ['constructor', 'volar']) {
      expect(codigo(s, 0, JSON.parse(`{"tipo":"${tipo}"}`))).toBe('FASE')
    }
  })
})

describe('Producción', () => {
  test('PROD-1: 1 por poblado y 2 por ciudad', () => {
    const s = porTirar(vacio(), 5) // campo 3.2 y pastura 3.5
    edificar(s, 0, vert(s, '3.2 3.3 4.2'))
    edificar(s, 1, vert(s, '2.1 2.2 3.2'), 'ciudad')
    edificar(s, 1, vert(s, '3.4 3.5 4.4'))
    const t = hacer(s, 0, { tipo: 'tirar' })
    expect(t.jugadores.map((j) => j.mano)).toEqual([rec({ trigo: 1 }), rec({ trigo: 2, lana: 1 }), rec(), rec()])
    expect(t.banco).toEqual(rec({ madera: 19, ladrillo: 19, lana: 18, trigo: 16, mineral: 19 }))
  })

  test('PROD-1: un jugador con dos poblados en el mismo hexágono cobra por los dos', () => {
    const s = porTirar(vacio(), 12)
    edificar(s, 2, esquinas(s, '3.3')[0]!)
    edificar(s, 2, esquinas(s, '3.3')[2]!, 'ciudad')
    expect(hacer(s, 0, { tipo: 'tirar' }).jugadores[2]!.mano).toEqual(rec({ ladrillo: 3 }))
  })

  test('PROD-2: el hexágono con el ladrón no produce', () => {
    const s = porTirar(vacio(), 5)
    edificar(s, 0, vert(s, '3.2 3.3 4.2'))
    s.ladron = hex(s, '3.2')
    expect(total(hacer(s, 0, { tipo: 'tirar' }).jugadores[0]!.mano)).toBe(0)
  })

  const escaso = (banco: number) => {
    const s = porTirar(vacio(), 5)
    edificar(s, 0, vert(s, '3.2 3.3 4.2'))
    edificar(s, 1, vert(s, '2.1 2.2 3.2'), 'ciudad')
    edificar(s, 1, vert(s, '3.4 3.5 4.4'))
    dar(s, 3, { trigo: 19 - banco })
    return s
  }
  test('PROD-3: si no alcanza para todos no cobra nadie, y lo demás se entrega', () => {
    const t = hacer(escaso(2), 0, { tipo: 'tirar' })
    expect(t.jugadores.slice(0, 3).map((j) => j.mano)).toEqual([rec(), rec({ lana: 1 }), rec()])
    expect(t.banco.trigo).toBe(2)
    expect(t.eventos).toContainEqual(expect.objectContaining({ tipo: 'produccion', faltantes: ['trigo'] }))
  })
  test('PROD-3: si alcanza justo, cobran todos', () => {
    const t = hacer(escaso(3), 0, { tipo: 'tirar' })
    expect([t.jugadores[0]!.mano.trigo, t.jugadores[1]!.mano.trigo, t.banco.trigo]).toEqual([1, 2, 0])
  })
  test('PROD-4: si cobra uno solo, se lleva lo que quede', () => {
    const s = porTirar(vacio(), 5)
    edificar(s, 1, vert(s, '2.1 2.2 3.2'), 'ciudad')
    dar(s, 3, { trigo: 18 })
    const t = hacer(s, 0, { tipo: 'tirar' })
    expect([t.jugadores[1]!.mano.trigo, t.banco.trigo]).toEqual([1, 0])
  })

  test('D5: el color ausente no cobra ni cuenta para PROD-4', () => {
    const s = porTirar(vacio(), 5)
    edificar(s, null, vert(s, '3.2 3.3 4.2'))
    edificar(s, 1, vert(s, '2.1 2.2 3.2'), 'ciudad')
    dar(s, 3, { trigo: 18 })
    expect(hacer(s, 0, { tipo: 'tirar' }).jugadores[1]!.mano.trigo).toBe(1)
  })
})

describe('El 7 y el ladrón', () => {
  test('LAD-1: con 7 no produce nadie y se pasa a mover el ladrón', () => {
    const t = hacer(porTirar(enAccion(), 7), 0, { tipo: 'tirar' })
    expect(t.jugadores.every((j) => total(j.mano) === 0)).toBe(true)
    expect(t.fase).toEqual({ tipo: 'mover-ladron', volverA: 'accion' })
  })

  test('LAD-2 y LAD-3: descarta la mitad hacia abajo quien tiene más de 7, en cualquier orden', () => {
    const s = porTirar(enAccion(), 7)
    dar(s, 0, { madera: 9 })
    dar(s, 1, { lana: 7 })
    dar(s, 2, { trigo: 10, lana: 8 })
    s.jugadores[1]!.desarrollo.caballero = 3 // no cuentan
    let t = hacer(s, 0, { tipo: 'tirar' })
    expect(t.fase).toEqual({ tipo: 'descartar', pendientes: { 0: 4, 2: 9 } })
    expect(legalActions(t, 2)).toMatchObject({ descartar: 9, acciones: [] })
    expect(codigo(t, 0, { tipo: 'mover-ladron', hex: 5, victima: null })).toBe('FASE')
    expect(codigo(t, 1, { tipo: 'descartar', cartas: rec({ lana: 3 }) })).toBe('LAD-2')
    expect(codigo(t, 0, { tipo: 'descartar', cartas: rec({ madera: 3 }) })).toBe('LAD-2')
    expect(codigo(t, 0, { tipo: 'descartar', cartas: rec({ lana: 4 }) })).toBe('LAD-2')
    expect(codigo(t, 0, { tipo: 'descartar', cartas: rec({ madera: 5, lana: -1 }) })).toBe('LAD-2')
    expect(codigo(t, 0, { tipo: 'ofrecer', doy: rec({ madera: 1 }), pido: rec({ lana: 1 }) })).toBe('FASE')
    t = hacer(t, 2, { tipo: 'descartar', cartas: rec({ trigo: 9 }) })
    // Sigue con 9 cartas, pero no descarta de nuevo.
    expect(codigo(t, 2, { tipo: 'descartar', cartas: rec({ lana: 4 }) })).toBe('LAD-2')
    t = hacer(t, 0, { tipo: 'descartar', cartas: rec({ madera: 4 }) })
    expect(t.fase).toEqual({ tipo: 'mover-ladron', volverA: 'accion' })
    expect(t.jugadores.map((j) => total(j.mano))).toEqual([5, 7, 9, 0])
    expect(t.banco.trigo).toBe(18)
  })

  const conLadron = () => {
    const s = vacio()
    s.fase = { tipo: 'mover-ladron', volverA: 'accion' }
    return s
  }
  test('LAD-4: tiene que cambiar de hexágono y puede ir al desierto', () => {
    const s = conLadron()
    s.ladron = hex(s, '3.3')
    expect(codigo(s, 0, { tipo: 'mover-ladron', hex: s.ladron, victima: null })).toBe('LAD-4')
    expect(codigo(s, 0, { tipo: 'mover-ladron', hex: 99, victima: null })).toBe('LAD-4')
    const t = hacer(s, 0, { tipo: 'mover-ladron', hex: hex(s, '1.1'), victima: null })
    expect([t.ladron, t.fase.tipo]).toEqual([hex(s, '1.1'), 'accion'])
  })

  test('LAD-5: robar es obligatorio, a un rival del hexágono nuevo', () => {
    const s = conLadron()
    const h = hex(s, '3.3')
    edificar(s, 0, esquinas(s, '3.3')[0]!)
    edificar(s, 1, esquinas(s, '3.3')[2]!)
    edificar(s, 2, esquinas(s, '3.3')[4]!, 'ciudad')
    dar(s, 1, { lana: 1 })
    dar(s, 3, { trigo: 1 })
    const mover = (victima: number | null) => ({ tipo: 'mover-ladron', hex: h, victima }) as const
    for (const v of [null, 0, 3]) expect(codigo(s, 0, mover(v))).toBe('LAD-5')
    const t = hacer(s, 0, mover(1))
    expect([t.jugadores[0]!.mano, t.jugadores[1]!.mano]).toEqual([rec({ lana: 1 }), rec()])
    // LAD-6: sin cartas también se la puede elegir.
    expect(hacer(s, 0, mover(2)).jugadores[0]!.mano).toEqual(rec())
  })

  test('LAD-5: la carta robada es al azar', () => {
    const vistas = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = conLadron()
      s.azar = crearAzar(`robo-${i}`)
      edificar(s, 1, esquinas(s, '3.3')[2]!)
      dar(s, 1, { lana: 1, trigo: 1, mineral: 1 })
      const t = hacer(s, 0, { tipo: 'mover-ladron', hex: hex(s, '3.3'), victima: 1 })
      expect(total(t.jugadores[1]!.mano)).toBe(2)
      vistas.add(JSON.stringify(t.jugadores[0]!.mano))
    }
    expect(vistas.size).toBe(3)
  })

  test('D5: al color ausente no se le roba', () => {
    const s = conLadron()
    edificar(s, null, esquinas(s, '3.3')[0]!)
    expect(codigo(s, 0, { tipo: 'mover-ladron', hex: hex(s, '3.3'), victima: null })).toBeNull()
  })

  test('LAD-7: el caballero mueve el ladrón sin descartes y vuelve a la fase anterior', () => {
    for (const fase of ['tirar', 'accion'] as const) {
      const s = vacio()
      s.fase = { tipo: fase }
      s.jugadores[0]!.desarrollo.caballero = 1
      dar(s, 2, { lana: 12 })
      let t = hacer(s, 0, { tipo: 'jugar-caballero' })
      expect(t.fase).toEqual({ tipo: 'mover-ladron', volverA: fase })
      expect(codigo(t, 0, { tipo: 'mover-ladron', hex: s.ladron, victima: null })).toBe('LAD-4')
      t = hacer(t, 0, { tipo: 'mover-ladron', hex: hex(s, '3.3'), victima: null })
      expect(t.fase).toEqual({ tipo: fase })
      expect(total(t.jugadores[2]!.mano)).toBe(12)
    }
  })

  test('LAD-8: el ladrón no impide construir ni usar el puerto', () => {
    const s = vacio()
    const v = esquinas(s, '1.1')[0]!
    s.ladron = hex(s, '1.1')
    s.caminos[topologia(s.tablero.hexes).vertices[v]!.aristas[0]!] = 0
    dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 1, mineral: 3 })
    const t = hacer(s, 0, { tipo: 'construir-poblado', vertice: v })
    expect(codigo(t, 0, { tipo: 'comerciar-banco', doy: 'mineral', pido: 'lana' })).toBeNull()
  })
})

test('Los dados se borran al pasar a quien tiene que tirar, y siguen a la vista en la segunda parte', () => {
  const cuatro = enAccion()
  cuatro.dados = [2, 3]
  const t = hacer(cuatro, 0, { tipo: 'terminar-turno' })
  expect([t.turno.activo, t.dados]).toEqual([1, null])

  const seis = enAccion(6)
  seis.dados = [2, 3]
  const segunda = hacer(seis, 0, { tipo: 'terminar-turno' })
  expect(segunda.dados).toEqual([2, 3])
  expect(hacer(segunda, 3, { tipo: 'terminar-turno' }).dados).toBeNull()
})
