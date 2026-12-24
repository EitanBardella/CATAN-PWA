// Qué terrenos salieron en la última tirada y quién cobró de cada uno. Sale del registro: también vale al recargar.
import { PRODUCE, topologia } from '../engine/index.ts'
import type { Evento, HexId, JugadorId, PlayerView, Recurso } from '../engine/index.ts'

export interface Salida {
  /** Cambia en cada tirada. */
  vez: number
  /** `frenado`: tenía el ladrón cuando se tiró, aunque después se haya ido. */
  hexes: { hex: HexId; frenado: boolean }[]
}

const esLadron = (e: Evento) => e.tipo === 'ladron'

export function salidaDe({ tablero, ladron }: Pick<PlayerView, 'tablero' | 'ladron'>, registro: readonly Evento[]): Salida | null {
  const vez = registro.findLastIndex((e) => e.tipo === 'tirada')
  const e = registro[vez]
  if (e?.tipo !== 'tirada') return null
  const seMovio = registro.slice(vez).some(esLadron)
  // Si nunca se había movido estaba en un desierto, que no tiene número.
  const estaba = seMovio ? registro.slice(0, vez).findLast(esLadron)?.hex : ladron
  const suma = e.dados[0] + e.dados[1]
  return { vez, hexes: tablero.hexes.flatMap(({ ficha }, hex) => (ficha === suma ? [{ hex, frenado: hex === estaba }] : [])) }
}

export interface Cobro {
  hex: HexId
  jugador: JugadorId
  recurso: Recurso
  n: number
}

/** De qué terreno sale lo que cobró cada uno. Cuánto lo dice el motor: si al banco no le alcanza, es menos (PROD-3 y PROD-4). */
export function cobrosDe({ tablero, edificios }: Pick<PlayerView, 'tablero' | 'edificios'>, registro: readonly Evento[], { vez, hexes }: Salida): Cobro[] {
  const pago = registro.slice(vez).find((e) => e.tipo === 'produccion')
  if (!pago) return []
  const quedan = pago.cobros.map((c) => ({ ...c }))
  return hexes.flatMap(({ hex, frenado }) => {
    const recurso = PRODUCE[tablero.hexes[hex]!.terreno]
    if (frenado || !recurso) return []
    const toca = new Map<JugadorId, number>()
    for (const v of topologia(tablero.hexes).hexes[hex]!.vertices) {
      const e = edificios[v]
      if (e && e.jugador !== null) toca.set(e.jugador, (toca.get(e.jugador) ?? 0) + (e.tipo === 'ciudad' ? 2 : 1))
    }
    return [...toca].flatMap(([jugador, debe]) => {
      const n = Math.min(debe, quedan[jugador]![recurso])
      quedan[jugador]![recurso] -= n
      return n > 0 ? [{ hex, jugador, recurso, n }] : []
    })
  })
}
