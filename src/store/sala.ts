// Partidas online. Todos, también quien hospeda, juegan a través de un `Invitado`: a la pantalla solo llega su vista.
import type { Color } from '../engine/index.ts'
import { crearAnfitrion } from '../net/anfitrion.ts'
import type { Anfitrion, Arbitro } from '../net/anfitrion.ts'
import { crearInvitado, SE_CORTO, tokenNuevo } from '../net/invitado.ts'
import type { EstadoInvitado, Invitado } from '../net/invitado.ts'
import { porPeer } from '../net/peer.ts'
import type { Opciones, Reaccion } from '../net/protocolo.ts'
import { enlazar, ErrorDeRed } from '../net/transporte.ts'
import type { Conexion, Transporte } from '../net/transporte.ts'
import { borrar, leer, miToken } from './guardado.ts'
import type { Guardado } from './guardado.ts'
import { ponerRed, recordar, retomarLocal, useMesa } from './mesa.ts'

/** Sin letras ni números que se confundan al dictarlos. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LARGO_CODIGO = 6
/** Cuánto se espera antes de cada intento de volver. Del último en adelante, siempre igual. */
const ESPERAS = [1_000, 2_000, 5_000, 10_000]
/**
 * Al recargar, el servidor puede tardar hasta un minuto en notar que la sala anterior ya no está, y mientras tanto el
 * código figura ocupado.
 */
const LIBERAR = { veces: 25, espera: 3_000 }

let transporte: Transporte = porPeer
let anfitrion: Anfitrion | null = null
let invitado: Invitado | null = null

const codigoNuevo = () => [...crypto.getRandomValues(new Uint8Array(LARGO_CODIGO))].map((n) => LETRAS[n % LETRAS.length]).join('')
/** Acepta el código solo, en minúsculas o con el enlace entero alrededor. */
export const leerCodigo = (texto: string) => texto.toUpperCase().match(/(?:SALA=|^\s*)([A-Z0-9]{6})\s*$/)?.[1] ?? null
export const enlaceDe = (codigo: string) => `${location.origin}${location.pathname}#sala=${codigo}`

const avisar = (aviso: string) => useMesa.setState({ aviso })
const motivoDe = (e: unknown) => (e instanceof ErrorDeRed ? e.message : 'No se pudo conectar. Probá de nuevo.')

const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms))

function publicar(codigo: string, alias: string, { lobby, partida, reaccion, chat, esperando, cortada }: EstadoInvitado): void {
  if (!lobby) {
    // No llegó a entrar.
    if (cortada) {
      const antes = leer()
      useMesa.getState().salir()
      avisar(cortada)
      // Si fue un corte y no un rechazo, lo que se quería retomar sigue en pie.
      if (cortada === SE_CORTO && antes && antes !== 'otra-version') {
        recordar(antes)
        useMesa.setState({ guardada: { codigo, volviendo: false } })
      }
    }
    return
  }
  if (!anfitrion && !useMesa.getState().sala) recordar({ tipo: 'invitado', codigo, alias })
  useMesa.setState(({ aviso, mesa }) => ({
    guardada: null,
    sala: { codigo, soyAnfitrion: anfitrion !== null, cortada, ...lobby },
    mesa: partida && {
      nombres: lobby.jugadores.map((j) => j.nombre),
      vista: partida.vista,
      pistas: partida.pistas,
      registro: partida.registro,
      tapada: false,
      enLinea: {
        soyAnfitrion: anfitrion !== null,
        ausentes: lobby.jugadores.flatMap((j, i) => (j.conectado ? [] : [i])),
        esperando,
        cortada,
        reloj: partida.reloj,
        reaccion,
        chat,
      },
    },
    // Lo que se avisó sobre una situación que ya cambió.
    aviso: partida && mesa && partida.vista !== mesa.vista ? null : aviso,
  }))
  if (cortada === SE_CORTO) void insistir()
}

function sentarse(codigo: string, alias: string, token: string, c: Conexion, cerrar: (pausa: boolean) => void): void {
  const yo = crearInvitado(alias, (e) => invitado === yo && publicar(codigo, alias, e), avisar, token)
  invitado = yo
  ponerRed({
    enviar: yo.enviar,
    revancha: () => anfitrion?.volverALaSala(),
    salir(pausa) {
      invitado = null
      yo.salir()
      cerrar(pausa)
    },
  })
  yo.conectar(c)
}

/** `sigue`: si todavía se quiere, porque abrir tarda y en el medio se puede cancelar. */
async function hospedar(codigo: string, alias: string, red: Transporte, previo?: Arbitro, sigue = () => true): Promise<void> {
  if (!sigue()) return
  const nuevo = crearAnfitrion(undefined, (arbitro) => recordar({ tipo: 'anfitrion', codigo, arbitro }), previo)
  try {
    const cerrarRed = await red.abrir(codigo, (c) => nuevo.conectar(c))
    if (!sigue()) {
      nuevo.cerrar()
      return cerrarRed()
    }
    transporte = red
    anfitrion = nuevo
    const [suya, mia] = enlazar()
    nuevo.conectar(suya)
    // Su token no es el del dispositivo: si abre su propio enlace en otra pestaña, no se saca el lugar.
    sentarse(codigo, alias, previo?.asientos[0]?.token ?? tokenNuevo(), mia, (pausa) => {
      anfitrion = null
      nuevo.cerrar(!pausa)
      setTimeout(cerrarRed, 300) // que llegue el aviso de cierre
    })
  } catch (e) {
    nuevo.cerrar()
    throw e
  }
}

const estaOcupado = (e: unknown) => e instanceof ErrorDeRed && e.codigoOcupado

async function mientrasEsteOcupado(veces: number, espera: number, intentar: () => Promise<void>): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      return await intentar()
    } catch (e) {
      if (!estaOcupado(e) || i === veces) throw e
    }
    await dormir(espera)
  }
}

/** Las dos avisan por `aviso` si no se pudo. */
export async function crearSala(alias: string, red = porPeer): Promise<void> {
  try {
    await mientrasEsteOcupado(3, 0, () => hospedar(codigoNuevo(), alias, red))
  } catch (e) {
    avisar(motivoDe(e))
  }
}

export async function unirse(codigo: string, alias: string, red = porPeer): Promise<void> {
  try {
    await entrar(codigo, alias, red)
  } catch (e) {
    avisar(motivoDe(e))
  }
}

async function entrar(codigo: string, alias: string, red: Transporte, sigue = () => true): Promise<void> {
  const c = await red.unirse(codigo)
  if (!sigue()) return c.cerrar()
  transporte = red
  sentarse(codigo, alias, miToken(), c, () => {})
}

/** Vuelve al mismo asiento después de un corte. */
export async function reconectar(red = transporte): Promise<void> {
  const yo = invitado
  const { sala } = useMesa.getState()
  if (!yo || !sala) return
  try {
    const c = await red.unirse(sala.codigo)
    if (invitado === yo) yo.conectar(c)
    else c.cerrar() // se fue mientras se conectaba
  } catch (e) {
    if (invitado === yo) avisar(motivoDe(e))
  }
}

/** Quién está intentando volver, para que no haya dos intentos a la vez. */
let insistiendo: Invitado | null = null

/** Después de un corte prueba solo, hasta que vuelve o se va. Si la sala se cerró a propósito, no. */
async function insistir(): Promise<void> {
  const yo = invitado
  if (!yo || insistiendo === yo) return
  insistiendo = yo
  const sigue = () => invitado === yo && useMesa.getState().sala?.cortada === SE_CORTO
  for (let i = 0; sigue(); i++) {
    await dormir(ESPERAS[i] ?? ESPERAS.at(-1)!)
    if (sigue()) await reconectar()
  }
  if (insistiendo === yo) insistiendo = null
}

/** Vuelve a lo que se estaba jugando antes de recargar. Si no se puede, queda guardado para probar de nuevo. */
export async function retomar(red = porPeer): Promise<void> {
  const g = leer()
  if (!g || g === 'otra-version' || useMesa.getState().guardada?.volviendo) return
  const guardada = { ...codigoDe(g), volviendo: true }
  useMesa.setState({ guardada, aviso: null })
  const sigue = () => useMesa.getState().guardada === guardada
  try {
    if (g.tipo === 'local') retomarLocal(g)
    else if (g.tipo === 'invitado') await entrar(g.codigo, g.alias, red, sigue)
    else await mientrasEsteOcupado(LIBERAR.veces, LIBERAR.espera, () => hospedar(g.codigo, '', red, g.arbitro, sigue))
  } catch (e) {
    if (!sigue()) return
    useMesa.setState({ guardada: { ...guardada, volviendo: false } })
    avisar(estaOcupado(e) ? 'Esta sala figura abierta en otro lado. Si la tenés en otra pestaña, seguí en esa.' : motivoDe(e))
  }
}

const codigoDe = (g: Guardado) => (g.tipo === 'local' ? {} : { codigo: g.codigo })

/** Al abrir la app. Si había algo empezado lo retoma, salvo que se haya entrado por el enlace de otra sala. */
export function alAbrir(enlace: string, red = porPeer): void {
  const g = leer()
  if (!g) return
  if (g === 'otra-version') {
    borrar()
    return avisar('La app se actualizó y la partida que estaba guardada no se puede seguir con esta versión.')
  }
  const { codigo } = { codigo: undefined, ...codigoDe(g) }
  const delEnlace = leerCodigo(enlace)
  useMesa.setState({ guardada: { ...codigoDe(g), volviendo: false } })
  if (!delEnlace || delEnlace === codigo) void retomar(red)
}

export const elegirColor = (color: Color) => invitado?.preparar({ color })
export const reaccionar = (cual: Reaccion) => invitado?.reaccionar(cual)
/** Devuelve por qué no salió, o `null` si se mandó. */
export const chatear = (texto: string) => (invitado ? invitado.chatear(texto) : SE_CORTO)
export const avisarListo = (listo: boolean) => invitado?.preparar({ listo })
export const cambiarOpciones = (o: Opciones) => anfitrion?.cambiarOpciones(o)
export function empezarOnline(): void {
  const motivo = anfitrion?.empezar()
  if (motivo) avisar(motivo)
}
