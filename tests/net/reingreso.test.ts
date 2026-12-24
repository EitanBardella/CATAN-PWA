import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Action } from '../../src/engine/index.ts'
import { OTRA_PESTANA, SE_CORTO } from '../../src/net/invitado.ts'
import { abrirSala, llegar } from './ayuda.ts'
import type { Jugador } from './ayuda.ts'

/** Criterio de la Fase 4: recargar anfitrión o invitado no pierde nada. */

beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'Date'] }))
afterEach(() => void vi.useRealTimers())

const CUATRO = { jugadores: 4, escenario: 'variable', puntosParaGanar: 8 } as const
const TIRAR: Action = { tipo: 'tirar' }
const vista = (j: Jugador) => j.estado.partida!.vista
const activo = (js: Jugador[]) => js[vista(js[0]!).turno.activo]!
const partidas = (js: Jugador[]) => js.map((j) => structuredClone(j.estado.partida!))

/** Hace la primera jugada posible de quien tenga alguna. */
async function jugar(js: Jugador[], veces: number) {
  for (let i = 0; i < veces; i++) {
    const j = activo(js)
    expect(j.invitado.enviar(j.estado.partida!.pistas.acciones[0]!)).toBe(true)
    await llegar()
    expect(j.avisos).toEqual([])
  }
}

test('si recarga un invitado, recupera asiento, mano y registro, y sus jugadas siguen valiendo', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  await jugar(sala.jugadores, 10) // para que ya haya mandado varias acciones
  const j = activo(sala.jugadores)
  const antes = structuredClone(j.estado.partida)
  await j.recargar()
  expect(j.estado).toMatchObject({ cortada: null, esperando: false })
  expect(j.estado.partida).toEqual(antes)
  await jugar(sala.jugadores, 1)
  expect(j.estado.partida!.version).toBe(antes!.version + 1)
})

test('si recarga quien hospeda, todos vuelven a la misma partida y la siguen', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  await jugar(sala.jugadores, 14)
  const js = sala.jugadores
  const antes = partidas(js)
  await sala.recargarAnfitrion()
  expect(js.map((j) => j.estado.cortada)).toEqual(js.map(() => SE_CORTO))
  await js[0]!.recargar() // su pantalla también se perdió
  for (const j of js.slice(1)) await j.volver()
  expect(partidas(js)).toEqual(antes)
  expect(js[1]!.estado.lobby!.jugadores.map((x) => [x.nombre, x.conectado])).toEqual([['Ana', true], ['Beto', true], ['Caro', true], ['Dani', true]])
  await jugar(js, 4)
  expect(new Set(js.map((j) => j.estado.partida!.version))).toEqual(new Set([antes[0]!.version + 4]))
})

test('lo que alguien llegó a ver ya estaba guardado: el azar no se repite distinto', async () => {
  // Con la partida guardada antes de cada jugada, recargar en cualquier momento da la misma partida que no recargar.
  const [entera, cortada] = [abrirSala(), abrirSala()]
  for (const s of [entera, cortada]) await s.completar({ ...CUATRO, escenario: 'inicial' })
  for (let i = 0; i < 6; i++) {
    await jugar(entera.jugadores, 1)
    await jugar(cortada.jugadores, 1)
    await cortada.recargarAnfitrion()
    for (const j of cortada.jugadores) await j.volver()
    expect(partidas(cortada.jugadores)).toEqual(partidas(entera.jugadores))
  }
})

test('si quien hospeda se cae con una jugada en camino, no se aplica dos veces', async () => {
  const sala = abrirSala()
  await sala.completar({ ...CUATRO, escenario: 'inicial' })
  const j = activo(sala.jugadores)
  const antes = j.estado.partida!.version
  j.conexion.alRecibir = () => {} // la respuesta no llega
  j.invitado.enviar(TIRAR)
  await llegar()
  await sala.recargarAnfitrion()
  for (const x of sala.jugadores) await x.volver()
  expect(j.estado).toMatchObject({ esperando: false, partida: { version: antes + 1 } })
  // La misma jugada, repetida por la conexión nueva.
  const { recibida } = JSON.parse(j.recibido.findLast((t) => t.startsWith('{"tipo":"view"'))!)
  j.conexion.enviar(JSON.stringify({ tipo: 'intent', actionId: recibida, baseVersion: antes + 1, accion: TIRAR }))
  await llegar()
  expect(j.estado.partida!.version).toBe(antes + 1)
  expect(j.avisos).toEqual([])
})

test('después de recargar, quien no estaba en la partida sigue sin poder entrar', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  await sala.recargarAnfitrion()
  expect((await sala.sumar('Beto')).estado.cortada).toBe('Esa partida ya empezó.')
})

test('en la sala, si recarga quien hospeda conserva las opciones y los demás vuelven a entrar', async () => {
  const sala = abrirSala()
  const [ana, beto, caro] = [await sala.sumar('Ana'), await sala.sumar('Beto'), await sala.sumar('Caro')]
  sala.anfitrion.cambiarOpciones({ ...CUATRO, jugadores: 3 })
  await llegar()
  await sala.recargarAnfitrion()
  await beto.volver() // antes que Ana, y no le saca el primer lugar
  await ana.recargar()
  await caro.volver()
  expect(ana.estado.lobby).toMatchObject({ yo: 0, opciones: { jugadores: 3, puntosParaGanar: 8 }, enPartida: false })
  expect(ana.estado.lobby!.jugadores.map((j) => j.nombre)).toEqual(['Ana', 'Beto', 'Caro'])
  for (const j of [beto, caro]) j.invitado.preparar({ listo: true })
  await llegar()
  expect(sala.anfitrion.empezar()).toBeNull()
})

test('una sala cerrada a propósito no se vuelve a guardar cuando se cortan los demás', async () => {
  const guardar = vi.fn()
  const { crearAnfitrion } = await import('../../src/net/anfitrion.ts')
  const { crearInvitado } = await import('../../src/net/invitado.ts')
  const { enlazar } = await import('../../src/net/transporte.ts')
  const anfitrion = crearAnfitrion(undefined, guardar)
  const [suya, mia] = enlazar()
  anfitrion.conectar(suya)
  crearInvitado('Ana', () => {}, () => {}).conectar(mia)
  await llegar()
  expect(guardar).toHaveBeenCalled()
  anfitrion.cerrar()
  guardar.mockClear()
  await llegar()
  mia.cerrar()
  expect(guardar).not.toHaveBeenCalled()
})

test('abrir la partida en otra pestaña se lleva el asiento, y la primera se entera de por qué', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = sala.jugadores[1]!
  const { crearInvitado } = await import('../../src/net/invitado.ts')
  let otra: typeof j.estado | null = null
  crearInvitado('Beto', (e) => (otra = e), () => {}, 'token-de-prueba-1-Beto').conectar(await sala.red.unirse('SALA'))
  await llegar()
  expect(j.estado.cortada).toBe(OTRA_PESTANA)
  expect(otra).toMatchObject({ cortada: null, partida: { vista: { yo: { id: 1 } } } })
})
