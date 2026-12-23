import { PUNTOS_ELEGIBLES } from '../../engine/index.ts'
import type { Opciones as Valor } from '../../net/protocolo.ts'
import css from '../screens/Inicio.module.css'

const CANTIDADES = [3, 4, 5, 6]
interface Opcion<T> {
  id: T
  nombre: string
  texto: string
}
export const TABLEROS: Opcion<Valor['escenario']>[] = [
  { id: 'inicial', nombre: 'Inicial', texto: 'Siempre el mismo, con las primeras piezas ya puestas. Mejor para aprender.' },
  { id: 'variable', nombre: 'Al azar', texto: 'Terrenos y puertos sorteados. Cada uno elige dónde empieza.' },
]
const NUMEROS: Opcion<NonNullable<Valor['numeros']>>[] = [
  { id: 'espiral', nombre: 'En espiral', texto: 'En el orden del reglamento. Se parecen de una partida a otra.' },
  { id: 'sorteados', nombre: 'Sorteados', texto: 'Regla de la casa: cambian mucho más, sin 6 ni 8 vecinos.' },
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
  const tarjetas = <C extends 'escenario' | 'numeros'>(titulo: string, clave: C, posibles: Opcion<Valor[C]>[], elegido: Valor[C]) => (
    <fieldset>
      <legend>{titulo}</legend>
      <div className={css.tableros}>
        {posibles.map(({ id, nombre, texto }) => (
          <label key={id}>
            <input type="radio" name={clave} checked={elegido === id} onChange={() => alCambiar({ ...valor, [clave]: id })} />
            <span>
              <b>{nombre}</b>
              <small>{texto}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
  return (
    <>
      {numeros('Cuántos juegan', 'jugadores', CANTIDADES)}
      {tarjetas('Tablero', 'escenario', TABLEROS, valor.escenario)}
      {valor.escenario === 'variable' && tarjetas('Números', 'numeros', NUMEROS, valor.numeros ?? 'espiral')}
      {numeros('Puntos para ganar', 'puntosParaGanar', PUNTOS_ELEGIBLES)}
    </>
  )
}
