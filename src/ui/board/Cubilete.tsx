import type { Mesa } from '../../store/mesa.ts'
import { CaraDado, CubileteBocaAbajo, CubileteBocaArriba } from '../dibujos.tsx'
import { esTirada } from '../useTirada.ts'
import type { Paso } from '../useTirada.ts'
import css from './Cubilete.module.css'

/** Las seis caras con `n` al frente. Las opuestas suman 7, como en un dado de verdad. */
function caras(n: number): number[] {
  const [a, b] = [1, 2, 3].filter((x) => x !== n && x !== 7 - n) as [number, number]
  return [n, 7 - n, a, 7 - a, b, 7 - b]
}

interface Props {
  /** La de verdad, no la que se muestra: los dados ya vienen decididos por el motor. */
  mesa: Mesa
  clave: string | null
  paso: Paso
  /** En PC los dados quedan hasta la tirada siguiente. Si no, se van solos. */
  fijo: boolean
}

/** El cubilete se sacude, se apoya boca abajo y al levantarse deja los dados. No recibe toques. Los pasos, en `useTirada`. */
export function Cubilete({ mesa: { registro }, clave, paso, fijo }: Props) {
  const ultima = registro.findLast(esTirada)
  const lugar = fijo ? css.fijo : css.suelto
  if (!ultima || (!fijo && paso === 'guardado')) return fijo && <div className={lugar} />
  const [a, b] = ultima.dados
  const nombre = `${ultima.tipo === 'tirada' ? 'Dados' : 'Tirada para ver quién empieza'}: ${a} y ${b}`
  return (
    <div className={lugar} role="img" aria-label={paso === 'agitando' ? 'Tirando los dados' : nombre}>
      <div key={clave} className={css.escena} data-paso={paso}>
        <div className={css.dados}>
          {[a, b].map((n, i) => (
            <span key={i} className={css.dado}>
              <span className={css.cubo}>
                {caras(n).map((c) => <CaraDado key={c} n={c} />)}
              </span>
            </span>
          ))}
        </div>
        {(paso === 'agitando' || paso === 'levantando') && (
          <div className={css.cubilete}>
            <CubileteBocaArriba className={css.arriba} claseDado={css.salta} />
            <CubileteBocaAbajo className={css.abajo} />
          </div>
        )}
      </div>
    </div>
  )
}
