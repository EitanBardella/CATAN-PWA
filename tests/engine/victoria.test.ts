import { describe, expect, test } from 'vitest'
import { apply, createGame, legalActions, PUNTOS_ELEGIBLES, viewFor } from '../../src/engine/index.ts'
import type { Action, GameState } from '../../src/engine/index.ts'
import { cargarDados, codigo, dar, edificar, enAccion, esquinas, hacer, hex, lados, rec, trazar, vacio } from './ayuda.ts'

/** Le deja `puntos` al asiento: ciudades primero, y el resto en cartas de punto. */
const conPuntos = (s: GameState, j: number, puntos: number, cartas = 0) => {
  const lugares = ['1.1', '1.3', '3.1', '3.5'].map((ref) => esquinas(s, ref)[0]!)
  let faltan = puntos - cartas
  for (const v of lugares) {
    if (faltan < 2) break
    edificar(s, j, v, 'ciudad')
    faltan -= 2
  }
  for (const ref of ['5.1', '5.3']) if (faltan-- > 0) edificar(s, j, esquinas(s, ref)[3]!)
  s.jugadores[j]!.desarrollo.punto = cartas
  return s
}
const FIN: Action = { tipo: 'terminar-turno' }

describe('Victoria', () => {
  test('VIC-1 y VIC-3: con 10 en su turno gana en el acto y no se juega más', () => {
    const s = conPuntos(vacio(), 0, 9)
    trazar(s, 0, [lados(s, '3.3')[0]!])
    dar(s, 0, { madera: 1, ladrillo: 1, lana: 1, trigo: 1 })
    const t = hacer(s, 0, { tipo: 'construir-poblado', vertice: esquinas(s, '3.3')[0]! })
    expect(t.fase).toEqual({ tipo: 'fin', ganador: 0 })
    expect(t.eventos.at(-1)).toEqual({ tipo: 'victoria', jugador: 0, puntos: 10, cartasDePunto: 0 })
    expect(codigo(t, 0, FIN)).toBe('FASE')
    for (const j of [0, 1, 2, 3]) expect(legalActions(t, j)).toEqual({ acciones: [], descartar: 0, ofrecer: false })
  })

  test('DES-8: la carta de punto comprada en el turno cuenta enseguida y se revela', () => {
    const s = conPuntos(vacio(), 0, 9, 2)
    s.mazo.push('punto')
    dar(s, 0, { lana: 1, trigo: 1, mineral: 1 })
    s.turno.cartaJugada = true
    const t = hacer(s, 0, { tipo: 'comprar-carta' })
    expect(t.fase).toEqual({ tipo: 'fin', ganador: 0 })
    expect(t.eventos.at(-1)).toEqual({ tipo: 'victoria', jugador: 0, puntos: 10, cartasDePunto: 3 })
    expect(viewFor(t, 1).jugadores[0]!.puntos).toBe(10)
  })

  test('VIC-1: los premios suman 2', () => {
    const s = conPuntos(vacio(), 0, 8)
    s.jugadores[0]!.caballeros = 2
    s.jugadores[0]!.desarrollo.caballero = 1
    expect(hacer(s, 0, { tipo: 'jugar-caballero' }).fase).toEqual({ tipo: 'fin', ganador: 0 })
  })

  test('VIC-2: con 10 fuera de su turno no gana; al empezar el suyo, sin tirar', () => {
    const s = conPuntos(vacio(), 1, 10)
    dar(s, 0, { madera: 4 })
    const t = hacer(s, 0, { tipo: 'comerciar-banco', doy: 'madera', pido: 'lana' })
    expect(t.fase.tipo).toBe('accion')
    expect(hacer(t, 0, FIN).fase).toEqual({ tipo: 'fin', ganador: 1 })
  })

  test('VIC-4: los puntos para ganar se eligen al crear la partida; si no, son 10', () => {
    const config = { jugadores: 4, escenario: 'inicial' } as const
    expect(createGame(config, 'x').puntosParaGanar).toBe(10)
    for (const puntosParaGanar of PUNTOS_ELEGIBLES) {
      const s = createGame({ ...config, puntosParaGanar }, 'x')
      expect(viewFor(s, 0).puntosParaGanar).toBe(puntosParaGanar)
    }
    for (const puntosParaGanar of [0, 2, 7.5, 12, Number.NaN]) expect(() => createGame({ ...config, puntosParaGanar }, 'x')).toThrow()
  })

  test('VIC-4: se gana al llegar a los puntos elegidos, y no antes', () => {
    const comprar = (puntosParaGanar: number) => {
      const s = conPuntos({ ...vacio(), puntosParaGanar }, 0, 5)
      s.mazo.push('punto')
      dar(s, 0, { lana: 1, trigo: 1, mineral: 1 })
      return hacer(s, 0, { tipo: 'comprar-carta' }).fase
    }
    expect(comprar(6)).toEqual({ tipo: 'fin', ganador: 0 })
    expect(comprar(8)).toEqual({ tipo: 'accion' })
  })
})

describe('5 y 6 jugadores', () => {
  test.each([5, 6])('PAR-1, PAR-2 y PAR-4: con %i, el jugador 2 es el tercero a la izquierda', (n) => {
    let s = enAccion(n)
    for (let de = 0; de < n; de++) {
      expect([s.turno.de, s.turno.activo]).toEqual([de, de])
      s = hacer({ ...s, fase: { tipo: 'accion' } }, de, FIN)
      const dos = (de + 3) % n
      expect([s.turno.de, s.turno.activo, s.fase.tipo]).toEqual([de, dos, 'accion-emparejada'])
      expect(codigo(s, de, FIN)).toBe('TURNO')
      expect(codigo(s, dos, { tipo: 'tirar' })).toBe('FASE')
      s = hacer(s, dos, FIN)
      expect(s.fase.tipo).toBe('tirar')
    }
    expect(s.turno.de).toBe(0)
  })

  test.each([3, 4])('Con %i no hay turno emparejado', (n) => {
    expect(hacer(enAccion(n), 0, FIN).fase.tipo).toBe('tirar')
  })

  const parteDos = (preparar: (s: GameState) => void = () => {}) => {
    const s = vacio(6)
    preparar(s)
    return hacer(s, 0, FIN)
  }

  test('PAR-3: comercia con el banco, construye, compra y juega una carta; no con jugadores', () => {
    const s = parteDos((x) => {
      dar(x, 3, { madera: 5, ladrillo: 1, lana: 1, trigo: 1, mineral: 1 })
      dar(x, 0, { lana: 1 })
      edificar(x, 3, esquinas(x, '3.3')[0]!)
      x.jugadores[3]!.desarrollo.caballero = 1
    })
    expect(codigo(s, 3, { tipo: 'ofrecer', doy: rec({ madera: 1 }), pido: rec({ lana: 1 }) })).toBe('FASE')
    expect(codigo(s, 0, { tipo: 'ofrecer', doy: rec({ lana: 1 }), pido: rec({ madera: 1 }) })).toBe('FASE')
    expect(legalActions(s, 3).ofrecer).toBe(false)
    const tipos = new Set(legalActions(s, 3).acciones.map((a) => a.tipo))
    expect(tipos).toEqual(
      new Set(['comerciar-banco', 'construir-camino', 'comprar-carta', 'jugar-caballero', 'terminar-turno']),
    )
    let t = hacer(s, 3, { tipo: 'jugar-caballero' })
    t = hacer(t, 3, { tipo: 'mover-ladron', hex: hex(t, '3.3'), victima: null })
    expect(t.fase).toEqual({ tipo: 'accion-emparejada' })
  })

  test('PAR-5: cada parte tiene su carta, y lo comprado como 2 se juega después como 1', () => {
    let s = parteDos((x) => {
      x.turno.cartaJugada = true
      x.mazo.push('monopolio')
      dar(x, 3, { lana: 1, trigo: 1, mineral: 1 })
    })
    expect(s.turno.cartaJugada).toBe(false)
    s = hacer(s, 3, { tipo: 'comprar-carta' })
    const monopolio: Action = { tipo: 'jugar-monopolio', recurso: 'lana' }
    expect(codigo(s, 3, monopolio)).toBe('DES-2')
    s = hacer(s, 3, FIN)
    s.turno = { ...s.turno, de: 3, activo: 3 }
    expect(codigo(s, 3, monopolio)).toBeNull()
  })

  test('PAR-6 y PAR-7: el 2 gana en su parte, o al empezarla si ya tenía 10', () => {
    const s = parteDos((x) => {
      conPuntos(x, 3, 9)
      x.mazo.push('punto')
      dar(x, 3, { lana: 1, trigo: 1, mineral: 1 })
    })
    expect(s.fase.tipo).toBe('accion-emparejada')
    expect(hacer(s, 3, { tipo: 'comprar-carta' }).fase).toEqual({ tipo: 'fin', ganador: 3 })
    expect(parteDos((x) => conPuntos(x, 3, 10)).fase).toEqual({ tipo: 'fin', ganador: 3 })
  })
})

describe('Vistas y pureza', () => {
  test('viewFor: no depende de manos ajenas, mazo ni semilla', () => {
    const s = createGame({ jugadores: 4, escenario: 'inicial' }, 'secreta')
    s.jugadores[1]!.nuevas.punto = 1
    const otro = structuredClone(s)
    otro.semilla = 'distinta'
    otro.azar = [1, 2, 3, 4]
    otro.mazo.reverse()
    otro.jugadores[1]!.mano = rec({ mineral: 3 })
    otro.jugadores[1]!.nuevas = { ...s.jugadores[1]!.nuevas, punto: 0, caballero: 1 }
    for (const j of [0, 2, 3]) expect(viewFor(otro, j)).toEqual(viewFor(s, j))
    expect(viewFor(otro, 1)).not.toEqual(viewFor(s, 1))
    expect(JSON.stringify(viewFor(s, 0))).not.toContain('secreta')
    expect(viewFor(s, 1)).toMatchObject({ yo: { puntos: 3 }, jugadores: [{}, { puntos: 2, desarrollo: 1 }, {}, {}] })
    expect(() => viewFor(s, 4)).toThrow()
  })

  test('LAD-6 y DES-3: la carta robada y la comprada solo las ven los involucrados', () => {
    const s = vacio()
    edificar(s, 1, esquinas(s, '3.3')[2]!)
    dar(s, 1, { lana: 1 })
    s.fase = { tipo: 'mover-ladron', volverA: 'accion' }
    const robo = hacer(s, 0, { tipo: 'mover-ladron', hex: hex(s, '3.3'), victima: 1 })
    const ve = (t: GameState, j: number) => JSON.stringify(viewFor(t, j).eventos).includes('secreto')
    expect([0, 1, 2, 3].map((j) => ve(robo, j))).toEqual([true, true, false, false])

    const c = vacio()
    dar(c, 0, { lana: 1, trigo: 1, mineral: 1 })
    const compra = hacer(c, 0, { tipo: 'comprar-carta' })
    expect([0, 1, 2, 3].map((j) => ve(compra, j))).toEqual([true, false, false, false])
  })

  test('LAD-2 y D8: el evento dice cuántas se descartaron; cuáles se ve en el banco, que es público', () => {
    const s = vacio()
    dar(s, 0, { madera: 2, trigo: 3, mineral: 3 })
    s.fase = { tipo: 'descartar', pendientes: { 0: 4 } }
    const t = hacer(s, 0, { tipo: 'descartar', cartas: rec({ madera: 1, mineral: 3 }) })
    for (const j of [0, 1, 2, 3]) {
      expect(viewFor(t, j).eventos).toEqual([{ tipo: 'descarte', jugador: 0, cantidad: 4 }])
      expect(viewFor(t, j).banco).toEqual(rec({ madera: 18, ladrillo: 19, lana: 19, trigo: 16, mineral: 19 }))
    }
  })

  test('El estado sobrevive a JSON y da la misma continuación', () => {
    const s = enAccion()
    s.fase = { tipo: 'tirar' }
    cargarDados(s, 8)
    const copia: GameState = JSON.parse(JSON.stringify(s))
    expect(copia).toEqual(s)
    expect(apply(copia, 0, { tipo: 'tirar' })).toEqual(apply(s, 0, { tipo: 'tirar' }))
  })
})
