import { PIEZAS, PUNTOS, RECURSOS } from '../engine/index.ts'
import type { JugadorId, PlayerView, Recursos } from '../engine/index.ts'

export const cantidadDe = (r: Recursos) => RECURSOS.reduce((n, x) => n + r[x], 0)
/** De las 36 tiradas posibles con dos dados, cuántas suman ese número. */
export const combinaciones = (ficha: number) => 6 - Math.abs(7 - ficha)

/** De dónde salen los puntos a la vista de un jugador. Lo que no es pieza ni premio son cartas de punto. */
export function desglose({ premios, jugadores }: Pick<PlayerView, 'premios' | 'jugadores'>, id: JugadorId) {
  const { piezas, puntos } = jugadores[id]!
  const poblados = (PIEZAS.poblado - piezas.poblado) * PUNTOS.poblado
  const ciudades = (PIEZAS.ciudad - piezas.ciudad) * PUNTOS.ciudad
  const ruta = premios.ruta === id ? PUNTOS.ruta : 0
  const ejercito = premios.ejercito === id ? PUNTOS.ejercito : 0
  return { poblados, ciudades, ruta, ejercito, cartas: puntos - poblados - ciudades - ruta - ejercito }
}
