import type { ReactNode } from 'react'
import type { Color, Edificio as Puesto, PlayerView } from '../../engine/index.ts'
import { Camino, Edificio, Ladron } from '../dibujos.tsx'
import { ESQUINAS } from './geometria.ts'
import type { Geometria, Punto } from './geometria.ts'

export const HEX = ESQUINAS.map(({ x, y }) => `${x} ${y}`).join(' ')
export const mover = ({ x, y }: Punto, resto = '') => `translate(${x} ${y})${resto}`

/** Al costado de la ficha: así no tapa el número ni las piezas de los vértices. */
export const LADRON = <g transform="translate(-.48 .06) scale(.85)"><Ladron /></g>

interface Props extends Pick<PlayerView, 'edificios' | 'caminos'> {
  geo: Geometria
  /** Hexágono, o `null` para no mostrarlo. */
  ladron: number | null
  /** Se está eligiendo otro lugar para el ladrón. */
  ladronSeVa?: boolean
  colorDe(jugador: Puesto['jugador']): Color
  /** Va debajo de poblados y ciudades, para no taparlos. */
  children?: ReactNode
}

/** Todo lo que se pone sobre la isla durante la partida. */
export function Piezas({ geo, edificios, caminos, ladron, ladronSeVa = false, colorDe, children }: Props) {
  return (
    <>
      {ladron !== null && (
        <polygon points={HEX} transform={mover(geo.centros[ladron]!, ' scale(.965)')} fill="#000" opacity=".28" pointerEvents="none" />
      )}
      {Object.entries(caminos).map(([a, id]) => (
        <g key={a} transform={mover(geo.aristas[Number(a)]!.medio)}>
          <Camino color={colorDe(id)} angulo={geo.aristas[Number(a)]!.angulo} />
        </g>
      ))}
      {children}
      {Object.entries(edificios).map(([v, e]) => (
        <g key={v} transform={mover(geo.vertices[Number(v)]!)}>
          <Edificio tipo={e.tipo} color={colorDe(e.jugador)} />
        </g>
      ))}
      {ladron !== null && <g transform={mover(geo.centros[ladron]!)} opacity={ladronSeVa ? 0.4 : 1}>{LADRON}</g>}
    </>
  )
}
