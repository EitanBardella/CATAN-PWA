// Mensajes entre anfitrión e invitados (tabla “Protocolo” de docs/plan.md). Todo lo que llega pasa por `leer`.
import { z } from 'zod'
import { CARTAS, COLORES, PIEZAS, PUNTOS_ELEGIBLES, RECURSOS, TERRENOS } from '../engine/index.ts'
import type { Action, ActionHints, Evento, Pieza, PlayerView } from '../engine/index.ts'

/** Se sube con cada cambio que no se entienda con la versión anterior, incluidas las reglas. Una partida guardada con otra versión se descarta. */
export const VERSION = 8

export const LARGO_ALIAS = 12

/** Límites del chat: caracteres por mensaje, y cuántos mensajes por persona cada tantos milisegundos. */
export const CHAT = { largo: 200, cuantos: 5, cada: 10_000 } as const
/** Para contestar de un toque, sin escribir. */
export const REACCIONES = ['bien', 'no', 'suerte', 'risa', 'gracias', 'dale'] as const
export type Reaccion = (typeof REACCIONES)[number]
/** Segundos por turno. Es un aviso y no una regla: cuando se acaba, nadie juega por nadie. */
export const TEMPORIZADORES = [60, 120, 180] as const

// --- Piezas del motor ---

/** Asientos, lugares del tablero y cantidades. */
const n = z.int().min(0)
const color = z.enum(COLORES)
const recurso = z.enum(RECURSOS)
const carta = z.enum(CARTAS)
const pieza = z.enum(Object.keys(PIEZAS) as [Pieza, ...Pieza[]])
const recursos = z.record(recurso, n)
const cartas = z.record(carta, n)
const dados = z.tuple([n, n])
/** Las claves numéricas viajan como texto. */
const porId = <T extends z.ZodType>(valor: T) => z.record(z.string().regex(/^\d+$/), valor)
const tipo = <T extends string>(t: T) => ({ tipo: z.literal(t) })

const accion = z.discriminatedUnion('tipo', [
  z.object(tipo('tirar-inicial')),
  z.object(tipo('tirar')),
  z.object({ ...tipo('descartar'), cartas: recursos }),
  z.object({ ...tipo('mover-ladron'), hex: n, victima: n.nullable() }),
  z.object({ ...tipo('construir-camino'), arista: n }),
  z.object({ ...tipo('construir-poblado'), vertice: n }),
  z.object({ ...tipo('construir-ciudad'), vertice: n }),
  z.object(tipo('comprar-carta')),
  z.object(tipo('jugar-caballero')),
  z.object(tipo('jugar-caminos')),
  z.object({ ...tipo('jugar-abundancia'), recursos: z.array(recurso).max(2) }),
  z.object({ ...tipo('jugar-monopolio'), recurso }),
  z.object({ ...tipo('comerciar-banco'), doy: recurso, pido: recurso }),
  z.object({ ...tipo('ofrecer'), doy: recursos, pido: recursos }),
  z.object(tipo('retirar-oferta')),
  z.object({ ...tipo('responder-oferta'), oferta: n, acepta: z.boolean() }),
  z.object({ ...tipo('cerrar-trato'), oferta: n, con: n }),
  z.object(tipo('terminar-turno')),
]) satisfies z.ZodType<Action>

const secreto = z.object({ para: z.array(n), carta: z.union([recurso, carta]) }).exactOptional()
const faseLibre = z.enum(['tirar', 'accion', 'accion-emparejada'])

const evento = z.discriminatedUnion('tipo', [
  z.object({ ...tipo('tirada-inicial'), jugador: n, dados }),
  z.object({ ...tipo('empieza'), jugador: n }),
  z.object({ ...tipo('tirada'), jugador: n, dados }),
  z.object({ ...tipo('produccion'), cobros: z.array(recursos), faltantes: z.array(recurso) }),
  z.object({ ...tipo('descarte'), jugador: n, cantidad: n }),
  z.object({ ...tipo('ladron'), jugador: n, hex: n }),
  z.object({ ...tipo('robo'), jugador: n, victima: n, cantidad: z.literal([0, 1]), secreto }),
  z.object({ ...tipo('construccion'), jugador: n, pieza, lugar: n }),
  z.object({ ...tipo('compra'), jugador: n, secreto }),
  z.object({ ...tipo('carta-jugada'), jugador: n, carta }),
  z.object({ ...tipo('abundancia'), jugador: n, recursos: z.array(recurso) }),
  z.object({ ...tipo('monopolio'), jugador: n, recurso, cantidades: z.array(n) }),
  z.object({ ...tipo('comercio'), jugador: n, con: z.union([n, z.literal('banco')]), entrega: recursos, recibe: recursos }),
  z.object({ ...tipo('premio'), premio: z.enum(['ruta', 'ejercito']), jugador: n.nullable() }),
  z.object({ ...tipo('turno'), jugador: n, fase: faseLibre }),
  z.object({ ...tipo('victoria'), jugador: n, puntos: n, cartasDePunto: n }),
]) satisfies z.ZodType<Evento>

const fase = z.discriminatedUnion('tipo', [
  z.object({ ...tipo('sorteo'), pendientes: z.array(n) }),
  z.object({ ...tipo('poblado-inicial'), paso: n }),
  z.object({ ...tipo('camino-inicial'), paso: n, vertice: n }),
  z.object({ tipo: faseLibre }),
  z.object({ ...tipo('descartar'), pendientes: porId(n) }),
  z.object({ ...tipo('mover-ladron'), volverA: faseLibre }),
  z.object({ ...tipo('caminos-gratis'), restantes: n, volverA: faseLibre }),
  z.object({ ...tipo('fin'), ganador: n }),
])

const opciones = z.object({
  jugadores: z.int().min(3).max(6),
  escenario: z.enum(['inicial', 'variable']),
  puntosParaGanar: z.literal(PUNTOS_ELEGIBLES),
  numeros: z.enum(['espiral', 'sorteados']).exactOptional(),
  /** Si falta, sin límite. */
  temporizador: z.literal(TEMPORIZADORES).exactOptional(),
})

/** Un campo nuevo de la vista que no se agregue acá se pierde en el camino: lo controla `tests/net/privacidad.ts`. */
const vista = z.object({
  config: opciones.omit({ temporizador: true }).extend({ colores: z.array(color).readonly().exactOptional(), puntosParaGanar: n.exactOptional() }),
  modulos: z.array(z.string()),
  tablero: z.object({
    hexes: z.array(z.object({ q: z.int(), r: z.int(), terreno: z.enum(TERRENOS), ficha: n.nullable() })).readonly(),
    puertos: z.array(z.object({ arista: n, tipo: z.union([recurso, z.literal('3:1')]) })).readonly(),
  }),
  ladron: n,
  edificios: porId(z.object({ jugador: n.nullable(), tipo: z.enum(['poblado', 'ciudad']) })),
  caminos: porId(n),
  colorAusente: color.nullable(),
  banco: recursos,
  premios: z.object({ ruta: n.nullable(), ejercito: n.nullable() }),
  puntosParaGanar: n,
  tiradaInicial: z.array(z.array(dados)),
  dados: dados.nullable(),
  turno: z.object({ numero: n, de: n, activo: n, cartaJugada: z.boolean() }),
  fase,
  ofertas: z.array(z.object({ id: n, de: n, doy: recursos, pido: recursos, respuestas: porId(z.boolean()) })),
  estadisticas: z.object({ tiradas: z.array(n), producido: z.array(recursos) }),
  eventos: z.array(evento),
  jugadores: z.array(
    z.object({ color, cartas: n, desarrollo: n, caballeros: n, ruta: n, piezas: z.record(pieza, n), puntos: n }),
  ),
  mazo: n,
  yo: z.object({ id: n, mano: recursos, desarrollo: cartas, nuevas: cartas, puntos: n }),
}) satisfies z.ZodType<PlayerView>

const pistas = z.object({ acciones: z.array(accion), descartar: n, ofrecer: z.boolean() }) satisfies z.ZodType<ActionHints>

// --- Mensajes ---

const alias = z.string().max(200).transform(limpiarAlias)
const textoDeChat = z.string().max(1000).transform(limpiarChat).pipe(z.string().min(1))
/** `n` sube con cada mensaje y no vuelve a empezar: con él se sabe cuáles faltan leer. */
const mensaje = z.object({ n, de: n, texto: z.string() })
export type Mensaje = z.output<typeof mensaje>

export function limpiarAlias(texto: string): string {
  return limpiar(texto, LARGO_ALIAS)
}
export function limpiarChat(texto: string): string {
  return limpiar(texto, CHAT.largo)
}

/** Sin caracteres invisibles ni que cambien el sentido del texto. */
function limpiar(texto: string, largo: number): string {
  const limpio = texto.normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()
  return [...limpio].slice(0, largo).join('').trim()
}

/** Si entra otro mensaje, lo anota en `horas`, que tiene cuándo se mandaron los últimos. */
export function cabeOtro(horas: number[], ahora: number, cada: number = CHAT.cada): boolean {
  while (horas.length > 0 && ahora - horas[0]! >= cada) horas.shift()
  if (horas.length >= CHAT.cuantos) return false
  horas.push(ahora)
  return true
}

const deInvitado = z.discriminatedUnion('tipo', [
  z.object({ ...tipo('hello'), version: z.literal(VERSION), alias, token: z.string().min(16).max(64) }),
  /** En la sala: elegir color o avisar que está listo. `revision`: la de las opciones que estaba mirando. */
  z.object({ ...tipo('ready'), revision: n, color: color.exactOptional(), listo: z.boolean().exactOptional() }),
  z.object({ ...tipo('intent'), actionId: n, baseVersion: n, accion }),
  z.object({ ...tipo('emote'), cual: z.enum(REACCIONES) }),
  z.object({ ...tipo('chat'), texto: textoDeChat }),
  z.object(tipo('pong')),
  z.object(tipo('bye')),
])

const deAnfitrion = z.discriminatedUnion('tipo', [
  z.object({ ...tipo('reject'), motivo: z.enum(['llena', 'empezada', 'version', 'otra-pestana']) }),
  z.object({
    ...tipo('lobby'),
    /** Asiento de quien lo recibe. */
    yo: n,
    jugadores: z.array(z.object({ nombre: z.string(), color, listo: z.boolean(), conectado: z.boolean() })),
    opciones,
    /** Sube cada vez que cambian las opciones. */
    revision: n,
    enPartida: z.boolean(),
  }),
  z.object({
    ...tipo('view'),
    version: n,
    /** Último `actionId` de este invitado que se resolvió, bien o mal. */
    recibida: n,
    vista,
    pistas,
    /** Segundos por turno y milisegundos que lleva este. */
    reloj: z.object({ limite: n, lleva: n }).exactOptional(),
    /** Solo al entrar o volver: lo que pasó antes. */
    registro: z.array(evento).exactOptional(),
    chat: z.array(mensaje).exactOptional(),
  }),
  z.object({ ...tipo('error'), actionId: n, motivo: z.string() }),
  z.object({ ...tipo('emote'), de: n, cual: z.enum(REACCIONES) }),
  mensaje.extend(tipo('chat')),
  z.object(tipo('ping')),
  z.object(tipo('bye')),
])

export type DeInvitado = z.output<typeof deInvitado>
export type DeAnfitrion = z.output<typeof deAnfitrion>
export type Opciones = z.output<typeof opciones>
export type Lobby = Omit<Extract<DeAnfitrion, { tipo: 'lobby' }>, 'tipo'>
export type Rechazo = Extract<DeAnfitrion, { tipo: 'reject' }>['motivo']

/** `null` si no es un mensaje válido. */
function leer<T>(esquema: z.ZodType<T>, texto: string): T | null {
  try {
    return esquema.safeParse(JSON.parse(texto)).data ?? null
  } catch {
    return null // no era JSON
  }
}

export const leerDeInvitado = (texto: string) => leer(deInvitado, texto)
export const leerDeAnfitrion = (texto: string) => leer(deAnfitrion, texto)

/** Un `hello` de otra versión no se entiende, pero hay que poder contestarle por qué no entra. */
export const esDeOtraVersion = (texto: string) => {
  const m = leer(z.object({ ...tipo('hello'), version: z.number() }), texto)
  return m !== null && m.version !== VERSION
}
