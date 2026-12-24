import { beforeEach, expect, test } from 'vitest'
import { RECURSOS } from '../../src/engine/index.ts'
import type { Action, Recurso, Recursos } from '../../src/engine/index.ts'
import { useMesa } from '../../src/store/mesa.ts'

const mesa = () => useMesa.getState().mesa!
const enviar = (a: Action) => useMesa.getState().enviar(a)
const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']

beforeEach(() => useMesa.getState().salir())

function empezar(jugadores: number, escenario: 'inicial' | 'variable', semilla = 'mesa'): void {
  useMesa.getState().empezar({ jugadores, escenario }, NOMBRES.slice(0, jugadores), semilla)
  while (mesa().vista.fase.tipo === 'sorteo') enviar({ tipo: 'tirar-inicial' })
}

test('PREP-1: en un solo celular tira uno por vez, sin tapar, y al final se pasa a quien empieza', () => {
  useMesa.getState().empezar({ jugadores: 3, escenario: 'inicial' }, NOMBRES.slice(0, 3), 'mesa')
  for (const id of [0, 1, 2]) {
    expect(mesa()).toMatchObject({ tapada: false, vista: { yo: { id }, fase: { tipo: 'sorteo' } } })
    enviar({ tipo: 'tirar-inicial' })
  }
  while (mesa().vista.fase.tipo === 'sorteo') enviar({ tipo: 'tirar-inicial' })
  const { vista, tapada } = mesa()
  expect(tapada).toBe('inicio')
  expect(vista.yo.id).toBe(vista.turno.activo)
})

/** Descarta lo primero que haya. */
function descartar(): void {
  const cartas: Recursos = { madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 }
  let faltan = mesa().pistas.descartar
  for (const r of RECURSOS) {
    cartas[r] = Math.min(faltan, mesa().vista.yo.mano[r])
    faltan -= cartas[r]
  }
  expect(enviar({ tipo: 'descartar', cartas })).toBe(true)
}

test('la mano se tapa al cambiar de jugador y tapada no se puede jugar', () => {
  empezar(4, 'inicial')
  expect(mesa().tapada).toBe('inicio')
  expect(enviar({ tipo: 'tirar' })).toBe(false)
  useMesa.getState().destapar()

  const primero = mesa().vista.yo.id
  expect(enviar({ tipo: 'terminar-turno' })).toBe(false)
  expect(useMesa.getState().aviso).toBe('Primero hay que tirar los dados.')
  while (mesa().vista.fase.tipo !== 'accion') {
    if (mesa().tapada) useMesa.getState().destapar()
    if (mesa().pistas.descartar > 0) descartar()
    else enviar(mesa().pistas.acciones.find((a) => a.tipo === 'tirar' || a.tipo === 'mover-ladron')!)
  }
  expect(enviar({ tipo: 'terminar-turno' })).toBe(true)
  expect(mesa().vista.yo.id).toBe((primero + 1) % 4)
  expect(mesa().tapada).toBe('pase')
})

test('en la preparación no se tapa: todavía no hay nada secreto', () => {
  empezar(3, 'variable')
  useMesa.getState().destapar()
  for (let i = 0; i < 12; i++) {
    expect(mesa().vista.yo.id).toBe(mesa().vista.turno.activo)
    expect(enviar(mesa().pistas.acciones[0]!)).toBe(true)
    if (i < 11) expect(mesa().tapada).toBe(false)
  }
  expect(mesa().vista.fase.tipo).toBe('tirar')
})

test('cada uno ve en el registro solo lo que puede saber, en partidas enteras', () => {
  let pases = 0
  let descartes = 0
  let robosAjenos = 0
  for (const [semilla, n] of [['a', 4], ['b', 5], ['c', 6]] as const) {
    empezar(n, 'inicial', semilla)
    for (let i = 0; i < 3000 && mesa().vista.fase.tipo !== 'fin'; i++) {
      const { vista, pistas, tapada, registro } = mesa()
      const yo = vista.yo.id
      if (tapada) {
        pases++
        useMesa.getState().destapar()
        continue
      }
      for (const e of registro) {
        if (e.tipo === 'robo' && e.jugador !== yo && e.victima !== yo) {
          robosAjenos++
          expect(e.secreto).toBeUndefined()
        }
        if (e.tipo === 'compra' && e.jugador !== yo) expect(e.secreto).toBeUndefined()
      }
      if (pistas.descartar > 0) {
        descartes++
        descartar()
        continue
      }
      // Quien tiene el celular siempre tiene algo para hacer.
      expect(pistas.acciones.length).toBeGreaterThan(0)
      const orden: Action['tipo'][] = ['tirar', 'mover-ladron', 'construir-ciudad', 'construir-poblado', 'comprar-carta', 'construir-camino', 'terminar-turno']
      expect(enviar(orden.map((t) => pistas.acciones.find((a) => a.tipo === t)).find(Boolean)!)).toBe(true)
    }
  }
  expect(Math.min(pases, descartes, robosAjenos)).toBeGreaterThan(0)
})

/** Llega a la fase de acción con el tablero inicial, donde todos tienen cartas. */
function hastaAccion(): void {
  empezar(4, 'inicial')
  while (mesa().vista.fase.tipo !== 'accion') {
    if (mesa().tapada) useMesa.getState().destapar()
    if (mesa().pistas.descartar > 0) descartar()
    else enviar(mesa().pistas.acciones.find((a) => a.tipo === 'tirar' || a.tipo === 'mover-ladron')!)
  }
}
const rec = (r: Partial<Recursos>): Recursos => ({ madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0, ...r })

/** Quien tiene el turno ofrece 1 carta y consulta a otro. Devuelve a quién y la oferta. */
function consultar(cuantas: (de: number, r: Recurso) => number) {
  hastaAccion()
  const { yo } = mesa().vista
  const doy = RECURSOS.find((r) => yo.mano[r] > 0)!
  const pido = RECURSOS.find((r) => r !== doy)!
  const con = (yo.id + 1) % 4
  expect(useMesa.getState().consultar(con)).toBe(false) // todavía no ofreció nada
  expect(enviar({ tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [pido]: cuantas(con, pido) }) })).toBe(true)
  const oferta = mesa().vista.ofertas[0]!.id
  const registro = mesa().registro
  expect(useMesa.getState().consultar(con)).toBe(true)
  return { yo, con, doy, pido, oferta, registro }
}

test('en un solo celular, el otro confirma el cambio con el celular en la mano', () => {
  hastaAccion()
  const { yo } = mesa().vista
  const doy = RECURSOS.find((r) => yo.mano[r] > 0)!
  // Se le pregunta de a uno a cada rival, por cada recurso, hasta que alguien pueda.
  for (const pido of RECURSOS.filter((r) => r !== doy)) {
    enviar({ tipo: 'ofrecer', doy: rec({ [doy]: 1 }), pido: rec({ [pido]: 1 }) })
    const oferta = mesa().vista.ofertas[0]!.id
    for (const con of [1, 2, 3].map((i) => (yo.id + i) % 4)) {
      expect(useMesa.getState().consultar(con)).toBe(true)
      expect(mesa()).toMatchObject({ tapada: 'pase', vista: { yo: { id: con } } })
      expect(enviar({ tipo: 'responder-oferta', oferta, acepta: true })).toBe(false) // tapada no se puede
      useMesa.getState().destapar()
      const suya = mesa().vista.yo.mano
      const acepta = suya[pido] > 0
      expect(enviar({ tipo: 'responder-oferta', oferta, acepta })).toBe(true)
      // El celular vuelve a quien tiene el turno, también tapado.
      expect(mesa()).toMatchObject({ tapada: 'pase', vista: { yo: { id: yo.id } } })
      useMesa.getState().destapar()
      if (!acepta) {
        expect(mesa().vista.yo.mano).toEqual(yo.mano)
        expect(useMesa.getState().consultar(con)).toBe(false) // ya dijo que no
        continue
      }
      expect(mesa().vista.yo.mano).toEqual({ ...yo.mano, [doy]: yo.mano[doy] - 1, [pido]: 1 + yo.mano[pido] })
      const comercio = { tipo: 'comercio', jugador: yo.id, con, entrega: rec({ [doy]: 1 }), recibe: rec({ [pido]: 1 }) }
      expect(mesa().vista.eventos).toEqual([comercio])
      expect(mesa().registro.filter((e) => e.tipo === 'comercio')).toEqual([comercio])
      return
    }
  }
  throw new Error('Nadie tenía nada')
})

test('en un solo celular, quien propone no se entera de si el otro tiene las cartas', () => {
  /** Lo que ve quien propone, desde que consulta hasta que vuelve a tener el celular. */
  const loQueVe = (cuantas: number) => {
    const { yo, oferta, registro } = consultar(() => cuantas)
    const alPasar = { tapada: mesa().tapada, aviso: useMesa.getState().aviso }
    useMesa.getState().destapar()
    if (cuantas === 15) {
      // Quien no las tiene se entera al intentarlo, con su mano a la vista, y el celular no cambia de manos.
      const con = mesa().vista.yo.id
      expect(enviar({ tipo: 'responder-oferta', oferta, acepta: true })).toBe(false)
      expect(useMesa.getState().aviso).toBe('No tenés las cartas que pide.')
      expect(mesa()).toMatchObject({ tapada: false, vista: { yo: { id: con } } })
    }
    enviar({ tipo: 'responder-oferta', oferta, acepta: false })
    useMesa.getState().destapar()
    expect(mesa().vista.yo.id).toBe(yo.id)
    expect(mesa().registro).toEqual(registro)
    const { ofertas, ...vista } = mesa().vista
    return { alPasar, aviso: useMesa.getState().aviso, vista, respuestas: ofertas.map((o) => o.respuestas), pistas: mesa().pistas }
  }
  // 15 no las tiene nadie; 0 no se puede pedir, así que se compara con 1.
  expect(loQueVe(15)).toEqual(loQueVe(1))
})

test('en un solo celular, el consultado puede contraofertar y cierra quien tiene el turno', () => {
  const { yo, con } = consultar(() => 15)
  useMesa.getState().destapar()
  const { mano } = mesa().vista.yo
  const da = RECURSOS.find((r) => mano[r] > 0 && RECURSOS.some((x) => x !== r && yo.mano[x] > 0))!
  const pide = RECURSOS.find((r) => r !== da && yo.mano[r] > 0)!
  expect(enviar({ tipo: 'ofrecer', doy: rec({ [da]: 1 }), pido: rec({ [pide]: 1 }) })).toBe(true)
  expect(mesa()).toMatchObject({ tapada: 'pase', vista: { yo: { id: yo.id } } })
  useMesa.getState().destapar()
  const contra = mesa().vista.ofertas.find((o) => o.de === con)!
  expect(enviar({ tipo: 'cerrar-trato', oferta: contra.id, con })).toBe(true)
  expect(mesa().vista.yo.mano).toEqual({ ...yo.mano, [da]: yo.mano[da] + 1, [pide]: yo.mano[pide] - 1 })
})
