import { useState } from 'react'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { narrar } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import { Sonido } from './Sonido.tsx'
import css from './paneles.module.css'

export function Registro({ mesa: { registro, nombres, vista, enLinea }, alCerrar }: { mesa: Mesa; alCerrar(): void }) {
  const salir = useMesa((s) => s.salir)
  const revancha = useMesa((s) => s.revancha)
  const [seguro, setSeguro] = useState(false)
  return (
    <Hoja titulo="Qué pasó" ayuda="volver" alCerrar={alCerrar}>
      <ol className={css.registro} reversed>
        {registro.map((e, i) => (
          <li key={i} data-turno={e.tipo === 'turno'}>{narrar(e, nombres, vista)}</li>
        )).toReversed()}
      </ol>
      <Sonido />
      {seguro ? (
        <div className={css.salir}>
          <p>
            {!enLinea && 'Si la abandonás, no se puede recuperar.'}
            {enLinea?.soyAnfitrion && 'Tu dispositivo hace de árbitro: si te vas, la partida se termina para todos.'}
            {enLinea?.soyAnfitrion === false && 'Si te vas no vas a poder volver, y los demás no van a poder seguir sin vos.'}
          </p>
          {enLinea?.soyAnfitrion && <button className={css.ancho} onClick={revancha}>Terminarla y volver todos a la sala</button>}
          <button onClick={() => setSeguro(false)}>Seguir jugando</button>
          <button className={css.peligro} onClick={salir}>Abandonar</button>
        </div>
      ) : (
        <button onClick={() => setSeguro(true)}>Abandonar la partida</button>
      )}
    </Hoja>
  )
}
