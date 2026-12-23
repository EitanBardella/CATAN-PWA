// Por dónde se conectan los dispositivos cuando no pueden hacerlo directo. No depende de un proveedor: `VITE_TURN` es la
// dirección que entrega los servidores, o la lista misma en JSON. Las opciones están en docs/turn.md.
import { z } from 'zod'

/** Alcanza si las redes dejan conectar directo. No retransmiten nada, así que no necesitan cuenta. */
const STUN: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
/** Hay credenciales que vencen, así que no se guardan mucho; pero al reintentar no hace falta pedirlas cada vez. */
const VIGENCIA = 60 * 60_000
const ESPERA = 5_000

const lista = z.array(
  z.object({
    urls: z.union([z.string(), z.array(z.string())]),
    username: z.string().exactOptional(),
    credential: z.string().exactOptional(),
  }),
)
/** Unos proveedores contestan la lista sola y otros adentro de `iceServers`. */
const respuesta = z.union([lista, z.object({ iceServers: lista }).transform((r) => r.iceServers)])

let ultima: { hasta: number; servidores: RTCIceServer[] } | null = null

/** Nunca falla: sin TURN, o si no contesta, se intenta igual la conexión directa. */
export async function servidoresIce(config: string | undefined = import.meta.env['VITE_TURN'] as string | undefined): Promise<RTCIceServer[]> {
  if (!config) return STUN
  if (ultima && Date.now() < ultima.hasta) return ultima.servidores
  try {
    const datos: unknown = config.startsWith('https://')
      ? await fetch(config, { signal: AbortSignal.timeout(ESPERA) }).then((r) => r.json())
      : JSON.parse(config)
    const servidores = [...STUN, ...respuesta.parse(datos)]
    ultima = { hasta: Date.now() + VIGENCIA, servidores }
    return servidores
  } catch (e) {
    console.warn('No se pudo usar el TURN configurado.', e)
    return STUN
  }
}
