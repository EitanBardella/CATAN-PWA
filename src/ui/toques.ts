// Contra el doble toque: el segundo puede caer en un botón que apareció recién y hacer algo que nadie quiso.

/** Milisegundos sin tocar nada para que un toque cuente como suelto. */
const PAUSA = 500

let anterior = -Infinity
let ultimo = -Infinity

/** Se llama una vez, al arrancar. Mira todos los toques (y Enter) antes que cualquier botón. */
export function vigilarToques(): void {
  addEventListener(
    'click',
    (e) => {
      anterior = ultimo
      ultimo = e.timeStamp
    },
    true,
  )
}

/** Para lo que muestra una mano o termina un turno: ignora el toque si viene pegado a otro, en cualquier lugar. */
export const siEsSuelto = (hacer: () => void) => () => {
  if (ultimo - anterior > PAUSA) hacer()
}
