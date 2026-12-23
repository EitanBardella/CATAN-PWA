// Piezas que comparten los módulos de reglas. Las que modifican el estado trabajan sobre el borrador de `apply`.
import { EJERCITO_MINIMO, PRODUCE, RECURSOS, RUTA_MINIMA } from './constantes.ts'
import type { Recurso, Recursos } from './constantes.ts'
import { topologia } from './tablero.ts'
import type { Fallo, FaseLibre, GameState, Jugador, JugadorId, VerticeId } from './tipos.ts'

export const fallo = (codigo: string, mensaje: string): Fallo => ({ codigo, mensaje })

export const sinRecursos = (): Recursos => ({ madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 })
export const cantidad = (r: Recursos): number => RECURSOS.reduce((n, x) => n + r[x], 0)
export const alcanza = (tiene: Recursos, pide: Partial<Recursos>): boolean =>
  RECURSOS.every((r) => tiene[r] >= (pide[r] ?? 0))
export const esPaquete = (r: Recursos): boolean => RECURSOS.every((x) => Number.isInteger(r[x]) && r[x] >= 0)

export function mover(desde: Recursos, hacia: Recursos, paquete: Partial<Recursos>): void {
  for (const r of RECURSOS) {
    desde[r] -= paquete[r] ?? 0
    hacia[r] += paquete[r] ?? 0
  }
}

export function jugador(s: GameState, id: JugadorId): Jugador {
  const j = s.jugadores[id]
  if (!j) throw new RangeError(`No existe el jugador ${id}`)
  return j
}

export const mapa = (s: Pick<GameState, 'tablero'>) => topologia(s.tablero.hexes)

/** Lo que entregan los hexágonos que tocan un vértice (PREP-4). */
export function cobrarVertice(s: GameState, id: JugadorId, v: VerticeId): void {
  const cobros = s.jugadores.map(sinRecursos)
  for (const h of mapa(s).vertices[v]!.hexes) {
    const r = PRODUCE[s.tablero.hexes[h]!.terreno]
    if (r) cobros[id]![r]++
  }
  mover(s.banco, jugador(s, id).mano, cobros[id]!)
  s.eventos.push({ tipo: 'produccion', cobros, faltantes: [] })
}

export function producir(s: GameState, suma: number): void {
  const cobros = s.jugadores.map(sinRecursos)
  s.tablero.hexes.forEach((hex, h) => {
    const r = PRODUCE[hex.terreno]
    if (hex.ficha !== suma || h === s.ladron || !r) return
    for (const v of mapa(s).hexes[h]!.vertices) {
      const e = s.edificios[v]
      if (e && e.jugador !== null) cobros[e.jugador]![r] += e.tipo === 'ciudad' ? 2 : 1
    }
  })
  const faltantes: Recurso[] = []
  for (const r of RECURSOS) {
    const cobran = cobros.filter((c) => c[r] > 0)
    if (cobran.reduce((n, c) => n + c[r], 0) <= s.banco[r]) continue
    faltantes.push(r)
    // PROD-3: no cobra nadie. PROD-4: salvo que sea uno solo.
    for (const c of cobran) c[r] = cobran.length === 1 ? s.banco[r] : 0
  }
  s.jugadores.forEach((j, i) => mover(s.banco, j.mano, cobros[i]!))
  s.eventos.push({ tipo: 'produccion', cobros, faltantes })
}

export function largoDeRuta(s: GameState, id: JugadorId): number {
  const { aristas, vertices } = mapa(s)
  const usadas = new Set<number>()
  const seguir = (v: VerticeId): number => {
    // RUTA-2: a un vértice rival se llega, pero no se sigue.
    if (usadas.size > 0 && s.edificios[v] && s.edificios[v].jugador !== id) return usadas.size
    let mejor = usadas.size
    for (const a of vertices[v]!.aristas) {
      if (s.caminos[a] !== id || usadas.has(a)) continue
      const [x, y] = aristas[a]!.vertices
      usadas.add(a)
      mejor = Math.max(mejor, seguir(x === v ? y : x))
      usadas.delete(a)
    }
    return mejor
  }
  const puntas = new Set(aristas.flatMap((a, i) => (s.caminos[i] === id ? a.vertices : [])))
  return Math.max(0, ...[...puntas].map(seguir))
}

/** Vuelve a medir las rutas y reasigna el premio (RUTA-3 y RUTA-4). */
export function medirRutas(s: GameState): void {
  s.jugadores.forEach((j, id) => (j.ruta = largoDeRuta(s, id)))
  const mayor = Math.max(...s.jugadores.map((j) => j.ruta))
  const primeros = s.jugadores.flatMap((j, id) => (mayor >= RUTA_MINIMA && j.ruta === mayor ? [id] : []))
  const dueño = s.premios.ruta
  if (dueño !== null && primeros.includes(dueño)) return
  darPremio(s, 'ruta', primeros.length === 1 ? primeros[0]! : null)
}

export function contarEjercitos(s: GameState, id: JugadorId): void {
  const dueño = s.premios.ejercito
  const aSuperar = dueño === null ? EJERCITO_MINIMO - 1 : jugador(s, dueño).caballeros
  if (jugador(s, id).caballeros > aSuperar) darPremio(s, 'ejercito', id)
}

function darPremio(s: GameState, premio: 'ruta' | 'ejercito', id: JugadorId | null): void {
  if (s.premios[premio] === id) return
  s.premios[premio] = id
  s.eventos.push({ tipo: 'premio', premio, jugador: id })
}

/** Cierra la parte de quien estaba activo y abre la siguiente. */
export function pasarA(s: GameState, id: JugadorId, fase: FaseLibre): void {
  const { desarrollo, nuevas } = jugador(s, s.turno.activo)
  for (const carta of Object.keys(nuevas) as (keyof typeof nuevas)[]) {
    desarrollo[carta] += nuevas[carta]
    nuevas[carta] = 0
  }
  s.ofertas = []
  s.turno.activo = id
  s.turno.cartaJugada = false
  if (fase === 'tirar') s.dados = null
  s.fase = { tipo: fase }
  s.eventos.push({ tipo: 'turno', jugador: id, fase })
}
