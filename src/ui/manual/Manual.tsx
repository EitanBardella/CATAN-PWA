import { useState } from 'react'
import type { PlayerView } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { Icono } from '../dibujos.tsx'
import { Hoja } from '../panels/Hoja.tsx'
import { usePc } from '../usePc.ts'
import { buscar, CAPITULOS, SECCIONES } from './contenido.ts'
import type { Seccion } from './contenido.ts'
import { Libro } from './Libro.tsx'
import css from './Manual.module.css'
import { Parte } from './Parte.tsx'

/** Qué sección explica lo que se está haciendo. */
export function ayudaDe({ fase }: Pick<PlayerView, 'fase'>, pieza: 'camino' | 'poblado' | 'ciudad' | null): string {
  if (pieza) return ({ camino: 'caminos', poblado: 'poblados', ciudad: 'ciudades' } as const)[pieza]
  switch (fase.tipo) {
    case 'sorteo':
    case 'poblado-inicial':
    case 'camino-inicial':
      return 'preparacion'
    case 'descartar':
    case 'mover-ladron':
      return 'ladron'
    case 'caminos-gratis':
      return 'carta-caminos'
    case 'accion-emparejada':
      return 'segunda-parte'
    case 'fin':
      return 'ganar'
    default:
      return 'turno'
  }
}

/** Botón “?”. Sin `de`, abre el índice. */
export function Ayuda({ de = '' }: { de?: string }) {
  const abrir = useMesa((s) => s.abrirManual)
  const titulo = SECCIONES.find((s) => s.id === de)?.titulo
  return (
    <button type="button" className={css.ayuda} aria-label={titulo ? `Ayuda: ${titulo}` : 'Manual'} onClick={() => abrir(de)}>
      <Icono de="ayuda" />
    </button>
  )
}

/** Va una sola vez, en `App`: se abre encima de lo que haya, sin tocar la partida. */
export function Manual() {
  const abierto = useMesa((s) => s.manual)
  const pc = usePc()
  if (abierto === null) return null
  return pc ? <Libro key={abierto} desde={abierto} /> : <Abierto key={abierto} desde={abierto} />
}

/** Lo que se abre se lee desde arriba, aunque se haya tocado al final del índice. */
const alPrincipio = (el: HTMLElement | null) => void el?.closest('dialog')?.scrollTo(0, 0)

function Abierto({ desde }: { desde: string }) {
  const cerrar = useMesa((s) => s.abrirManual)
  const modulos = useMesa((s) => s.mesa?.vista.modulos)
  const [id, setId] = useState(desde)
  const [texto, setTexto] = useState('')
  const [todo, setTodo] = useState(false)
  // En una partida, primero lo que sirve para esa.
  const capitulos = CAPITULOS.filter((c) => todo || !modulos || !c.modulo || modulos.includes(c.modulo))
  const seccion = SECCIONES.find((s) => s.id === id)
  const halladas = buscar(texto, capitulos)
  const lista = (secciones: readonly Seccion[]) => (
    <ul className={css.indice}>
      {secciones.map((s) => (
        <li key={s.id}><button onClick={() => setId(s.id)}>{s.titulo}</button></li>
      ))}
    </ul>
  )

  return (
    <Hoja titulo={seccion?.titulo ?? 'Manual'} alCerrar={() => cerrar(null)}>
      {seccion ? (
        <>
          <article key={seccion.id} ref={alPrincipio} className={css.seccion}>
            {seccion.cuerpo.map((b, i) => <Parte key={i} de={b} />)}
          </article>
          <button onClick={() => setId('')}>Ver todo el manual</button>
        </>
      ) : (
        <>
          <input
            type="search"
            className={css.buscador}
            aria-label="Buscar en el manual"
            placeholder="Buscar: ladrón, puerto…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {modulos && (
            <label className={css.filtro}>
              <input type="checkbox" checked={!todo} onChange={() => setTodo(!todo)} />
              Solo lo de esta partida
            </label>
          )}
          {texto.trim() ? (
            halladas.length > 0 ? lista(halladas) : <p role="status">No hay nada con “{texto.trim()}”. Probá con otra palabra.</p>
          ) : (
            capitulos.map((c) => (
              <section key={c.titulo} aria-label={c.titulo}>
                <h3>{c.titulo}</h3>
                {lista(c.secciones)}
              </section>
            ))
          )}
        </>
      )}
    </Hoja>
  )
}
