import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAtras } from '../atras.ts'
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

interface PropsDialogo {
  nombre: string
  clase: string | undefined
  alCerrar(): void
  children: ReactNode
}

/** Un `<dialog>`: el foco, Escape y el fondo los maneja el navegador. */
export function Dialogo({ nombre, clase, alCerrar, children }: PropsDialogo) {
  const ref = useRef<HTMLDialogElement>(null)
  useAtras(alCerrar)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={clase}
      aria-label={nombre}
      onCancel={alCerrar}
      onClick={(e) => {
        // Tocar el fondo cierra. El marco también es el propio `<dialog>`, así que se mira dónde fue.
        if (e.target !== e.currentTarget) return
        const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
        if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) alCerrar()
      }}
    >
      {children}
    </dialog>
  )
}

/** Hoja que sube desde abajo; en PC, un cuadro en el centro. */
export function Hoja({ titulo, ayuda, alCerrar, children }: Props) {
  return (
    <Dialogo nombre={titulo} clase={css.hoja} alCerrar={alCerrar}>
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
    </Dialogo>
  )
}
