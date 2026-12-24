import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { abrirSala, llegar } from './ayuda.ts'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'Date'] }))
afterEach(() => void vi.useRealTimers())

const TRES = { jugadores: 3, escenario: 'inicial', puntosParaGanar: 10 } as const

test('una reacción les llega a todos, también a quien la manda, y no se puede repetir enseguida', async () => {
  const { completar, jugadores } = abrirSala()
  await completar(TRES)
  const [ana, beto] = jugadores
  beto!.invitado.reaccionar('gracias')
  await llegar()
  for (const j of jugadores) expect(j.estado.reaccion).toMatchObject({ de: 1, cual: 'gracias' })
  beto!.invitado.reaccionar('no')
  await llegar()
  expect(ana!.estado.reaccion).toMatchObject({ cual: 'gracias' })
  vi.advanceTimersByTime(2_000)
  const antes = ana!.estado.reaccion!.numero
  beto!.invitado.reaccionar('gracias')
  await llegar()
  expect(ana!.estado.reaccion!.numero).toBeGreaterThan(antes)
})

test('una reacción inventada no pasa', async () => {
  const { completar, jugadores } = abrirSala()
  await completar(TRES)
  jugadores[1]!.conexion.enviar(JSON.stringify({ tipo: 'emote', cual: '<b>hola</b>' }))
  await llegar()
  expect(jugadores[0]!.estado.reaccion).toBeNull()
})

test('el temporizador cuenta desde que empezó la parte del turno, y quien vuelve no lo reinicia', async () => {
  const sala = abrirSala()
  await sala.completar({ ...TRES, temporizador: 60 }, false)
  expect(sala.jugadores[0]!.estado.partida!.reloj).toBeUndefined() // en el sorteo no hay turno que contar
  vi.advanceTimersByTime(3_000)
  await sala.sortear()
  const [ana, beto] = sala.jugadores
  const activo = sala.jugadores[ana!.estado.partida!.vista.turno.activo]!
  const inicio = ana!.estado.partida!.reloj!
  expect(inicio).toEqual({ limite: 60, desde: Date.now() })
  vi.advanceTimersByTime(3_000)
  activo.invitado.enviar({ tipo: 'tirar' })
  await llegar()
  expect(ana!.estado.partida!.reloj).toEqual(inicio)
  await beto!.recargar()
  expect(beto!.estado.partida!.reloj).toEqual(inicio)
  // La partida no se entera: el motor no tiene reloj.
  expect(ana!.estado.partida!.vista.config).not.toHaveProperty('temporizador')
})

test('sin temporizador no viaja ningún reloj', async () => {
  const { completar, jugadores } = abrirSala()
  await completar(TRES)
  expect(jugadores[0]!.estado.partida!.reloj).toBeUndefined()
})
