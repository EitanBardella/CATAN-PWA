import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icono } from '../dibujos.tsx'
import { Ayuda } from '../manual/Manual.tsx'
import { Aviso } from './Aviso.tsx'
import css from './paneles.module.css'

interface Props {
  titulo: string
  /** Sección del manual que abre el “?”. */
  ayuda?: string
  alCerrar(): void
  children: ReactNode
}

/** Hoja que sube desde abajo. Es un `<dialog>`: el foco, Escape y el fondo los maneja el navegador. */
export function Hoja({ titulo, ayuda, alCerrar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={css.hoja}
      aria-label={titulo}
      onCancel={alCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar() // el fondo
      }}
    >
      <div className={css.contenido}>
        <header className={css.titulo}>
          <h2>{titulo}</h2>
          {ayuda !== undefined && <Ayuda de={ayuda} />}
          <button className={css.cerrar} onClick={alCerrar} aria-label="Cerrar">
            <Icono de="cerrar" />
          </button>
        </header>
        <Aviso />
        {children}
      </div>
    </dialog>
  )
}
