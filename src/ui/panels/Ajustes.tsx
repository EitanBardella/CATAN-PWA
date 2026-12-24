import { puedeVibrar } from '../../pwa/vibrar.ts'
import { useMesa } from '../../store/mesa.ts'
import { Icono } from '../dibujos.tsx'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

interface Props {
  /** La sección del manual que explica lo que se está haciendo. Sin ella, se abre el índice. */
  ayuda?: string
  /** En una partida, pide salir al menú. */
  alSalir?(): void
  alCerrar(): void
}

export function Ajustes({ ayuda = '', alSalir, alCerrar }: Props) {
  const { sonido, vibracion, cambiarSonido, cambiarVibracion, abrirManual } = useMesa()
  return (
    <Hoja titulo="Ajustes" alCerrar={alCerrar}>
      <div className={css.ajustes}>
        <button
          className={css.ajuste}
          onClick={() => {
            alCerrar()
            abrirManual(ayuda)
          }}
        >
          <Icono de="manual" /> Manual
        </button>
        <button className={css.ajuste} aria-pressed={sonido} onClick={cambiarSonido}>
          <Icono de={sonido ? 'sonido' : 'silencio'} /> Sonido: {sonido ? 'sí' : 'no'}
        </button>
        {puedeVibrar() && (
          <button className={css.ajuste} aria-pressed={vibracion} onClick={cambiarVibracion}>
            <Icono de={vibracion ? 'vibracion' : 'quieto'} /> Vibración: {vibracion ? 'sí' : 'no'}
          </button>
        )}
        {alSalir && (
          <button className={css.ajuste} onClick={alSalir}>
            <Icono de="salir" /> Salir al menú
          </button>
        )}
      </div>
      <p className={css.version}>Versión {import.meta.env['VITE_VERSION'] as string}</p>
    </Hoja>
  )
}
