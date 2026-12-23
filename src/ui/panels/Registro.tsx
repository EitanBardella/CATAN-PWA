import { useState } from 'react'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { narrar } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

export function Registro({ mesa: { registro, nombres, vista }, alCerrar }: { mesa: Mesa; alCerrar(): void }) {
  const salir = useMesa((s) => s.salir)
  const [seguro, setSeguro] = useState(false)
  return (
    <Hoja titulo="Qué pasó" alCerrar={alCerrar}>
      <ol className={css.registro} reversed>
        {registro.map((e, i) => (
          <li key={i} data-turno={e.tipo === 'turno'}>{narrar(e, nombres, vista)}</li>
        )).toReversed()}
      </ol>
      {seguro ? (
        <div className={css.salir}>
          <p>La partida se pierde: todavía no se guarda.</p>
          <button onClick={() => setSeguro(false)}>Seguir jugando</button>
          <button className={css.peligro} onClick={salir}>Abandonar</button>
        </div>
      ) : (
        <button onClick={() => setSeguro(true)}>Abandonar la partida</button>
      )}
    </Hoja>
  )
}
