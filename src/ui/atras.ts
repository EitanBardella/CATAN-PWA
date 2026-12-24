// El botón o el gesto “atrás”. El navegador no deja cancelarlo: lo que se puede es que gaste un paso propio del
// historial, sin salir de la página, y responder a eso. En Chrome, con un `<dialog>` abierto ni llega hasta acá: lo cierra él.
import { useEffect, useRef } from 'react'

/**
 * Cuántos pasos se tienen de reserva. Se agregan solo cuando la persona toca algo: los navegadores saltean los que una
 * página agrega sola. Así alcanza para varios “atrás” seguidos sin tocar nada en el medio.
 */
const RESERVA = 3

/** Qué hace “atrás” ahora. Manda lo último que se abrió. */
const pila: { current: () => void }[] = []
/** Se eligió salir: el próximo “atrás” es del navegador. */
let libre = false
let enlace = ''

const paso = () => (history.state as { paso?: number } | null)?.paso ?? 0
function reservar(hasta: number): void {
  for (let i = paso() + 1; i <= hasta; i++) history.pushState({ paso: i }, '')
}

function alTocar(): void {
  libre = false
  reservar(RESERVA)
}

/** Se llama una vez, al arrancar. */
export function vigilarAtras(): void {
  enlace = location.hash
  addEventListener('click', alTocar, true)
  addEventListener('keydown', alTocar, true)
  addEventListener('popstate', () => {
    // Abrir el enlace de otra sala en la misma pestaña también avisa por acá, y no es “atrás”.
    const otroEnlace = location.hash !== enlace
    enlace = location.hash
    if (libre || otroEnlace) return
    reservar(1)
    pila.at(-1)?.current()
  })
}

/** Mientras esté en pantalla, “atrás” hace esto en vez de salir. */
export function useAtras(hacer: () => void): void {
  const ultimo = useRef(hacer)
  useEffect(() => {
    ultimo.current = hacer
  })
  useEffect(() => {
    pila.push(ultimo)
    return () => void pila.splice(pila.indexOf(ultimo), 1)
  }, [])
}

/**
 * Cierra la app si el navegador deja, o vuelve a la página de antes. Si no se puede ninguna de las dos, queda todo listo
 * para que el próximo “atrás” salga de verdad.
 */
export function salirDeLaApp(): void {
  libre = true
  window.close()
  const mios = paso()
  const hayOtraAntes = history.length > mios + 1
  history.go(hayOtraAntes ? -(mios + 1) : -mios)
}
