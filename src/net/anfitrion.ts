// El árbitro: corre en el dispositivo de quien crea la sala. Es el único que tiene el estado completo y la semilla;
// a cada uno, incluido quien hospeda, le manda solo su vista.
import { apply, coloresElegibles, COLORES, createGame, legalActions, PUNTOS_PARA_GANAR, viewFor } from '../engine/index.ts'
import type { Color, Evento, GameState } from '../engine/index.ts'
import { cabeOtro, CHAT, esDeOtraVersion, LARGO_ALIAS, leerDeInvitado } from './protocolo.ts'
import type { DeAnfitrion, DeInvitado, Mensaje, Opciones, Rechazo } from './protocolo.ts'
import { latir, SILENCIO } from './transporte.ts'
import type { Conexion } from './transporte.ts'

/** El mensaje más largo que manda un invitado no llega a 300 caracteres. */
const LARGO_MAXIMO = 2_000
const MENSAJES_POR_SEGUNDO = 30
/** Milisegundos entre dos reacciones de la misma persona. */
const ENTRE_REACCIONES = 2_000
/** El límite del chat lo cuida cada dispositivo. Acá se perdona un poco, por si dos mensajes viajaron a distinta velocidad. */
const TOLERANCIA_CHAT = 1_000
/** Los que se guardan para quien vuelve. */
const CHAT_MAXIMO = 50
/** En el sorteo no se espera más que esto a quien se cortó. Alcanza para que vuelva solo si fue un instante. */
const ESPERA_SORTEO = 12_000
/** Al volver no hace falta la partida entera, y así el mensaje entra de una vez en el canal. */
export const REGISTRO_MAXIMO = 300

interface Asiento {
  token: string
  nombre: string
  color: Color
  listo: boolean
  /** `null` si se cortó en medio de la partida. */
  conexion: Conexion | null
  ultimaSenal: number
  ultimaReaccion: number
  /** Cuándo mandó los últimos mensajes de chat. */
  charlas: number[]
  /** Último `actionId` resuelto: los repetidos se descartan. */
  recibida: number
  registro: Evento[]
}

/** Lo que hace falta para seguir después de recargar. Tiene la semilla y las manos: no sale de este dispositivo. */
export interface Arbitro {
  asientos: Omit<Asiento, 'conexion' | 'ultimaSenal' | 'ultimaReaccion' | 'charlas'>[]
  opciones: Opciones
  partida: GameState | null
  version: number
  inicioDelTurno: number
  revision: number
  chat: Mensaje[]
  /** Cuántos mensajes hubo. No vuelve a 0 con la revancha. */
  mensajes: number
}

export interface Anfitrion {
  /** El primero en entrar es quien hospeda. */
  conectar(c: Conexion): void
  cambiarOpciones(o: Opciones): void
  /** Devuelve por qué no se puede, o `null` si empezó. */
  empezar(): string | null
  /** Termina la partida y vuelve a la sala con los que siguen conectados. */
  volverALaSala(): void
  /** `avisar`: decirles que se cerró. Si no, para los demás es un corte, y siguen intentando volver. */
  cerrar(avisar?: boolean): void
}

/** `getRandomValues` y no `randomUUID`, que no existe al probar por http desde un celular de la red local. */
export const semillaNueva = () => crypto.getRandomValues(new Uint32Array(4)).join('-')

const mandar = (c: Conexion | null, m: DeAnfitrion) => c?.enviar(JSON.stringify(m))

/** `guardar` recibe todo antes de que se le cuente a nadie. Con `previo`, sigue desde lo que se guardó. */
export function crearAnfitrion(
  nuevaSemilla: () => string = semillaNueva,
  guardar: (a: Arbitro) => void = () => {},
  previo?: Arbitro,
): Anfitrion {
  // En la sala alcanza con quien hospeda: los demás vuelven a entrar solos.
  const asientos: Asiento[] = (previo?.asientos ?? [])
    .slice(0, previo?.partida ? undefined : 1)
    .map((a) => ({ ...a, conexion: null, ultimaSenal: Date.now(), ultimaReaccion: 0, charlas: [] }))
  let opciones: Opciones = previo?.opciones ?? { jugadores: 4, escenario: 'inicial', puntosParaGanar: PUNTOS_PARA_GANAR }
  let partida = previo?.partida ?? null
  /** No vuelve a 0 con la revancha: así nadie confunde una vista vieja con una nueva. */
  let version = previo?.version ?? 0
  /** Con qué versión empezó la parte actual del turno. */
  let inicioDelTurno = previo?.inicioDelTurno ?? 0
  let revision = previo?.revision ?? 0
  let chat = previo?.chat ?? []
  let mensajes = previo?.mensajes ?? 0
  /** Cuándo empezó la parte actual del turno. Al recargar vuelve a empezar: ese tiempo no lo perdió quien juega. */
  let turnoDesde = Date.now()
  let cerrada = false

  function anotar(): void {
    if (cerrada) return
    guardar({
      asientos: asientos.map(({ token, nombre, color, listo, recibida, registro }) => ({
        token,
        nombre,
        color,
        listo,
        recibida,
        registro: registro.slice(-REGISTRO_MAXIMO),
      })),
      opciones,
      partida,
      version,
      inicioDelTurno,
      revision,
      chat,
      mensajes,
    })
  }

  function avisarSala(): void {
    anotar()
    const jugadores = asientos.map(({ nombre, color, listo, conexion }) => ({ nombre, color, listo, conectado: conexion !== null }))
    asientos.forEach((a, yo) => mandar(a.conexion, { tipo: 'lobby', yo, jugadores, opciones, revision, enPartida: partida !== null }))
  }

  function mandarVista(id: number, conRegistro = false): void {
    const a = asientos[id]!
    if (!partida) return
    mandar(a.conexion, {
      tipo: 'view',
      version,
      recibida: a.recibida,
      vista: viewFor(partida, id),
      pistas: legalActions(partida, id),
      ...(opciones.temporizador && partida.fase.tipo !== 'fin' && partida.fase.tipo !== 'sorteo' && {
        reloj: { limite: opciones.temporizador, lleva: Math.max(0, Date.now() - turnoDesde) },
      }),
      ...(conRegistro && { registro: a.registro.slice(-REGISTRO_MAXIMO), chat }),
    })
  }

  function publicar(s: GameState): void {
    version++
    const seSorteo = partida?.fase.tipo === 'sorteo' && s.fase.tipo !== 'sorteo'
    if (seSorteo || partida?.turno.numero !== s.turno.numero || partida.turno.activo !== s.turno.activo) {
      inicioDelTurno = version
      turnoDesde = Date.now()
    }
    partida = s
    asientos.forEach((a, id) => a.registro.push(...viewFor(s, id).eventos))
    anotar()
    for (const id of asientos.keys()) mandarVista(id)
  }

  /** PREP-1: una tirada no se elige, así que la app puede hacerla por quien se cortó y nadie se queda esperando. */
  function tirarPorAusentes(): void {
    while (partida?.fase.tipo === 'sorteo') {
      const ido = partida.fase.pendientes.find((id) => {
        const { conexion, ultimaSenal } = asientos[id]!
        return conexion === null && Date.now() - ultimaSenal > ESPERA_SORTEO
      })
      const r = ido !== undefined && apply(partida, ido, { tipo: 'tirar-inicial' })
      if (!r || !r.ok) return
      publicar(r.state)
    }
  }

  /** Los que se pueden usar ahora. Si se sortean, igual cada uno conserva uno para la próxima. */
  const colores = () => {
    const elegibles = coloresElegibles(opciones)
    return elegibles.length > 0 ? elegibles : COLORES
  }
  const colorLibre = (c: Color) => colores().includes(c) && !asientos.some((a) => a.color === c)

  function nombreLibre(alias: string): string {
    const usado = (n: string) => asientos.some((a) => a.nombre.toLowerCase() === n.toLowerCase())
    const base = alias || `Jugador ${asientos.length + 1}`
    let nombre = base
    for (let i = 2; usado(nombre); i++) nombre = `${base.slice(0, LARGO_ALIAS - 2).trim()} ${i}`
    return nombre
  }

  function entrar(c: Conexion, { alias, token }: Extract<DeInvitado, { tipo: 'hello' }>): Asiento | null {
    const suyo = asientos.find((a) => a.token === token)
    if (suyo) {
      const vieja = suyo.conexion
      suyo.conexion = c
      suyo.ultimaSenal = Date.now()
      if (vieja) {
        // Si es el mismo que vuelve, ya no la escucha.
        mandar(vieja, { tipo: 'reject', motivo: 'otra-pestana' })
        setTimeout(() => vieja.cerrar(), 300)
      }
      avisarSala()
      mandarVista(asientos.indexOf(suyo), true)
      return suyo
    }
    const rechazar = (motivo: Rechazo) => {
      mandar(c, { tipo: 'reject', motivo })
      return null
    }
    if (partida) return rechazar('empezada')
    if (asientos.length >= opciones.jugadores) return rechazar('llena')
    const nuevo: Asiento = {
      token,
      nombre: nombreLibre(alias),
      color: colores().find(colorLibre)!,
      listo: asientos.length === 0, // quien hospeda empieza cuando quiere
      conexion: c,
      ultimaSenal: Date.now(),
      ultimaReaccion: 0,
      charlas: [],
      recibida: 0,
      registro: [],
    }
    asientos.push(nuevo)
    avisarSala()
    return nuevo
  }

  /** En la sala deja el lugar; en la partida queda guardado para cuando vuelva. */
  function perder(a: Asiento): void {
    a.conexion = null
    if (!partida) asientos.splice(asientos.indexOf(a), 1)
    avisarSala()
  }

  function intentar(a: Asiento, { actionId, baseVersion, accion }: Extract<DeInvitado, { tipo: 'intent' }>): void {
    if (actionId <= a.recibida) return
    a.recibida = actionId
    if (!partida) return
    const rechazar = (motivo: string) => mandar(a.conexion, { tipo: 'error', actionId, motivo })
    // Lo que se pensó para el turno de otro no vale en este, aunque las reglas lo permitan.
    if (baseVersion < inicioDelTurno) return rechazar('La partida cambió justo antes. Empezó otro turno.')
    const r = apply(partida, asientos.indexOf(a), accion)
    if (r.ok) return publicar(r.state)
    // Jugó mirando algo que cambió mientras el mensaje viajaba.
    rechazar(baseVersion < version ? `La partida cambió justo antes. ${r.error.mensaje}` : r.error.mensaje)
  }

  function recibir(a: Asiento, m: DeInvitado): void {
    switch (m.tipo) {
      case 'intent':
        return intentar(a, m)
      case 'ready':
        if (partida) return
        if (m.color && colorLibre(m.color)) a.color = m.color
        // Un “listo” para otras opciones no cuenta: cambiaron mientras viajaba.
        if (m.listo !== undefined && a !== asientos[0]) a.listo = m.listo && m.revision === revision
        return avisarSala()
      case 'emote': {
        const ahora = Date.now()
        if (!partida || ahora - a.ultimaReaccion < ENTRE_REACCIONES) return
        a.ultimaReaccion = ahora
        for (const x of asientos) mandar(x.conexion, { tipo: 'emote', de: asientos.indexOf(a), cual: m.cual })
        return
      }
      case 'chat': {
        if (!partida) return
        if (!cabeOtro(a.charlas, Date.now(), CHAT.cada - TOLERANCIA_CHAT)) {
          return mandar(a.conexion, { tipo: 'error', actionId: 0, motivo: 'Mandaste muchos mensajes seguidos: el último no salió.' })
        }
        const nuevo: Mensaje = { n: ++mensajes, de: asientos.indexOf(a), texto: m.texto }
        chat = [...chat, nuevo].slice(-CHAT_MAXIMO)
        anotar()
        for (const x of asientos) mandar(x.conexion, { tipo: 'chat', ...nuevo })
        return
      }
      case 'bye':
        return a.conexion?.cerrar()
      default: // el `pong` ya contó como señal de vida
    }
  }

  const pararLatidos = latir(
    () => {
      for (const a of asientos.filter((x) => Date.now() - x.ultimaSenal > SILENCIO)) a.conexion?.cerrar()
      for (const a of asientos) mandar(a.conexion, { tipo: 'ping' })
      tirarPorAusentes()
    },
    () => {
      for (const a of asientos) a.ultimaSenal = Date.now()
    },
  )

  return {
    conectar(c) {
      let asiento: Asiento | null = null
      let desde = 0
      let cuantos = 0
      c.alRecibir = (texto) => {
        const ahora = Date.now()
        if (ahora - desde >= 1000) {
          desde = ahora
          cuantos = 0
        }
        if (++cuantos > MENSAJES_POR_SEGUNDO || texto.length > LARGO_MAXIMO) return
        const m = leerDeInvitado(texto)
        if (!m) {
          if (!asiento && esDeOtraVersion(texto)) mandar(c, { tipo: 'reject', motivo: 'version' })
          return
        }
        if (asiento && asiento.conexion === c) {
          asiento.ultimaSenal = ahora
          recibir(asiento, m)
        } else if (!asiento && m.tipo === 'hello') asiento = entrar(c, m)
      }
      c.alCerrar = () => {
        if (asiento && asiento.conexion === c) perder(asiento)
      }
    },

    cambiarOpciones(nuevas) {
      if (partida || nuevas.jugadores < asientos.length) return
      opciones = nuevas
      revision++
      for (const a of asientos.slice(1)) a.listo = false // que nadie quede listo para otra partida
      for (const a of asientos) if (!colores().includes(a.color)) a.color = colores().find(colorLibre)!
      avisarSala()
    },

    empezar() {
      if (partida) return null
      const faltan = opciones.jugadores - asientos.length
      if (faltan > 0) return `${faltan === 1 ? 'Falta 1 jugador' : `Faltan ${faltan} jugadores`}. Pasales el enlace, o cambiá cuántos juegan.`
      const lentos = asientos.filter((a) => !a.listo).map((a) => a.nombre)
      if (lentos.length > 0) return `Todavía no avisó que está listo: ${lentos.join(', ')}.`
      for (const a of asientos) a.registro = []
      const sorteados = coloresElegibles(opciones).length === 0
      const { temporizador: _, ...juego } = opciones // el motor no tiene reloj
      const s = createGame({ ...juego, ...(!sorteados && { colores: asientos.map((a) => a.color) }) }, nuevaSemilla())
      partida = s
      turnoDesde = Date.now()
      inicioDelTurno = version + 1 // la que publica ahora
      avisarSala()
      publicar(s)
      return null
    },

    volverALaSala() {
      if (!partida) return
      partida = null
      chat = [] // los asientos pueden cambiar de dueño
      const siguen = asientos.filter((a) => a.conexion !== null)
      asientos.splice(0, asientos.length, ...siguen)
      for (const a of asientos.slice(1)) a.listo = false
      avisarSala()
    },

    cerrar(avisar = true) {
      cerrada = true
      pararLatidos()
      if (avisar) for (const a of asientos) mandar(a.conexion, { tipo: 'bye' })
    },
  }
}
