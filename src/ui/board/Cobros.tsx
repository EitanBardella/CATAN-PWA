import { useEffect, useState } from 'react'
import type { PlayerView, Recurso } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { IconoRecurso } from '../dibujos.tsx'
import { cobrosDe, salidaDe } from '../salio.ts'
import css from './Cobros.module.css'
import type { Punto } from './geometria.ts'

/** Milisegundos: lo que tarda en llegar, lo que se lleva uno a otro al salir y lo que queda el número. */
const VUELA = 850
const DESFASE = 90
const QUEDA = 2000

interface Vuelo {
  recurso: Recurso
  desde: Punto
  hasta: Punto
}
interface Total {
  jugador: number
  recursos: { recurso: Recurso; n: number }[]
  en: Punto
  /** Colgado de la tarjeta del rival, al costado de ella o sobre la carta propia. */
  lugar: 'abajo' | 'costado' | 'carta'
  espera: number
}

const medio = (r: DOMRect): Punto => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
const limitar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)

/**
 * Dónde se ve un destino. En una tablet vertical está agrandado con `zoom`, y hay navegadores (Safari sin
 * `currentCSSZoom`) que dan la medida de antes de agrandar.
 */
function caja(cual: string): DOMRect | undefined {
  const e = document.querySelector(cual)
  if (!e) return
  const r = e.getBoundingClientRect()
  if ('currentCSSZoom' in e) return r
  const escala = Number(getComputedStyle(document.documentElement).getPropertyValue('--escala')) || 1
  return new DOMRect(r.x * escala, r.y * escala, r.width * escala, r.height * escala)
}

/** Mide dónde está cada cosa en la pantalla. Lo que no está a la vista, como la mano con el chat abierto, no recibe nada. */
function medir(vista: PlayerView, registro: Mesa['registro']): { vuelos: Vuelo[]; totales: Total[] } {
  const salida = salidaDe(vista, registro)
  const mesa = document.querySelector('[data-mesa]')?.getBoundingClientRect()
  if (!salida || !mesa) return { vuelos: [], totales: [] }
  const vuelos: Vuelo[] = []
  const totales = new Map<string, Total>()
  for (const { hex, jugador, recurso, n } of cobrosDe(vista, registro, salida)) {
    const mio = jugador === vista.yo.id
    const terreno = document.querySelector(`[data-salio="${hex}"]`)?.getBoundingClientRect()
    const destino = caja(mio ? `[data-mano="${recurso}"]` : `[data-rival="${jugador}"]`)
    if (!terreno || !destino) continue
    // Con el tablero acercado, el terreno puede haber quedado afuera: sale desde el borde.
    const { x, y } = medio(terreno)
    const desde = { x: limitar(x, mesa.left, mesa.right), y: limitar(y, mesa.top, mesa.bottom) }
    const espera = VUELA + vuelos.length * DESFASE
    vuelos.push({ recurso, desde, hasta: medio(destino) })

    const clave = mio ? recurso : String(jugador)
    let total = totales.get(clave)
    if (!total) {
      const lugar = mio ? 'carta' : mesa.left >= destino.right - 1 ? 'costado' : 'abajo'
      const en = { x: lugar === 'costado' ? destino.right : medio(destino).x, y: lugar === 'costado' ? medio(destino).y : mio ? destino.top : destino.bottom }
      total = { jugador, recursos: [], en, lugar, espera }
      totales.set(clave, total)
    }
    const ya = total.recursos.find((r) => r.recurso === recurso)
    if (ya) ya.n += n
    else total.recursos.push({ recurso, n })
  }
  return { vuelos, totales: [...totales.values()] }
}

/**
 * Lo que cobró cada uno vuela del terreno a su lugar. Va encima de todo, sin recibir toques ni ocupar lugar. Para un
 * lector de pantalla no agrega nada: ya lo dice el renglón de lo que pasó. Con otra `key` empieza de nuevo.
 */
export function Cobros({ mesa: { vista, registro, tapada } }: { mesa: Mesa }) {
  const [yo] = useState(vista.yo.id)
  const [medidas, setMedidas] = useState<ReturnType<typeof medir> | null>(null)
  const [quieto] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    // Se mide una sola vez, al levantarse el cubilete: lo que pase después no es de esta tirada.
    const cuadro = requestAnimationFrame(() => setMedidas((ya) => ya ?? medir(vista, registro)))
    return () => cancelAnimationFrame(cuadro)
  }, [vista, registro])

  const cuantos = medidas?.vuelos.length ?? 0
  useEffect(() => {
    if (cuantos === 0) return
    const terminar = () => setMedidas({ vuelos: [], totales: [] })
    const fin = setTimeout(terminar, VUELA + cuantos * DESFASE + QUEDA)
    // Al girar el dispositivo ya no apuntan a su lugar.
    addEventListener('resize', terminar)
    return () => {
      clearTimeout(fin)
      removeEventListener('resize', terminar)
    }
  }, [cuantos])

  // Si el celular ya cambió de manos, lo que se ve abajo es de otra persona.
  if (!medidas || tapada || vista.yo.id !== yo) return null
  return (
    <div className={css.capa} aria-hidden="true">
      {!quieto && medidas.vuelos.map(({ recurso, desde, hasta }, i) => (
        <span
          key={i}
          className={css.vuelo}
          data-vuelo={recurso}
          style={{ left: hasta.x, top: hasta.y, '--dx': `${desde.x - hasta.x}px`, '--dy': `${desde.y - hasta.y}px`, '--espera': `${i * DESFASE}ms` } as React.CSSProperties}
        >
          <span className={css.icono}><IconoRecurso de={recurso} size={30} /></span>
        </span>
      ))}
      {medidas.totales.map(({ jugador, recursos, en, lugar, espera }) => (
        <span
          key={`${jugador}-${recursos[0]!.recurso}`}
          className={css.total}
          data-lugar-total={lugar}
          data-cobro={jugador}
          style={{ left: en.x, top: en.y, animationDelay: `${espera}ms` }}
        >
          {recursos.map(({ recurso, n }) => (
            <b key={recurso}>
              {lugar !== 'carta' && <IconoRecurso de={recurso} size={20} />}+{n}
            </b>
          ))}
        </span>
      ))}
    </div>
  )
}
