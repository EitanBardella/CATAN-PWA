import { useRef, useState } from 'react'
import type { PointerEvent, WheelEvent } from 'react'
import { acercar, distancia } from './geometria.ts'
import type { Caja, Punto } from './geometria.ts'

/** Más que esto es un arrastre y no un toque. */
const TOLERANCIA = 8

export const cajaDe = (el: Element): Caja => {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left, y: top, w: width, h: height }
}

/** Zoom con dos dedos o la rueda, y arrastre cuando está acercado. */
export function useZoom(total: Caja) {
  const [caja, setCaja] = useState(total)
  const dedos = useRef(new Map<number, Punto>())
  const inicio = useRef<Punto | null>(null)
  const arrastro = useRef(false)

  const centro = () => {
    const ps = [...dedos.current.values()]
    const c = { x: ps.reduce((n, p) => n + p.x, 0) / ps.length, y: ps.reduce((n, p) => n + p.y, 0) / ps.length }
    return { c, separacion: ps.length > 1 ? distancia(ps[0]!, ps[1]!) : 0 }
  }
  const soltar = (e: PointerEvent) => {
    dedos.current.delete(e.pointerId)
  }

  return {
    caja,
    acercado: caja.w < total.w,
    alejar: () => setCaja(total),
    /** El toque que termina un arrastre no cuenta. */
    fueArrastre: () => arrastro.current,
    eventos: {
      onPointerDown(e: PointerEvent) {
        if (dedos.current.size === 0) {
          inicio.current = { x: e.clientX, y: e.clientY }
          arrastro.current = false
        } else arrastro.current = true
        dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      },
      onPointerMove(e: PointerEvent) {
        if (!dedos.current.has(e.pointerId)) return
        const p = { x: e.clientX, y: e.clientY }
        if (!arrastro.current && distancia(p, inicio.current!) < TOLERANCIA) return
        if (!arrastro.current) {
          arrastro.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }
        const antes = centro()
        dedos.current.set(e.pointerId, p)
        const ahora = centro()
        const factor = antes.separacion > 0 ? ahora.separacion / antes.separacion : 1
        const el = cajaDe(e.currentTarget)
        setCaja((c) => acercar(el, c, total, factor, antes.c, ahora.c))
      },
      onPointerUp: soltar,
      onPointerCancel: soltar,
      onWheel(e: WheelEvent) {
        const p = { x: e.clientX, y: e.clientY }
        const el = cajaDe(e.currentTarget)
        const factor = Math.exp(-e.deltaY / 400)
        setCaja((c) => acercar(el, c, total, factor, p, p))
      },
    },
  }
}
