import { useState } from 'react'
import { CARTAS, RECURSOS } from '../../engine/index.ts'
import type { Action, ActionHints, Carta, PlayerView, Recursos } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { cantidadDe } from '../cuentas.ts'
import { CARTA } from '../textos.ts'
import { Cantidades } from './Cantidades.tsx'
import { Hoja } from './Hoja.tsx'
import { cartasEnMano } from './Mano.tsx'
import css from './paneles.module.css'

const NADA: Recursos = { madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 }
const JUGAR = {
  caballero: 'jugar-caballero',
  caminos: 'jugar-caminos',
  abundancia: 'jugar-abundancia',
  monopolio: 'jugar-monopolio',
} as const

export function Cartas({ vista, pistas, alCerrar }: { vista: PlayerView; pistas: ActionHints; alCerrar(): void }) {
  const enviar = useMesa((s) => s.enviar)
  const [eligiendo, setEligiendo] = useState<'abundancia' | 'monopolio' | null>(null)
  const [recursos, setRecursos] = useState(NADA)
  const { desarrollo, nuevas } = vista.yo
  const jugar = (accion: Action) => {
    if (enviar(accion)) alCerrar()
  }

  if (eligiendo) {
    // Abundancia pide menos de 2 si el banco está casi vacío (D7): la cantidad la dice el motor.
    const cuantas = eligiendo === 'monopolio' ? 1 : Math.max(...pistas.acciones.map((a) => (a.tipo === 'jugar-abundancia' ? a.recursos.length : 0)))
    const lista = RECURSOS.flatMap((r) => Array.from({ length: recursos[r] }, () => r))
    const tope = eligiendo === 'abundancia' ? vista.banco : { madera: 1, ladrillo: 1, lana: 1, trigo: 1, mineral: 1 }
    const faltan = cuantas - cantidadDe(recursos)
    return (
      <Hoja titulo={CARTA[eligiendo].nombre} alCerrar={alCerrar}>
        <p>{eligiendo === 'abundancia' ? 'Elegí qué tomar del banco.' : 'Elegí el recurso que te van a dar todos.'}</p>
        <Cantidades valor={recursos} tope={tope} total={cuantas} alCambiar={setRecursos} />
        <button
          className={css.principal}
          disabled={faltan > 0}
          onClick={() =>
            jugar(eligiendo === 'abundancia' ? { tipo: 'jugar-abundancia', recursos: lista } : { tipo: 'jugar-monopolio', recurso: lista[0]! })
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
    <Hoja titulo="Tus cartas de desarrollo" alCerrar={alCerrar}>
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
