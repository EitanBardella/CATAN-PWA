import { PUNTOS_ELEGIBLES } from '../../engine/index.ts'
import type { Opciones as Valor } from '../../net/protocolo.ts'
import css from '../screens/Inicio.module.css'

const CANTIDADES = [3, 4, 5, 6]
export const TABLEROS: { id: Valor['escenario']; nombre: string; texto: string }[] = [
  { id: 'inicial', nombre: 'Inicial', texto: 'Siempre el mismo, con las primeras piezas ya puestas. Mejor para aprender.' },
  { id: 'variable', nombre: 'Al azar', texto: 'Terrenos y puertos sorteados. Cada uno elige dónde empieza.' },
]

interface Props {
  valor: Valor
  /** Los que ya entraron: no pueden jugar menos. */
  minimo?: number
  alCambiar(valor: Valor): void
}

/** Cómo va a ser la partida, online o en un solo celular. */
export function Opciones({ valor, minimo = 0, alCambiar }: Props) {
  const numeros = (nombre: string, clave: 'jugadores' | 'puntosParaGanar', posibles: readonly number[]) => (
    <fieldset>
      <legend>{nombre}</legend>
      <div className={css.cantidades}>
        {posibles.map((n) => (
          <label key={n}>
            <input
              type="radio"
              name={clave}
              checked={valor[clave] === n}
              disabled={clave === 'jugadores' && n < minimo}
              onChange={() => alCambiar({ ...valor, [clave]: n })}
            />
            {n}
          </label>
        ))}
      </div>
    </fieldset>
  )
  return (
    <>
      {numeros('Cuántos juegan', 'jugadores', CANTIDADES)}
      <fieldset>
        <legend>Tablero</legend>
        <div className={css.tableros}>
          {TABLEROS.map(({ id, nombre, texto }) => (
            <label key={id}>
              <input type="radio" name="tablero" checked={valor.escenario === id} onChange={() => alCambiar({ ...valor, escenario: id })} />
              <span>
                <b>{nombre}</b>
                <small>{texto}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {numeros('Puntos para ganar', 'puntosParaGanar', PUNTOS_ELEGIBLES)}
    </>
  )
}
