// Contra el doble toque: el segundo puede caer en un botón que apareció recién y hacer algo que nadie quiso.

/** Milisegundos sin tocar nada para que un toque cuente como suelto. */
const PAUSA = 500
/** Más cerca que esto, en píxeles, es el mismo punto de la pantalla. */
const MISMO_PUNTO = 30

let anterior = -Infinity
let ultimo = -Infinity
let previo: { x: number; y: number; boton: Element | null } = { x: -Infinity, y: 0, boton: null }

/**
 * Se llama una vez, al arrancar. Mira todos los toques (y Enter) antes que cualquier botón. Si dos seguidos caen en el
 * mismo punto pero en botones distintos, el segundo era para el que ya no está: se descarta.
 */
export function vigilarToques(): void {
  addEventListener(
    'click',
    (e) => {
      anterior = ultimo
      ultimo = e.timeStamp
      const boton = (e.target as Element).closest('button')
      const { x, y } = previo
      const repetido = ultimo - anterior < PAUSA && Math.hypot(e.clientX - x, e.clientY - y) < MISMO_PUNTO
      // Sin `detail` es el teclado o un lector de pantalla, que no tocan un punto.
      if (e.detail > 0 && repetido && boton && previo.boton && boton !== previo.boton) {
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      previo = { x: e.clientX, y: e.clientY, boton }
    },
    true,
  )
}

/** Para lo que muestra una mano o termina un turno: ignora el toque si viene pegado a otro, en cualquier lugar. */
export const siEsSuelto = (hacer: () => void) => () => {
  if (ultimo - anterior > PAUSA) hacer()
}
