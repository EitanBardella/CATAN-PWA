import { RECURSOS } from '../../engine/index.ts'
import type { Recursos } from '../../engine/index.ts'
import { cantidadDe } from '../cuentas.ts'
import { IconoRecurso } from '../dibujos.tsx'
import css from './paneles.module.css'

interface Props {
  valor: Recursos
  /** Máximo de cada recurso. `Infinity` si no hay. */
  tope: Recursos
  /** Máximo entre todos. */
  total: number
  alCambiar(valor: Recursos): void
}

/** Elegir varias cartas: tocar la carta suma y el botón de abajo saca. */
export function Cantidades({ valor, tope, total, alCambiar }: Props) {
  const lleno = cantidadDe(valor) >= total
  return (
    <ul className={css.mano}>
      {RECURSOS.map((r) => (
        <li key={r}>
          <button
            className={css.carta}
            data-recurso={r}
            data-vacia={tope[r] === 0}
            disabled={lleno || valor[r] >= tope[r]}
            aria-label={`Sumar ${r}: ${valor[r]}${tope[r] === Infinity ? '' : ` de ${tope[r]}`}`}
            onClick={() => alCambiar({ ...valor, [r]: valor[r] + 1 })}
          >
            <IconoRecurso de={r} size={30} />
            <b>{valor[r]}{tope[r] !== Infinity && `/${tope[r]}`}</b>
            <span>{r}</span>
          </button>
          <button
            className={css.sacar}
            disabled={valor[r] === 0}
            aria-label={`Sacar ${r}`}
            onClick={() => alCambiar({ ...valor, [r]: valor[r] - 1 })}
          >
            −
          </button>
        </li>
      ))}
    </ul>
  )
}
