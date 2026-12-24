import { useEffect, useState } from 'react'
import type { PlayerView } from '../../engine/index.ts'
import type { Reloj } from '../../net/invitado.ts'
import type { Reaccion } from '../../net/protocolo.ts'
import { sonar } from '../../pwa/sonido.ts'
import { vibrar } from '../../pwa/vibrar.ts'
import { useMesa } from '../../store/mesa.ts'
import { Insignia } from '../dibujos.tsx'
import { REACCION } from '../textos.ts'
import css from './paneles.module.css'

const DURA = 4_000
/** Segundos finales en los que el reloj se pone rojo. */
const POCO = 10

/** Lo que dijo alguien. Se va solo. */
export function Globo({ de, cual, vista, nombres }: { de: number; cual: Reaccion; vista: PlayerView; nombres: readonly string[] }) {
  const [seVe, setSeVe] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setSeVe(false), DURA)
    return () => clearTimeout(t)
  }, [])
  const j = vista.jugadores[de]
  return seVe && j && (
    <p className={css.globo} aria-live="polite">
      <Insignia color={j.color} size={22} />
      <span>{nombres[de]}: <b>{REACCION[cual]}</b></span>
    </p>
  )
}

/** Cuánto queda del turno. Al llegar a cero avisa, y nada más. */
export function Tiempo({ limite, desde, esMio }: Reloj & { esMio: boolean }) {
  const quedan = () => Math.max(0, Math.ceil(limite - (Date.now() - desde) / 1000))
  const [faltan, setFaltan] = useState(quedan)
  useEffect(() => {
    const t = setInterval(() => setFaltan(quedan()), 500)
    return () => clearInterval(t)
  })
  const seAcabo = faltan === 0
  useEffect(() => {
    if (!seAcabo || !esMio) return
    const { sonido, vibracion } = useMesa.getState()
    if (vibracion) vibrar('tiempo')
    if (sonido) sonar(['ladron'])
  }, [seAcabo, esMio])
  return (
    <span role="timer" className={css.tiempo} data-poco={faltan <= POCO}>
      {seAcabo ? '¡Tiempo!' : `${Math.floor(faltan / 60)}:${String(faltan % 60).padStart(2, '0')}`}
    </span>
  )
}
