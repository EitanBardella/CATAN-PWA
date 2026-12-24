import type { Azar } from './azar.ts'
import type {
  Carta,
  Color,
  Material,
  Pieza,
  Recurso,
  Recursos,
  Terreno,
  TipoPuerto,
} from './constantes.ts'

/** Asiento, de 0 a 5. El orden de los asientos es el de turno (hacia la izquierda). */
export type JugadorId = number
/** Posiciones en las listas que devuelve `topologia`. */
export type HexId = number
export type VerticeId = number
export type AristaId = number

export interface Hex {
  q: number
  r: number
  terreno: Terreno
  ficha: number | null
}

/** Dato inmutable: los estados sucesivos de una partida comparten el mismo objeto. */
export interface Tablero {
  hexes: readonly Hex[]
  puertos: readonly { arista: AristaId; tipo: TipoPuerto }[]
}

export interface GameConfig {
  jugadores: number
  escenario: 'inicial' | 'variable'
  /** Color de cada asiento. Si falta, los asigna el motor. */
  colores?: readonly Color[]
  /** Si falta, los del escenario (VIC-4). */
  puntosParaGanar?: number
  /** Cómo se reparten las fichas del tablero variable: en espiral (TAB-2), si falta, o sorteadas (TAB-6). */
  numeros?: 'espiral' | 'sorteados'
}

/** `jugador: null` es un poblado del color ausente (D5). */
export interface Edificio {
  jugador: JugadorId | null
  tipo: 'poblado' | 'ciudad'
}

export interface Jugador {
  color: Color
  mano: Recursos
  desarrollo: Record<Carta, number>
  /** Compradas en la parte actual del turno: todavía no se pueden jugar (DES-2, PAR-5). */
  nuevas: Record<Carta, number>
  caballeros: number
  /** Largo de su ruta más larga. */
  ruta: number
  /** Piezas que quedan en la reserva. */
  piezas: Record<Pieza, number>
}

/** Fases en las que se puede jugar una carta y a las que se vuelve después de resolverla. */
export type FaseLibre = 'tirar' | 'accion' | 'accion-emparejada'

export type Fase =
  /** Falta que tiren para ver quién empieza (PREP-1). */
  | { tipo: 'sorteo'; pendientes: JugadorId[] }
  | { tipo: 'poblado-inicial'; paso: number }
  | { tipo: 'camino-inicial'; paso: number; vertice: VerticeId }
  | { tipo: FaseLibre }
  | { tipo: 'descartar'; pendientes: Record<JugadorId, number> }
  | { tipo: 'mover-ladron'; volverA: FaseLibre }
  | { tipo: 'caminos-gratis'; restantes: number; volverA: FaseLibre }
  | { tipo: 'fin'; ganador: JugadorId }

export interface Oferta {
  id: number
  de: JugadorId
  /** Desde el punto de vista de quien ofrece. */
  doy: Recursos
  pido: Recursos
  respuestas: Record<JugadorId, boolean>
}

export type Dados = [number, number]

export interface Turno {
  /** 0 durante el sorteo y la preparación. */
  numero: number
  /** Quien tira los dados (jugador 1). En la preparación, el jugador inicial. En el sorteo todavía no hay. */
  de: JugadorId
  /** Quien actúa ahora. Solo difiere de `de` en la preparación y en el turno emparejado. */
  activo: JugadorId
  cartaJugada: boolean
}

/** Para la pantalla final. Todo es público: las tiradas y los cobros se ven. */
export interface Estadisticas {
  /** Cuántas veces salió cada suma. El índice es la suma, de 0 a 12. */
  tiradas: number[]
  /** Lo que dieron los terrenos a cada asiento, también al empezar. */
  producido: Recursos[]
}

/** Es JSON puro: se puede guardar y recuperar sin conversión. */
export interface GameState {
  config: GameConfig
  modulos: string[]
  semilla: string
  azar: Azar
  tablero: Tablero
  ladron: HexId
  edificios: Record<VerticeId, Edificio>
  caminos: Record<AristaId, JugadorId>
  jugadores: Jugador[]
  colorAusente: Color | null
  banco: Recursos
  /** La carta de arriba es la última. */
  mazo: Carta[]
  premios: { ruta: JugadorId | null; ejercito: JugadorId | null }
  puntosParaGanar: number
  /** Tiradas de cada asiento para decidir quién empieza (PREP-1). Tiene más de una quien tuvo que desempatar. */
  tiradaInicial: Dados[][]
  /** `null` mientras no se haya tirado en este turno. */
  dados: Dados | null
  turno: Turno
  fase: Fase
  ofertas: Oferta[]
  proximaOferta: number
  estadisticas: Estadisticas
  /** Lo que pasó en la última acción. */
  eventos: Evento[]
}

export type Action =
  | { tipo: 'tirar-inicial' }
  | { tipo: 'tirar' }
  | { tipo: 'descartar'; cartas: Recursos }
  | { tipo: 'mover-ladron'; hex: HexId; victima: JugadorId | null }
  | { tipo: 'construir-camino'; arista: AristaId }
  | { tipo: 'construir-poblado'; vertice: VerticeId }
  | { tipo: 'construir-ciudad'; vertice: VerticeId }
  | { tipo: 'comprar-carta' }
  | { tipo: 'jugar-caballero' }
  | { tipo: 'jugar-caminos' }
  | { tipo: 'jugar-abundancia'; recursos: Recurso[] }
  | { tipo: 'jugar-monopolio'; recurso: Recurso }
  | { tipo: 'comerciar-banco'; doy: Recurso; pido: Recurso }
  | { tipo: 'ofrecer'; doy: Recursos; pido: Recursos }
  | { tipo: 'retirar-oferta' }
  | { tipo: 'responder-oferta'; oferta: number; acepta: boolean }
  | { tipo: 'cerrar-trato'; oferta: number; con: JugadorId }
  | { tipo: 'terminar-turno' }

export type TipoAccion = Action['tipo']
export type AccionDe<T extends TipoAccion> = Extract<Action, { tipo: T }>

/** `secreto` solo llega a los jugadores de `para`; `viewFor` se lo quita al resto. */
export interface Secreto {
  para: JugadorId[]
  carta: Recurso | Carta
}

export type Evento =
  | { tipo: 'tirada-inicial'; jugador: JugadorId; dados: Dados }
  | { tipo: 'empieza'; jugador: JugadorId }
  | { tipo: 'tirada'; jugador: JugadorId; dados: Dados }
  /** `cobros` va por asiento. `faltantes`: recursos que el banco no alcanzó a pagar completos. */
  | { tipo: 'produccion'; cobros: Recursos[]; faltantes: Recurso[] }
  | { tipo: 'descarte'; jugador: JugadorId; cantidad: number }
  | { tipo: 'ladron'; jugador: JugadorId; hex: HexId }
  /** Sin `secreto`, la víctima no tenía cartas (LAD-6) o quien mira no puede saber cuál fue. */
  | { tipo: 'robo'; jugador: JugadorId; victima: JugadorId; cantidad: 0 | 1; secreto?: Secreto }
  | { tipo: 'construccion'; jugador: JugadorId; pieza: Pieza; lugar: VerticeId | AristaId }
  | { tipo: 'compra'; jugador: JugadorId; secreto?: Secreto }
  | { tipo: 'carta-jugada'; jugador: JugadorId; carta: Carta }
  | { tipo: 'abundancia'; jugador: JugadorId; recursos: Recurso[] }
  /** `cantidades` va por asiento: lo que entregó cada uno. */
  | { tipo: 'monopolio'; jugador: JugadorId; recurso: Recurso; cantidades: number[] }
  | { tipo: 'comercio'; jugador: JugadorId; con: JugadorId | 'banco'; entrega: Recursos; recibe: Recursos }
  | { tipo: 'premio'; premio: 'ruta' | 'ejercito'; jugador: JugadorId | null }
  | { tipo: 'turno'; jugador: JugadorId; fase: FaseLibre }
  | { tipo: 'victoria'; jugador: JugadorId; puntos: number; cartasDePunto: number }

/** `codigo` es el de docs/reglas.md, o TURNO, FASE o ACCION si no depende de una regla puntual. */
export interface Fallo {
  codigo: string
  mensaje: string
}

export type Resultado =
  | { ok: true; state: GameState; events: Evento[] }
  | { ok: false; error: Fallo }

export interface ActionHints {
  /** Acciones que `apply` aceptaría ahora mismo. */
  acciones: Action[]
  /** Cartas que tiene que descartar. No se enumeran las combinaciones. */
  descartar: number
  /** Puede proponer comercios. Tampoco se enumeran. */
  ofrecer: boolean
}

export interface JugadorPublico {
  color: Color
  cartas: number
  desarrollo: number
  caballeros: number
  ruta: number
  piezas: Record<Pieza, number>
  /** Sin las cartas de punto, salvo las del ganador. */
  puntos: number
}

type CamposPublicos =
  | 'config'
  | 'modulos'
  | 'tablero'
  | 'ladron'
  | 'edificios'
  | 'caminos'
  | 'colorAusente'
  | 'banco'
  | 'premios'
  | 'puntosParaGanar'
  | 'tiradaInicial'
  | 'dados'
  | 'turno'
  | 'fase'
  | 'ofertas'
  | 'estadisticas'
  | 'eventos'

export interface PlayerView extends Pick<GameState, CamposPublicos> {
  jugadores: JugadorPublico[]
  /** Cartas de desarrollo que quedan. */
  mazo: number
  yo: Pick<Jugador, 'mano' | 'desarrollo' | 'nuevas'> & { id: JugadorId; puntos: number }
}

// --- Módulos de reglas ---

export interface ActionHandler<A extends Action> {
  /** Opciones a probar para `legalActions`; las filtra `validar`. */
  candidatas(state: GameState, jugador: JugadorId): A[]
  /** Fase y turno ya están comprobados. */
  validar(state: GameState, jugador: JugadorId, accion: A): Fallo | null
  /** Modifica el borrador que le pasa `apply`. La acción ya es válida. */
  aplicar(borrador: GameState, jugador: JugadorId, accion: A): void
}

export type ActionHandlers = { [T in TipoAccion]?: ActionHandler<AccionDe<T>> }

export interface PhaseDefinition {
  /** Qué se puede hacer y quién: el activo, los demás o cualquiera. */
  acciones: Partial<Record<TipoAccion, 'activo' | 'todos'>>
  /** Explicación cuando se intenta otra cosa. */
  espera: string
}

export type PhaseDefinitions = Partial<Record<Fase['tipo'], PhaseDefinition>>

export interface Scenario {
  id: GameConfig['escenario']
  material: Material
  puntosParaGanar: number
}

/** Los módulos se aplican en orden: acciones y fases posteriores reemplazan a las anteriores. */
export interface RuleModule {
  id: string
  /** Vacío si el módulo no aporta tableros para esa cantidad. */
  boards(jugadores: number): Scenario[]
  actions: ActionHandlers
  phases: PhaseDefinitions
  /** Puntos que aporta el módulo; se suman. */
  score(state: GameState, jugador: JugadorId): number
  /** Lo que el módulo deja ver a ese jugador. Lo que ninguno devuelve queda oculto. */
  redact(state: GameState, jugador: JugadorId): Partial<PlayerView>
}
