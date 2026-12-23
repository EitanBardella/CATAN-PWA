import { useState } from 'react'
import { APP_NAME, AVISO_NO_OFICIAL } from '../../config'
import type { GameConfig } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { Aviso } from '../panels/Aviso.tsx'
import paneles from '../panels/paneles.module.css'
import css from './Inicio.module.css'

const CANTIDADES = [3, 4, 5, 6]
const TABLEROS: { id: GameConfig['escenario']; nombre: string; texto: string }[] = [
  { id: 'inicial', nombre: 'Inicial', texto: 'Siempre el mismo, con las primeras piezas ya puestas. Mejor para aprender.' },
  { id: 'variable', nombre: 'Al azar', texto: 'Terrenos y puertos sorteados. Cada uno elige dónde empieza.' },
]

export function Inicio() {
  const empezar = useMesa((s) => s.empezar)
  const avisar = useMesa((s) => s.avisar)
  const [jugadores, setJugadores] = useState(4)
  const [escenario, setEscenario] = useState<GameConfig['escenario']>('inicial')
  const [nombres, setNombres] = useState<string[]>(() => Array.from({ length: 6 }, () => ''))

  return (
    <main className={css.inicio}>
      <h1>{APP_NAME}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const elegidos = nombres.slice(0, jugadores).map((n, i) => n.trim() || `Jugador ${i + 1}`)
          // Con dos iguales no se sabe a quién pasarle el celular.
          const iguales = elegidos.map((n) => n.toLowerCase())
          const repetido = elegidos.find((_, i) => iguales.indexOf(iguales[i]!) !== i)
          if (repetido) avisar(`Hay dos jugadores que se llaman ${repetido}. Cambiá uno de los nombres.`)
          else empezar({ jugadores, escenario }, elegidos)
        }}
      >
        <p className={css.bajada}>Una partida en este dispositivo: se lo van pasando en cada turno.</p>
        <fieldset>
          <legend>Cuántos juegan</legend>
          <div className={css.cantidades}>
            {CANTIDADES.map((n) => (
              <label key={n}>
                <input type="radio" name="jugadores" checked={jugadores === n} onChange={() => setJugadores(n)} />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Nombres, en orden de turno</legend>
          <div className={css.nombres}>
            {nombres.slice(0, jugadores).map((nombre, i) => (
              <input
                key={i}
                aria-label={`Nombre del jugador ${i + 1}`}
                placeholder={`Jugador ${i + 1}`}
                maxLength={12}
                autoComplete="off"
                value={nombre}
                onChange={(e) => setNombres(nombres.with(i, e.target.value))}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Tablero</legend>
          <div className={css.tableros}>
            {TABLEROS.map(({ id, nombre, texto }) => (
              <label key={id}>
                <input type="radio" name="tablero" checked={escenario === id} onChange={() => setEscenario(id)} />
                <span>
                  <b>{nombre}</b>
                  <small>{texto}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Aviso />
        <button className={paneles.principal}>Empezar partida</button>
      </form>
      <p className={css.aviso}>{AVISO_NO_OFICIAL}</p>
    </main>
  )
}
