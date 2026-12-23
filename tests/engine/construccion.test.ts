import { describe, expect, test } from 'vitest'
import { COSTOS, legalActions } from '../../src/engine/index.ts'
import type { Action, Carta, GameState } from '../../src/engine/index.ts'
import { topologia } from '../../src/engine/tablero.ts'
import { codigo, dar, edificar, esquinas, hacer, hex, lados, rec, total, trazar, vacio } from './ayuda.ts'

const camino = (arista: number): Action => ({ tipo: 'construir-camino', arista })
const poblado = (vertice: number): Action => ({ tipo: 'construir-poblado', vertice })
const ciudad = (vertice: number): Action => ({ tipo: 'construir-ciudad', vertice })
const RICO = { madera: 5, ladrillo: 5, lana: 5, trigo: 5, mineral: 5 }
/** La arista que sale de una esquina del hexágono hacia afuera. */
const haciaAfuera = (s: GameState, ref: string, esquina: number) =>
  topologia(s.tablero.hexes).vertices[esquinas(s, ref)[esquina]!]!.aristas.find((a) => !lados(s, ref).includes(a))!

describe('Construcción', () => {
  test('Costos', () => {
    expect(COSTOS).toEqual({
      camino: { madera: 1, ladrillo: 1 },
      poblado: { madera: 1, ladrillo: 1, lana: 1, trigo: 1 },
      ciudad: { trigo: 2, mineral: 3 },
      desarrollo: { lana: 1, trigo: 1, mineral: 1 },
    })
  })

  test('CONS-1: se paga al banco, en el turno propio y con piezas en la reserva', () => {
    const s = vacio()
    const [v0, , v2] = esquinas(s, '3.3')
    edificar(s, 0, v0!)
    edificar(s, 1, v2!)
    expect(codigo(s, 0, camino(lados(s, '3.3')[0]!))).toBe('CONS-1')
    dar(s, 0, { madera: 1, ladrillo: 1 })
    dar(s, 1, RICO)
    expect(codigo(s, 1, camino(lados(s, '3.3')[2]!))).toBe('TURNO')
    const t = hacer(s, 0, camino(lados(s, '3.3')[0]!))
    expect([total(t.jugadores[0]!.mano), t.banco.madera, t.jugadores[0]!.piezas.camino]).toEqual([0, 14, 14])

    const sin = structuredClone(s)
    sin.jugadores[0]!.piezas.camino = 0
    expect(codigo(sin, 0, camino(lados(s, '3.3')[0]!))).toBe('CONS-1')
  })

  test('CONS-2: el camino toca algo propio y no atraviesa un vértice rival', () => {
    const s = vacio()
    const l = lados(s, '3.3')
    dar(s, 0, RICO)
    expect(codigo(s, 0, camino(l[0]!))).toBe('CONS-2')
    trazar(s, 0, [l[0]!])
    expect(codigo(s, 0, camino(l[0]!))).toBe('CONS-2') // ocupada
    expect(codigo(s, 0, camino(999))).toBe('CONS-2')
    expect(codigo(s, 0, camino(l[3]!))).toBe('CONS-2') // suelta
    expect(codigo(s, 0, camino(l[1]!))).toBeNull()
    const propio = structuredClone(s)
    edificar(propio, 0, esquinas(s, '3.3')[1]!)
    expect(codigo(propio, 0, camino(l[1]!))).toBeNull()
    for (const dueño of [1, null]) {
      const cortado = structuredClone(s)
      edificar(cortado, dueño, esquinas(s, '3.3')[1]!)
      expect(codigo(cortado, 0, camino(l[1]!))).toBe('CONS-2')
      expect(codigo(cortado, 0, camino(l[5]!))).toBeNull() // por la otra punta sí
    }
  })

  test('CONS-2: puede ir por la costa', () => {
    const s = vacio()
    dar(s, 0, RICO)
    edificar(s, 0, esquinas(s, '1.1')[0]!)
    expect(codigo(s, 0, camino(lados(s, '1.1')[5]!))).toBeNull()
  })

  test('CONS-3 y CONS-4: vértice libre, junto a un camino propio y a distancia', () => {
    const s = vacio()
    const v = esquinas(s, '3.3')
    dar(s, 0, RICO)
    expect(codigo(s, 0, poblado(v[2]!))).toBe('CONS-3')
    trazar(s, 1, lados(s, '3.3').slice(1, 2))
    expect(codigo(s, 0, poblado(v[2]!))).toBe('CONS-3') // el camino es ajeno
    trazar(s, 0, [lados(s, '3.3')[2]!])
    expect(codigo(s, 0, poblado(v[2]!))).toBeNull()
    for (const dueño of [0, 1, null]) {
      const cerca = structuredClone(s)
      edificar(cerca, dueño, v[1]!)
      expect(codigo(cerca, 0, poblado(v[2]!))).toBe('CONS-4')
      const ocupado = structuredClone(s)
      edificar(ocupado, dueño, v[2]!)
      expect(codigo(ocupado, 0, poblado(v[2]!))).toBe('CONS-3')
    }
    expect(codigo(s, 0, poblado(-1))).toBe('CONS-3')
  })

  test('CONS-5: la ciudad reemplaza a un poblado propio, que vuelve a la reserva', () => {
    const s = vacio()
    const v = esquinas(s, '3.3')
    edificar(s, 0, v[0]!)
    edificar(s, 1, v[2]!)
    dar(s, 0, RICO)
    expect(codigo(s, 0, ciudad(v[2]!))).toBe('CONS-5')
    expect(codigo(s, 0, ciudad(v[4]!))).toBe('CONS-5')
    const t = hacer(s, 0, ciudad(v[0]!))
    expect(t.edificios[v[0]!]).toEqual({ jugador: 0, tipo: 'ciudad' })
    expect(t.jugadores[0]!.piezas).toEqual({ camino: 15, poblado: 5, ciudad: 3 })
    expect(t.jugadores[0]!.mano).toEqual(rec({ ...RICO, trigo: 3, mineral: 2 }))
    dar(t, 0, RICO)
    expect(codigo(t, 0, ciudad(v[0]!))).toBe('CONS-5')
  })

  test('CONS-5: con los 5 poblados puestos hay que mejorar uno antes', () => {
    const s = vacio()
    for (const ref of ['1.1', '1.3', '3.1', '3.5', '5.1']) edificar(s, 0, esquinas(s, ref)[0]!)
    trazar(s, 0, [lados(s, '3.3')[2]!])
    dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 3, mineral: 3 })
    expect(codigo(s, 0, poblado(esquinas(s, '3.3')[2]!))).toBe('CONS-1')
    const t = hacer(s, 0, ciudad(esquinas(s, '1.1')[0]!))
    expect(codigo(t, 0, poblado(esquinas(s, '3.3')[2]!))).toBeNull()
  })
})

describe('Cartas de desarrollo', () => {
  const con = (carta: Carta, n = 1) => {
    const s = vacio()
    s.jugadores[0]!.desarrollo[carta] = n
    return s
  }

  test('DES-1: se compra la de arriba, cuantas se quiera, mientras queden', () => {
    let s = vacio()
    dar(s, 0, { lana: 3, trigo: 3, mineral: 3 })
    s.mazo = ['punto', 'monopolio', 'caminos']
    s = hacer(s, 0, { tipo: 'comprar-carta' })
    expect([s.mazo, s.jugadores[0]!.nuevas.caminos]).toEqual([['punto', 'monopolio'], 1])
    s = hacer(hacer(s, 0, { tipo: 'comprar-carta' }), 0, { tipo: 'comprar-carta' })
    expect(total(s.jugadores[0]!.mano)).toBe(0)
    dar(s, 0, { lana: 1, trigo: 1, mineral: 1 })
    expect(codigo(s, 0, { tipo: 'comprar-carta' })).toBe('DES-1')
    expect(codigo(vacio(), 0, { tipo: 'comprar-carta' })).toBe('CONS-1')
  })

  test('DES-2: ni la comprada en el turno ni una segunda', () => {
    let s = con('monopolio', 2)
    s.jugadores[0]!.nuevas.abundancia = 1
    expect(codigo(s, 0, { tipo: 'jugar-abundancia', recursos: ['lana', 'lana'] })).toBe('DES-2')
    expect(codigo(s, 0, { tipo: 'jugar-caballero' })).toBe('DES-2')
    s = hacer(s, 0, { tipo: 'jugar-monopolio', recurso: 'lana' })
    expect(codigo(s, 0, { tipo: 'jugar-monopolio', recurso: 'lana' })).toBe('DES-2')
    s = hacer(s, 0, { tipo: 'terminar-turno' })
    expect(s.jugadores[0]!.desarrollo).toMatchObject({ monopolio: 1, abundancia: 1 })
    expect(s.jugadores[0]!.nuevas.abundancia).toBe(0)
    expect(s.turno.cartaJugada).toBe(false)
  })

  test('DES-2 y TURNO-1: cualquiera se puede jugar antes de tirar, y sigue contando después', () => {
    const acciones: [Carta, Action][] = [
      ['monopolio', { tipo: 'jugar-monopolio', recurso: 'lana' }],
      ['abundancia', { tipo: 'jugar-abundancia', recursos: ['lana', 'trigo'] }],
      ['caballero', { tipo: 'jugar-caballero' }],
      ['caminos', { tipo: 'jugar-caminos' }],
    ]
    for (const [carta, accion] of acciones) {
      const s = con(carta)
      edificar(s, 0, esquinas(s, '3.3')[0]!)
      s.fase = { tipo: 'tirar' }
      const t = hacer(s, 0, accion)
      expect(t.turno.cartaJugada).toBe(true)
      expect(t.jugadores[0]!.desarrollo[carta]).toBe(0)
    }
  })

  test('DES-4: el caballero se puede jugar con el ladrón en cualquier lado', () => {
    const s = hacer(con('caballero'), 0, { tipo: 'jugar-caballero' })
    expect(s.jugadores[0]!.caballeros).toBe(1)
    expect(s.fase.tipo).toBe('mover-ladron')
  })

  test('DES-5: 2 caminos gratis y el segundo se apoya en el primero', () => {
    const s = con('caminos')
    const l = lados(s, '3.3')
    edificar(s, 0, esquinas(s, '3.3')[0]!)
    let t = hacer(s, 0, { tipo: 'jugar-caminos' })
    expect(codigo(t, 0, camino(l[1]!))).toBe('CONS-2')
    expect(codigo(t, 0, { tipo: 'terminar-turno' })).toBe('FASE')
    t = hacer(t, 0, camino(l[0]!))
    expect(t.fase).toEqual({ tipo: 'caminos-gratis', restantes: 1, volverA: 'accion' })
    t = hacer(t, 0, camino(l[1]!))
    expect(t.fase).toEqual({ tipo: 'accion' })
    expect(t.jugadores[0]!.piezas.camino).toBe(13)
  })

  test('DES-5 y D6: si solo entra 1, el otro se pierde', () => {
    const pieza = con('caminos')
    edificar(pieza, 0, esquinas(pieza, '3.3')[0]!)
    pieza.jugadores[0]!.piezas.camino = 1
    let t = hacer(hacer(pieza, 0, { tipo: 'jugar-caminos' }), 0, camino(lados(pieza, '3.3')[0]!))
    expect(t.fase).toEqual({ tipo: 'accion' })

    // Un único lugar libre, que termina en un vértice rival.
    const s = con('caminos')
    const v0 = esquinas(s, '3.3')[0]!
    edificar(s, 0, v0)
    edificar(s, 1, esquinas(s, '3.3')[1]!)
    trazar(s, 1, topologia(s.tablero.hexes).vertices[v0]!.aristas.filter((a) => a !== lados(s, '3.3')[0]))
    t = hacer(hacer(s, 0, { tipo: 'jugar-caminos' }), 0, camino(lados(s, '3.3')[0]!))
    expect(t.fase).toEqual({ tipo: 'accion' })
    expect(t.jugadores[0]!.piezas.camino).toBe(14)
  })

  test('DES-5 y D6: si no entra ninguno, no se puede jugar', () => {
    const s = con('caminos')
    expect(codigo(s, 0, { tipo: 'jugar-caminos' })).toBe('DES-5')
    edificar(s, 0, esquinas(s, '3.3')[0]!)
    const sin = structuredClone(s)
    sin.jugadores[0]!.piezas.camino = 0
    expect(codigo(sin, 0, { tipo: 'jugar-caminos' })).toBe('DES-5')
  })

  const abundancia = (...recursos: ('lana' | 'trigo')[]): Action => ({ tipo: 'jugar-abundancia', recursos })
  test('DES-6: 2 recursos del banco, iguales o distintos', () => {
    const s = con('abundancia')
    expect(hacer(s, 0, abundancia('lana', 'lana')).jugadores[0]!.mano).toEqual(rec({ lana: 2 }))
    expect(hacer(s, 0, abundancia('lana', 'trigo')).jugadores[0]!.mano).toEqual(rec({ lana: 1, trigo: 1 }))
    expect(codigo(s, 0, abundancia('lana'))).toBe('DES-6')
    expect(codigo(s, 0, abundancia('lana', 'lana', 'lana'))).toBe('DES-6')
    expect(legalActions(s, 0).acciones.filter((a) => a.tipo === 'jugar-abundancia')).toHaveLength(15)
  })

  test('DES-6 y D7: con el banco casi vacío se toma lo que haya; vacío, no se juega', () => {
    const s = con('abundancia')
    dar(s, 1, { madera: 19, ladrillo: 19, lana: 18, trigo: 19, mineral: 19 })
    expect(codigo(s, 0, abundancia('lana', 'lana'))).toBe('DES-6')
    expect(codigo(s, 0, abundancia('trigo'))).toBe('DES-6')
    expect(hacer(s, 0, abundancia('lana')).jugadores[0]!.mano).toEqual(rec({ lana: 1 }))
    const nada = structuredClone(s)
    dar(nada, 1, { lana: 1 })
    expect(codigo(nada, 0, { tipo: 'jugar-abundancia', recursos: [] })).toBe('DES-6')
  })

  test('DES-7: cada rival entrega todas las cartas del recurso', () => {
    const s = con('monopolio')
    dar(s, 0, { lana: 1 })
    dar(s, 1, { lana: 3, trigo: 2 })
    dar(s, 3, { lana: 4 })
    const t = hacer(s, 0, { tipo: 'jugar-monopolio', recurso: 'lana' })
    expect(t.jugadores.map((j) => j.mano)).toEqual([rec({ lana: 8 }), rec({ trigo: 2 }), rec(), rec()])
  })
})

describe('Premios', () => {
  /** Construye el último camino con una acción, para que se vuelva a medir. */
  const cerrar = (s: GameState, aristas: readonly number[], j = 0) => {
    const ultimo = aristas.at(-1)!
    trazar(s, j, aristas.slice(0, -1))
    s.turno.activo = j
    dar(s, j, { madera: 1, ladrillo: 1 })
    return hacer(s, j, camino(ultimo))
  }

  test('RUTA-1: un ciclo cuenta completo y los vértices se pueden repetir', () => {
    const s = vacio()
    const ciclo = cerrar(s, lados(s, '3.3'))
    expect(ciclo.jugadores[0]!.ruta).toBe(6)
    const ocho = vacio()
    // Dos hexágonos vecinos comparten un lado: 11 caminos, y se recorren todos.
    const l = [...new Set([...lados(ocho, '3.3'), ...lados(ocho, '3.4')])]
    expect(l).toHaveLength(11)
    expect(cerrar(ocho, l).jugadores[0]!.ruta).toBe(11)
  })

  test('RUTA-1: las bifurcaciones no se suman', () => {
    const s = vacio()
    const l = lados(s, '3.3')
    const t = cerrar(s, [haciaAfuera(s, '3.3', 2), l[0]!, l[1]!, l[2]!, l[3]!])
    expect(t.jugadores[0]!.ruta).toBe(4)
    expect(t.premios.ruta).toBeNull()
  })

  test('RUTA-2: corta un edificio rival o del color ausente, no uno propio', () => {
    for (const [dueño, largo] of [[0, 5], [1, 3], [null, 3]] as const) {
      const s = vacio()
      edificar(s, dueño, esquinas(s, '3.3')[3]!)
      expect(cerrar(s, lados(s, '3.3').slice(0, 5)).jugadores[0]!.ruta).toBe(largo)
    }
  })

  const DE_CINCO = (s: GameState, ref: string) => lados(s, ref).slice(0, 5)
  test('RUTA-3: con 5 se recibe; igualar no alcanza y superar sí', () => {
    let s = cerrar(vacio(), DE_CINCO(vacio(), '3.3'))
    expect(s.premios.ruta).toBe(0)
    expect(s.eventos).toContainEqual({ tipo: 'premio', premio: 'ruta', jugador: 0 })
    s = cerrar(s, DE_CINCO(s, '1.1'), 1)
    expect([s.jugadores[1]!.ruta, s.premios.ruta]).toEqual([5, 0])
    s = cerrar(s, [lados(s, '1.1')[5]!], 1)
    expect([s.jugadores[1]!.ruta, s.premios.ruta]).toEqual([6, 1])
  })

  /** El asiento 0 tiene el premio con 6 caminos en línea; el 3 se la corta con un poblado en la esquina dada. */
  const cortar = (rivales: Record<number, string>, esquina: number) => {
    let s = vacio()
    s = cerrar(s, [...DE_CINCO(s, '3.3'), haciaAfuera(s, '3.3', 5)])
    expect([s.jugadores[0]!.ruta, s.premios.ruta]).toEqual([6, 0])
    for (const [j, ref] of Object.entries(rivales)) trazar(s, Number(j), DE_CINCO(s, ref))
    const v = esquinas(s, '3.3')[esquina]!
    trazar(s, 3, [haciaAfuera(s, '3.3', esquina)])
    s.turno.activo = 3
    dar(s, 3, { madera: 1, ladrillo: 1, lana: 1, trigo: 1 })
    return hacer(s, 3, poblado(v))
  }
  test('RUTA-4: cortado, si sigue primero o empatado con 5 o más, lo conserva', () => {
    const s = cortar({ 1: '1.1' }, 1) // le quedan 5, igual que el rival
    expect([s.jugadores[0]!.ruta, s.premios.ruta]).toEqual([5, 0])
  })
  test('RUTA-4: cortado, pasa al único que tenga la más larga', () => {
    const s = cortar({ 1: '1.1' }, 3)
    expect([s.jugadores[0]!.ruta, s.premios.ruta]).toEqual([3, 1])
  })
  test('RUTA-4: cortado, si empatan otros o nadie llega a 5, no lo tiene nadie', () => {
    expect(cortar({}, 3).premios.ruta).toBeNull()
    let s = cortar({ 1: '1.1', 2: '5.3' }, 3)
    expect(s.premios.ruta).toBeNull()
    s = cerrar(s, [lados(s, '5.3')[5]!], 2)
    expect(s.premios.ruta).toBe(2)
  })

  test('EJER-1: el primero con 3; igualar no alcanza y superar sí', () => {
    const jugar = (previo: GameState, j: number) => {
      const s = structuredClone(previo)
      s.turno = { ...s.turno, activo: j, cartaJugada: false }
      s.jugadores[j]!.desarrollo.caballero++
      const t = hacer(s, j, { tipo: 'jugar-caballero' })
      return hacer(t, j, { tipo: 'mover-ladron', hex: t.ladron === hex(t, '3.3') ? 0 : hex(t, '3.3'), victima: null })
    }
    let s = vacio()
    s.jugadores[1]!.desarrollo.caballero = 5 // sin jugar no cuentan
    s = jugar(jugar(s, 0), 0)
    expect(s.premios.ejercito).toBeNull()
    s = jugar(s, 0)
    expect(s.premios.ejercito).toBe(0)
    s = jugar(jugar(jugar(s, 1), 1), 1)
    expect(s.premios.ejercito).toBe(0)
    s = jugar(s, 1)
    expect(s.premios.ejercito).toBe(1)
  })
})
