// Entrada pública del motor (docs/plan.md, docs/reglas.md).
import { barajar, crearAzar, entero, tirarDados } from './azar.ts'
import type { Azar } from './azar.ts'
import { base, revisarOfertas } from './base.ts'
import { cincoSeis } from './cinco-seis.ts'
import { cantidad, cobrarVertice, fallo, jugador, medirRutas, sinRecursos } from './comun.ts'
import { CARTAS, COLORES, PIEZAS, PUNTOS_ELEGIBLES, RECURSOS } from './constantes.ts'
import type { Carta, Color } from './constantes.ts'
import { aristaEn, crearTablero, verticeEn } from './tablero.ts'
import type {
  Action,
  ActionHandler,
  ActionHints,
  Dados,
  Fallo,
  GameConfig,
  GameState,
  JugadorId,
  PhaseDefinition,
  PlayerView,
  Resultado,
  RuleModule,
  Scenario,
} from './tipos.ts'

export * from './constantes.ts'
export type * from './tipos.ts'
export { tasa } from './base.ts'
export { topologia } from './tablero.ts'

const MODULOS: readonly RuleModule[] = [base, cincoSeis]

/** Módulos activos: el base y los que aportan tableros para esa cantidad. */
const modulosPara = (jugadores: number) => MODULOS.filter((m) => m === base || m.boards(jugadores).length > 0)
const modulosDe = (s: GameState) => MODULOS.filter((m) => s.modulos.includes(m.id))

// --- Creación ---

function escenarioDe({ jugadores: n, escenario: id }: GameConfig): Scenario {
  const escenario = modulosPara(n).flatMap((m) => m.boards(n)).findLast((e) => e.id === id)
  if (!escenario) throw new Error(`No hay tablero ${id} para ${n} jugadores`)
  return escenario
}

/** Los que tienen piezas puestas en el tablero inicial. */
const coloresConSalida = (n: number, { material }: Scenario): Color[] =>
  COLORES.filter((c) => material.salidas[c] && !(n === 3 && c === 'blanco')) // B25

/** Los que se pueden pedir en `config.colores`. Vacío si se sortean: con 5 en el tablero inicial falta uno al azar. */
export function coloresElegibles(config: GameConfig): readonly Color[] {
  if (config.escenario === 'variable') return COLORES
  return config.jugadores === 5 ? [] : coloresConSalida(config.jugadores, escenarioDe(config))
}

function elegirColores(config: GameConfig, escenario: Scenario, azar: Azar): Color[] {
  const { jugadores: n, colores } = config
  if (colores) {
    const permitidos = coloresElegibles(config)
    if (permitidos.length === 0) throw new Error('Con 5 jugadores y tablero inicial, los colores se sortean')
    if (colores.length !== n || new Set(colores).size !== n || !colores.every((c) => permitidos.includes(c))) {
      throw new Error(`Colores inválidos: ${colores.join(', ')}`)
    }
    return [...colores]
  }
  const posibles = coloresConSalida(n, escenario)
  if (n === 5) posibles.splice(entero(azar, posibles.length), 1)
  return posibles
}

/** PREP-1: se repite la tirada hasta que haya un solo primero. */
function sortearInicial(n: number, azar: Azar): { tiradas: Dados[]; inicial: JugadorId } {
  for (;;) {
    const tiradas = Array.from({ length: n }, () => tirarDados(azar))
    const sumas = tiradas.map(([a, b]) => a + b)
    const inicial = sumas.indexOf(Math.max(...sumas))
    if (sumas.lastIndexOf(sumas[inicial]!) === inicial) return { tiradas, inicial }
  }
}

const sinCartas = (): Record<Carta, number> => ({ caballero: 0, punto: 0, caminos: 0, abundancia: 0, monopolio: 0 })

/** Lanza un error si la configuración es imposible. `semilla` no debe salir del anfitrión. */
export function createGame(config: GameConfig, semilla: string): GameState {
  const { jugadores: n } = config
  const modulos = modulosPara(n)
  const escenario = escenarioDe(config)
  const { material } = escenario
  const { puntosParaGanar = escenario.puntosParaGanar } = config
  if (!PUNTOS_ELEGIBLES.some((p) => p === puntosParaGanar)) throw new Error(`No se puede jugar a ${puntosParaGanar} puntos`)
  const variable = escenario.id === 'variable'

  const azar = crearAzar(semilla)
  const colores = elegirColores(config, escenario, azar)
  const tablero = crearTablero(material, variable, azar, config.numeros)
  const desiertos = tablero.hexes.flatMap((h, i) => (h.terreno === 'desierto' ? [i] : []))
  const ladron = desiertos[entero(azar, desiertos.length)]!
  const mazo = barajar(azar, CARTAS.flatMap((c) => Array.from({ length: material.mazo[c] }, () => c)))
  const { tiradas, inicial } = sortearInicial(n, azar)
  const banco = sinRecursos()
  for (const r of RECURSOS) banco[r] = material.banco

  const s: GameState = {
    config: { ...config },
    modulos: modulos.map((m) => m.id),
    semilla,
    azar,
    tablero,
    ladron,
    edificios: {},
    caminos: {},
    jugadores: colores.map((color) => ({
      color,
      mano: sinRecursos(),
      desarrollo: sinCartas(),
      nuevas: sinCartas(),
      caballeros: 0,
      ruta: 0,
      piezas: { ...PIEZAS },
    })),
    colorAusente: null,
    banco,
    mazo,
    premios: { ruta: null, ejercito: null },
    puntosParaGanar,
    tiradaInicial: tiradas,
    dados: null,
    turno: { numero: 0, de: inicial, activo: inicial, cartaJugada: false },
    fase: { tipo: 'poblado-inicial', paso: 0 },
    ofertas: [],
    proximaOferta: 1,
    estadisticas: { tiradas: Array.from({ length: 13 }, () => 0), producido: colores.map(sinRecursos) },
    eventos: [],
  }
  if (!variable) colocarSalidas(s, escenario)
  contar(s)
  return s
}

/** Tablero inicial: piezas ya puestas (PREP-5) y poblados del color ausente (D5). */
function colocarSalidas(s: GameState, { material }: Scenario): void {
  const { hexes } = s.tablero
  for (const color of COLORES) {
    const salida = material.salidas[color]
    const id = s.jugadores.findIndex((j) => j.color === color)
    if (!salida || (id < 0 && s.jugadores.length !== 5)) continue
    if (id < 0) s.colorAusente = color
    for (const { poblado, camino } of [salida.cobra, salida.otro]) {
      s.edificios[verticeEn(hexes, poblado)] = { jugador: id < 0 ? null : id, tipo: 'poblado' }
      if (id < 0) continue
      s.caminos[aristaEn(hexes, camino)] = id
      jugador(s, id).piezas.poblado--
      jugador(s, id).piezas.camino--
    }
    if (id >= 0) cobrarVertice(s, id, verticeEn(hexes, salida.cobra.poblado))
  }
  medirRutas(s)
  s.turno.numero = 1
  s.fase = { tipo: 'tirar' }
}

// --- Acciones ---

/** El último módulo que define la fase o la acción es el que vale. */
const faseDe = (s: GameState): PhaseDefinition => {
  const def = modulosDe(s).findLast((m) => m.phases[s.fase.tipo])?.phases[s.fase.tipo]
  if (!def) throw new Error(`Fase sin definir: ${s.fase.tipo}`)
  return def
}

const manejador = (s: GameState, tipo: Action['tipo']): ActionHandler<Action> => {
  const h = modulosDe(s).findLast((m) => m.actions[tipo])?.actions[tipo]
  if (!h) throw new Error(`Acción sin definir: ${tipo}`)
  // `ActionHandlers` garantiza que cada clave tiene el manejador de su propio tipo de acción.
  return h as ActionHandler<Action>
}

function validarTurno(s: GameState, id: JugadorId, tipo: Action['tipo']): Fallo | null {
  if (!s.jugadores[id]) return fallo('TURNO', 'Ese jugador no está en la partida.')
  const { acciones, espera } = faseDe(s)
  const quien = Object.hasOwn(acciones, tipo) ? acciones[tipo] : undefined
  if (!quien) return fallo('FASE', espera)
  return quien === 'activo' && id !== s.turno.activo ? fallo('TURNO', 'No es tu turno.') : null
}

/**
 * Copia lo que los manejadores modifican y comparte el resto (tablero, cada edificio). Va campo por campo porque una
 * copia genérica tarda unas diez veces más. Si falta uno, las pruebas fallan: corren con el estado congelado.
 */
const borrador = (s: GameState): GameState => ({
  ...s,
  azar: [...s.azar],
  edificios: { ...s.edificios },
  caminos: { ...s.caminos },
  jugadores: s.jugadores.map((j) => ({
    ...j,
    mano: { ...j.mano },
    desarrollo: { ...j.desarrollo },
    nuevas: { ...j.nuevas },
    piezas: { ...j.piezas },
  })),
  banco: { ...s.banco },
  mazo: [...s.mazo],
  premios: { ...s.premios },
  turno: { ...s.turno },
  fase: s.fase.tipo === 'descartar' ? { ...s.fase, pendientes: { ...s.fase.pendientes } } : { ...s.fase },
  ofertas: s.ofertas.map((o) => ({ ...o, respuestas: { ...o.respuestas } })),
  estadisticas: { tiradas: [...s.estadisticas.tiradas], producido: s.estadisticas.producido.map((r) => ({ ...r })) },
  eventos: [],
})

/** Suma lo de esta acción a las estadísticas. */
function contar({ eventos, estadisticas: { tiradas, producido } }: GameState): void {
  for (const e of eventos) {
    if (e.tipo === 'tirada') tiradas[e.dados[0] + e.dados[1]]!++
    if (e.tipo === 'produccion') e.cobros.forEach((c, i) => RECURSOS.forEach((r) => (producido[i]![r] += c[r])))
  }
}

export const puntos = (s: GameState, id: JugadorId): number =>
  modulosDe(s).reduce((n, m) => n + m.score(s, id), 0)

/** No modifica `state`. Si la acción no es válida, explica por qué. */
export function apply(state: GameState, playerId: JugadorId, action: Action): Resultado {
  const deTurno = validarTurno(state, playerId, action.tipo)
  if (deTurno) return { ok: false, error: deTurno }
  const h = manejador(state, action.tipo)
  const error = h.validar(state, playerId, action)
  if (error) return { ok: false, error }

  const s = borrador(state)
  h.aplicar(s, playerId, action)
  revisarOfertas(s)
  declararVictoria(s)
  contar(s)
  return { ok: true, state: s, events: s.eventos }
}

/** VIC-1 a VIC-3: se mira después de cada acción, y solo a quien está en su turno. */
function declararVictoria(s: GameState): void {
  const { activo, numero } = s.turno
  const total = puntos(s, activo)
  if (numero === 0 || total < s.puntosParaGanar) return
  const { desarrollo, nuevas } = jugador(s, activo)
  s.fase = { tipo: 'fin', ganador: activo }
  s.eventos.push({ tipo: 'victoria', jugador: activo, puntos: total, cartasDePunto: desarrollo.punto + nuevas.punto })
}

export function legalActions(state: GameState, playerId: JugadorId): ActionHints {
  const puede = (tipo: Action['tipo']) => validarTurno(state, playerId, tipo) === null
  const tipos = (Object.keys(faseDe(state).acciones) as Action['tipo'][]).filter(puede)
  return {
    acciones: tipos.flatMap((tipo) => {
      const h = manejador(state, tipo)
      return h.candidatas(state, playerId).filter((a) => h.validar(state, playerId, a) === null)
    }),
    descartar: state.fase.tipo === 'descartar' ? (state.fase.pendientes[playerId] ?? 0) : 0,
    ofrecer: puede('ofrecer') && cantidad(jugador(state, playerId).mano) > 0,
  }
}

/** Lo único que se le puede mandar a un jugador. Oculta manos ajenas, mazo, semilla y secretos de los eventos. */
export function viewFor(state: GameState, playerId: JugadorId): PlayerView {
  // El módulo base devuelve todos los campos; los demás agregan o reemplazan.
  return Object.assign({}, ...modulosDe(state).map((m) => m.redact(state, playerId))) as PlayerView
}
