import { useMesa } from '../../store/mesa.ts'
import { Icono } from '../dibujos.tsx'
import css from './paneles.module.css'

export function Sonido() {
  const sonido = useMesa((s) => s.sonido)
  const cambiar = useMesa((s) => s.cambiarSonido)
  return (
    <button type="button" className={css.sonido} aria-pressed={sonido} onClick={cambiar}>
      <Icono de={sonido ? 'sonido' : 'silencio'} /> Sonido: {sonido ? 'sí' : 'no'}
    </button>
  )
}
