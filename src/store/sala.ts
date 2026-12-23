// Partidas online. Todos, también quien hospeda, juegan a través de un `Invitado`: a la pantalla solo llega su vista.
import type { Color } from '../engine/index.ts'
import { crearAnfitrion } from '../net/anfitrion.ts'
import type { Anfitrion } from '../net/anfitrion.ts'
import { crearInvitado } from '../net/invitado.ts'
import type { EstadoInvitado, Invitado } from '../net/invitado.ts'
import { porPeer } from '../net/peer.ts'
import type { Opciones } from '../net/protocolo.ts'
import { enlazar, ErrorDeRed } from '../net/transporte.ts'
import type { Conexion } from '../net/transporte.ts'
import { ponerRed, useMesa } from './mesa.ts'

/** Sin letras ni números que se confundan al dictarlos. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LARGO_CODIGO = 6

let anfitrion: Anfitrion | null = null
let invitado: Invitado | null = null

const codigoNuevo = () => [...crypto.getRandomValues(new Uint8Array(LARGO_CODIGO))].map((n) => LETRAS[n % LETRAS.length]).join('')
/** Acepta el código solo, en minúsculas o con el enlace entero alrededor. */
export const leerCodigo = (texto: string) => texto.toUpperCase().match(/(?:SALA=|^\s*)([A-Z0-9]{6})\s*$/)?.[1] ?? null
export const enlaceDe = (codigo: string) => `${location.origin}${location.pathname}#sala=${codigo}`

const avisar = (aviso: string) => useMesa.setState({ aviso })
const motivoDe = (e: unknown) => (e instanceof ErrorDeRed ? e.message : 'No se pudo conectar. Probá de nuevo.')

function publicar(codigo: string, { lobby, partida, esperando, cortada }: EstadoInvitado): void {
  if (!lobby) {
    // No llegó a entrar.
    if (cortada) {
      useMesa.getState().salir()
      avisar(cortada)
    }
    return
  }
  useMesa.setState(({ aviso, mesa }) => ({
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
      },
    },
    // Lo que se avisó sobre una situación que ya cambió.
    aviso: partida && mesa && partida.vista !== mesa.vista ? null : aviso,
  }))
}

function sentarse(codigo: string, alias: string, c: Conexion, cerrar: () => void): void {
  const yo = crearInvitado(alias, (e) => invitado === yo && publicar(codigo, e), avisar)
  invitado = yo
  ponerRed({
    enviar: yo.enviar,
    revancha: () => anfitrion?.volverALaSala(),
    salir() {
      invitado = null
      yo.salir()
      cerrar()
    },
  })
  yo.conectar(c)
}

/** Las dos avisan por `aviso` si no se pudo. */
export async function crearSala(alias: string, red = porPeer): Promise<void> {
  const nuevo = crearAnfitrion()
  try {
    for (let intento = 1; ; intento++) {
      const codigo = codigoNuevo()
      try {
        const cerrarRed = await red.abrir(codigo, (c) => nuevo.conectar(c))
        anfitrion = nuevo
        const [suya, mia] = enlazar()
        nuevo.conectar(suya)
        return sentarse(codigo, alias, mia, () => {
          anfitrion = null
          nuevo.cerrar()
          setTimeout(cerrarRed, 300) // que llegue el aviso de cierre
        })
      } catch (e) {
        if (!(e instanceof ErrorDeRed && e.codigoOcupado) || intento === 3) throw e
      }
    }
  } catch (e) {
    nuevo.cerrar()
    avisar(motivoDe(e))
  }
}

export async function unirse(codigo: string, alias: string, red = porPeer): Promise<void> {
  try {
    sentarse(codigo, alias, await red.unirse(codigo), () => {})
  } catch (e) {
    avisar(motivoDe(e))
  }
}

/** Vuelve al mismo asiento después de un corte. */
export async function reconectar(red = porPeer): Promise<void> {
  const yo = invitado
  const { sala } = useMesa.getState()
  if (!yo || !sala) return
  try {
    const c = await red.unirse(sala.codigo)
    if (invitado === yo) yo.conectar(c)
    else c.cerrar() // se fue mientras se conectaba
  } catch (e) {
    avisar(motivoDe(e))
  }
}

export const elegirColor = (color: Color) => invitado?.preparar({ color })
export const avisarListo = (listo: boolean) => invitado?.preparar({ listo })
export const cambiarOpciones = (o: Opciones) => anfitrion?.cambiarOpciones(o)
export function empezarOnline(): void {
  const motivo = anfitrion?.empezar()
  if (motivo) avisar(motivo)
}
