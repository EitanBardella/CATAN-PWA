import { useMemo, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import type { Color, PlayerView } from '../../engine/index.ts'
import { Camino, Dado, Edificio, TINTA } from '../dibujos.tsx'
import { describirHex } from '../textos.ts'
import { Detalle } from './Detalle.tsx'
import type { Objeto } from './Detalle.tsx'
import { aPantalla, aTablero, ESQUINAS, geometria, masCercano } from './geometria.ts'
import type { Punto } from './geometria.ts'
import { Isla } from './Isla.tsx'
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
}

const RADIO_TOQUE = 0.85
const mover = ({ x, y }: Punto, resto = '') => `translate(${x} ${y})${resto}`
const HEX = ESQUINAS.map(({ x, y }) => `${x} ${y}`).join(' ')

/** Al costado de la ficha: así no tapa el número ni las piezas de los vértices. */
const LADRON = (
  <g transform="translate(-.5 .08) scale(.8)">
    <path d="M-.3.36C-.3.05-.18-.02-.1-.08a.21.21 0 1 1 .2 0C.18-.02.3.05.3.36z" fill={TINTA} stroke="#fff" strokeWidth=".06" strokeLinejoin="round" />
    <path d="M-.13-.24H.13" stroke="#ffc93c" strokeWidth=".07" strokeLinecap="round" strokeDasharray=".04 .13" />
  </g>
)

export function Tablero({ vista, nombres, lugares, onElegir }: Props) {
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
        <g transform={mover(geo.centros[ladron]!)}>
          <polygon points={HEX} transform="scale(.965)" fill="#000" opacity=".28" pointerEvents="none" />
        </g>
        {Object.entries(caminos).map(([a, id]) => {
          const { medio, angulo } = geo.aristas[Number(a)]!
          return (
            <g key={a} transform={mover(medio, ` rotate(${angulo})`)}>
              <Camino color={colorDe(id)} giro={-angulo} />
            </g>
          )
        })}
        {Object.entries(edificios).map(([v, e]) => (
          <g key={v} transform={mover(geo.vertices[Number(v)]!)}>
            <Edificio tipo={e.tipo} color={colorDe(e.jugador)} />
          </g>
        ))}
        <g transform={mover(geo.centros[ladron]!)} opacity={lugares?.pieza === 'ladron' && lugares.elegido !== null ? 0.4 : 1}>
          {LADRON}
        </g>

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
              {lugares.en === 'vertices' && <circle r={lugares.pieza === 'ciudad' ? 0.46 : 0.2} className={css.marca} />}
              {elegido && lugares.pieza === 'camino' && <Camino color={miColor} giro={-giro} />}
              {elegido && lugares.pieza === 'poblado' && <Edificio tipo="poblado" color={miColor} />}
              {elegido && lugares.pieza === 'ciudad' && <Edificio tipo="ciudad" color={miColor} />}
              {elegido && lugares.pieza === 'ladron' && LADRON}
            </g>
          )
        })}
      </svg>

      {dados && (
        <div className={css.dados} role="img" aria-label={`Dados: ${dados[0]} y ${dados[1]}`}>
          <Dado n={dados[0]} />
          <Dado n={dados[1]} />
        </div>
      )}
      {acercado && (
        <button className={css.alejar} onClick={alejar}>
          Ver todo
        </button>
      )}
      {detalle && !lugares && <Detalle {...detalle} vista={vista} nombres={nombres} />}
    </div>
  )
}
