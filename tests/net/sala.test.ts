import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createGame, RECURSOS } from '../../src/engine/index.ts'
import type { Action, Recursos } from '../../src/engine/index.ts'
import { SE_CERRO, SE_CORTO } from '../../src/net/invitado.ts'
import { limpiarAlias, VERSION } from '../../src/net/protocolo.ts'
import { LATIDO, NO_HAY_SALA, SILENCIO } from '../../src/net/transporte.ts'
import { rec } from '../engine/ayuda.ts'
import { abrirSala, llegar, SEMILLA } from './ayuda.ts'
import type { Jugador } from './ayuda.ts'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'Date'] }))
afterEach(() => void vi.useRealTimers())

const CUATRO = { jugadores: 4, escenario: 'inicial', puntosParaGanar: 10 } as const
const TIRAR: Action = { tipo: 'tirar' }
const vista = (j: Jugador) => j.estado.partida!.vista
const lobby = (j: Jugador) => j.estado.lobby!
const activo = (js: Jugador[]) => js[vista(js[0]!).turno.activo]!
const version = (j: Jugador) => j.estado.partida!.version
const intento = (actionId: number, accion: unknown, baseVersion: number) => JSON.stringify({ tipo: 'intent', actionId, baseVersion, accion })

test('la sala asigna asientos, nombres sin repetir y colores libres', async () => {
  const { sumar, anfitrion } = abrirSala()
  const ana = await sumar('Ana')
  const otra = await sumar(' ana ')
  const nadie = await sumar('')
  expect(lobby(ana).jugadores.map((j) => j.nombre)).toEqual(['Ana', 'ana 2', 'Jugador 3'])
  expect([ana, otra, nadie].map((j) => lobby(j).yo)).toEqual([0, 1, 2])
  const color = (i: number) => lobby(ana).jugadores[i]!.color

  const deAna = color(0)
  const antes = color(1)
  otra.invitado.preparar({ color: deAna }) // ocupado
  await llegar()
  expect(color(1)).toBe(antes)
  otra.invitado.preparar({ color: 'azul' })
  await llegar()
  expect(color(1)).toBe('azul')

  // El tablero inicial de 3 y 4 no tiene verde: al pasar a uno que sí, se puede.
  otra.invitado.preparar({ color: 'verde' })
  await llegar()
  expect(color(1)).toBe('azul')
  anfitrion.cambiarOpciones({ ...CUATRO, escenario: 'variable' })
  otra.invitado.preparar({ color: 'verde' })
  await llegar()
  expect(color(1)).toBe('verde')
  // Y si se vuelve atrás, se le cambia por uno que exista.
  anfitrion.cambiarOpciones(CUATRO)
  await llegar()
  expect(color(1)).not.toBe('verde')
  expect(new Set(lobby(ana).jugadores.map((j) => j.color)).size).toBe(3)
})

test('no empieza hasta que estén todos y listos, y explica qué falta', async () => {
  const { sumar, anfitrion } = abrirSala()
  const [ana, beto] = [await sumar('Ana'), await sumar('Beto')]
  expect(anfitrion.empezar()).toMatch(/^Faltan 2 jugadores/)
  anfitrion.cambiarOpciones({ ...CUATRO, jugadores: 3 })
  expect(anfitrion.empezar()).toMatch(/^Falta 1 jugador/)
  const caro = await sumar('Caro')
  expect(anfitrion.empezar()).toMatch(/Beto, Caro/)
  for (const j of [beto, caro]) j.invitado.preparar({ listo: true })
  await llegar()
  // Cambiar las opciones obliga a confirmar de nuevo.
  anfitrion.cambiarOpciones({ ...CUATRO, jugadores: 3, puntosParaGanar: 8 })
  expect(anfitrion.empezar()).toMatch(/Beto, Caro/)
  await llegar()
  for (const j of [beto, caro]) j.invitado.preparar({ listo: true })
  await llegar()
  expect(anfitrion.empezar()).toBeNull()
  await llegar()
  for (const j of [ana, beto, caro]) expect(vista(j).puntosParaGanar).toBe(8)
  expect(vista(ana).jugadores.map((j) => j.color)).toEqual(lobby(ana).jugadores.map((j) => j.color))
})

test('TAB-6: los números sorteados se eligen en la sala, los ven todos y valen en la partida', async () => {
  const { completar, jugadores } = abrirSala()
  await completar({ ...CUATRO, escenario: 'variable', numeros: 'sorteados' })
  for (const j of jugadores) {
    expect(lobby(j).opciones.numeros).toBe('sorteados')
    expect(vista(j).config.numeros).toBe('sorteados')
    expect(vista(j).tablero).toEqual(createGame({ jugadores: 4, escenario: 'variable', numeros: 'sorteados', colores: vista(j).config.colores! }, SEMILLA).tablero)
  }
})

test('no se puede bajar la cantidad por debajo de los que ya entraron', async () => {
  const { sumar, anfitrion } = abrirSala()
  const js = []
  for (const n of ['a', 'b', 'c', 'd']) js.push(await sumar(n))
  anfitrion.cambiarOpciones({ ...CUATRO, jugadores: 3 })
  await llegar()
  expect(lobby(js[0]!).opciones.jugadores).toBe(4)
})

test('rechaza con motivo: sala llena, partida empezada y otra versión', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  expect((await sala.sumar('Tarde')).estado.cortada).toBe('Esa partida ya empezó.')
  sala.anfitrion.volverALaSala()
  await llegar()
  expect((await sala.sumar('Quinto')).estado.cortada).toBe('La sala está llena.')

  const c = await sala.red.unirse('SALA')
  const recibido: string[] = []
  c.alRecibir = (t) => recibido.push(t)
  c.enviar(JSON.stringify({ tipo: 'hello', version: VERSION + 1, otraForma: true }))
  await llegar()
  expect(recibido.map((t) => JSON.parse(t))).toEqual([{ tipo: 'reject', motivo: 'version' }])
  await expect(sala.red.unirse('OTRA')).rejects.toThrow(NO_HAY_SALA)
})

test('irse de la sala libera el lugar; en la partida, queda guardado', async () => {
  const sala = abrirSala()
  const [ana, beto, caro] = [await sala.sumar('Ana'), await sala.sumar('Beto'), await sala.sumar('Caro')]
  beto.invitado.salir()
  await llegar()
  expect(lobby(ana).jugadores.map((j) => j.nombre)).toEqual(['Ana', 'Caro'])
  expect(lobby(caro).yo).toBe(1)

  const otra = abrirSala()
  await otra.completar(CUATRO)
  otra.jugadores[2]!.invitado.salir()
  await llegar()
  expect(lobby(otra.jugadores[0]!).jugadores.map((j) => j.conectado)).toEqual([true, true, false, true])
  // La revancha es con los que quedaron.
  otra.anfitrion.volverALaSala()
  await llegar()
  expect(lobby(otra.jugadores[3]!)).toMatchObject({ yo: 2, enPartida: false, jugadores: [{}, { listo: false }, { listo: false }] })
  expect(otra.jugadores[3]!.estado.partida).toBeNull()
})

test('una acción repetida se aplica una sola vez, y una fuera de orden se descarta', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const antes = version(j)
  j.conexion.enviar(intento(70, TIRAR, antes))
  j.conexion.enviar(intento(70, TIRAR, antes))
  await llegar()
  expect(version(j)).toBe(antes + 1)
  expect(j.avisos).toEqual([]) // la repetida ni siquiera se contesta
  j.conexion.enviar(intento(50, { tipo: 'terminar-turno' }, antes + 1))
  await llegar()
  expect(version(j)).toBe(antes + 1)
})

test('una vista repetida o vieja no pisa a la nueva', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const vieja = j.recibido.findLast((t) => t.includes('"view"'))!
  j.invitado.enviar(TIRAR)
  await llegar()
  const nueva = j.estado.partida
  j.conexion.alRecibir(vieja)
  j.conexion.alRecibir(j.recibido.findLast((t) => t.includes('"view"'))!)
  expect(j.estado.partida).toEqual(nueva)
})

test('si la acción ya no vale porque la partida cambió en el medio, lo dice', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const otro = sala.jugadores.find((x) => x !== j)!
  j.invitado.enviar(TIRAR)
  otro.invitado.enviar(TIRAR) // todavía mira la vista anterior
  await llegar()
  expect(otro.avisos).toEqual(['La partida cambió justo antes. Eso no se puede hacer en este momento.'])
  expect(otro.estado.esperando).toBe(false)
})

test('nadie juega por otro ni manda dos cosas a la vez', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const v = version(j)
  const otro = sala.jugadores.find((x) => x !== j)!
  expect(otro.invitado.enviar(TIRAR)).toBe(false)
  await llegar()
  expect(otro.avisos).toEqual(['No es tu turno.'])
  expect(vista(j).dados).toBeNull()

  expect(j.invitado.enviar(TIRAR)).toBe(true)
  expect(j.estado.esperando).toBe(true)
  expect(j.invitado.enviar(TIRAR)).toBe(false) // un doble toque
  await llegar()
  expect(j.estado).toMatchObject({ esperando: false, partida: { version: v + 1 } })
  expect(j.avisos).toEqual([])
})

test('lo que no se entiende se ignora: basura, campos raros, mensajes enormes y avalanchas', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const { conexion } = j
  const antes = j.estado.partida
  const v = version(j)
  const malos = [
    '', 'null', '[]', '{', '{"tipo":"view"}', '{"tipo":"intent"}',
    intento(50, { tipo: 'hacer-trampa' }, v),
    intento(50, { tipo: 'constructor' }, v),
    intento(50, { tipo: 'construir-camino', arista: '__proto__' }, v),
    intento(50, { tipo: 'construir-camino', arista: -1 }, v),
    intento(50, { tipo: 'ofrecer', doy: { madera: 1.5 }, pido: {} }, v),
    intento(50, TIRAR, v).padEnd(3000, ' '),
  ]
  for (const m of malos) conexion.enviar(m)
  await llegar()
  expect(j.estado.partida).toBe(antes)

  await vi.advanceTimersByTimeAsync(1000)
  for (let i = 0; i < 100; i++) conexion.enviar('{}')
  conexion.enviar(intento(50, TIRAR, v))
  await llegar()
  expect(j.estado.partida).toBe(antes)
  await vi.advanceTimersByTimeAsync(1000)
  conexion.enviar(intento(50, TIRAR, v))
  await llegar()
  expect(version(j)).toBe(v + 1)
})

test('un invitado cortado vuelve a su asiento con todo lo que pasó, y nadie más puede ocuparlo', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const js = sala.jugadores
  const j = activo(js)
  const v = version(j)
  const yo = vista(j).yo.id
  j.conexion.cerrar()
  await llegar()
  expect(j.estado.cortada).toBe(SE_CORTO)
  expect(j.invitado.enviar(TIRAR)).toBe(false)
  expect(lobby(js[(yo + 1) % 4]!).jugadores[yo]!.conectado).toBe(false)
  expect((await sala.sumar(lobby(j).jugadores[yo]!.nombre)).estado.cortada).toBe('Esa partida ya empezó.')

  const [, ...antes] = [null, ...j.estado.partida!.registro]
  await j.volver()
  expect(j.estado).toMatchObject({ cortada: null, partida: { vista: { yo: { id: yo } }, registro: antes } })
  expect(lobby(js[(yo + 1) % 4]!).jugadores[yo]!.conectado).toBe(true)
  expect(j.invitado.enviar(TIRAR)).toBe(true)
  await llegar()
  expect(version(j)).toBe(v + 1)
  expect(j.recibido.join()).not.toContain(SEMILLA)
})

test('si se vuelve antes de que se note el corte, la conexión vieja no molesta', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = sala.jugadores[1]!
  const vieja = j.conexion
  await j.volver()
  vieja.cerrar()
  await llegar()
  expect(j.estado.cortada).toBeNull()
  expect(lobby(sala.jugadores[0]!).jugadores[1]!.conectado).toBe(true)
})

test('latido: el que deja de contestar pasa a desconectado, y el invitado nota si se fue el anfitrión', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const [ana, beto, caro] = sala.jugadores as [Jugador, Jugador, Jugador]
  await vi.advanceTimersByTimeAsync(10 * SILENCIO)
  expect(lobby(ana).jugadores.every((x) => x.conectado)).toBe(true)

  beto.conexion.enviar = () => {} // se le cortó la subida
  caro.conexion.alRecibir = () => {} // y a Caro, la bajada
  await vi.advanceTimersByTimeAsync(SILENCIO + 2 * LATIDO)
  expect(lobby(ana).jugadores.map((x) => x.conectado)).toEqual([true, false, false, true])
  expect([beto.estado.cortada, caro.estado.cortada]).toEqual([SE_CORTO, SE_CORTO])
})

test('despertar de una suspensión no corta a nadie', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  vi.setSystemTime(Date.now() + 10 * 60_000)
  await vi.advanceTimersByTimeAsync(3 * LATIDO)
  expect(sala.jugadores.map((j) => j.estado.cortada)).toEqual([null, null, null, null])
})

test('cerrar la sala avisa a todos', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  sala.anfitrion.cerrar()
  await llegar()
  expect(sala.jugadores.map((j) => j.estado.cortada)).toEqual(Array.from({ length: 4 }, () => SE_CERRO))
})

test('los alias llegan limpios y cortos', () => {
  expect(limpiarAlias('  Ana \u202E\u200B  María \n')).toBe('Ana María')
  expect(limpiarAlias('x'.repeat(50))).toHaveLength(12)
})

test('si la acción se pierde en el corte, al volver se puede jugar de nuevo', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const v = version(j)
  j.invitado.enviar(TIRAR)
  j.conexion.cerrar() // antes de que llegue
  await llegar()
  await j.volver()
  expect(j.estado).toMatchObject({ cortada: null, esperando: false, partida: { version: v } })
  expect(j.invitado.enviar(TIRAR)).toBe(true)
  await llegar()
  expect(j.estado).toMatchObject({ esperando: false, partida: { version: v + 1 } })
})

test('si lo que se pierde en el corte es la respuesta, al volver no se juega dos veces', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const v = version(j)
  j.conexion.alRecibir = () => {}
  j.invitado.enviar(TIRAR)
  await llegar()
  j.conexion.cerrar()
  await j.volver()
  expect(j.estado).toMatchObject({ esperando: false, partida: { version: v + 1 } })
  expect(vista(j).dados).not.toBeNull()
})

test('una acción mandada apenas se vuelve también se espera', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  const v = version(j)
  j.conexion.cerrar()
  const vuelta = j.volver()
  await Promise.resolve().then(() => {}).then(() => {}) // ya se presentó, pero todavía no le contestaron
  j.invitado.enviar(TIRAR)
  expect(j.invitado.enviar(TIRAR)).toBe(false)
  await vuelta
  expect(j.estado).toMatchObject({ esperando: false, partida: { version: v + 1 } })
})

test('quien se corta y vuelve después de que se armó otra sala puede jugar la revancha', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const j = activo(sala.jugadores)
  j.invitado.enviar(TIRAR)
  await llegar()
  j.conexion.cerrar()
  await llegar()
  sala.anfitrion.volverALaSala()
  await j.volver()
  for (const x of sala.jugadores) x.invitado.preparar({ listo: true })
  await llegar()
  expect(sala.anfitrion.empezar()).toBeNull()
  await llegar()
  await sala.sortear()
  expect(sala.jugadores.map((x) => x.estado.esperando)).toEqual([false, false, false, false])
  const primero = sala.jugadores.find((x) => vista(x).yo.id === vista(x).turno.activo)!
  expect(primero.invitado.enviar(TIRAR)).toBe(true)
  await llegar()
  expect(vista(j).dados).not.toBeNull()
})

test('una propuesta que llega cuando ya empezó otro turno no se publica', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO)
  const js = sala.jugadores
  const de = vista(js[0]!).turno.de
  const [a, b, c] = [js[de]!, js[(de + 1) % 4]!, js[(de + 2) % 4]!]
  /** Tira y resuelve el 7, si sale. */
  const tirar = async (j: Jugador) => {
    j.invitado.enviar(TIRAR)
    await llegar()
    for (const x of js) {
      let faltan = x.estado.partida!.pistas.descartar
      if (faltan === 0) continue
      const cartas: Recursos = rec()
      for (const r of RECURSOS) faltan -= cartas[r] = Math.min(faltan, vista(x).yo.mano[r])
      x.invitado.enviar({ tipo: 'descartar', cartas })
      await llegar()
    }
    const ladron = j.estado.partida!.pistas.acciones.find((x) => x.tipo === 'mover-ladron')
    if (ladron) j.invitado.enviar(ladron)
    await llegar()
    expect(vista(j).fase.tipo).toBe('accion')
  }
  await tirar(a)
  const vieja = c.estado.partida!.version
  a.invitado.enviar({ tipo: 'terminar-turno' })
  await llegar()
  await tirar(b)
  const { mano } = vista(c).yo
  const doy = RECURSOS.find((r) => mano[r] > 0)!
  const pido = RECURSOS.find((r) => r !== doy)!
  const oferta = { tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [pido]: 1 }) }
  c.conexion.enviar(intento(50, oferta, vieja))
  await llegar()
  expect(vista(b).ofertas).toEqual([])
  expect(c.avisos).toEqual(['La partida cambió justo antes. Empezó otro turno.'])
  // Mirando el turno actual, sí.
  c.conexion.enviar(intento(51, oferta, c.estado.partida!.version))
  await llegar()
  expect(vista(b).ofertas).toMatchObject([{ de: vista(c).yo.id }])
})

test('un “listo” que viajaba mientras cambiaban las opciones no vale para las nuevas', async () => {
  const sala = abrirSala()
  await sala.sumar('Ana')
  const otros = [await sala.sumar('Beto'), await sala.sumar('Caro')]
  sala.anfitrion.cambiarOpciones({ ...CUATRO, jugadores: 3 })
  await llegar()
  for (const j of otros) j.invitado.preparar({ listo: true })
  sala.anfitrion.cambiarOpciones({ jugadores: 3, escenario: 'variable', puntosParaGanar: 6 })
  await llegar()
  expect(lobby(otros[0]!).jugadores.map((j) => j.listo)).toEqual([true, false, false])
  expect(sala.anfitrion.empezar()).toMatch(/Beto, Caro/)
  for (const j of otros) j.invitado.preparar({ listo: true })
  await llegar()
  expect(sala.anfitrion.empezar()).toBeNull()
})

test('PREP-1: online tira cada uno el suyo, en cualquier orden, y todos ven lo mismo', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO, false)
  const [ana, beto, caro, dani] = sala.jugadores as [Jugador, Jugador, Jugador, Jugador]
  const tirar = (j: Jugador) => j.invitado.enviar({ tipo: 'tirar-inicial' })
  expect(tirar(caro)).toBe(true)
  expect(tirar(ana)).toBe(true) // los dos a la vez
  await llegar()
  expect(tirar(caro)).toBe(false)
  for (const j of sala.jugadores) {
    expect(vista(j).fase).toEqual({ tipo: 'sorteo', pendientes: [1, 3] })
    expect(vista(j).tiradaInicial.map((t) => t.length)).toEqual([1, 0, 1, 0])
  }
  // Conectado, se lo espera lo que haga falta.
  await vi.advanceTimersByTimeAsync(5 * 60_000)
  expect(vista(beto).fase).toEqual({ tipo: 'sorteo', pendientes: [1, 3] })
  await sala.sortear()
  expect(vista(dani).fase.tipo).toBe('tirar')
  expect(vista(dani).eventos.at(-1)).toEqual({ tipo: 'empieza', jugador: vista(dani).turno.activo })
})

test('PREP-1: a quien se quedó sin conexión le tira la app, y la mesa no se traba', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO, false)
  const [ana, beto, caro] = sala.jugadores as [Jugador, Jugador, Jugador]
  beto.conexion.cerrar()
  await vi.advanceTimersByTimeAsync(2 * LATIDO)
  expect(vista(ana).tiradaInicial[1]).toEqual([]) // puede volver enseguida
  await beto.volver()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(vista(ana).tiradaInicial[1]).toEqual([]) // y volvió: tira él

  beto.conexion.cerrar()
  caro.conexion.cerrar()
  await vi.advanceTimersByTimeAsync(20_000)
  expect(vista(ana).tiradaInicial.map((t) => t.length)).toEqual([0, 1, 1, 0])
  await beto.volver()
  expect(vista(beto).tiradaInicial).toEqual(vista(ana).tiradaInicial)
})

test('PREP-1: si recarga quien hospeda en pleno sorteo, tampoco se traba', async () => {
  const sala = abrirSala()
  await sala.completar(CUATRO, false)
  const [ana, beto, caro] = sala.jugadores as [Jugador, Jugador, Jugador]
  beto.invitado.enviar({ tipo: 'tirar-inicial' })
  await llegar()
  const suya = vista(ana).tiradaInicial[1]
  await sala.recargarAnfitrion()
  await ana.recargar()
  await caro.volver()
  expect(vista(ana).tiradaInicial).toEqual([[], suya, [], []])
  await vi.advanceTimersByTimeAsync(20_000) // Dani no volvió
  expect(vista(ana).tiradaInicial.map((t) => t.length)).toEqual([0, 1, 0, 1])
})
