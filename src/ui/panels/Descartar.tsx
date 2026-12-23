import { useState } from 'react'
import { LIMITE_MANO } from '../../engine/index.ts'
import type { PlayerView, Recursos } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { cantidadDe } from '../cuentas.ts'
import { cartas, enLista } from '../textos.ts'
import { Cantidades } from './Cantidades.tsx'
import css from './paneles.module.css'

interface Props {
  vista: PlayerView
  nombres: readonly string[]
  debe: number
}

export function Descartar({ vista, nombres, debe }: Props) {
  const enviar = useMesa((s) => s.enviar)
  const [elegidas, setElegidas] = useState<Recursos>({ madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 })
  const faltan = debe - cantidadDe(elegidas)
  const otros = vista.fase.tipo === 'descartar' ? Object.keys(vista.fase.pendientes).map(Number).filter((i) => i !== vista.yo.id) : []
  return (
    <section className={css.zona} aria-label="Descartar">
      <h2>Salió 7: {nombres[vista.yo.id]} descarta {cartas(debe)}</h2>
      <p>Tenés {cartas(cantidadDe(vista.yo.mano))}: con más de {LIMITE_MANO} se descarta la mitad.</p>
      {otros.length > 0 && <p>También descarta: {enLista(otros.map((i) => nombres[i] ?? '?'))}.</p>}
      <Cantidades valor={elegidas} tope={vista.yo.mano} total={debe} alCambiar={setElegidas} />
      <button className={css.principal} disabled={faltan > 0} onClick={() => enviar({ tipo: 'descartar', cartas: elegidas })}>
        {faltan > 0 ? `Te falta elegir ${faltan}` : `Descartar ${cartas(debe)}`}
      </button>
    </section>
  )
}
