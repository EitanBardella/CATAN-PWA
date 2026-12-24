import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { crearAnfitrion } from '../../src/net/anfitrion.ts'
import { crearInvitado, SE_CERRO, SE_CORTO } from '../../src/net/invitado.ts'
import type { EstadoInvitado } from '../../src/net/invitado.ts'
import { enMemoria, ErrorDeRed } from '../../src/net/transporte.ts'
import type { Conexion, Transporte } from '../../src/net/transporte.ts'
import { llegar } from '../net/ayuda.ts'
import { ponerDisco } from './ayuda.ts'

let disco: ReturnType<typeof ponerDisco>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] })
  disco = ponerDisco()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Una pestaña: su propia copia de la app, con el mismo disco. Abrir otra es como recargar. */
async function pestana() {
  vi.resetModules()
  const sala = await import('../../src/store/sala.ts')
  const { useMesa } = await import('../../src/store/mesa.ts')
  const suyo = await import('../../src/net/transporte.ts')
  /** La red es una sola, pero cada copia de la app reconoce solo sus propios errores. */
  const con = (t: Transporte): Transporte => {
    const traducir = (e: unknown): never => {
      throw e instanceof ErrorDeRed ? new suyo.ErrorDeRed(e.message, e.codigoOcupado) : e
    }
    return { abrir: (...a) => t.abrir(...a).catch(traducir), unirse: (c) => t.unirse(c).catch(traducir) }
  }
  return { ...sala, con, estado: () => useMesa.getState() }
}

/** La red en memoria, con cómo cortarle todo a quien hospeda o a quien entra. */
function red() {
  const base = enMemoria()
  const cierres: (() => void)[] = []
  const entradas: Conexion[] = []
  const t: Transporte = {
    async abrir(codigo, alConectar) {
      const cerrar = await base.abrir(codigo, alConectar)
      cierres.push(cerrar)
      return cerrar
    },
    async unirse(codigo) {
      const c = await base.unirse(codigo)
      entradas.push(c)
      return c
    },
  }
  return { t, cierres, entradas }
}
const pasar = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms)
  await llegar()
}

const TRES = { jugadores: 3, escenario: 'inicial', puntosParaGanar: 8 } as const

const CODIGO = 'ABC234'

/** Beto entra con la app a la partida de otros. Es el único que usa el disco. */
async function comoInvitado(r: ReturnType<typeof red>) {
  const anfitrion = crearAnfitrion()
  await r.t.abrir(CODIGO, (c) => anfitrion.conectar(c))
  const [suya, mia] = [r.t.unirse(CODIGO), crearInvitado('Ana', () => {}, () => {})]
  mia.conectar(await suya)
  await llegar()
  anfitrion.cambiarOpciones(TRES)
  const beto = await pestana()
  await beto.unirse(CODIGO, 'Beto', beto.con(r.t))
  const caro = crearInvitado('Caro', () => {}, () => {})
  caro.conectar(await r.t.unirse(CODIGO))
  await llegar()
  beto.avisarListo(true)
  caro.preparar({ listo: true })
  await llegar()
  expect(anfitrion.empezar()).toBeNull()
  await llegar()
  r.entradas.shift() // la de Ana: queda primera la de Beto
  return { anfitrion, beto }
}

/** Ana hospeda con la app. Es la única que usa el disco. */
async function comoAnfitrion(r: ReturnType<typeof red>) {
  const ana = await pestana()
  await ana.crearSala('Ana', ana.con(r.t))
  await llegar()
  ana.cambiarOpciones(TRES)
  const { codigo } = ana.estado().sala!
  const otros = ['Beto', 'Caro'].map((n) => {
    const o = { estado: null as EstadoInvitado | null, volver: async () => {} }
    const yo = crearInvitado(n, (e) => (o.estado = e), () => {})
    o.volver = async () => {
      yo.conectar(await r.t.unirse(codigo))
      await llegar()
      yo.preparar({ listo: true })
      await llegar()
    }
    return o
  })
  for (const o of otros) await o.volver()
  ana.empezarOnline()
  await llegar()
  return { ana, otros, codigo }
}

test('un invitado que se corta vuelve solo, con cada intento más espaciado, y dice qué pasa', async () => {
  const r = red()
  const { beto } = await comoInvitado(r)
  const antes = beto.estado().mesa!.vista
  const unirse = vi.spyOn(r.t, 'unirse').mockRejectedValueOnce(new Error('sin red')).mockRejectedValueOnce(new Error('sin red'))
  r.entradas[0]!.cerrar()
  expect(beto.estado().mesa!.enLinea!.cortada).toBe(SE_CORTO)
  await pasar(1_000)
  expect(beto.estado().aviso).toMatch(/No se pudo conectar/)
  await pasar(1_999)
  expect(unirse).toHaveBeenCalledTimes(1)
  await pasar(1)
  expect(unirse).toHaveBeenCalledTimes(2)
  await pasar(5_000)
  expect(beto.estado().mesa).toMatchObject({ enLinea: { cortada: null }, vista: antes })
  await pasar(60_000)
  expect(unirse).toHaveBeenCalledTimes(3)
})

test('si se va mientras intenta volver, no vuelve', async () => {
  const r = red()
  const { beto } = await comoInvitado(r)
  const unirse = vi.spyOn(r.t, 'unirse')
  r.entradas[0]!.cerrar()
  beto.estado().salir()
  await pasar(60_000)
  expect(unirse).not.toHaveBeenCalled()
  expect(beto.estado()).toMatchObject({ sala: null, mesa: null })
})

test('si la sala se cerró a propósito, no insiste', async () => {
  const r = red()
  const { anfitrion, beto } = await comoInvitado(r)
  const unirse = vi.spyOn(r.t, 'unirse')
  anfitrion.cerrar()
  await pasar(60_000)
  expect(beto.estado().mesa!.enLinea!.cortada).toBe(SE_CERRO)
  expect(unirse).not.toHaveBeenCalled()
})

test('un invitado recarga y vuelve a su lugar', async () => {
  const r = red()
  const { beto } = await comoInvitado(r)
  const antes = beto.estado().mesa!
  const otra = await pestana()
  r.entradas[0]!.cerrar()
  otra.alAbrir('', otra.con(r.t))
  expect(otra.estado().guardada).toMatchObject({ volviendo: true })
  await llegar()
  expect(otra.estado()).toMatchObject({ guardada: null, mesa: { vista: antes.vista, registro: antes.registro } })
})

test('quien se fue puede volver a su lugar entrando de nuevo por el enlace', async () => {
  const r = red()
  const { beto } = await comoInvitado(r)
  const { vista } = beto.estado().mesa!
  beto.estado().salir()
  await pasar(1_000)
  const otra = await pestana()
  otra.alAbrir('', otra.con(r.t))
  expect(otra.estado().guardada).toBeNull()
  await otra.unirse(CODIGO, 'Otro nombre', otra.con(r.t))
  await llegar()
  expect(otra.estado().mesa).toMatchObject({ vista, nombres: ['Ana', 'Beto', 'Caro'] })
})

test('quien hospeda recarga, espera a que se libere el código y sigue la partida', async () => {
  const r = red()
  const { ana, otros, codigo } = await comoAnfitrion(r)
  const { vista } = ana.estado().mesa!
  const otra = await pestana()
  otra.alAbrir('', otra.con(r.t))
  await llegar()
  // El servidor todavía cree que la sala anterior está abierta.
  expect(otra.estado()).toMatchObject({ mesa: null, guardada: { codigo, volviendo: true } })
  r.cierres[0]!()
  await pasar(3_000)
  expect(otra.estado().mesa).toMatchObject({ vista, enLinea: { soyAnfitrion: true } })
  for (const o of otros) await o.volver()
  expect(otros.map((o) => o.estado!.partida!.vista.yo.id)).toEqual([1, 2])
  expect(otra.estado().mesa!.enLinea!.ausentes).toEqual([])
})

test('si no logra volver, la partida sigue guardada para probar de nuevo; dejarla la borra', async () => {
  const r = red()
  await comoAnfitrion(r)
  const otra = await pestana()
  const sinRed: Transporte = { ...r.t, abrir: () => Promise.reject(new Error('sin red')) }
  otra.alAbrir('', sinRed)
  await llegar()
  expect(otra.estado()).toMatchObject({ guardada: { volviendo: false }, aviso: expect.stringMatching(/No se pudo conectar/) })
  r.cierres[0]!()
  await otra.retomar(otra.con(r.t))
  await llegar()
  expect(otra.estado().mesa).not.toBeNull()

  // Cancelar mientras vuelve también vale, aunque la conexión llegue después.
  expect(disco.datos.has('mesa-de-hexagonos-partida')).toBe(true)
  const tercera = await pestana()
  tercera.alAbrir('', tercera.con(r.t))
  tercera.estado().salir()
  r.cierres[1]!()
  await pasar(10_000)
  expect(tercera.estado()).toMatchObject({ mesa: null, sala: null, guardada: null })
  // Quien hospeda cierra la sala: tampoco la sigue recordando, aunque los demás se corten después.
  otra.estado().salir()
  await pasar(1_000)
  expect(disco.datos.has('mesa-de-hexagonos-partida')).toBe(false)
})

test('con el enlace de otra sala no se vuelve solo a la anterior: se pregunta', async () => {
  const r = red()
  const { codigo } = await comoAnfitrion(r)
  const abrir = vi.spyOn(r.t, 'abrir')
  const otra = await pestana()
  otra.alAbrir('#sala=ZZZZ99', otra.con(r.t))
  await llegar()
  expect(otra.estado().guardada).toEqual({ codigo, volviendo: false })
  expect(abrir).not.toHaveBeenCalled()
})

test('una partida guardada por otra versión, o ilegible, no traba la app', async () => {
  disco.setItem('mesa-de-hexagonos-partida', JSON.stringify({ tipo: 'local', version: 1 }))
  const p = await pestana()
  p.alAbrir('')
  expect(p.estado()).toMatchObject({ guardada: null, aviso: expect.stringMatching(/se actualizó/) })
  expect(disco.datos.size).toBe(0)
  disco.setItem('mesa-de-hexagonos-partida', '{rota')
  const q = await pestana()
  q.alAbrir('')
  expect(q.estado()).toMatchObject({ guardada: null, aviso: null })
})

test('en un solo celular, al recargar sigue la misma partida con la mano tapada', async () => {
  const p = await pestana()
  p.estado().empezar({ jugadores: 4, escenario: 'inicial' }, ['Ana', 'Beto', 'Caro', 'Dani'], 'mesa')
  while (p.estado().mesa!.vista.fase.tipo === 'sorteo') p.estado().enviar({ tipo: 'tirar-inicial' })
  p.estado().destapar()
  expect(p.estado().enviar({ tipo: 'tirar' })).toBe(true)
  const { vista, registro } = p.estado().mesa!
  const q = await pestana()
  q.alAbrir('')
  await llegar()
  expect(q.estado()).toMatchObject({ guardada: null, mesa: { vista, registro, tapada: 'pase', nombres: ['Ana', 'Beto', 'Caro', 'Dani'] } })
  q.estado().destapar()
  expect(q.estado().enviar({ tipo: 'comprar-carta' })).toBe(p.estado().enviar({ tipo: 'comprar-carta' }))
  q.estado().salir()
  expect(disco.datos.size).toBe(0)
})

test('si el navegador no deja guardar se juega igual, y queda dicho para avisar antes de recargar', async () => {
  disco.lleno = true
  const p = await pestana()
  p.estado().empezar({ jugadores: 3, escenario: 'inicial' }, ['Ana', 'Beto', 'Caro'], 'mesa')
  expect(p.estado()).toMatchObject({ sinGuardar: true, mesa: { tapada: false } })
  disco.lleno = false
  p.estado().enviar({ tipo: 'tirar-inicial' })
  expect(p.estado().sinGuardar).toBe(false)
})

test('un invitado sale al menú: los demás lo ven sin conexión, y vuelve a su lugar con sus cartas', async () => {
  const r = red()
  const { beto } = await comoInvitado(r)
  const { vista, registro } = beto.estado().mesa!
  const unirse = vi.spyOn(r.t, 'unirse')
  beto.estado().pausar()
  expect(beto.estado()).toMatchObject({ mesa: null, sala: null, guardada: { codigo: CODIGO, volviendo: false } })
  await pasar(10_000)
  expect(unirse).not.toHaveBeenCalled() // no vuelve solo: salió porque quiso
  await beto.retomar(beto.con(r.t))
  await llegar()
  expect(beto.estado()).toMatchObject({ guardada: null, mesa: { vista, registro } })
})

test('quien hospeda sale al menú: los demás quedan en pausa sin perder nada, y siguen cuando vuelve', async () => {
  const r = red()
  const { ana, otros, codigo } = await comoAnfitrion(r)
  const { vista } = ana.estado().mesa!
  ana.estado().pausar()
  await pasar(1_000)
  // Un corte y no un cierre: sus dispositivos siguen intentando volver.
  expect(otros.map((o) => o.estado!.cortada)).toEqual([SE_CORTO, SE_CORTO])
  expect(ana.estado()).toMatchObject({ mesa: null, sala: null, guardada: { codigo, volviendo: false } })
  await ana.retomar(ana.con(r.t))
  for (const o of otros) await o.volver()
  expect(ana.estado().mesa).toMatchObject({ vista, enLinea: { soyAnfitrion: true, ausentes: [] } })
  expect(otros.map((o) => o.estado!.partida!.vista.yo.id)).toEqual([1, 2])
})

test('en un solo celular, salir al menú guarda la partida, y volver la sigue con la mano tapada', async () => {
  const p = await pestana()
  p.estado().empezar({ jugadores: 3, escenario: 'inicial' }, ['Ana', 'Beto', 'Caro'], 'mesa')
  while (p.estado().mesa!.vista.fase.tipo === 'sorteo') p.estado().enviar({ tipo: 'tirar-inicial' })
  const { vista } = p.estado().mesa!
  p.estado().pausar()
  expect(p.estado()).toMatchObject({ mesa: null, guardada: { volviendo: false } })
  await p.retomar()
  expect(p.estado()).toMatchObject({ guardada: null, mesa: { vista } })
  // Si el navegador nunca dejó guardar, no se ofrece volver a algo que no está.
  p.estado().salir()
  disco.lleno = true
  p.estado().empezar({ jugadores: 3, escenario: 'inicial' }, ['Ana', 'Beto', 'Caro'], 'mesa')
  p.estado().pausar()
  expect(p.estado()).toMatchObject({ mesa: null, guardada: null })
})
