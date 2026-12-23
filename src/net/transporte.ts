/** Un canal entre dos dispositivos. Entrega en orden y sin pérdidas mientras está abierto. */
export interface Conexion {
  enviar(texto: string): void
  /** Avisa por `alCerrar` en las dos puntas. */
  cerrar(): void
  /** Los pone quien la usa, apenas la recibe. */
  alRecibir: (texto: string) => void
  alCerrar: () => void
}

export interface Transporte {
  /** Falla con `ErrorDeRed` si el código está ocupado o no hay red. Devuelve cómo cerrarla. */
  abrir(codigo: string, alConectar: (c: Conexion) => void): Promise<() => void>
  unirse(codigo: string): Promise<Conexion>
}

/** El mensaje se le puede mostrar a quien juega. */
export class ErrorDeRed extends Error {
  constructor(
    mensaje: string,
    readonly codigoOcupado = false,
  ) {
    super(mensaje)
  }
}

/** Cada cuánto se manda un latido y cuánto silencio alcanza para dar por perdida una conexión. */
export const LATIDO = 5_000
export const SILENCIO = 15_000

/** `alDespertar`: el dispositivo estuvo suspendido y ese silencio no fue culpa de los demás. Devuelve cómo pararlo. */
export function latir(cada: () => void, alDespertar: () => void): () => void {
  let anterior = Date.now()
  const reloj = setInterval(() => {
    const ahora = Date.now()
    if (ahora - anterior > 2 * LATIDO) alDespertar()
    anterior = ahora
    cada()
  }, LATIDO)
  return () => clearInterval(reloj)
}

export const NO_HAY_SALA = 'No hay ninguna sala abierta con ese código. Revisalo, o pedile a quien la creó que la deje abierta.'

/** Las dos puntas de un canal dentro de la misma página. Como en la red, nada llega en el acto. */
export function enlazar(): [Conexion, Conexion] {
  let abierta = true
  const nueva = (otra: () => Conexion): Conexion => ({
    enviar(texto) {
      if (abierta) queueMicrotask(() => abierta && otra().alRecibir(texto))
    },
    cerrar() {
      if (!abierta) return
      abierta = false
      a.alCerrar()
      b.alCerrar()
    },
    alRecibir: () => {},
    alCerrar: () => {},
  })
  const a: Conexion = nueva(() => b)
  const b: Conexion = nueva(() => a)
  return [a, b]
}

/** Para las pruebas: la misma interfaz que PeerJS, sin red. */
export function enMemoria(): Transporte {
  const salas = new Map<string, (c: Conexion) => void>()
  return {
    async abrir(codigo, alConectar) {
      if (salas.has(codigo)) throw new ErrorDeRed('Ese código está ocupado.', true)
      const conexiones: Conexion[] = []
      salas.set(codigo, (c) => {
        conexiones.push(c)
        alConectar(c)
      })
      return () => {
        salas.delete(codigo)
        for (const c of conexiones) c.cerrar()
      }
    },
    async unirse(codigo) {
      const alConectar = salas.get(codigo)
      if (!alConectar) throw new ErrorDeRed(NO_HAY_SALA)
      const [suya, mia] = enlazar()
      alConectar(suya)
      return mia
    },
  }
}
