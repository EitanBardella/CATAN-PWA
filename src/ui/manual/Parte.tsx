import { COSTOS, PRODUCE, RECURSOS, TERRENOS } from '../../engine/index.ts'
import { Icono, IconoPieza, IconoRecurso } from '../dibujos.tsx'
import { listar, PIEZA, TERRENO } from '../textos.ts'
import type { Bloque } from './contenido.ts'
import { Escena } from './Escena.tsx'
import css from './Manual.module.css'

/** Un pedazo de una sección: un párrafo, una lista, un diagrama. */
export function Parte({ de }: { de: Bloque }) {
  if (typeof de === 'string') return <p>{de}</p>
  if ('lista' in de) return <ul className={css.lista}>{de.lista.map((t) => <li key={t}>{t}</li>)}</ul>
  if ('pasos' in de) return <ol className={css.pasos}>{de.pasos.map((t) => <li key={t}>{t}</li>)}</ol>
  if ('ejemplo' in de) return <p className={css.ejemplo}><b>Ejemplo.</b> {de.ejemplo}</p>
  if ('diagrama' in de) {
    return (
      <figure className={css.diagrama}>
        <Escena de={de.diagrama} descripcion={de.pie} />
        <figcaption>{de.pie}</figcaption>
      </figure>
    )
  }
  if (de.ver === 'terrenos') {
    return (
      <ul className={css.terrenos}>
        {TERRENOS.map((t) => {
          const r = PRODUCE[t]
          return <li key={t}>{r ? <IconoRecurso de={r} size={32} /> : <span />}<span>{TERRENO[t]}: <b>{r ?? 'nada'}</b></span></li>
        })}
      </ul>
    )
  }
  return (
    <ul className={css.costos}>
      {(['camino', 'poblado', 'ciudad', 'desarrollo'] as const).map((que) => {
        const costo: Partial<Record<string, number>> = COSTOS[que]
        return (
          <li key={que}>
            {que === 'desarrollo' ? <Icono de="desarrollo" size={36} /> : <IconoPieza de={que} color="rojo" size={36} />}
            <span>
              <b>{que === 'desarrollo' ? 'Carta de desarrollo' : PIEZA[que]}</b>
              <span role="img" aria-label={listar(COSTOS[que])}>
                {RECURSOS.flatMap((r) => Array.from({ length: costo[r] ?? 0 }, (_, i) => <IconoRecurso key={r + i} de={r} size={26} />))}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
