import { RECURSOS } from '../engine/index.ts'
import type { Recursos } from '../engine/index.ts'

export const cantidadDe = (r: Recursos) => RECURSOS.reduce((n, x) => n + r[x], 0)
/** De las 36 tiradas posibles con dos dados, cuántas suman ese número. */
export const combinaciones = (ficha: number) => 6 - Math.abs(7 - ficha)
