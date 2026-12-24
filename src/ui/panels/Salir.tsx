import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { salirDeLaApp, useAtras } from '../atras.ts'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

interface Props {
  titulo: string
  quedarse: string
  salir: string
  alQuedarse(): void
  alSalir(): void
  children: ReactNode
}

function Pregunta({ titulo, quedarse, salir, alQuedarse, alSalir, children }: Props) {
  return (
    <Hoja titulo={titulo} alCerrar={alQuedarse}>
      <div className={css.salir}>
        <p>{children}</p>
        <button onClick={alQuedarse}>{quedarse}</button>
        <button className={css.peligro} onClick={alSalir}>{salir}</button>
      </div>
    </Hoja>
  )
}

/** Salir no es abandonar: la partida queda guardada, salvo que ya haya terminado. */
export function SalirDeLaPartida({ mesa: { vista, enLinea }, alQuedarse }: { mesa: Mesa; alQuedarse(): void }) {
  const { pausar, salir, sinGuardar } = useMesa()
  const termino = vista.fase.tipo === 'fin'
  return (
    <Pregunta titulo="¿Salir al menú?" quedarse="Seguir jugando" salir="Salir al menú" alQuedarse={alQuedarse} alSalir={termino ? salir : pausar}>
      {termino
        ? 'La partida ya terminó: no queda guardada.'
        : sinGuardar
          ? 'Este navegador no deja guardar la partida: si salís, podés perderla.'
          : !enLinea
            ? 'La partida queda guardada en este dispositivo. Desde el menú podés volver cuando quieras.'
            : enLinea.soyAnfitrion
              ? 'Tu dispositivo hace de árbitro: si salís, la partida se pausa para todos hasta que vuelvas. Queda guardada, y volvés desde el menú.'
              : 'Tu lugar y tus cartas quedan guardados, y volvés desde el menú. Cuando te toque, los demás van a tener que esperarte.'}
    </Pregunta>
  )
}

/** La espera antes de empezar: “atrás” pregunta, porque salir sí deja el lugar. */
export function SalirDeLaSala({ soyAnfitrion }: { soyAnfitrion: boolean }) {
  const salir = useMesa((s) => s.salir)
  const [abierta, setAbierta] = useState(false)
  useAtras(() => setAbierta(true))
  return abierta && (
    <Pregunta titulo="¿Salir de la sala?" quedarse="Quedarme" salir="Salir de la sala" alQuedarse={() => setAbierta(false)} alSalir={salir}>
      {soyAnfitrion ? 'La sala se cierra para todos.' : 'Dejás tu lugar. Podés volver a entrar con el enlace o el código.'}
    </Pregunta>
  )
}

export function SalirDeLaApp() {
  const { avisar, guardada } = useMesa()
  const [abierta, setAbierta] = useState(false)
  useAtras(() => setAbierta(true))
  return abierta && (
    <Pregunta
      titulo="¿Salir de la aplicación?"
      quedarse="Quedarme"
      salir="Salir"
      alQuedarse={() => setAbierta(false)}
      alSalir={() => {
        setAbierta(false)
        // Si se pudo salir, nadie llega a leerlo.
        avisar('La app no se puede cerrar sola en este dispositivo. Volvé a usar “atrás”, o cerrala como cualquier otra.')
        salirDeLaApp()
      }}
    >
      {guardada ? 'La partida que tenías sigue guardada en este dispositivo.' : 'No hay ninguna partida empezada.'}
    </Pregunta>
  )
}
