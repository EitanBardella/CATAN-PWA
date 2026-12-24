import type { ReactNode } from 'react'
import type { Color, Edificio as Puesto, Evento, PlayerView } from '../../engine/index.ts'
import { Camino, Edificio, Ladron } from '../dibujos.tsx'
import { ESQUINAS } from './geometria.ts'
import type { Geometria, Punto } from './geometria.ts'
import css from './Tablero.module.css'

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
  /** Lo último que pasó: lo recién puesto cae sobre el tablero. */
  eventos?: readonly Evento[]
  /** Va debajo de poblados y ciudades, para no taparlos. */
  children?: ReactNode
}

/** Todo lo que se pone sobre la isla durante la partida. */
export function Piezas({ geo, edificios, caminos, ladron, ladronSeVa = false, colorDe, eventos = [], children }: Props) {
  const nueva = (camino: boolean, lugar: number) =>
    eventos.some((e) => e.tipo === 'construccion' && (e.pieza === 'camino') === camino && e.lugar === lugar) ? css.cae : undefined
  return (
    <>
      {ladron !== null && (
        <polygon points={HEX} transform={mover(geo.centros[ladron]!, ' scale(.965)')} fill="#000" opacity=".28" pointerEvents="none" />
      )}
      {Object.entries(caminos).map(([a, id]) => (
        <g key={a} transform={mover(geo.aristas[Number(a)]!.medio)}>
          <g className={nueva(true, Number(a))}>
            <Camino color={colorDe(id)} angulo={geo.aristas[Number(a)]!.angulo} />
          </g>
        </g>
      ))}
      {children}
      {Object.entries(edificios).map(([v, e]) => (
        <g key={v} transform={mover(geo.vertices[Number(v)]!)}>
          <g key={e.tipo} className={nueva(false, Number(v))}>
            <Edificio tipo={e.tipo} color={colorDe(e.jugador)} />
          </g>
        </g>
      ))}
      {/* Por CSS y no como atributo, para que vaya caminando de un terreno al otro. */}
      {ladron !== null && (
        <g className={css.ladron} style={{ transform: `translate(${geo.centros[ladron]!.x}px, ${geo.centros[ladron]!.y}px)` }} opacity={ladronSeVa ? 0.4 : 1}>
          {LADRON}
        </g>
      )}
    </>
  )
}
