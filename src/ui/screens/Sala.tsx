import { useState } from 'react'
import { COLORES, coloresElegibles } from '../../engine/index.ts'
import { compartir } from '../../pwa/compartir.ts'
import { useMesa } from '../../store/mesa.ts'
import type { Sala as Datos } from '../../store/mesa.ts'
import { avisarListo, cambiarOpciones, elegirColor, empezarOnline, enlaceDe } from '../../store/sala.ts'
import { Icono, Insignia } from '../dibujos.tsx'
import { Aviso } from '../panels/Aviso.tsx'
import { Cortada } from '../panels/Cortada.tsx'
import { Opciones, TABLEROS } from '../panels/Opciones.tsx'
import { SalirDeLaSala } from '../panels/Salir.tsx'
import paneles from '../panels/paneles.module.css'
import css from './Inicio.module.css'

/** La espera antes de empezar: quiénes están, con qué color y a qué se juega. */
export function Sala({ sala }: { sala: Datos }) {
  const { codigo, soyAnfitrion, cortada, jugadores, opciones, yo } = sala
  const salir = useMesa((s) => s.salir)
  const abrirManual = useMesa((s) => s.abrirManual)
  const [copiado, setCopiado] = useState(false)
  const mio = jugadores[yo]
  const enlace = enlaceDe(codigo)
  const elegibles = coloresElegibles(opciones)
  const libres = opciones.jugadores - jugadores.length

  return (
    <main className={css.inicio}>
      <h1>Sala {codigo}</h1>
      {cortada ? (
        <>
          <Aviso />
          <Cortada motivo={cortada} enPartida={false} />
        </>
      ) : (
        <>
          <div className={css.enlace}>
            <button className={paneles.principal} onClick={async () => setCopiado((await compartir(enlace)) === 'copiado')}>
              {copiado ? 'Enlace copiado: pegalo en el chat' : 'Compartir el enlace'}
            </button>
            <p>{enlace}</p>
          </div>

          <section>
            <h2>Jugadores, en orden de turno</h2>
            <ol className={css.asientos} aria-label="Jugadores">
              {jugadores.map((j, i) => (
                <li key={j.nombre}>
                  {elegibles.length > 0 && <Insignia color={j.color} size={28} />}
                  <span className={paneles.nombre}>{j.nombre}{i === yo && ' (vos)'}</span>
                  <span>{i === 0 ? 'Creó la sala' : j.listo ? '✓ Listo' : 'Eligiendo…'}</span>
                </li>
              ))}
              {Array.from({ length: libres }, (_, i) => (
                <li key={i} data-libre="true">Lugar libre</li>
              ))}
            </ol>
          </section>

          {elegibles.length === 0 ? (
            <p>Con 5 jugadores y el tablero inicial, los colores se sortean.</p>
          ) : (
            <fieldset>
              <legend>Tu color</legend>
              <div className={css.colores}>
                {COLORES.filter((c) => elegibles.includes(c)).map((c) => {
                  const dueño = jugadores.find((j) => j.color === c)
                  const ajeno = dueño !== undefined && dueño !== mio
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={dueño === mio}
                      aria-disabled={ajeno}
                      aria-label={`Color ${c}${ajeno ? `, lo tiene ${dueño.nombre}` : ''}`}
                      onClick={() => (ajeno ? useMesa.getState().avisar(`Ese color lo tiene ${dueño.nombre}.`) : elegirColor(c))}
                    >
                      <Insignia color={c} size={32} />
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          {soyAnfitrion ? (
            <Opciones valor={opciones} minimo={jugadores.length} enSala alCambiar={cambiarOpciones} />
          ) : (
            <p>
              Juegan {opciones.jugadores}, con el tablero {TABLEROS.find((t) => t.id === opciones.escenario)!.nombre.toLowerCase()}
              {opciones.escenario === 'variable' && opciones.numeros === 'sorteados' && ' (números sorteados, sin 6 ni 8 vecinos)'} y hasta{' '}
              {opciones.puntosParaGanar} puntos{opciones.temporizador && `, con ${opciones.temporizador / 60} min por turno`}. Lo elige {jugadores[0]?.nombre}.
            </p>
          )}

          <Aviso />
          {soyAnfitrion ? (
            <>
              <button className={paneles.principal} onClick={empezarOnline}>Empezar partida</button>
              <p className={css.aviso}>Este dispositivo hace de árbitro: mientras la app esté cerrada o la pantalla bloqueada, la partida queda en pausa.</p>
            </>
          ) : (
            <button className={paneles.principal} aria-pressed={mio?.listo} onClick={() => avisarListo(!mio?.listo)}>
              {mio?.listo ? `Listo. Falta que ${jugadores[0]?.nombre} empiece` : 'Estoy listo'}
            </button>
          )}
          <button onClick={() => abrirManual('crear-sala')}>Manual</button>
          <button onClick={salir}><Icono de="cerrar" size={14} /> {soyAnfitrion ? 'Cerrar la sala' : 'Salir de la sala'}</button>
        </>
      )}
      <SalirDeLaSala soyAnfitrion={soyAnfitrion} />
    </main>
  )
}
