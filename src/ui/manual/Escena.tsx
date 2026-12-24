import { COLORES } from '../../engine/index.ts'
import { geometria } from '../board/geometria.ts'
import { Isla } from '../board/Isla.tsx'
import { mover, Piezas } from '../board/Piezas.tsx'
import { DIAGRAMAS } from './diagramas.ts'
import type { NombreDiagrama } from './diagramas.ts'

/** Mar que sobra alrededor si no hay puertos que mostrar. */
const RECORTE = 0.75

export function Escena({ de, descripcion }: { de: NombreDiagrama; descripcion: string }) {
  const { tablero, marcas, ...piezas } = DIAGRAMAS[de]
  const geo = geometria(tablero)
  const { x, y, w, h } = geo.total
  const k = tablero.puertos.length > 0 ? 0 : RECORTE
  return (
    <svg viewBox={`${x + k} ${y + k} ${w - 2 * k} ${h - 2 * k}`} role="img" aria-label={descripcion}>
      <Isla tablero={tablero} geo={geo} fija />
      <Piezas geo={geo} {...piezas} colorDe={(j) => COLORES[j ?? 0]!} />
      {marcas.map(({ en, id, puede }) => (
        <g key={`${en}-${id}`} transform={mover(en === 'vertices' ? geo.vertices[id]! : geo.aristas[id]!.medio)}>
          <circle r=".2" fill={puede ? '#2b6549' : '#b3190f'} stroke="#fff" strokeWidth=".05" />
          <path
            d={puede ? 'M-.09.01-.02.08.1-.07' : 'M-.07-.07.07.07M.07-.07-.07.07'}
            fill="none"
            stroke="#fff"
            strokeWidth=".055"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  )
}
