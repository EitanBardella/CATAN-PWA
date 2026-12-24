// Lo que se estaba jugando, para seguir después de recargar o de que el celular cierre la app. Va en `localStorage`
// porque escribe en el acto: cuando los demás ven una jugada, ya está guardada. Con IndexedDB habría que esperar.
import type { Evento, GameState, JugadorId } from '../engine/index.ts'
import type { Arbitro } from '../net/anfitrion.ts'
import { tokenNuevo } from '../net/invitado.ts'
import { VERSION } from '../net/protocolo.ts'
import type { Mesa } from './mesa.ts'

export type Guardado =
  | { tipo: 'local'; partida: GameState; registros: Evento[][]; nombres: readonly string[]; mira: JugadorId; tapada: Mesa['tapada'] }
  | { tipo: 'anfitrion'; codigo: string; arbitro: Arbitro }
  | { tipo: 'invitado'; codigo: string; alias: string }

/** El espacio se comparte con los otros sitios del mismo dominio: el prefijo evita choques. */
const PARTIDA = 'mesa-de-hexagonos-partida'
const TOKEN = 'mesa-de-hexagonos-token'
/** Lo que cada uno prende o apaga en su dispositivo. */
const GUSTO = { sonido: 'mesa-de-hexagonos-sonido', vibracion: 'mesa-de-hexagonos-vibracion', chat: 'mesa-de-hexagonos-chat' } as const
type Gusto = keyof typeof GUSTO

/** Devuelve si se pudo: puede no haber lugar, o el navegador puede no dejar. */
export function guardar(g: Guardado): boolean {
  try {
    localStorage.setItem(PARTIDA, JSON.stringify({ ...g, version: VERSION }))
    return true
  } catch {
    return false
  }
}

export function borrar(): void {
  try {
    localStorage.removeItem(PARTIDA)
  } catch {
    // Si no deja borrar, tampoco dejó guardar.
  }
}

/** `otra-version`: la app se actualizó, y con otras reglas o mensajes no se puede seguir. */
export function leer(): Guardado | 'otra-version' | null {
  try {
    const g = JSON.parse(localStorage.getItem(PARTIDA) ?? 'null') as (Guardado & { version: number }) | null
    return g && g.version !== VERSION ? 'otra-version' : g
  } catch {
    return null
  }
}

/** Prendido, salvo que lo hayan apagado. */
export function leerGusto(cual: Gusto): boolean {
  try {
    return localStorage.getItem(GUSTO[cual]) !== 'no'
  } catch {
    return true
  }
}

export function guardarGusto(cual: Gusto, si: boolean): void {
  try {
    localStorage.setItem(GUSTO[cual], si ? 'si' : 'no')
  } catch {
    // Vale hasta que se cierre la app.
  }
}

/** Siempre el mismo en este navegador: con él se recupera el asiento, también entrando de nuevo por el enlace. */
export function miToken(): string {
  try {
    const token = localStorage.getItem(TOKEN) ?? tokenNuevo()
    localStorage.setItem(TOKEN, token)
    return token
  } catch {
    return tokenNuevo()
  }
}
