// Lo que no cambia en toda la partida: el paisaje, los puertos y las fichas.
import { memo, useEffect, useState } from 'react'
import type { Tablero } from '../../engine/index.ts'
import { Barco, Ficha } from '../dibujos.tsx'
import type { Salida } from '../salio.ts'
import type { Geometria } from './geometria.ts'
import { paisaje } from './paisaje.ts'
import css from './Tablero.module.css'

/** Ancho de la imagen, en píxeles. Más grande se ve mejor de cerca, pero tarda más en prepararse. */
const nitidez = () => Math.round(Math.min(2400, Math.max(1200, Math.min(innerWidth, innerHeight) * devicePixelRatio * 1.4)))
/** Primero se ve la partida; prepararla ocupa al celular un momento. */
const ESPERA = 400

/**
 * El paisaje convertido en imagen: son miles de trazos, y volver a pintarlos en cada cuadro del zoom traba un celular.
 * `null` mientras se prepara, o si el navegador no pudo: ahí se dibuja directo.
 */
function useImagen(dibujo: string, { x, y, w, h }: Geometria['total'], fija: boolean): string | null {
  const [imagen, setImagen] = useState<{ dibujo: string; url: string } | null>(null)
  useEffect(() => {
    if (fija) return // sin zoom no hace falta
    let url: string | undefined
    let sigue = true
    const lienzo = document.createElement('canvas')
    lienzo.width = nitidez()
    lienzo.height = Math.round((lienzo.width * h) / w)
    const suelta = new Image()
    suelta.addEventListener('load', () => {
      if (!sigue) return
      lienzo.getContext('2d')?.drawImage(suelta, 0, 0, lienzo.width, lienzo.height)
      lienzo.toBlob((archivo) => {
        if (!archivo || !sigue) return
        url = URL.createObjectURL(archivo)
        setImagen({ dibujo, url })
      })
    })
    const medida = `width="${lienzo.width}" height="${lienzo.height}" viewBox="${x} ${y} ${w} ${h}"`
    const reloj = setTimeout(() => {
      suelta.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${medida}>${dibujo}</svg>`)}`
    }, ESPERA)
    return () => {
      sigue = false
      clearTimeout(reloj)
      if (url) URL.revokeObjectURL(url)
    }
  }, [dibujo, x, y, w, h, fija])
  return imagen?.dibujo === dibujo ? imagen.url : null
}

export const Isla = memo(function Isla({ tablero, geo, fija = false }: { tablero: Tablero; geo: Geometria; fija?: boolean }) {
  const dibujo = paisaje(tablero, geo)
  const imagen = useImagen(dibujo, geo.total, fija)
  const { x, y, w, h } = geo.total
  return (
    <>
      {imagen ? <image href={imagen} x={x} y={y} width={w} height={h} /> : <g dangerouslySetInnerHTML={{ __html: dibujo }} />}
      {tablero.puertos.map(({ arista, tipo }, i) => (
        <g key={arista} transform={`translate(${geo.puertos[i]!.x} ${geo.puertos[i]!.y})`} data-puerto={tipo}>
          <Barco tipo={tipo} />
        </g>
      ))}
    </>
  )
})

/** Aparte del paisaje: las que salen en una tirada saltan. */
export const Fichas = memo(function Fichas({ tablero, geo, salida = null }: { tablero: Tablero; geo: Geometria; salida?: Salida | null }) {
  return tablero.hexes.map(({ ficha }, i) => {
    const salta = salida?.hexes.some((h) => h.hex === i && !h.frenado)
    return ficha === null ? null : (
      <g key={i} transform={`translate(${geo.centros[i]!.x} ${geo.centros[i]!.y + 0.3})`}>
        <g key={salta ? salida?.vez : 'quieta'} className={salta ? css.salta : undefined}>
          <Ficha n={ficha} />
        </g>
      </g>
    )
  })
})
