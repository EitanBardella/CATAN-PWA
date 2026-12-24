import { useState } from 'react'
import type { JugadorId } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { Insignia } from '../dibujos.tsx'
import { Estadisticas } from '../panels/Estadisticas.tsx'
import paneles from '../panels/paneles.module.css'
import { puntosTexto } from '../textos.ts'

/** El tablero queda a la vista arriba. */
export function Final({ mesa: { vista, nombres, enLinea }, ganador }: { mesa: Mesa; ganador: JugadorId }) {
  const revancha = useMesa((s) => s.revancha)
  const salir = useMesa((s) => s.salir)
  const [abierta, setAbierta] = useState(false)
  // El ganador va primero: otro puede tener más puntos fuera de su turno (VIC-2).
  const orden = vista.jugadores
    .map((j, i) => ({ ...j, i }))
    .toSorted((a, b) => Number(b.i === ganador) - Number(a.i === ganador) || b.puntos - a.puntos)
  return (
    <section className={paneles.zona} aria-label="Final de la partida">
      <h2 className={paneles.pasale}>
        <Insignia color={vista.jugadores[ganador]!.color} size={36} />
        Ganó {nombres[ganador]}
      </h2>
      <ol className={paneles.posiciones}>
        {orden.map(({ i, color, puntos }) => (
          <li key={i}>
            <Insignia color={color} />
            <span className={paneles.nombre}>{nombres[i]}</span>
            <b>{puntosTexto(puntos)}</b>
          </li>
        ))}
      </ol>
      {enLinea && !enLinea.soyAnfitrion ? (
        <p>Para la revancha, esperá a que {nombres[0]} vuelva a la sala.</p>
      ) : (
        <button className={paneles.principal} onClick={revancha}>{enLinea ? 'Volver a la sala para la revancha' : 'Jugar la revancha'}</button>
      )}
      <div className={paneles.dos}>
        <button onClick={() => setAbierta(true)}>Estadísticas</button>
        <button onClick={salir}>Volver al inicio</button>
      </div>
      {abierta && <Estadisticas vista={vista} nombres={nombres} orden={orden.map((j) => j.i)} alCerrar={() => setAbierta(false)} />}
    </section>
  )
}
