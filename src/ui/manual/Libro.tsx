// El manual en PC: un libro abierto, con dos páginas a la vista. El contenido es el mismo que en el celular.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useMesa } from '../../store/mesa.ts'
import { Icono } from '../dibujos.tsx'
import { Dialogo } from '../panels/Hoja.tsx'
import { buscar, CAPITULOS } from './contenido.ts'
import type { Capitulo, Seccion } from './contenido.ts'
import css from './Libro.module.css'
import manual from './Manual.module.css'
import { Parte } from './Parte.tsx'

/** Una página: una parte de una sección, o del índice si no hay sección. */
interface Pagina {
  seccion?: Seccion
  capitulo?: string
  parte: number
}

const INDICE: readonly Pagina[] = [{ parte: 0 }, { parte: 1 }]

/** El índice ocupa dos páginas, con las secciones repartidas sin partir un capítulo. */
function repartir(capitulos: readonly Capitulo[]): [Capitulo[], Capitulo[]] {
  const total = capitulos.reduce((n, c) => n + c.secciones.length, 0)
  let van = 0
  const izquierda = capitulos.filter((c) => (van += c.secciones.length) <= Math.ceil(total / 2) + 1)
  return [izquierda, capitulos.slice(izquierda.length)]
}

/** El texto fluye en columnas del tamaño de una página: el navegador lo corta donde entra, y se muestra una. */
function Texto({ seccion, parte = 0 }: { seccion: Seccion; parte?: number }) {
  return (
    <article className={css.texto} style={{ translate: `calc(${-parte} * (100% + var(--entre)))` }}>
      <h2>{seccion.titulo}</h2>
      {seccion.cuerpo.map((b, i) => <Parte key={i} de={b} />)}
    </article>
  )
}

export function Libro({ desde }: { desde: string }) {
  const cerrar = useMesa((s) => s.abrirManual)
  const modulos = useMesa((s) => s.mesa?.vista.modulos)
  const [texto, setTexto] = useState('')
  const deEsta = CAPITULOS.filter((c) => !modulos || !c.modulo || modulos.includes(c.modulo))
  const [todo, setTodo] = useState(() => desde !== '' && !deEsta.some((c) => c.secciones.some((s) => s.id === desde)))
  const capitulos = todo ? CAPITULOS : deEsta

  // Cuántas páginas ocupa cada sección depende del tamaño de la ventana: se mide en un lugar que no se ve.
  const medir = useRef<HTMLDivElement>(null)
  const [partes, setPartes] = useState<Record<string, number>>({})
  useLayoutEffect(() => {
    const contar = () =>
      setPartes(
        Object.fromEntries(
          [...(medir.current?.children ?? [])].map((ventana) => {
            const t = ventana.firstElementChild!
            const entre = Number.parseFloat(getComputedStyle(t).columnGap)
            return [(ventana as HTMLElement).dataset['id']!, Math.max(1, Math.round((t.scrollWidth + entre) / (t.clientWidth + entre)))]
          }),
        ),
      )
    contar()
    void document.fonts.ready.then(contar)
    addEventListener('resize', contar)
    return () => removeEventListener('resize', contar)
  }, [])

  const paginas: readonly Pagina[] = [
    ...INDICE,
    ...capitulos.flatMap((c) =>
      c.secciones.flatMap((seccion) =>
        Array.from({ length: partes[seccion.id] ?? 1 }, (_, parte) => ({ seccion, capitulo: c.titulo, parte })),
      ),
    ),
  ]
  const paginaDe = (id: string) => Math.max(0, paginas.findIndex((p) => p.seccion?.id === id))

  // Se recuerda la sección y no el número: así, al agrandar la ventana, sigue abierto en lo mismo.
  const [en, setEn] = useState({ id: desde, parte: 0 })
  const pliegoDe = (pagina: number) => Math.min(pagina, paginas.length - 1) & ~1
  const pliego = pliegoDe(paginaDe(en.id) + en.parte)
  const [vuelta, setVuelta] = useState<{ desde: number; numero: number } | null>(null)

  const ir = (pagina: number) => {
    const destino = paginas[pagina]!
    setEn({ id: destino.seccion?.id ?? '', parte: destino.parte })
    if (pliegoDe(pagina) === pliego) return
    // Quien pidió menos movimiento ve directamente la página nueva.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setVuelta((v) => ({ desde: pliego, numero: (v?.numero ?? 0) + 1 }))
  }
  const hayAntes = pliego > 0
  const hayMas = pliego + 2 < paginas.length

  // El botón que se tocó puede haber quedado en la página que se fue: sin foco, las flechas del teclado no andarían.
  const libro = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!libro.current?.contains(document.activeElement)) libro.current?.focus()
  })

  const halladas = buscar(texto, capitulos)
  const buscando = texto.trim() !== ''
  const lista = (secciones: readonly Seccion[]) => (
    <ul className={css.indice}>
      {secciones.map((s) => (
        <li key={s.id}>
          <button onClick={() => ir(paginaDe(s.id))}>{s.titulo}<span aria-hidden="true">{paginaDe(s.id) + 1}</span></button>
        </li>
      ))}
    </ul>
  )
  const porCapitulo = (cuales: readonly Capitulo[]) =>
    cuales.map((c) => (
      <section key={c.titulo} aria-label={c.titulo}>
        <h3>{c.titulo}</h3>
        {lista(c.secciones)}
      </section>
    ))

  function indice(lado: number): ReactNode {
    const mitad = Math.ceil(halladas.length / 2)
    if (lado === 1) return buscando ? lista(halladas.slice(mitad)) : porCapitulo(repartir(capitulos)[1])
    return (
      <>
        <h2>Manual</h2>
        <input
          type="search"
          className={manual.buscador}
          aria-label="Buscar en el manual"
          placeholder="Buscar: ladrón, puerto…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        {modulos && (
          <label className={manual.filtro}>
            <input type="checkbox" checked={!todo} onChange={() => setTodo(!todo)} />
            Solo lo de esta partida
          </label>
        )}
        {!buscando && porCapitulo(repartir(capitulos)[0])}
        {buscando && (halladas.length > 0 ? lista(halladas.slice(0, mitad)) : <p role="status">No hay nada con “{texto.trim()}”. Probá con otra palabra.</p>)}
      </>
    )
  }

  function verPagina(n: number) {
    const p = paginas[n]
    // La sección sigue en la página de al lado: un lector de pantalla ya la leyó entera.
    const repetida = n % 2 === 1 && p?.seccion !== undefined && p.seccion === paginas[n - 1]?.seccion
    return (
      <div className={css.pagina} data-lado={n % 2 === 0 ? 'izquierda' : 'derecha'} aria-hidden={repetida || undefined}>
        {p && (
          <>
            <p className={css.capitulo}>{p.capitulo}</p>
            <div className={css.ventana} data-indice={!p.seccion}>
              {p.seccion ? <Texto seccion={p.seccion} parte={p.parte} /> : indice(p.parte)}
            </div>
            <p className={css.numero}>{n + 1}</p>
          </>
        )}
      </div>
    )
  }

  // Mientras gira la hoja, de un lado se ve todavía el pliego viejo y del otro, el nuevo.
  const [atras, adelante] = vuelta ? [Math.min(vuelta.desde, pliego), Math.max(vuelta.desde, pliego)] : [pliego, pliego]
  const titulo = paginas[paginaDe(en.id)]?.seccion?.titulo ?? 'Manual'

  return (
    <Dialogo nombre={titulo} clase={css.tapa} alCerrar={() => cerrar(null)}>
      <div
        ref={libro}
        className={css.libro}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return
          if (e.key === 'ArrowRight' && hayMas) ir(pliego + 2)
          if (e.key === 'ArrowLeft' && hayAntes) ir(pliego - 2)
        }}
      >
        {verPagina(atras)}
        {verPagina(adelante + 1)}
        {vuelta && (
          <div
            key={vuelta.numero}
            className={css.hoja}
            data-hacia={vuelta.desde < pliego ? 'adelante' : 'atras'}
            inert
            onAnimationEnd={(e) => e.target === e.currentTarget && setVuelta(null)}
          >
            {verPagina(atras + 1)}
            {verPagina(adelante)}
          </div>
        )}
        <nav className={css.pasar} aria-label="Páginas">
          {hayAntes && <button className={css.anterior} aria-label="Página anterior" onClick={() => ir(pliego - 2)}><Icono de="anterior" size={30} /></button>}
          {hayAntes && <button className={css.alIndice} onClick={() => ir(0)}>Índice</button>}
          {hayMas && <button className={css.siguiente} aria-label="Página siguiente" onClick={() => ir(pliego + 2)}><Icono de="siguiente" size={30} /></button>}
        </nav>
        <button className={css.cerrar} aria-label="Cerrar" onClick={() => cerrar(null)}><Icono de="cerrar" size={28} /></button>
        <div ref={medir} className={css.medir} aria-hidden="true" inert>
          {CAPITULOS.flatMap((c) => c.secciones).map((s) => (
            <div key={s.id} data-id={s.id} className={css.ventana}><Texto seccion={s} /></div>
          ))}
        </div>
      </div>
    </Dialogo>
  )
}
