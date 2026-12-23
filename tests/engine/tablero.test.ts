import { expect, test } from 'vitest'
import { coloresElegibles, createGame, PRODUCE, RECURSOS } from '../../src/engine/index.ts'
import type { Color, GameConfig, GameState, Material, Terreno } from '../../src/engine/index.ts'
import { MATERIAL_5_6, MATERIAL_BASE } from '../../src/engine/constantes.ts'
import { armarHexes, esquinasDe, espiral, ponerFichas, topologia } from '../../src/engine/tablero.ts'
import { aris, rec, total, vert } from './ayuda.ts'

const crear = (jugadores: number, escenario: GameConfig['escenario'], semilla = 'a') =>
  createGame({ jugadores, escenario }, semilla)
const cuenta = <T extends string | number>(xs: readonly T[]) => {
  const n: Partial<Record<T, number>> = {}
  for (const x of xs) n[x] = (n[x] ?? 0) + 1
  return n
}
const semillas = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`)

test.each([
  [MATERIAL_BASE, 19, 54, 72, 30],
  [MATERIAL_5_6, 30, 80, 109, 38],
])('Geometría: hexágonos, vértices, aristas y costa', (m: Material, h, v, a, costa) => {
  const t = topologia(armarHexes(m.filas))
  expect([t.hexes.length, t.vertices.length, t.aristas.length]).toEqual([h, v, a])
  expect(t.aristas.filter((x) => x.hexes.length === 1)).toHaveLength(costa)
  t.vertices.forEach((x, i) => {
    expect(x.vecinos.length).toBe(x.aristas.length)
    for (const y of x.vecinos) expect(t.vertices[y]!.vecinos).toContain(i)
  })
})

test('Componentes: terrenos, fichas, puertos, banco y mazo de 3-4', () => {
  for (const s of [crear(4, 'inicial'), crear(3, 'variable')]) {
    expect(cuenta(s.tablero.hexes.map((x) => x.terreno))).toEqual({
      bosque: 4, pastura: 4, campo: 4, colina: 3, montaña: 3, desierto: 1,
    })
    expect(cuenta(s.tablero.hexes.flatMap((x) => x.ficha ?? []))).toEqual({
      2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1,
    })
    expect(cuenta(s.tablero.puertos.map((p) => p.tipo))).toEqual({
      '3:1': 4, madera: 1, ladrillo: 1, lana: 1, trigo: 1, mineral: 1,
    })
    expect(cuenta(s.mazo)).toEqual({ caballero: 14, punto: 5, caminos: 2, abundancia: 2, monopolio: 2 })
  }
  expect(crear(4, 'variable').banco).toEqual(rec({ madera: 19, ladrillo: 19, lana: 19, trigo: 19, mineral: 19 }))
})

test('Componentes: terrenos, fichas, puertos, banco y mazo de 5-6', () => {
  for (const s of [crear(6, 'inicial'), crear(5, 'variable')]) {
    expect(cuenta(s.tablero.hexes.map((x) => x.terreno))).toEqual({
      bosque: 6, pastura: 6, campo: 6, colina: 5, montaña: 5, desierto: 2,
    })
    expect(cuenta(s.tablero.hexes.flatMap((x) => x.ficha ?? []))).toEqual({
      2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 2,
    })
    expect(cuenta(s.tablero.puertos.map((p) => p.tipo))).toEqual({
      '3:1': 5, madera: 1, ladrillo: 1, lana: 2, trigo: 1, mineral: 1,
    })
    expect(cuenta(s.mazo)).toEqual({ caballero: 20, punto: 5, caminos: 3, abundancia: 3, monopolio: 3 })
  }
  expect(crear(6, 'variable').banco).toEqual(rec({ madera: 24, ladrillo: 24, lana: 24, trigo: 24, mineral: 24 }))
})

test.each([4, 6])('Puertos: están en la costa y no comparten vértices (%i jugadores)', (n) => {
  const s = crear(n, 'inicial')
  const t = topologia(s.tablero.hexes)
  const aristas = s.tablero.puertos.map((p) => t.aristas[p.arista]!)
  for (const a of aristas) expect(a.hexes).toHaveLength(1)
  expect(new Set(aristas.flatMap((a) => a.vertices)).size).toBe(aristas.length * 2)
})

test('TAB-1: los terrenos cambian con la semilla y se repiten con la misma', () => {
  const t = (semilla: string) => crear(4, 'variable', semilla).tablero
  expect(t('a')).toEqual(t('a'))
  expect(new Set(semillas(30).map((x) => JSON.stringify(t(x)))).size).toBe(30)
})

test('TAB-2: la espiral recorre todo, de afuera hacia adentro y en sentido antihorario', () => {
  const hexes = armarHexes(MATERIAL_BASE.filas)
  // 1.1, 2.1, 3.1, 4.1, 5.1, 5.2, 5.3, 4.4, 3.5, 2.4, 1.3, 1.2 | 2.2, 3.2, 4.2, 4.3, 3.4, 2.3 | 3.3
  expect(espiral(hexes, 0)).toEqual([0, 3, 7, 12, 16, 17, 18, 15, 11, 6, 2, 1, 4, 8, 13, 14, 10, 5, 9])
  for (const m of [MATERIAL_BASE, MATERIAL_5_6]) {
    const hs = armarHexes(m.filas)
    expect(esquinasDe(hs)).toHaveLength(6)
    for (const e of esquinasDe(hs)) expect(new Set(espiral(hs, e)).size).toBe(hs.length)
  }
})

test('TAB-2: el desierto no lleva ficha y no corta la secuencia', () => {
  const hexes = armarHexes(MATERIAL_BASE.filas)
  const terrenos = hexes.map((_, i): Terreno => (i === 3 ? 'desierto' : 'bosque'))
  const fichas = ponerFichas(hexes, terrenos, MATERIAL_BASE.secuencia, 0)
  expect([fichas[0], fichas[3], fichas[7], fichas[12]]).toEqual([5, null, 2, 6])
})

test('TAB-3: 6 y 8 nunca quedan vecinos (114 + 2.610 combinaciones)', () => {
  let combinaciones = 0
  const revisar = (m: Material, desiertos: number[]) => {
    const hexes = armarHexes(m.filas)
    const vecinos = topologia(hexes).hexes.map((h) => h.vecinos)
    const terrenos = hexes.map((_, i): Terreno => (desiertos.includes(i) ? 'desierto' : 'bosque'))
    for (const e of esquinasDe(hexes)) {
      combinaciones++
      const fichas = ponerFichas(hexes, terrenos, m.secuencia, e)
      const rojas = fichas.flatMap((f, i) => (f === 6 || f === 8 ? [i] : []))
      for (const i of rojas) expect(vecinos[i]!.some((v) => v !== null && rojas.includes(v))).toBe(false)
    }
  }
  for (let i = 0; i < 19; i++) revisar(MATERIAL_BASE, [i])
  expect(combinaciones).toBe(114)
  for (let i = 0; i < 30; i++) for (let k = i + 1; k < 30; k++) revisar(MATERIAL_5_6, [i, k])
  expect(combinaciones).toBe(114 + 2610)
})

test('TAB-4: los puertos quedan en su lugar y se sortean los tipos', () => {
  const fijo = crear(4, 'inicial').tablero.puertos
  const vistos = semillas(20).map((x) => crear(4, 'variable', x).tablero.puertos)
  for (const p of vistos) expect(p.map((x) => x.arista)).toEqual(fijo.map((x) => x.arista))
  expect(new Set(vistos.map((p) => p.map((x) => x.tipo).join())).size).toBeGreaterThan(10)
})

test('TAB-5: el ladrón empieza en un desierto, y con dos puede ser cualquiera', () => {
  for (const n of [3, 4, 5, 6]) {
    for (const x of semillas(10)) {
      const s = crear(n, 'variable', x)
      expect(s.tablero.hexes[s.ladron]!.terreno).toBe('desierto')
    }
  }
  expect(new Set(semillas(20).map((x) => crear(6, 'inicial', x).ladron)).size).toBe(2)
})

/** Distribuciones de números de muchas partidas, con el tablero de cada una. */
const conNumeros = (jugadores: number, numeros?: GameConfig['numeros'], cuantas = 500) =>
  semillas(cuantas).map((x) => createGame({ jugadores, escenario: 'variable', ...(numeros && { numeros }) }, x).tablero)

test.each([4, 6])('TAB-6: con números sorteados ningún 6 ni 8 queda vecino de otro, y están todas las fichas (%i)', (n) => {
  const { secuencia } = n === 4 ? MATERIAL_BASE : MATERIAL_5_6
  for (const { hexes } of conNumeros(n, 'sorteados')) {
    const roja = (i: number) => hexes[i]!.ficha === 6 || hexes[i]!.ficha === 8
    topologia(armarHexes((n === 4 ? MATERIAL_BASE : MATERIAL_5_6).filas)).hexes.forEach(({ vecinos }, i) => {
      if (roja(i)) expect(vecinos.some((v) => v !== null && roja(v))).toBe(false)
    })
    expect(cuenta(hexes.flatMap((h) => h.ficha ?? []))).toEqual(cuenta(secuencia))
    for (const h of hexes) expect(h.ficha === null).toBe(h.terreno === 'desierto')
  }
})

test('TAB-6: sorteados, varían mucho más que en espiral y se repiten con la misma semilla', () => {
  const distintos = (numeros: 'espiral' | 'sorteados') =>
    new Set(conNumeros(4, numeros).map((t) => t.hexes.map((h) => h.ficha).join())).size
  expect(distintos('espiral')).toBeLessThanOrEqual(114)
  expect(distintos('sorteados')).toBe(500)
  // En espiral, el centro es 11 o el desierto.
  const centro = (numeros: 'espiral' | 'sorteados') => new Set(conNumeros(4, numeros).map((t) => t.hexes[9]!.ficha))
  expect(centro('espiral')).toEqual(new Set([11, null]))
  expect(centro('sorteados').size).toBe(11)
  expect(conNumeros(6, 'sorteados', 5)).toEqual(conNumeros(6, 'sorteados', 5))
})

test('TAB-6: sin elegir nada van en espiral, y el tablero inicial no cambia', () => {
  expect(conNumeros(4, undefined, 20)).toEqual(conNumeros(4, 'espiral', 20))
  expect(createGame({ jugadores: 4, escenario: 'inicial', numeros: 'sorteados' }, 'a').tablero).toEqual(crear(4, 'inicial').tablero)
})

test('PREP-1: empieza quien sacó la tirada más alta, sin empate', () => {
  const inician = new Set<number>()
  for (const x of semillas(80)) {
    const s = crear(5, 'variable', x)
    const sumas = s.tiradaInicial.map(([a, b]) => a + b)
    const mayor = Math.max(...sumas)
    expect(sumas.filter((n) => n === mayor)).toHaveLength(1)
    expect(sumas[s.turno.de]).toBe(mayor)
    inician.add(s.turno.de)
  }
  expect(inician.size).toBe(5)
})

const RECIBE: [number, Partial<Record<Color, ReturnType<typeof rec>>>][] = [
  [4, {
    rojo: rec({ trigo: 1, lana: 1, madera: 1 }),
    naranja: rec({ ladrillo: 1, lana: 1, trigo: 1 }),
    blanco: rec({ trigo: 1, ladrillo: 2 }),
    azul: rec({ ladrillo: 1, mineral: 1, trigo: 1 }),
  }],
  [6, {
    verde: rec({ mineral: 1, madera: 1, trigo: 1 }),
    blanco: rec({ madera: 1, trigo: 1, mineral: 1 }),
    rojo: rec({ lana: 1, trigo: 1, mineral: 1 }),
    naranja: rec({ trigo: 1, mineral: 1, lana: 1 }),
    azul: rec({ mineral: 1, lana: 1, ladrillo: 1 }),
    violeta: rec({ lana: 1, ladrillo: 1, madera: 1 }),
  }],
]
test.each(RECIBE)('PREP-5: con tablero fijo de %i, cada color recibe lo de la tabla', (n, tabla) => {
  const s = crear(n, 'inicial')
  expect(Object.fromEntries(s.jugadores.map((j) => [j.color, j.mano]))).toEqual(tabla)
  s.jugadores.forEach((j, id) => {
    expect(j.piezas).toEqual({ camino: 13, poblado: 3, ciudad: 4 })
    const t = topologia(s.tablero.hexes)
    const suyos = Object.keys(s.caminos).filter((a) => s.caminos[Number(a)] === id)
    // Cada camino toca un poblado propio distinto.
    const tocados = suyos.map((a) => t.aristas[Number(a)]!.vertices.find((v) => s.edificios[v]?.jugador === id))
    expect(new Set(tocados).size).toBe(2)
    expect(tocados).not.toContain(undefined)
  })
  for (const r of RECURSOS) {
    expect(s.banco[r] + s.jugadores.reduce((x, j) => x + j.mano[r], 0)).toBe(n === 4 ? 19 : 24)
  }
  expect(s.fase).toEqual({ tipo: 'tirar' })
  expect(s.turno.activo).toBe(s.turno.de)
})

test('Tablero fijo: cumple la distancia', () => {
  for (const n of [3, 4, 5, 6]) {
    const s = crear(n, 'inicial')
    const t = topologia(s.tablero.hexes)
    for (const v of Object.keys(s.edificios)) {
      expect(t.vertices[Number(v)]!.vecinos.some((x) => s.edificios[x])).toBe(false)
    }
  }
})

test('Tablero fijo con 3: no se usa el blanco', () => {
  const s = crear(3, 'inicial')
  expect(s.jugadores.map((j) => j.color)).toEqual(['rojo', 'naranja', 'azul'])
  expect(s.edificios[vert(s, '3.2 3.3 4.2')]).toBeUndefined()
  expect(s.colorAusente).toBeNull()
})

test('D5: con 5 se sortea el color ausente y quedan sus poblados, sin caminos', () => {
  const ausentes = new Set<string | null>()
  for (const x of semillas(60)) {
    const s: GameState = crear(5, 'inicial', x)
    ausentes.add(s.colorAusente)
    expect(s.jugadores.map((j) => j.color)).not.toContain(s.colorAusente)
    const suyos = Object.values(s.edificios).filter((e) => e.jugador === null)
    expect(suyos).toHaveLength(2)
    expect(Object.keys(s.caminos)).toHaveLength(10)
    expect(s.jugadores.map((j) => total(j.mano))).toEqual([3, 3, 3, 3, 3])
  }
  expect(ausentes.size).toBe(6)
})

test('Colores: los elegibles son justo los que acepta la partida', () => {
  for (const jugadores of [3, 4, 5, 6]) {
    for (const escenario of ['inicial', 'variable'] as const) {
      const elegibles = coloresElegibles({ jugadores, escenario })
      const sorteo = jugadores === 5 && escenario === 'inicial'
      expect(elegibles.length === 0).toBe(sorteo)
      if (sorteo) continue
      expect(elegibles.length).toBeGreaterThanOrEqual(jugadores)
      for (let i = 0; i < elegibles.length; i++) {
        const colores = [...elegibles.slice(i), ...elegibles.slice(0, i)].slice(0, jugadores)
        expect(createGame({ jugadores, escenario, colores }, 'a').jugadores.map((j) => j.color)).toEqual(colores)
      }
    }
  }
})

test('Colores: se respetan los pedidos y se rechazan los imposibles', () => {
  const con = (jugadores: number, escenario: GameConfig['escenario'], colores: Color[]) => () =>
    createGame({ jugadores, escenario, colores }, 'a')
  expect(con(3, 'variable', ['violeta', 'blanco', 'rojo'])().jugadores.map((j) => j.color)).toEqual(['violeta', 'blanco', 'rojo'])
  const s = con(4, 'inicial', ['azul', 'blanco', 'rojo', 'naranja'])()
  expect(s.caminos[aris(s, '4.2 5.2')]).toBe(0)
  expect(con(3, 'variable', ['rojo', 'rojo', 'azul'])).toThrow()
  expect(con(3, 'variable', ['rojo', 'azul'])).toThrow()
  expect(con(3, 'inicial', ['rojo', 'blanco', 'azul'])).toThrow()
  expect(con(4, 'inicial', ['verde', 'blanco', 'azul', 'rojo'])).toThrow()
  expect(con(5, 'inicial', ['verde', 'blanco', 'azul', 'rojo', 'naranja'])).toThrow()
})

test.each([0, 2, 7, 3.5])('Se juega de 3 a 6: %s no se acepta', (n) => {
  expect(() => crear(n, 'variable')).toThrow()
})

test('Cada terreno produce su recurso', () => {
  expect(PRODUCE).toEqual({
    bosque: 'madera', colina: 'ladrillo', pastura: 'lana', campo: 'trigo', montaña: 'mineral', desierto: null,
  })
})
