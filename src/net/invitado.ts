// Lo que corre en el dispositivo de cada jugador. Quien hospeda también usa uno, enlazado a su propio anfitrión.
import type { Action, ActionHints, Color, Evento, PlayerView } from '../engine/index.ts'
import { cabeOtro, leerDeAnfitrion, limpiarChat, VERSION } from './protocolo.ts'
import type { DeInvitado, Lobby, Mensaje, Reaccion, Rechazo } from './protocolo.ts'
import { latir, SILENCIO } from './transporte.ts'
import type { Conexion } from './transporte.ts'

/** Segundos por turno y cuándo empezó este, según el reloj de este dispositivo. */
export interface Reloj {
  limite: number
  desde: number
}

export interface EstadoInvitado {
  lobby: Lobby | null
  partida: { version: number; vista: PlayerView; pistas: ActionHints; registro: readonly Evento[]; reloj?: Reloj | undefined } | null
  /** La última que llegó. `numero` cambia aunque sea la misma. */
  reaccion: { de: number; cual: Reaccion; numero: number } | null
  chat: readonly Mensaje[]
  /** Mandó algo y todavía no le contestaron. */
  esperando: boolean
  /** Por qué no está conectado, o `null` si lo está. */
  cortada: string | null
}

export interface Invitado {
  /** Se presenta por esa conexión. Sirve también para volver: conserva el asiento. */
  conectar(c: Conexion): void
  /** Devuelve si se mandó y era de un tipo que se podía hacer. El motivo de un rechazo llega por `alAvisar`. */
  enviar(accion: Action): boolean
  preparar(que: { color?: Color; listo?: boolean }): void
  reaccionar(cual: Reaccion): void
  /** Devuelve por qué no salió, o `null` si se mandó. */
  chatear(texto: string): string | null
  salir(): void
}

export const OTRA_PESTANA = 'Abriste esta partida en otra pestaña o en otra ventana.'
const RECHAZO: Record<Rechazo, string> = {
  llena: 'La sala está llena.',
  empezada: 'Esa partida ya empezó.',
  'otra-pestana': OTRA_PESTANA,
  version: 'Quien creó la sala tiene otra versión de la app. Vuelvan los dos al inicio, toquen Actualizar si aparece, y prueben de nuevo.',
}
export const SE_CORTO = 'Se cortó la conexión con quien creó la sala.'
export const SE_CERRO = 'Quien creó la sala la cerró.'

/** Identifica a este jugador ante el anfitrión. No se le muestra a nadie más. */
export const tokenNuevo = () => crypto.getRandomValues(new Uint32Array(4)).join('-').padEnd(16, '-')

export function crearInvitado(
  alias: string,
  alCambiar: (e: EstadoInvitado) => void,
  alAvisar: (motivo: string) => void,
  token = tokenNuevo(),
): Invitado {
  let estado: EstadoInvitado = { lobby: null, partida: null, reaccion: null, chat: [], esperando: false, cortada: null }
  let conexion: Conexion | null = null
  let ultimaSenal = 0
  let ultimaAccion = 0
  /** La acción que espera respuesta. Lo que quedó en una conexión cortada ya no la va a tener. */
  let pendiente = 0
  let pararLatidos: (() => void) | undefined
  const charlas: number[] = []

  const cambiar = (e: Partial<EstadoInvitado>) => {
    estado = { ...estado, ...e }
    alCambiar(estado)
  }
  const mandar = (m: DeInvitado) => conexion?.enviar(JSON.stringify(m))

  function soltar(motivo: string): void {
    const c = conexion
    if (!c) return
    conexion = null
    pararLatidos?.()
    c.cerrar()
    cambiar({ cortada: motivo, esperando: false })
  }

  function recibir(texto: string): void {
    const m = leerDeAnfitrion(texto)
    if (!m) return
    ultimaSenal = Date.now()
    switch (m.tipo) {
      case 'ping':
        return mandar({ tipo: 'pong' })
      case 'reject':
        return soltar(RECHAZO[m.motivo])
      case 'bye':
        return soltar(SE_CERRO)
      case 'lobby': {
        const { tipo: _, ...lobby } = m
        return cambiar({ lobby, ...(!lobby.enPartida && { partida: null, reaccion: null, chat: [], esperando: false }) })
      }
      case 'emote':
        return cambiar({ reaccion: { de: m.de, cual: m.cual, numero: (estado.reaccion?.numero ?? 0) + 1 } })
      case 'chat': {
        const { tipo: _, ...mensaje } = m
        return cambiar({ chat: [...estado.chat, mensaje] })
      }
      case 'error':
        if (m.actionId === ultimaAccion) cambiar({ esperando: false })
        return alAvisar(m.motivo)
      case 'view': {
        const { version, vista, pistas, recibida } = m
        const reloj = m.reloj && { limite: m.reloj.limite, desde: Date.now() - m.reloj.lleva }
        const { partida } = estado
        // Si se recargó la página, sigue numerando desde donde iba: el anfitrión descarta los números repetidos.
        ultimaAccion = Math.max(ultimaAccion, recibida)
        // Una vista repetida o vieja no pisa a la nueva. Al volver puede ser la misma, pero trae el registro.
        if (partida && version <= partida.version && !m.registro) return
        const registro = m.registro ?? [...(partida?.registro ?? []), ...vista.eventos]
        return cambiar({ partida: { version, vista, pistas, registro, reloj }, ...(m.chat && { chat: m.chat }), esperando: recibida < pendiente })
      }
    }
  }

  return {
    conectar(c) {
      conexion = c
      pendiente = 0
      ultimaSenal = Date.now()
      c.alRecibir = (texto) => {
        if (conexion === c) recibir(texto)
      }
      c.alCerrar = () => {
        if (conexion === c) soltar(SE_CORTO)
      }
      pararLatidos?.()
      pararLatidos = latir(
        () => {
          if (Date.now() - ultimaSenal > SILENCIO) soltar(SE_CORTO)
        },
        () => (ultimaSenal = Date.now()),
      )
      mandar({ tipo: 'hello', version: VERSION, alias, token })
      cambiar({ cortada: null })
    },

    enviar(accion) {
      const { partida, esperando } = estado
      if (!partida || esperando || !conexion) return false
      pendiente = ++ultimaAccion
      mandar({ tipo: 'intent', actionId: pendiente, baseVersion: partida.version, accion })
      cambiar({ esperando: true })
      const { acciones, descartar, ofrecer } = partida.pistas
      return (
        (accion.tipo === 'descartar' && descartar > 0) ||
        (accion.tipo === 'ofrecer' && ofrecer) ||
        acciones.some((a) => a.tipo === accion.tipo)
      )
    },

    preparar: (que) => mandar({ tipo: 'ready', revision: estado.lobby?.revision ?? 0, ...que }),

    reaccionar: (cual) => mandar({ tipo: 'emote', cual }),

    chatear(texto) {
      if (!conexion) return 'Sin conexión: el mensaje no salió.'
      const limpio = limpiarChat(texto)
      if (!limpio) return 'Escribí algo primero.'
      if (!cabeOtro(charlas, Date.now())) return 'Muchos mensajes seguidos. Esperá unos segundos.'
      mandar({ tipo: 'chat', texto: limpio })
      return null
    },

    salir() {
      mandar({ tipo: 'bye' })
      const c = conexion
      conexion = null
      pararLatidos?.()
      // Un respiro para que el aviso llegue antes que el corte.
      setTimeout(() => c?.cerrar(), 300)
    },
  }
}
