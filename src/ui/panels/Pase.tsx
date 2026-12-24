import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { Dado, Insignia } from '../dibujos.tsx'
import { siEsSuelto } from '../toques.ts'
import css from './paneles.module.css'

const PARA_QUE: Partial<Record<Mesa['vista']['fase']['tipo'], string>> = {
  tirar: 'Es su turno.',
  accion: 'Sigue su turno.',
  descartar: 'Salió un 7 y tiene que descartar.',
  'mover-ladron': 'Mueve el ladrón.',
}

/** Tapa la mano hasta que el celular cambie de dueño. El tablero queda a la vista: es de todos. */
export function Pase({ mesa: { vista, nombres, tapada } }: { mesa: Mesa }) {
  const destapar = useMesa((s) => s.destapar)
  const { yo, jugadores, tiradaInicial, fase, turno } = vista
  const consulta = fase.tipo === 'accion' && yo.id !== turno.activo
  const nombre = nombres[yo.id]
  return (
    <section className={css.zona} aria-label="Cambio de jugador">
      {tapada === 'inicio' && (
        <ul className={css.sorteo} aria-label="Tirada para ver quién empieza">
          {tiradaInicial.map(([a, b], i) => (
            <li key={jugadores[i]!.color} data-gana={i === turno.de}>
              <Insignia color={jugadores[i]!.color} />
              <span className={css.nombre}>{nombres[i]}</span>
              <Dado n={a} size={26} />
              <Dado n={b} size={26} />
              <b>{a + b}</b>
            </li>
          ))}
        </ul>
      )}
      <h2 className={css.pasale}>
        <Insignia color={jugadores[yo.id]!.color} size={36} />
        {tapada === 'inicio' ? `Empieza ${nombre}` : `Pasale el celular a ${nombre}`}
      </h2>
      {tapada === 'pase' && (fase.tipo === 'accion-emparejada' ? (
        <p>
          Juega la segunda parte del turno porque es la tercera persona a la izquierda de {nombres[turno.de]}, que tiró los
          dados. Construye y comercia con el banco, sin tirar.
        </p>
      ) : (
        <p>{consulta ? `${nombres[turno.activo]} le propone un cambio.` : PARA_QUE[fase.tipo]}</p>
      ))}
      <button className={css.principal} onClick={siEsSuelto(destapar)}>
        Soy {nombre}, mostrar mis cartas
      </button>
    </section>
  )
}
