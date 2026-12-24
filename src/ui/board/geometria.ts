// Dónde queda cada cosa en el plano. Separado del dibujo para sumar después la vista isométrica.
// Unidad: el lado de un hexágono.
import { topologia } from '../../engine/index.ts'
import type { Tablero } from '../../engine/index.ts'

export interface Punto {
  x: number
  y: number
}
export interface Caja extends Punto {
  w: number
  h: number
}
export interface Tramo {
  a: Punto
  b: Punto
  medio: Punto
  /** En grados. */
  angulo: number
}

const ANCHO = Math.sqrt(3)
/** Desde la de arriba, en sentido horario, como `topologia`. */
export const ESQUINAS: readonly Punto[] = Array.from({ length: 6 }, (_, i) => {
  const t = (Math.PI / 3) * i
  return { x: Math.sin(t), y: -Math.cos(t) }
})
/** Mar que rodea la isla. */
export const MARCO = 1.2
/** Lo que sobresalen del mar los barcos de los costados. */
const BORDE = 1.3
/** De la costa al centro del barco: lo justo para que una ciudad en el puerto no lo tape. */
const PUERTO_A = 0.84

export interface Geometria {
  centros: Punto[]
  vertices: Punto[]
  aristas: Tramo[]
  /** Centro del barco de cada puerto, sobre el mar. */
  puertos: Punto[]
  total: Caja
}

const medio = (a: Punto, b: Punto): Punto => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function geometria({ hexes, puertos }: Tablero): Geometria {
  const t = topologia(hexes)
  const centros = hexes.map(({ q, r }) => ({ x: ANCHO * (q + r / 2), y: 1.5 * r }))
  const vertices: Punto[] = []
  t.hexes.forEach((h, i) =>
    h.vertices.forEach((v, k) => {
      vertices[v] = { x: centros[i]!.x + ESQUINAS[k]!.x, y: centros[i]!.y + ESQUINAS[k]!.y }
    }),
  )
  const aristas = t.aristas.map(({ vertices: [i, j] }) => {
    const [a, b] = [vertices[i]!, vertices[j]!]
    return { a, b, medio: medio(a, b), angulo: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
  })
  const xs = vertices.map((v) => v.x)
  const ys = vertices.map((v) => v.y)
  const [x, y] = [Math.min(...xs) - BORDE, Math.min(...ys) - BORDE]
  return {
    centros,
    vertices,
    aristas,
    puertos: puertos.map(({ arista }) => {
      const { medio: m } = aristas[arista]!
      // Una arista de costa toca un solo hexágono: el mar queda del otro lado, a 0,866 de su centro.
      const c = centros[t.aristas[arista]!.hexes[0]!]!
      const k = PUERTO_A / (ANCHO / 2)
      return { x: m.x + (m.x - c.x) * k, y: m.y + (m.y - c.y) * k }
    }),
    total: { x, y, w: Math.max(...xs) + BORDE - x, h: Math.max(...ys) + BORDE - y },
  }
}

export const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y)

/** El id más cercano a `p` entre `ids`, si está a menos de `radio`. */
export function masCercano(p: Punto, lugares: readonly Punto[], ids: Iterable<number>, radio: number): number | null {
  let mejor: number | null = null
  let menor = radio
  for (const id of ids) {
    const d = distancia(p, lugares[id]!)
    if (d < menor) [mejor, menor] = [id, d]
  }
  return mejor
}

// --- Pantalla y zoom ---

/** Cómo entra la caja en el elemento, centrada y sin deformar (`preserveAspectRatio` por defecto). */
const encaje = (el: Caja, caja: Caja) => {
  const k = Math.min(el.w / caja.w, el.h / caja.h)
  return { k, x: el.x + (el.w - caja.w * k) / 2, y: el.y + (el.h - caja.h * k) / 2 }
}

export function aTablero(el: Caja, caja: Caja, p: Punto): Punto {
  const { k, x, y } = encaje(el, caja)
  return { x: caja.x + (p.x - x) / k, y: caja.y + (p.y - y) / k }
}

export function aPantalla(el: Caja, caja: Caja, p: Punto): Punto {
  const { k, x, y } = encaje(el, caja)
  return { x: x + (p.x - caja.x) * k, y: y + (p.y - caja.y) * k }
}

const ZOOM_MAXIMO = 4
const limitar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)

/** Acerca `factor` veces y deja bajo `hasta` lo que estaba bajo `desde`, sin salirse del tablero. */
export function acercar(el: Caja, caja: Caja, total: Caja, factor: number, desde: Punto, hasta: Punto): Caja {
  const w = limitar(caja.w / factor, total.w / ZOOM_MAXIMO, total.w)
  const nueva = { x: caja.x, y: caja.y, w, h: (w * total.h) / total.w }
  const fijo = aTablero(el, caja, desde)
  const ahora = aTablero(el, nueva, hasta)
  return {
    ...nueva,
    x: limitar(nueva.x + fijo.x - ahora.x, total.x, total.x + total.w - w),
    y: limitar(nueva.y + fijo.y - ahora.y, total.y, total.y + total.h - nueva.h),
  }
}
