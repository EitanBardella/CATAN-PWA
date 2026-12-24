import { useState } from 'react'
import { COSTOS, PRODUCE, RECURSOS, TERRENOS } from '../../engine/index.ts'
import type { PlayerView } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { Icono, IconoPieza, IconoRecurso } from '../dibujos.tsx'
import { Hoja } from '../panels/Hoja.tsx'
import { listar, PIEZA, TERRENO } from '../textos.ts'
import { buscar, CAPITULOS, SECCIONES } from './contenido.ts'
import type { Bloque, Seccion } from './contenido.ts'
import { Escena } from './Escena.tsx'
import css from './Manual.module.css'

/** Qué sección explica lo que se está haciendo. */
export function ayudaDe({ fase }: Pick<PlayerView, 'fase'>, pieza: 'camino' | 'poblado' | 'ciudad' | null): string {
  if (pieza) return ({ camino: 'caminos', poblado: 'poblados', ciudad: 'ciudades' } as const)[pieza]
  switch (fase.tipo) {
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
  return abierto === null ? null : <Abierto key={abierto} desde={abierto} />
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

function Parte({ de }: { de: Bloque }) {
  if (typeof de === 'string') return <p>{de}</p>
  if ('lista' in de) return <ul className={css.lista}>{de.lista.map((t) => <li key={t}>{t}</li>)}</ul>
  if ('pasos' in de) return <ol className={css.pasos}>{de.pasos.map((t) => <li key={t}>{t}</li>)}</ol>
  if ('ejemplo' in de) return <p className={css.ejemplo}><b>Ejemplo.</b> {de.ejemplo}</p>
  if ('diagrama' in de) {
    return (
      <figure className={css.diagrama}>
        <Escena de={de.diagrama} descripcion={de.pie} />
        <figcaption>{de.pie}</figcaption>
      </figure>
    )
  }
  if (de.ver === 'terrenos') {
    return (
      <ul className={css.terrenos}>
        {TERRENOS.map((t) => {
          const r = PRODUCE[t]
          return <li key={t}>{r ? <IconoRecurso de={r} size={32} /> : <span />}<span>{TERRENO[t]}: <b>{r ?? 'nada'}</b></span></li>
        })}
      </ul>
    )
  }
  return (
    <ul className={css.costos}>
      {(['camino', 'poblado', 'ciudad', 'desarrollo'] as const).map((que) => {
        const costo: Partial<Record<string, number>> = COSTOS[que]
        return (
          <li key={que}>
            {que === 'desarrollo' ? <Icono de="desarrollo" size={36} /> : <IconoPieza de={que} color="rojo" size={36} />}
            <span>
              <b>{que === 'desarrollo' ? 'Carta de desarrollo' : PIEZA[que]}</b>
              <span role="img" aria-label={listar(COSTOS[que])}>
                {RECURSOS.flatMap((r) => Array.from({ length: costo[r] ?? 0 }, (_, i) => <IconoRecurso key={r + i} de={r} size={26} />))}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
