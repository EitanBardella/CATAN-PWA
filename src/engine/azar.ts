/**
 * Generador sfc32. Son 128 bits de estado, y no 32, para que un invitado no pueda deducir la semilla
 * probando todas las posibles contra el tablero que ve.
 */
export type Azar = [number, number, number, number]

export function crearAzar(semilla: string): Azar {
  // cyrb128: reparte el texto en cuatro palabras de 32 bits.
  let [a, b, c, d] = [1779033703, 3144134277, 1013904242, 2773480762]
  for (let i = 0; i < semilla.length; i++) {
    const k = semilla.charCodeAt(i)
    a = b ^ Math.imul(a ^ k, 597399067)
    b = c ^ Math.imul(b ^ k, 2869860233)
    c = d ^ Math.imul(c ^ k, 951274213)
    d = a ^ Math.imul(d ^ k, 2716044179)
  }
  const azar: Azar = [a | 0, b | 0, c | 0, d | 0]
  for (let i = 0; i < 15; i++) siguiente(azar)
  return azar
}

function siguiente(azar: Azar): number {
  const [a, b, c, d] = azar
  const t = (((a + b) | 0) + d) | 0
  azar[0] = b ^ (b >>> 9)
  azar[1] = (c + (c << 3)) | 0
  azar[2] = (((c << 21) | (c >>> 11)) + t) | 0
  azar[3] = (d + 1) | 0
  return t >>> 0
}

/** Entero de 0 a n-1. Avanza el generador recibido. */
export const entero = (azar: Azar, n: number): number => Math.floor((siguiente(azar) / 2 ** 32) * n)

export const tirarDados = (azar: Azar): [number, number] => [entero(azar, 6) + 1, entero(azar, 6) + 1]

export function barajar<T>(azar: Azar, lista: readonly T[]): T[] {
  const resto = [...lista]
  const salida: T[] = []
  while (resto.length > 0) salida.push(...resto.splice(entero(azar, resto.length), 1))
  return salida
}
