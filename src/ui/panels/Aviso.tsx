import { useEffect } from 'react'
import { useMesa } from '../../store/mesa.ts'
import css from './paneles.module.css'

/** Por qué no se pudo hacer algo. Se va solo, con más tiempo si hay más para leer. */
export function Aviso() {
  const aviso = useMesa((s) => s.aviso)
  const avisar = useMesa((s) => s.avisar)
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => avisar(null), Math.max(5000, aviso.length * 90))
    return () => clearTimeout(t)
  }, [aviso, avisar])
  return aviso && <p role="alert" className={css.aviso}>{aviso}</p>
}
