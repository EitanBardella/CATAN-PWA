import { useSyncExternalStore } from 'react'

/** Pantalla grande. Es la misma medida que usan los estilos de PC. */
const PC = '(min-width: 900px) and (min-height: 501px)'

function alCambiar(avisar: () => void) {
  const medida = matchMedia(PC)
  medida.addEventListener('change', avisar)
  return () => medida.removeEventListener('change', avisar)
}

export const usePc = () => useSyncExternalStore(alCambiar, () => matchMedia(PC).matches, () => false)
