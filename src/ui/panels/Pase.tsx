import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { Insignia } from '../dibujos.tsx'
import { siEsSuelto } from '../toques.ts'
import { Tiradas } from './Sorteo.tsx'
import css from './paneles.module.css'

const PARA_QUE: Partial<Record<Mesa['vista']['fase']['tipo'], string>> = {
  tirar: 'Es su turno.',
  accion: 'Sigue su turno.',
  descartar: 'Salió un 7 y tiene que descartar.',
  'mover-ladron': 'Mueve el ladrón.',
}

/** Tapa la mano hasta que el celular cambie de dueño. El tablero queda a la vista: es de todos. */
export function Pase({ mesa }: { mesa: Mesa }) {
  const { vista, nombres, tapada } = mesa
  const destapar = useMesa((s) => s.destapar)
  const { yo, jugadores, fase, turno } = vista
  const consulta = fase.tipo === 'accion' && yo.id !== turno.activo
  const nombre = nombres[yo.id]
  // Corto, para que el tablero no se corra: el resto está en el manual.
  const segunda = `Tercera persona a la izquierda de ${nombres[turno.de]}: juega la segunda parte.`
  return (
    <section className={css.zona} aria-label="Cambio de jugador">
      {tapada === 'inicio' && <Tiradas mesa={mesa} />}
      <h2 className={css.pasale}>
        <Insignia color={jugadores[yo.id]!.color} size={36} />
        {tapada === 'inicio' ? `Empieza ${nombre}` : `Pasale el celular a ${nombre}`}
      </h2>
      {tapada === 'pase' && <p>{consulta ? `${nombres[turno.activo]} le propone un cambio.` : fase.tipo === 'accion-emparejada' ? segunda : PARA_QUE[fase.tipo]}</p>}
      <button className={css.principal} onClick={siEsSuelto(destapar)}>
        Soy {nombre}, mostrar mis cartas
      </button>
    </section>
  )
}
