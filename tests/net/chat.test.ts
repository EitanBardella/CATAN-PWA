import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { CHAT } from '../../src/net/protocolo.ts'
import { abrirSala, llegar } from './ayuda.ts'
import type { Jugador } from './ayuda.ts'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'Date'] }))
afterEach(() => void vi.useRealTimers())

const TRES = { jugadores: 3, escenario: 'inicial', puntosParaGanar: 10 } as const
const leer = (j: Jugador) => j.estado.chat.map((m) => `${m.de}: ${m.texto}`)

async function abrir() {
  const sala = abrirSala()
  await sala.completar(TRES)
  const [ana, beto, caro] = sala.jugadores as [Jugador, Jugador, Jugador]
  return { sala, ana, beto, caro }
}

test('un mensaje les llega a todos, limpio y sin tocar la partida', async () => {
  const { ana, beto, caro } = await abrir()
  const { partida } = ana.estado
  expect(beto.invitado.chatear('  Hola\u202E   a\n todos ')).toBeNull()
  expect(caro.invitado.chatear(' \u200B ')).toMatch(/Escribí/)
  await llegar()
  for (const j of [ana, beto, caro]) expect(leer(j)).toEqual(['1: Hola a todos'])
  expect(ana.estado.partida).toBe(partida)
})

test('hay un límite de largo y de frecuencia, también para quien se saltea la app', async () => {
  const { ana, beto, caro } = await abrir()
  beto.invitado.chatear('x'.repeat(500))
  await llegar()
  expect(ana.estado.chat[0]!.texto).toHaveLength(CHAT.largo)
  for (let i = 1; i < CHAT.cuantos; i++) expect(beto.invitado.chatear('otro')).toBeNull()
  expect(beto.invitado.chatear('de más')).toMatch(/Esperá/)
  await llegar()
  expect(ana.estado.chat).toHaveLength(CHAT.cuantos)
  // Mandado a mano, lo frena el anfitrión y se entera solo quien lo mandó.
  beto.conexion.enviar(JSON.stringify({ tipo: 'chat', texto: 'de más' }))
  beto.conexion.enviar(JSON.stringify({ tipo: 'chat', texto: 'x'.repeat(1500) }))
  beto.conexion.enviar(JSON.stringify({ tipo: 'chat', texto: ' ' }))
  await llegar()
  expect(ana.estado.chat).toHaveLength(CHAT.cuantos)
  expect(beto.avisos).toHaveLength(1)
  // A los demás no los frena, y después puede de nuevo.
  expect(caro.invitado.chatear('yo sí')).toBeNull()
  vi.advanceTimersByTime(CHAT.cada)
  expect(beto.invitado.chatear('y yo')).toBeNull()
  await llegar()
  expect(leer(ana).slice(-2)).toEqual(['2: yo sí', '1: y yo'])
})

test('quien vuelve recupera el chat, también si recargó quien hospeda, y la revancha empieza sin mensajes', async () => {
  const { sala, ana, beto, caro } = await abrir()
  ana.invitado.chatear('uno')
  await llegar()
  beto.conexion.cerrar()
  await llegar()
  expect(beto.invitado.chatear('no sale')).toMatch(/Sin conexión/)
  caro.invitado.chatear('dos')
  await llegar()
  await beto.volver()
  expect(leer(beto)).toEqual(['0: uno', '2: dos'])

  await sala.recargarAnfitrion()
  await ana.recargar()
  for (const j of [beto, caro]) await j.volver()
  for (const j of [ana, beto, caro]) expect(leer(j)).toEqual(['0: uno', '2: dos'])

  const ultimo = ana.estado.chat.at(-1)!.n
  sala.anfitrion.volverALaSala()
  await llegar()
  expect(leer(beto)).toEqual([])
  beto.invitado.chatear('en la sala no hay chat')
  for (const j of [beto, caro]) j.invitado.preparar({ listo: true })
  await llegar()
  expect(sala.anfitrion.empezar()).toBeNull()
  await llegar()
  ana.invitado.chatear('tres')
  await llegar()
  expect(leer(caro)).toEqual(['0: tres'])
  expect(caro.estado.chat[0]!.n).toBeGreaterThan(ultimo)
})
