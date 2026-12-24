import type { Dados as Tirada } from '../../engine/index.ts'
import { CaraDado } from '../dibujos.tsx'
import css from './Dados.module.css'

/** Las seis caras con `n` al frente. Las opuestas suman 7, como en un dado de verdad. */
function caras(n: number): number[] {
  const [a, b] = [1, 2, 3].filter((x) => x !== n && x !== 7 - n) as [number, number]
  return [n, 7 - n, a, 7 - a, b, 7 - b]
}

/**
 * Entran rodando por la izquierda, cruzan la mesa y quedan en la esquina. Es solo un dibujo encima del tablero: no
 * recibe toques y nada espera a que termine. Para que rueden de nuevo, cambiarles la `key`.
 */
export function Dados({ de, nombre = 'Dados' }: { de: Tirada; nombre?: string }) {
  return (
    <div className={css.dados} role="img" aria-label={`${nombre}: ${de[0]} y ${de[1]}`}>
      <div className={css.lugar}>
        {de.map((n, i) => (
          <span key={i} className={css.dado}>
            <span className={css.cubo}>
              {caras(n).map((c) => <CaraDado key={c} n={c} />)}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}
