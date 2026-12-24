import { useState } from 'react'
import { CARTAS, RECURSOS } from '../../engine/index.ts'
import type { Action, ActionHints, Carta, PlayerView, Recurso } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { IconoRecurso } from '../dibujos.tsx'
import { Ayuda } from '../manual/Manual.tsx'
import { CARTA } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import { cartasEnMano } from './Mano.tsx'
import css from './paneles.module.css'

const JUGAR = {
  caballero: 'jugar-caballero',
  caminos: 'jugar-caminos',
  abundancia: 'jugar-abundancia',
  monopolio: 'jugar-monopolio',
} as const

export function Cartas({ vista, pistas, alCerrar }: { vista: PlayerView; pistas: ActionHints; alCerrar(): void }) {
  const enviar = useMesa((s) => s.enviar)
  const [eligiendo, setEligiendo] = useState<'abundancia' | 'monopolio' | null>(null)
  const [recursos, setRecursos] = useState<Recurso[]>([])
  const { desarrollo, nuevas } = vista.yo
  const jugar = (accion: Action) => {
    if (enviar(accion)) alCerrar()
  }

  if (eligiendo) {
    // Abundancia pide menos de 2 si el banco está casi vacío (D7): la cantidad la dice el motor.
    const cuantas = eligiendo === 'monopolio' ? 1 : Math.max(...pistas.acciones.map((a) => (a.tipo === 'jugar-abundancia' ? a.recursos.length : 0)))
    const faltan = cuantas - recursos.length
    const veces = (r: Recurso) => recursos.filter((x) => x === r).length
    return (
      <Hoja titulo={CARTA[eligiendo].nombre} ayuda={`carta-${eligiendo}`} alCerrar={alCerrar}>
        <p>{eligiendo === 'abundancia' ? cuantas === 1 ? 'Elegí 1 carta del banco.' : `Elegí ${cuantas} cartas del banco. Pueden ser iguales.` : 'Elegí el recurso que te van a dar todos.'}</p>
        <div className={css.mano}>
          {RECURSOS.map((r) => (
            <button
              key={r}
              className={css.carta}
              data-recurso={r}
              aria-label={`Elegir ${r}${veces(r) > 1 ? ` (${veces(r)})` : ''}`}
              aria-pressed={veces(r) > 0}
              // Si ya están todas, la nueva reemplaza a la primera que se eligió.
              disabled={eligiendo === 'abundancia' && veces(r) >= vista.banco[r]}
              onClick={() => setRecursos([...recursos, r].slice(-cuantas))}
            >
              <IconoRecurso de={r} size={30} />
              <span>{r}</span>
              <b>{veces(r) > 1 ? `✓ × ${veces(r)}` : veces(r) === 1 ? '✓' : '\u00a0'}</b>
            </button>
          ))}
        </div>
        <button
          className={css.principal}
          disabled={faltan > 0}
          onClick={() =>
            jugar(eligiendo === 'abundancia' ? { tipo: 'jugar-abundancia', recursos } : { tipo: 'jugar-monopolio', recurso: recursos[0]! })
          }
        >
          {faltan > 0 ? `Te falta elegir ${faltan}` : `Jugar ${CARTA[eligiendo].nombre.toLowerCase()}`}
        </button>
      </Hoja>
    )
  }

  const tocar = (carta: Exclude<Carta, 'punto'>) => {
    const sePuede = pistas.acciones.some((a) => a.tipo === JUGAR[carta])
    if (carta === 'caballero' || carta === 'caminos') jugar({ tipo: JUGAR[carta] })
    else if (sePuede) setEligiendo(carta)
    // No se puede: se intenta igual para que el motor explique por qué.
    else enviar(carta === 'abundancia' ? { tipo: 'jugar-abundancia', recursos: [] } : { tipo: 'jugar-monopolio', recurso: 'madera' })
  }

  return (
    <Hoja titulo="Tus cartas" ayuda="cartas" alCerrar={alCerrar}>
      {cartasEnMano(vista) === 0 && <p>No tenés ninguna. Se compran en Construir y se juega una por turno.</p>}
      <ul className={css.opciones}>
        {CARTAS.filter((c) => desarrollo[c] + nuevas[c] > 0).map((c) => (
          <li key={c} className={css.desarrollo}>
            <span className={css.texto}>
              <b>{CARTA[c].nombre}{desarrollo[c] + nuevas[c] > 1 && ` × ${desarrollo[c] + nuevas[c]}`}</b>
              <small>{CARTA[c].texto}</small>
              {nuevas[c] > 0 && c !== 'punto' && (
                <small className={css.nueva}>{nuevas[c]} de este turno: se {nuevas[c] === 1 ? 'juega' : 'juegan'} desde el próximo.</small>
              )}
            </span>
            <Ayuda de={`carta-${c}`} />
            {c !== 'punto' && (
              <button
                aria-label={`Jugar ${CARTA[c].nombre}`}
                aria-disabled={!pistas.acciones.some((a) => a.tipo === JUGAR[c])}
                onClick={() => tocar(c)}
              >
                Jugar
              </button>
            )}
          </li>
        ))}
      </ul>
    </Hoja>
  )
}
