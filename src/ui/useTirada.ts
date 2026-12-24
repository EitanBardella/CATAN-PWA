import { useEffect, useState } from 'react'
import type { Evento } from '../engine/index.ts'
import { saltarDados, SE_LEVANTA } from '../pwa/sonido.ts'
import type { Mesa } from '../store/mesa.ts'
import { siEsSuelto } from './toques.ts'

export const esTirada = (e: Evento) => e.tipo === 'tirada' || e.tipo === 'tirada-inicial'

/** Milisegundos de cada paso. Los dos primeros suman lo que duran las animaciones de `Cubilete.module.css`. */
const DURA = { agitando: SE_LEVANTA * 1000, levantando: 300, resultado: 2000 }
export type Paso = keyof typeof DURA | 'guardado'

/** Qué tirada trae esta vista, o `null`. */
function claveDe({ vista }: Mesa): string | null {
  // Hay una sola tirada por turno, y las del sorteo se cuentan. Con el tipo, la última del sorteo no se confunde con la
  // primera de la partida: sin colocación, las dos son del turno 1.
  const e = vista.eventos.findLast(esTirada)
  return e ? `${e.tipo}-${vista.turno.numero}-${vista.tiradaInicial.flat().length}` : null
}

/**
 * Lo que hay que mostrar: mientras se sacude el cubilete, la mesa de antes de tirar. Es solo de la pantalla: el juego ya
 * siguió, así que con `agitando` no se puede dejar que nadie juegue sobre lo que ve. Un toque suelto lo saltea.
 * `recien`: hubo una tirada desde que se abrió la pantalla.
 */
export function useTirada(real: Mesa): { mostrada: Mesa; clave: string | null; paso: Paso; recien: boolean } {
  // Lo que ya estaba al abrir no se anima.
  const [estado, setEstado] = useState<{ real: Mesa; previa: Mesa; clave: string | null; paso: Paso; recien: boolean }>(() => ({
    real,
    previa: real,
    clave: claveDe(real),
    paso: 'guardado',
    recien: false,
  }))
  let actual = estado
  if (real !== estado.real) {
    const clave = claveDe(real)
    if (clave === null || clave === estado.clave) actual = { ...estado, real }
    else {
      const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
      actual = { real, previa: estado.real, clave, paso: quieto ? 'resultado' : 'agitando', recien: true }
    }
    setEstado(actual)
  }
  const { previa, clave, paso, recien } = actual

  useEffect(() => {
    if (paso === 'guardado') return
    // Otra tirada en el medio (el sorteo online) empieza de nuevo: lo de la anterior ya no cuenta.
    const pasarA = (siguiente: Paso) => setEstado((e) => (e.clave === clave ? { ...e, paso: siguiente } : e))
    const espera = setTimeout(() => pasarA(({ agitando: 'levantando', levantando: 'resultado', resultado: 'guardado' } as const)[paso]), DURA[paso])
    const saltar = siEsSuelto(() => {
      if (paso === 'agitando') saltarDados()
      pasarA(paso === 'resultado' ? 'guardado' : 'resultado')
    })
    // En la captura: así no cuenta el mismo toque que tiró los dados, que todavía está subiendo.
    addEventListener('click', saltar, true)
    return () => {
      clearTimeout(espera)
      removeEventListener('click', saltar, true)
    }
  }, [clave, paso])

  // La conexión, el chat y el reloj no esperan.
  const mostrada = paso === 'agitando' ? { ...previa, ...(real.enLinea && { enLinea: real.enLinea }) } : real
  return { mostrada, clave, paso, recien }
}
