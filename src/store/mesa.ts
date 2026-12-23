// Partida en un mismo dispositivo. El estado completo no sale de este archivo: la interfaz recibe solo la vista de
// quien tiene el celular, igual que la va a recibir un invitado en la Fase 3.
import { create } from 'zustand'
import { apply, createGame, legalActions, viewFor } from '../engine/index.ts'
import type { Action, ActionHints, Evento, GameConfig, GameState, JugadorId, PlayerView } from '../engine/index.ts'

export interface Mesa {
  nombres: readonly string[]
  vista: PlayerView
  pistas: ActionHints
  /** Todo lo que pasó, contado como lo puede saber quien mira. */
  registro: readonly Evento[]
  /** Hay que pasar el celular antes de mostrar la mano. `inicio`: todavía no se vio quién empieza. */
  tapada: false | 'inicio' | 'pase'
}

interface EstadoMesa {
  mesa: Mesa | null
  /** Por qué no se pudo hacer lo último que se intentó. */
  aviso: string | null
  empezar(config: GameConfig, nombres: readonly string[], semilla?: string): void
  /** Devuelve si el motor la aceptó. */
  enviar(accion: Action): boolean
  destapar(): void
  avisar(aviso: string | null): void
  revancha(): void
  salir(): void
}

let partida: GameState | null = null
/** Un registro por asiento: el robo y la compra no se cuentan igual a todos. */
let registros: Evento[][] = []

/** `getRandomValues` y no `randomUUID`, que no existe al probar por http desde un celular de la red local. */
const semillaNueva = () => crypto.getRandomValues(new Uint32Array(4)).join('-')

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
  aviso: null,

  empezar(config, nombres, semilla = semillaNueva()) {
    partida = createGame(config, semilla)
    registros = []
    set({ mesa: mostrar(partida, nombres, partida.turno.activo, 'inicio'), aviso: null })
  },

  enviar(accion) {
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

  destapar() {
    const { mesa } = get()
    if (mesa) set({ mesa: { ...mesa, tapada: false } })
  },

  avisar: (aviso) => set({ aviso }),

  revancha() {
    const { mesa, empezar } = get()
    if (mesa) empezar(mesa.vista.config, mesa.nombres)
  },

  salir() {
    partida = null
    registros = []
    set({ mesa: null, aviso: null })
  },
}))
