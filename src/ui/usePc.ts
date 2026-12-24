import { useSyncExternalStore } from 'react'

/** Pantalla grande y apaisada. Es la misma medida que usan los estilos de PC. */
const PC = '(min-width: 900px) and (orientation: landscape) and (min-height: 501px)'
/**
 * Apaisada pero casi cuadrada: con las tres columnas de PC el tablero quedaría chico. Tiene que ser táctil: una ventana de PC
 * casi cuadrada sigue con las tres columnas. Una tablet vertical es un celular agrandado (`--escala`, en `global.css`).
 */
const TABLET = `${PC} and (max-aspect-ratio: 29/20) and (any-pointer: coarse)`

function useMedida(cual: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const medida = matchMedia(cual)
      medida.addEventListener('change', avisar)
      return () => medida.removeEventListener('change', avisar)
    },
    () => matchMedia(cual).matches,
    () => false,
  )
}

export const usePc = () => useMedida(PC)
export const useTabletApaisada = () => useMedida(TABLET)
