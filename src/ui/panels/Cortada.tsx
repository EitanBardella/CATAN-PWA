import { useState } from 'react'
import { useMesa } from '../../store/mesa.ts'
import { reconectar } from '../../store/sala.ts'
import css from './paneles.module.css'

/** Este dispositivo se quedó sin conexión con el anfitrión. */
export function Cortada({ motivo, enPartida }: { motivo: string; enPartida: boolean }) {
  const salir = useMesa((s) => s.salir)
  const [volviendo, setVolviendo] = useState(false)
  return (
    <section className={css.zona} aria-label="Sin conexión">
      <h2>{motivo}</h2>
      {enPartida && <p>Tu lugar queda guardado mientras no cierres ni recargues esta página.</p>}
      <button
        className={css.principal}
        aria-disabled={volviendo}
        onClick={async () => {
          if (volviendo) return
          setVolviendo(true)
          await reconectar()
          setVolviendo(false)
        }}
      >
        {volviendo ? 'Conectando…' : 'Volver a conectarme'}
      </button>
      <button onClick={salir}>Volver al inicio</button>
    </section>
  )
}
