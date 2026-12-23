import { APP_NAME, AVISO_NO_OFICIAL } from '../../config'
import css from './Inicio.module.css'

export function Inicio() {
  return (
    <main className={css.inicio}>
      <h1>{APP_NAME}</h1>
      <p>En construcción.</p>
      <p className={css.aviso}>{AVISO_NO_OFICIAL}</p>
    </main>
  )
}
