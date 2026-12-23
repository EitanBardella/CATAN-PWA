// Lo que ve la interfaz, y la partida en un mismo dispositivo. El estado completo no sale de este archivo: la interfaz
// recibe solo la vista de quien tiene el celular. Si la partida es online, viene de `sala.ts`.
import { create } from 'zustand'
import { apply, createGame, legalActions, viewFor } from '../engine/index.ts'
import type { Action, ActionHints, Evento, GameConfig, GameState, JugadorId, PlayerView } from '../engine/index.ts'
import { semillaNueva } from '../net/anfitrion.ts'
import type { Lobby } from '../net/protocolo.ts'

export interface Mesa {
  nombres: readonly string[]
  vista: PlayerView
  pistas: ActionHints
  /** Todo lo que pasó, contado como lo puede saber quien mira. */
  registro: readonly Evento[]
  /** Hay que pasar el celular antes de mostrar la mano. `inicio`: todavía no se vio quién empieza. */
  tapada: false | 'inicio' | 'pase'
  /** Si falta, se juega en un solo celular. */
  enLinea?: {
    soyAnfitrion: boolean
    /** Asientos sin conexión. */
    ausentes: readonly JugadorId[]
    /** Se mandó algo y todavía no volvió la respuesta. */
    esperando: boolean
    /** Por qué este dispositivo se quedó sin conexión. */
    cortada: string | null
  }
}

export interface Sala extends Lobby {
  codigo: string
  soyAnfitrion: boolean
  cortada: string | null
}

/** Por dónde sale lo que se hace cuando la partida es online. */
interface Red {
  enviar(accion: Action): boolean
  revancha(): void
  salir(): void
}

interface EstadoMesa {
  mesa: Mesa | null
  /** La sala online en la que se está, también durante la partida. */
  sala: Sala | null
  /** Por qué no se pudo hacer lo último que se intentó. */
  aviso: string | null
  empezar(config: GameConfig, nombres: readonly string[], semilla?: string): void
  /** Devuelve si el motor la aceptó. Online, si se mandó y parecía válida: el motivo de un rechazo llega como aviso. */
  enviar(accion: Action): boolean
  /** Cierra la oferta propia con un rival que la aceptó de palabra. Solo en un mismo celular. */
  acordar(con: JugadorId): boolean
  destapar(): void
  avisar(aviso: string | null): void
  revancha(): void
  salir(): void
}

let partida: GameState | null = null
/** Un registro por asiento: el robo y la compra no se cuentan igual a todos. */
let registros: Evento[][] = []

let red: Red | null = null
export const ponerRed = (r: Red) => (red = r)

/** Quién tiene que tener el celular. En un descarte se empieza por quien ya lo tiene, si le toca. */
function aQuienLeToca({ fase, turno, jugadores }: GameState, mira: JugadorId): JugadorId {
  if (fase.tipo !== 'descartar') return turno.activo
  const n = jugadores.length
  const orden = [mira, ...jugadores.map((_, i) => (turno.activo + i) % n)]
  return orden.find((id) => fase.pendientes[id] !== undefined) ?? turno.activo
}

function mostrar(s: GameState, nombres: readonly string[], id: JugadorId, tapada: Mesa['tapada']): Mesa {
  s.jugadores.forEach((_, i) => (registros[i] = [...(registros[i] ?? []), ...viewFor(s, i).eventos]))
  return { nombres, vista: viewFor(s, id), pistas: legalActions(s, id), registro: registros[id]!, tapada }
}

export const useMesa = create<EstadoMesa>()((set, get) => ({
  mesa: null,
  sala: null,
  aviso: null,

  empezar(config, nombres, semilla = semillaNueva()) {
    partida = createGame(config, semilla)
    registros = []
    set({ mesa: mostrar(partida, nombres, partida.turno.activo, 'inicio'), aviso: null })
  },

  enviar(accion) {
    if (red) return red.enviar(accion)
    const { mesa } = get()
    if (!partida || !mesa || mesa.tapada) return false
    const mira = mesa.vista.yo.id
    const r = apply(partida, mira, accion)
    if (!r.ok) {
      set({ aviso: r.error.mensaje })
      return false
    }
    partida = r.state
    const sigue = aQuienLeToca(partida, mira)
    // En la preparación no hay nada secreto: las cartas que se cobran están a la vista de todos.
    const tapada = sigue !== mira && partida.turno.numero > 0 ? 'pase' : false
    set({ mesa: mostrar(partida, mesa.nombres, sigue, tapada), aviso: null })
    return true
  },

  acordar(con) {
    const { mesa, enviar } = get()
    const oferta = mesa?.vista.ofertas.find((o) => o.de === mesa.vista.yo.id)
    if (red || !partida || !mesa || !oferta) return false
    const r = apply(partida, con, { tipo: 'responder-oferta', oferta: oferta.id, acepta: true })
    if (!r.ok) {
      set({ aviso: `${mesa.nombres[con]} no puede: no tiene esas cartas.` })
      return false
    }
    partida = r.state
    return enviar({ tipo: 'cerrar-trato', oferta: oferta.id, con })
  },

  destapar() {
    const { mesa } = get()
    if (mesa) set({ mesa: { ...mesa, tapada: false } })
  },

  avisar: (aviso) => set({ aviso }),

  revancha() {
    if (red) return red.revancha()
    const { mesa, empezar } = get()
    if (mesa) empezar(mesa.vista.config, mesa.nombres)
  },

  salir() {
    const r = red
    red = null
    partida = null
    registros = []
    set({ mesa: null, sala: null, aviso: null })
    r?.salir()
  },
}))
