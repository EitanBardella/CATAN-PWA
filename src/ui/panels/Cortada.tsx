import { useState } from 'react'
import { SE_CERRO, SE_CORTO } from '../../net/invitado.ts'
import { useMesa } from '../../store/mesa.ts'
import { reconectar } from '../../store/sala.ts'
import css from './paneles.module.css'

/** Este dispositivo se quedó sin conexión con el anfitrión. */
export function Cortada({ motivo, enPartida }: { motivo: string; enPartida: boolean }) {
  const { pausar, salir } = useMesa()
  const [volviendo, setVolviendo] = useState(false)
  return (
    <section className={css.zona} aria-label="Sin conexión">
      <h2>{motivo}</h2>
      {enPartida && <p>Tu lugar y tus cartas quedan guardados, aunque cierres la app.{motivo === SE_CORTO && ' Si quien creó la sala salió al menú, la partida está en pausa hasta que vuelva.'}</p>}
      {/* Si fue un corte, `sala.ts` prueba solo. Si la sala se cerró o se abrió en otra pestaña, lo decide la persona. */}
      {motivo === SE_CORTO ? <p role="status">Volviendo a conectar… Se intenta solo, no hace falta tocar nada.</p> : <button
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
      </button>}
      <button onClick={enPartida && motivo !== SE_CERRO ? pausar : salir}>Volver al inicio</button>
    </section>
  )
}
