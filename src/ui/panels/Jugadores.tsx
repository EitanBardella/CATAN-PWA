import { EJERCITO_MINIMO, PUNTOS, RECURSOS, RUTA_MINIMA } from '../../engine/index.ts'
import type { PlayerView } from '../../engine/index.ts'
import { Icono, IconoRecurso, Insignia } from '../dibujos.tsx'
import { contar } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

/** Lo mismo que la fila de rivales, con palabras, más el banco. */
export function Jugadores({ vista, nombres, alCerrar }: { vista: PlayerView; nombres: readonly string[]; alCerrar(): void }) {
  const { jugadores, premios, banco, mazo, puntosParaGanar } = vista
  return (
    <Hoja titulo="Jugadores y banco" ayuda="ganar" alCerrar={alCerrar}>
      <table className={css.tabla}>
        <thead>
          <tr>
            <th scope="col">Jugador</th>
            <th scope="col">Puntos</th>
            <th scope="col"><Icono de="mano" size={18} /><br />Cartas</th>
            <th scope="col"><Icono de="desarrollo" size={18} /><br />Desarr.</th>
            <th scope="col"><Icono de="caballero" size={18} /><br />Caball.</th>
            <th scope="col"><Icono de="ruta" size={18} /><br />Ruta</th>
          </tr>
        </thead>
        <tbody>
          {jugadores.map((j, i) => (
            <tr key={j.color}>
              <th scope="row"><span className={css.quien}><Insignia color={j.color} size={20} /><span className={css.nombre}>{nombres[i]}</span></span></th>
              <td><b>{j.puntos}</b></td>
              <td>{j.cartas}</td>
              <td>{j.desarrollo}</td>
              <td data-premio={premios.ejercito === i}>{j.caballeros}{premios.ejercito === i && ` (+${PUNTOS.ejercito})`}</td>
              <td data-premio={premios.ruta === i}>{j.ruta}{premios.ruta === i && ` (+${PUNTOS.ruta})`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Gana quien llega a {puntosParaGanar} en su turno. El ejército más grande pide {EJERCITO_MINIMO} caballeros jugados y la
        ruta más larga, {RUTA_MINIMA} caminos seguidos. Las cartas de punto no se cuentan acá porque son secretas.
      </p>
      <h3>Quedan en el banco</h3>
      <ul className={css.banco}>
        {RECURSOS.map((r) => (
          <li key={r}><IconoRecurso de={r} />{contar(banco[r], r)}</li>
        ))}
        <li><Icono de="desarrollo" />{mazo} de desarrollo</li>
      </ul>
    </Hoja>
  )
}
