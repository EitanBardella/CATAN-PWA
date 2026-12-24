// Avisos cortos con el motor del celular.

/** Milisegundos: vibra, para, vibra… Cada uno se distingue sin mirar. */
const PATRON = { turno: [120], cobro: [50], oferta: [50, 70, 50], tiempo: [120, 80, 120] } as const

/** El iPhone no lo permite. El navegador de una PC dice que sí y no hace nada: por eso se mira también que sea táctil. */
export const puedeVibrar = () => typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches

export function vibrar(cual: keyof typeof PATRON): void {
  if (puedeVibrar()) navigator.vibrate([...PATRON[cual]])
}
