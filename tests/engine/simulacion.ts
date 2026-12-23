import { expect, test } from 'vitest'
import { apply, CARTAS, createGame, legalActions, PIEZAS, puntos, RECURSOS, viewFor } from '../../src/engine/index.ts'
import type { Action, GameConfig, GameState, JugadorId, Recursos } from '../../src/engine/index.ts'
import { crearAzar, entero } from '../../src/engine/azar.ts'
import type { Azar } from '../../src/engine/azar.ts'
import { MATERIAL_5_6, MATERIAL_BASE } from '../../src/engine/constantes.ts'
import { congelar, rec, total } from './ayuda.ts'

/**
 * Criterio de la Fase 1: 10.000 partidas. Se reparten en ocho archivos `simulacion-*.test.ts`, uno por cantidad
 * de jugadores y tablero, para que Vitest los corra en paralelo. Para una corrida corta: `PARTIDAS=100 npm test`.
 */
const PARTIDAS = Number(process.env['PARTIDAS'] ?? 10_000)
const TOPE = 20_000

const uno = <T>(azar: Azar, lista: readonly T[]): T => lista[entero(azar, lista.length)]!

function paqueteAlAzar(azar: Azar, mano: Recursos, n: number): Recursos {
  const cartas = RECURSOS.flatMap((r) => Array.from({ length: mano[r] }, () => r))
  const p = rec()
  for (let i = 0; i < n && cartas.length > 0; i++) p[cartas.splice(entero(azar, cartas.length), 1)[0]!]++
  return p
}

/** Elige un jugador y una acción al azar entre lo que el motor dice que se puede. */
function elegir(s: GameState, azar: Azar): { id: JugadorId; accion: Action } {
  const opciones = s.jugadores.map((_, id) => ({ id, ...legalActions(s, id) }))
  const pueden = opciones.filter((o) => o.acciones.length > 0 || o.descartar > 0)
  if (pueden.length === 0) throw new Error('Partida sin acciones legales')
  // El activo juega casi siempre; los demás responden y ofertan de vez en cuando.
  const activo = pueden.find((o) => o.id === s.turno.activo)
  const ofertante = opciones.filter((o) => o.ofrecer)
  if (ofertante.length > 0 && entero(azar, 12) === 0) {
    const { id } = uno(azar, ofertante)
    const doy = paqueteAlAzar(azar, s.jugadores[id]!.mano, 1 + entero(azar, 2))
    const otros = RECURSOS.filter((r) => doy[r] === 0)
    return { id, accion: { tipo: 'ofrecer', doy, pido: rec({ [uno(azar, otros)]: 1 }) } }
  }
  const o = activo && entero(azar, 4) > 0 ? activo : uno(azar, pueden)
  if (o.descartar > 0) {
    return { id: o.id, accion: { tipo: 'descartar', cartas: paqueteAlAzar(azar, s.jugadores[o.id]!.mano, o.descartar) } }
  }
  // Primero el tipo y después el lugar: si no, los caminos taparían todo lo demás.
  const tipo = uno(azar, [...new Set(o.acciones.map((a) => a.tipo))])
  return { id: o.id, accion: uno(azar, o.acciones.filter((a) => a.tipo === tipo)) }
}

function revisar(s: GameState, jugadas: number): void {
  const material = s.jugadores.length > 4 ? MATERIAL_5_6 : MATERIAL_BASE
  const mal = (que: string) => {
    throw new Error(`Invariante rota: ${que}`)
  }
  for (const r of RECURSOS) {
    const cantidades = [s.banco[r], ...s.jugadores.map((j) => j.mano[r])]
    if (cantidades.some((n) => !Number.isInteger(n) || n < 0)) mal(`${r} negativo`)
    if (cantidades.reduce((a, b) => a + b, 0) !== material.banco) mal(`${r} no se conserva`)
  }
  let cartas = s.mazo.length + jugadas
  for (const c of CARTAS) {
    for (const j of s.jugadores) {
      if (j.desarrollo[c] < 0 || j.nuevas[c] < 0) mal(`${c} negativa`)
      cartas += j.desarrollo[c] + j.nuevas[c]
    }
  }
  if (cartas !== CARTAS.reduce((n, c) => n + material.mazo[c], 0)) mal('cartas de desarrollo')
  const puestas = s.jugadores.map(() => ({ camino: 0, poblado: 0, ciudad: 0 }))
  for (const id of Object.values(s.caminos)) puestas[id]!.camino++
  for (const e of Object.values(s.edificios)) if (e.jugador !== null) puestas[e.jugador]![e.tipo]++
  s.jugadores.forEach((j, id) => {
    for (const p of ['camino', 'poblado', 'ciudad'] as const) {
      if (j.piezas[p] < 0 || j.piezas[p] + puestas[id]![p] !== PIEZAS[p]) mal(`piezas de ${p}`)
    }
  })
  if (!s.ofertas.every((o) => RECURSOS.every((r) => s.jugadores[o.de]!.mano[r] >= o.doy[r]))) mal('oferta sin respaldo')
  if (s.fase.tipo !== 'fin' && s.turno.numero > 0 && puntos(s, s.turno.activo) >= s.puntosParaGanar) mal('victoria sin declarar')
}

/** La vista como texto. El tablero es público y nunca cambia: se comprueba que sea el mismo y no se serializa. */
function serie(s: GameState, id: JugadorId): string {
  const { tablero, ...vista } = viewFor(s, id)
  if (tablero !== s.tablero) throw new Error('viewFor cambió el tablero')
  return JSON.stringify(vista)
}

/** La vista no puede cambiar si solo cambia lo que ese jugador no debe saber. */
function revisarVistas(s: GameState): void {
  s.jugadores.forEach((_, id) => {
    const otro: GameState = { ...s, semilla: 'otra', azar: [1, 2, 3, 4], mazo: s.mazo.toReversed() }
    otro.jugadores = s.jugadores.map((j, i) => {
      if (i === id || (s.fase.tipo === 'fin' && s.fase.ganador === i)) return j
      const cartas = CARTAS.reduce((n, c) => n + j.desarrollo[c] + j.nuevas[c], 0)
      const nada = { caballero: 0, punto: 0, caminos: 0, abundancia: 0, monopolio: 0 }
      return { ...j, mano: rec({ madera: total(j.mano) }), desarrollo: { ...nada, monopolio: cartas }, nuevas: nada }
    })
    otro.eventos = s.eventos.map((e) =>
      'secreto' in e && e.secreto && !e.secreto.para.includes(id) ? { ...e, secreto: { ...e.secreto, carta: 'monopolio' } } : e,
    )
    if (serie(otro, id) !== serie(s, id)) throw new Error('viewFor filtra información')
  })
}

interface Partida {
  final: GameState
  historial: { id: JugadorId; accion: Action }[]
}

function jugar(config: GameConfig, semilla: string, aFondo: boolean): Partida {
  const azar = crearAzar(`decisiones-${semilla}`)
  let s = createGame(config, semilla)
  const historial: Partida['historial'] = []
  let jugadas = 0
  try {
    while (s.fase.tipo !== 'fin' && historial.length < TOPE) {
      const paso = elegir(s, azar)
      historial.push(paso)
      if (aFondo) congelar(s)
      const r = apply(s, paso.id, paso.accion)
      if (!r.ok) throw new Error(`Rechazada ${JSON.stringify(paso)}: ${r.error.codigo} ${r.error.mensaje}`)
      s = r.state
      jugadas += r.events.filter((e) => e.tipo === 'carta-jugada').length
      revisar(s, jugadas)
      if (aFondo) revisarVistas(s)
    }
  } catch (error) {
    throw new Error(`Falla con ${JSON.stringify(config)}, semilla "${semilla}", acción ${historial.length}`, { cause: error })
  }
  return { final: s, historial }
}

/** Registra las pruebas de una combinación: un octavo de las partidas. */
export function simular(jugadores: number, escenario: GameConfig['escenario']): void {
  const cuantas = Math.ceil(PARTIDAS / 8)
  const config: GameConfig = { jugadores, escenario }

  test(`${cuantas} partidas al azar de ${jugadores} (${escenario}) terminan sin errores`, { timeout: 1_800_000 }, () => {
    let ganadas = 0
    let acciones = 0
    let turnos = 0
    for (let i = 0; i < cuantas; i++) {
      // Una de cada 12 se juega a fondo: estado congelado y vistas comparadas en cada acción.
      // Con tablero variable, la mitad se juega con los números sorteados (TAB-6).
      const numeros = escenario === 'variable' && i % 2 === 1 ? 'sorteados' : 'espiral'
      const { final, historial } = jugar({ ...config, numeros }, `${jugadores}-${escenario}-${i}`, i % 12 === 0)
      if (final.fase.tipo === 'fin') ganadas++
      acciones += historial.length
      turnos += final.turno.numero
    }
    console.log(
      `${jugadores} jugadores, ${escenario}: ${cuantas} partidas, ${ganadas} con ganador, ${acciones} acciones, ` +
        `${Math.round(turnos / cuantas)} turnos en promedio, 0 errores`,
    )
    expect(ganadas).toBe(cuantas)
  })

  test('La semilla y la lista de acciones reproducen la partida', () => {
    const { final, historial } = jugar(config, 'repetir', false)
    let s = createGame(config, 'repetir')
    for (const { id, accion } of historial) {
      // También sobrevive a guardarse y recuperarse en cada paso.
      const r = apply(JSON.parse(JSON.stringify(s)), id, accion)
      if (!r.ok) throw new Error(r.error.mensaje)
      s = r.state
    }
    expect(s).toEqual(final)
  })
}
