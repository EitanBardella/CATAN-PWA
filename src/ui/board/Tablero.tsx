import { useMemo, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from 'react'
import type { Color, PlayerView } from '../../engine/index.ts'
import { Camino, Edificio } from '../dibujos.tsx'
import { describirHex } from '../textos.ts'
import { Dados } from './Dados.tsx'
import { Detalle } from './Detalle.tsx'
import type { Objeto } from './Detalle.tsx'
import { aPantalla, aTablero, geometria, masCercano } from './geometria.ts'
import type { Punto } from './geometria.ts'
import { Isla } from './Isla.tsx'
import { HEX, LADRON, mover, Piezas } from './Piezas.tsx'
import css from './Tablero.module.css'
import { cajaDe, useZoom } from './useZoom.ts'

/** Lugares que se pueden tocar. `pieza` es lo que se va a poner. */
export interface Lugares {
  en: 'vertices' | 'aristas' | 'hexes'
  pieza: 'camino' | 'poblado' | 'ciudad' | 'ladron'
  ids: readonly number[]
  elegido: number | null
}

interface Props {
  vista: PlayerView
  nombres: readonly string[]
  /** Si hay, tocar elige un lugar. Si no, muestra el detalle de lo que se toca. */
  lugares: Lugares | null
  onElegir(id: number): void
  /** Los dados del sorteo, que se ven rodar antes de que haya turnos. `numero` cambia en cada tirada. */
  sorteo?: { dados: [number, number]; numero: number } | undefined
  /** Lo que flota sobre las esquinas, donde no hay isla. */
  children?: ReactNode
}

const RADIO_TOQUE = 0.85

export function Tablero({ vista, nombres, lugares, onElegir, sorteo, children }: Props) {
  const { tablero, edificios, caminos, ladron, jugadores, dados } = vista
  const geo = useMemo(() => geometria(tablero), [tablero])
  const { caja, acercado, alejar, fueArrastre, eventos } = useZoom(geo.total)
  const [detalle, setDetalle] = useState<{ objeto: Objeto; en: Punto; ancho: number; alto: number } | null>(null)

  const puntosDe = lugares && {
    vertices: geo.vertices,
    aristas: geo.aristas.map((a) => a.medio),
    hexes: geo.centros,
  }[lugares.en]
  const colorDe = (id: number | null): Color => (id === null ? vista.colorAusente : jugadores[id]?.color) ?? 'blanco'
  const miColor = colorDe(vista.yo.id)

  function objetoEn(p: Punto): Objeto | null {
    const v = masCercano(p, geo.vertices, Object.keys(edificios).map(Number), 0.45)
    if (v !== null) return { tipo: 'edificio', id: v }
    const puerto = masCercano(p, geo.puertos, geo.puertos.keys(), 0.45)
    if (puerto !== null) return { tipo: 'puerto', id: puerto }
    const hex = masCercano(p, geo.centros, geo.centros.keys(), 0.95)
    return hex === null ? null : { tipo: 'hex', id: hex }
  }

  function mostrarDetalle(e: MouseEvent<SVGSVGElement>) {
    const el = cajaDe(e.currentTarget)
    const objeto = objetoEn(aTablero(el, caja, { x: e.clientX, y: e.clientY }))
    if (objeto === null) return setDetalle(null)
    const lista = { edificio: geo.vertices, puerto: geo.puertos, hex: geo.centros }[objeto.tipo]
    const { x, y } = aPantalla(el, caja, lista[objeto.id]!)
    setDetalle({ objeto, en: { x: x - el.x, y: y - el.y }, ancho: el.w, alto: el.h })
  }

  function tocar(e: MouseEvent<SVGSVGElement>) {
    if (fueArrastre()) return
    if (!lugares || !puntosDe) return mostrarDetalle(e)
    const p = aTablero(cajaDe(e.currentTarget), caja, { x: e.clientX, y: e.clientY })
    const id = masCercano(p, puntosDe, lugares.ids, RADIO_TOQUE)
    if (id !== null) onElegir(id)
  }

  const conTeclado = (id: number) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onElegir(id)
  }

  const nombreDelLugar = (id: number) =>
    lugares?.en === 'hexes' ? describirHex(vista, id) : `Lugar ${id + 1} para ${lugares?.pieza}`

  return (
    <div className={css.mesa}>
      <svg
        className={css.tablero}
        viewBox={`${caja.x} ${caja.y} ${caja.w} ${caja.h}`}
        role="group"
        aria-label="Tablero"
        {...eventos}
        onPointerDown={(e) => {
          eventos.onPointerDown(e)
          setDetalle(null)
        }}
        onPointerMove={(e: PointerEvent<SVGSVGElement>) => {
          eventos.onPointerMove(e)
          if (e.pointerType === 'mouse' && e.buttons === 0 && !lugares) mostrarDetalle(e)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setDetalle(null)
        }}
        onClick={tocar}
      >
        <Isla tablero={tablero} geo={geo} />
        {/* Los terrenos que acaban de producir. */}
        {vista.eventos.some((e) => e.tipo === 'produccion') && dados && tablero.hexes.map(({ ficha }, i) =>
          ficha !== dados[0] + dados[1] || i === ladron ? null : (
            <polygon key={i} points={HEX} transform={mover(geo.centros[i]!, ' scale(.94)')} className={css.produce} />
          ),
        )}
        <Piezas
          geo={geo}
          edificios={edificios}
          caminos={caminos}
          ladron={ladron}
          ladronSeVa={lugares?.pieza === 'ladron' && lugares.elegido !== null}
          colorDe={colorDe}
          eventos={vista.eventos}
        >
          {lugares && puntosDe && lugares.ids.map((id) => {
            const elegido = id === lugares.elegido
            const giro = lugares.en === 'aristas' ? geo.aristas[id]!.angulo : 0
            return (
              <g
                key={`${lugares.en}-${id}`}
                transform={mover(puntosDe[id]!, ` rotate(${giro})`)}
                role="button"
                tabIndex={0}
                aria-label={nombreDelLugar(id)}
                aria-pressed={elegido}
                data-lugar={id}
                className={elegido ? css.elegido : css.lugar}
                onKeyDown={conTeclado(id)}
                onClick={(e) => {
                  // Los lectores de pantalla activan sin coordenadas; el toque común lo resuelve `tocar`.
                  if (e.detail !== 0) return
                  e.stopPropagation()
                  onElegir(id)
                }}
              >
                {lugares.en === 'hexes' && <polygon points={HEX} transform="scale(.86)" className={css.borde} />}
                {lugares.en === 'aristas' && <rect x="-.32" y="-.12" width=".64" height=".24" rx=".12" className={css.marca} />}
                {lugares.en === 'vertices' && <circle r={lugares.pieza === 'ciudad' ? 0.56 : 0.2} className={css.marca} />}
              </g>
            )
          })}
        </Piezas>
        {/* Lo que se va a poner, encima de todo. */}
        {lugares && puntosDe && lugares.elegido !== null && puntosDe[lugares.elegido] && (
          <g transform={mover(puntosDe[lugares.elegido]!)} pointerEvents="none">
            {lugares.pieza === 'ladron' ? (
              LADRON
            ) : lugares.pieza === 'camino' ? (
              <Camino color={miColor} angulo={geo.aristas[lugares.elegido]!.angulo} />
            ) : (
              <Edificio tipo={lugares.pieza} color={miColor} />
            )}
          </g>
        )}
      </svg>

      {dados && <Dados de={dados} />}
      {!dados && sorteo && <Dados key={sorteo.numero} de={sorteo.dados} nombre="Tirada para ver quién empieza" />}
      {acercado && (
        <button className={css.alejar} onClick={alejar}>
          Ver todo
        </button>
      )}
      {children}
      {detalle && !lugares && <Detalle {...detalle} vista={vista} nombres={nombres} />}
    </div>
  )
}
