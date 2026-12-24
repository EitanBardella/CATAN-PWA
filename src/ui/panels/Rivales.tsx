import type { JugadorId } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { Icono, Insignia } from '../dibujos.tsx'
import { cartas, puntosTexto } from '../textos.ts'
import css from './paneles.module.css'

const numero = (n: number, que: string) => `${n} ${que}`

/** Los demás jugadores, todos a la vista: primero quien tiene el turno y después en orden. Tocar abre el detalle. */
export function Rivales({ mesa: { vista, nombres, enLinea }, alTocar }: { mesa: Mesa; alTocar(): void }) {
  const { jugadores, turno, premios, yo, fase } = vista
  const n = jugadores.length
  const orden = jugadores.map((_, i): JugadorId => (turno.activo + i) % n).filter((i) => i !== yo.id)
  return (
    <div className={css.tira}>
      <ul className={css.rivales} aria-label="Rivales">
        {orden.map((i) => {
          const j = jugadores[i]!
          return (
            <li key={i} data-rival={i}>
              <button className={css.rival} data-activo={i === turno.activo && fase.tipo !== 'sorteo'} onClick={alTocar}>
                <span className={css.quien}>
                  <Insignia color={j.color} size={20} />
                  <span className={css.nombre}>{nombres[i]}</span>
                  <b aria-label={puntosTexto(j.puntos)}>{j.puntos}</b>
                </span>
                {enLinea?.ausentes.includes(i) ? <span className={css.ausente}>Sin conexión</span> : <span className={css.cuentas}>
                  <span role="img" aria-label={cartas(j.cartas)}><Icono de="mano" size={16} />{j.cartas}</span>
                  <span role="img" aria-label={numero(j.desarrollo, 'de desarrollo')}><Icono de="desarrollo" size={16} />{j.desarrollo}</span>
                  <span role="img" aria-label={numero(j.caballeros, 'caballeros')} data-premio={premios.ejercito === i}><Icono de="caballero" size={16} />{j.caballeros}</span>
                  <span role="img" aria-label={`ruta de ${j.ruta}`} data-premio={premios.ruta === i}><Icono de="ruta" size={16} />{j.ruta}</span>
                </span>}
              </button>
            </li>
          )
        })}
      </ul>
      <p className={css.leyenda} data-testid="leyenda">
        <span><Icono de="mano" size={14} />cartas</span>
        <span><Icono de="desarrollo" size={14} />desarrollo</span>
        <span><Icono de="caballero" size={14} />caballeros</span>
        <span><Icono de="ruta" size={14} />ruta</span>
        <span>Tocá: más</span>
      </p>
    </div>
  )
}
