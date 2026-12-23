// Transporte real: WebRTC con PeerJS. El PeerServer público solo presenta a las dos partes; la partida va directo
// entre dispositivos. Si las redes no dejan, pasa por el TURN de `turn.ts`. Los que trae PeerJS no se usan: no tenían
// dirección en el DNS el 23/12/2026.
import type { DataConnection } from 'peerjs'
import { ErrorDeRed, NO_HAY_SALA } from './transporte.ts'
import type { Conexion, Transporte } from './transporte.ts'
import { servidoresIce } from './turn.ts'

/** El PeerServer es compartido con otras apps: el prefijo evita choques. */
const PREFIJO = 'mesa-de-hexagonos-'
const ESPERA = 20_000
const REINTENTO = 3_000

const SIN_SERVIDOR = 'No se pudo llegar al servidor que conecta a los jugadores. Revisá tu internet y probá de nuevo.'
const SIN_CAMINO =
  'La sala existe, pero tu dispositivo no logró conectarse. Probá cambiando de red: de wifi a datos móviles, o al revés.'

/** Se carga recién al usarlo: en un solo celular no hace falta. */
async function crearPeer(id: string) {
  const cargar = import('peerjs').catch(() => {
    throw new ErrorDeRed(SIN_SERVIDOR)
  })
  const [{ Peer }, iceServers] = await Promise.all([cargar, servidoresIce()])
  return new Peer(id, { config: { iceServers } })
}

const idAlAzar = () => PREFIJO + crypto.getRandomValues(new Uint8Array(12)).join('')

function envolver(dc: DataConnection, alCerrar = () => {}): Conexion {
  const c: Conexion = {
    enviar: (texto) => {
      if (dc.open) void dc.send(texto)
    },
    cerrar: () => dc.close(),
    alRecibir: () => {},
    alCerrar: () => {},
  }
  dc.on('data', (datos) => {
    if (typeof datos === 'string') c.alRecibir(datos)
  })
  dc.on('close', () => {
    c.alCerrar()
    alCerrar()
  })
  dc.on('error', () => dc.close())
  return c
}

export const porPeer: Transporte = {
  async abrir(codigo, alConectar) {
    const peer = await crearPeer(PREFIJO + codigo)
    peer.on('connection', (dc) => alConectar(envolver(dc)))
    await new Promise<void>((listo, fallar) => {
      const reloj = setTimeout(() => fallar(new ErrorDeRed(SIN_SERVIDOR)), ESPERA)
      peer.on('open', () => {
        clearTimeout(reloj)
        listo()
      })
      peer.on('error', (e) => {
        clearTimeout(reloj)
        fallar(new ErrorDeRed(SIN_SERVIDOR, e.type === 'unavailable-id'))
      })
    }).catch((e: unknown) => {
      peer.destroy()
      throw e
    })
    // Si se cae el servidor, los que ya están siguen jugando; se vuelve a anotar para que puedan entrar los demás.
    let reintento: ReturnType<typeof setTimeout> | undefined
    const anotarse = () => {
      clearTimeout(reintento)
      reintento = setTimeout(() => {
        if (!peer.destroyed && peer.disconnected) peer.reconnect()
      }, REINTENTO)
    }
    peer.on('disconnected', anotarse)
    if (peer.disconnected) anotarse()
    return () => {
      clearTimeout(reintento)
      peer.off('disconnected', anotarse)
      peer.destroy()
    }
  },

  async unirse(codigo) {
    const peer = await crearPeer(idAlAzar())
    return new Promise<Conexion>((listo, fallar) => {
      let motivo = SIN_SERVIDOR
      const rendirse = () => {
        clearTimeout(reloj)
        peer.destroy()
        fallar(new ErrorDeRed(motivo))
      }
      const reloj = setTimeout(rendirse, ESPERA)
      peer.on('open', () => {
        motivo = SIN_CAMINO
        // `raw`: los mensajes ya van como texto, y el `json` de PeerJS no admite más de 16 KB.
        const dc = peer.connect(PREFIJO + codigo, { serialization: 'raw', reliable: true })
        const c = envolver(dc, () => peer.destroy())
        dc.on('open', () => {
          clearTimeout(reloj)
          peer.off('error', alFallar)
          listo(c)
        })
        dc.on('error', rendirse)
      })
      const alFallar = (e: { type: string }) => {
        if (e.type === 'peer-unavailable') motivo = NO_HAY_SALA
        rendirse()
      }
      peer.on('error', alFallar)
    })
  },
}
