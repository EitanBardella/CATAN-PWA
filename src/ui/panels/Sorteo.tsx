import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { Dado, Insignia } from '../dibujos.tsx'
import { enLista } from '../textos.ts'
import css from './paneles.module.css'

/** Lo que sacó cada uno. Quien desempató muestra también lo de antes. */
export function Tiradas({ mesa: { vista, nombres, enLinea } }: { mesa: Mesa }) {
  const { tiradaInicial, jugadores, fase, turno } = vista
  const pendientes = fase.tipo === 'sorteo' ? fase.pendientes : null
  return (
    <ul className={css.sorteo} aria-label="Tirada para ver quién empieza">
      {tiradaInicial.map((suyas, i) => {
        const falta = pendientes?.includes(i)
        const antes = falta ? suyas : suyas.slice(0, -1)
        const ultima = falta ? undefined : suyas.at(-1)
        return (
          <li key={jugadores[i]!.color} data-gana={!pendientes && i === turno.de} data-falta={falta}>
            <Insignia color={jugadores[i]!.color} />
            <span className={css.nombre}>{nombres[i]}</span>
            {antes.length > 0 && <small>empató en {antes.map(([a, b]) => a + b).join(' y ')}</small>}
            {falta && enLinea?.ausentes.includes(i) ? <small>sin conexión: tira la app</small> : falta && antes.length === 0 && <small>falta tirar</small>}
            {ultima && (
              <>
                <Dado n={ultima[0]} size={26} />
                <Dado n={ultima[1]} size={26} />
                <b>{ultima[0] + ultima[1]}</b>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Antes de empezar cada uno tira sus dados (PREP-1). En un solo celular, de a uno y sin tapar nada: no hay secretos. */
export function Sorteo({ mesa, alSeguir }: { mesa: Mesa; alSeguir(): void }) {
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const { vista, nombres, enLinea } = mesa
  const { fase, yo, turno, jugadores, tiradaInicial } = vista
  const pendientes = fase.tipo === 'sorteo' ? fase.pendientes : []
  const faltan = enLista(pendientes.map((i) => nombres[i]!))
  // Ya tiraron todos, y los que faltan tiraron antes: están desempatando.
  const desempate = pendientes.length > 0 && tiradaInicial.every((t) => t.length > 0)
  const tiro = tiradaInicial[yo.id]!.length

  return (
    <section className={css.zona} aria-label="Quién empieza">
      <Tiradas mesa={mesa} />
      <h2 aria-live="polite" className={css.pasale}>
        {fase.tipo !== 'sorteo' && <Insignia color={jugadores[turno.de]!.color} size={36} />}
        {fase.tipo !== 'sorteo' ? (turno.de === yo.id ? '¡Empezás vos!' : `Empieza ${nombres[turno.de]}`) : desempate ? 'Empate: tiran de nuevo' : '¿Quién empieza?'}
      </h2>
      {fase.tipo !== 'sorteo' ? (
        <button key="seguir" className={css.principal} onClick={alSeguir}>Seguir</button>
      ) : pendientes.includes(yo.id) ? (
        // Con `key`, el segundo de dos toques seguidos no tira por el que sigue ni en el desempate.
        <button key={`${yo.id}-${tiro}`} className={css.principal} onClick={() => enviar({ tipo: 'tirar-inicial' })}>
          {enLinea ? 'Tirar los dados' : `${nombres[yo.id]}: tirar los dados`}
        </button>
      ) : (
        <button key="esperar" className={css.principal} aria-disabled="true" onClick={() => avisar(`Falta que tire: ${faltan}.`)}>
          Falta que tire: {faltan}
        </button>
      )}
    </section>
  )
}
