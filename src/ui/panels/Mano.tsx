import { CARTAS, RECURSOS } from '../../engine/index.ts'
import type { PlayerView } from '../../engine/index.ts'
import { Icono, IconoRecurso, Insignia } from '../dibujos.tsx'
import { contar } from '../textos.ts'
import css from './paneles.module.css'

export function Mano({ vista, nombres }: { vista: PlayerView; nombres: readonly string[] }) {
  const { yo, jugadores, premios, puntosParaGanar } = vista
  const publico = jugadores[yo.id]!
  const ocultos = yo.puntos - publico.puntos
  return (
    <section aria-label={`Mano de ${nombres[yo.id]}`}>
      <div className={css.yo}>
        <Insignia color={publico.color} size={24} />
        <span className={css.nombre}>{nombres[yo.id]}</span>
        <span className={css.cuentas}>
          <span role="img" aria-label={`${publico.caballeros} caballeros`} data-premio={premios.ejercito === yo.id}><Icono de="caballero" size={18} />{publico.caballeros}</span>
          <span role="img" aria-label={`ruta de ${publico.ruta}`} data-premio={premios.ruta === yo.id}><Icono de="ruta" size={18} />{publico.ruta}</span>
        </span>
        <span className={css.puntos}>
          <b>{yo.puntos}</b> de {puntosParaGanar} puntos{ocultos > 0 && ` (${ocultos} en secreto)`}
        </span>
      </div>
      <ul className={css.mano}>
        {RECURSOS.map((r) => (
          <li key={r} className={css.carta} data-recurso={r} data-mano={r} data-vacia={yo.mano[r] === 0} aria-label={contar(yo.mano[r], r)}>
            <IconoRecurso de={r} size={30} />
            <b key={yo.mano[r]}>{yo.mano[r]}</b>
            <span>{r}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export const cartasEnMano = ({ yo }: PlayerView) => CARTAS.reduce((n, c) => n + yo.desarrollo[c] + yo.nuevas[c], 0)
