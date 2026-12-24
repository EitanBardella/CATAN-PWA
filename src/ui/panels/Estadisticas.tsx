import { RECURSOS } from '../../engine/index.ts'
import type { JugadorId, PlayerView } from '../../engine/index.ts'
import { cantidadDe, combinaciones, desglose } from '../cuentas.ts'
import { IconoRecurso, Insignia } from '../dibujos.tsx'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

interface Props {
  vista: PlayerView
  nombres: readonly string[]
  /** Los asientos, como salieron en la pantalla final. */
  orden: readonly JugadorId[]
  alCerrar(): void
}

const SUMAS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export function Estadisticas({ vista, nombres, orden, alCerrar }: Props) {
  const { tiradas, producido } = vista.estadisticas
  const quien = (i: JugadorId) => (
    <th scope="row"><span className={css.quien}><Insignia color={vista.jugadores[i]!.color} size={20} /><span className={css.nombre}>{nombres[i]}</span></span></th>
  )
  return (
    <Hoja titulo="Cómo fue la partida" alCerrar={alCerrar}>
      <h3>De dónde salieron los puntos</h3>
      <table className={css.tabla}>
        <thead>
          <tr>
            <th scope="col">Jugador</th>
            {['Pobl.', 'Ciud.', 'Ruta', 'Ejér.', 'Cart.', 'Total'].map((t) => <th key={t} scope="col">{t}</th>)}
          </tr>
        </thead>
        <tbody>
          {orden.map((i) => {
            const { poblados, ciudades, ruta, ejercito, cartas } = desglose(vista, i)
            return (
              <tr key={i}>
                {quien(i)}
                {[poblados, ciudades, ruta, ejercito, cartas].map((n, k) => <td key={k}>{n || '-'}</td>)}
                <td><b>{vista.jugadores[i]!.puntos}</b></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>Las cartas de punto se muestran solo si son de quien ganó.</p>
      <h3>Recursos que dieron los terrenos</h3>
      <table className={css.tabla}>
        <thead>
          <tr>
            <th scope="col">Jugador</th>
            {RECURSOS.map((r) => <th key={r} scope="col" aria-label={r}><IconoRecurso de={r} /></th>)}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {orden.map((i) => (
            <tr key={i}>
              {quien(i)}
              {RECURSOS.map((r) => <td key={r}>{producido[i]![r]}</td>)}
              <td><b>{cantidadDe(producido[i]!)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Qué salió en los dados</h3>
      <Tiradas tiradas={tiradas} />
    </Hoja>
  )
}

/** Barras con lo que salió y una raya con lo que se esperaba. Cada barra lleva su número: no hace falta tocarla. */
function Tiradas({ tiradas }: { tiradas: readonly number[] }) {
  const total = tiradas.reduce((a, b) => a + b, 0)
  const esperadas = (n: number) => (total * combinaciones(n)) / 36
  const mayor = Math.max(1, ...tiradas, esperadas(7))
  const alto = (n: number) => (n / mayor) * 100
  return (
    <figure className={css.grafico}>
      <svg viewBox="0 0 330 138" role="img" aria-label={`En ${total} tiradas: ${SUMAS.map((n) => `${n}, ${tiradas[n]}`).join('; ')}`}>
        {SUMAS.map((n, i) => {
          const h = alto(tiradas[n]!)
          const e = 118 - alto(esperadas(n))
          const x = i * 30 + 4
          const r = Math.min(4, h)
          return (
            <g key={n}>
              {h > 0 && <path d={`M${x} 118V${118 - h + r}q0-${r} ${r}-${r}h${22 - 2 * r}q${r} 0 ${r} ${r}V118z`} fill="#2b6549" />}
              <path d={`M${x - 2} ${e}h26`} stroke="#3a2412" strokeWidth="2" strokeDasharray="4 3" />
              <text x={x + 11} y={Math.min(118 - h, e) - 5} textAnchor="middle" fontSize="13" fontWeight="700">{tiradas[n]}</text>
              <text x={x + 11} y="134" textAnchor="middle" fontSize="13">{n}</text>
            </g>
          )
        })}
        <path d="M0 118H330" stroke="#a98348" />
      </svg>
      <figcaption>{total} tiradas. La raya marca lo esperable con dados perfectos.</figcaption>
    </figure>
  )
}
