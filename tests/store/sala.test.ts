import { afterEach, expect, test, vi } from 'vitest'
import { crearInvitado } from '../../src/net/invitado.ts'
import type { EstadoInvitado } from '../../src/net/invitado.ts'
import { enMemoria, ErrorDeRed } from '../../src/net/transporte.ts'
import type { Transporte } from '../../src/net/transporte.ts'
import { useMesa } from '../../src/store/mesa.ts'
import { avisarListo, cambiarOpciones, crearSala, empezarOnline, leerCodigo, reconectar, unirse } from '../../src/store/sala.ts'
import { llegar } from '../net/ayuda.ts'

const estado = () => useMesa.getState()
afterEach(() => estado().salir())

test('quien hospeda crea la sala, juega con su propia vista y vuelve a la sala para la revancha', async () => {
  const red = enMemoria()
  await crearSala('Ana', red)
  await llegar()
  const { codigo } = estado().sala!
  expect(codigo).toMatch(/^[A-Z2-9]{6}$/)
  expect(estado().sala).toMatchObject({ soyAnfitrion: true, yo: 0, jugadores: [{ nombre: 'Ana' }] })
  cambiarOpciones({ jugadores: 3, escenario: 'inicial', puntosParaGanar: 8 })
  empezarOnline()
  expect(estado().aviso).toMatch(/^Faltan 2/)

  const otros: EstadoInvitado[] = []
  for (const [i, n] of ['Beto', 'Caro'].entries()) {
    const invitado = crearInvitado(n, (e) => (otros[i] = e), () => {})
    invitado.conectar(await red.unirse(codigo))
    await llegar()
    invitado.preparar({ listo: true })
  }
  await llegar()
  empezarOnline()
  await llegar()
  expect(estado().mesa).toMatchObject({ nombres: ['Ana', 'Beto', 'Caro'], tapada: false, vista: { yo: { id: 0 }, puntosParaGanar: 8 }, enLinea: { ausentes: [] } })
  expect(otros.map((e) => e.partida!.vista.yo.id)).toEqual([1, 2])
  expect(JSON.stringify(estado())).not.toContain('semilla')

  estado().revancha()
  await llegar()
  expect(estado().mesa).toBeNull()
  expect(estado().sala!.jugadores).toHaveLength(3)
  estado().salir()
  await llegar()
  expect(otros.every((e) => e.cortada)).toBe(true)
})

test('un invitado entra, se corta, no encuentra la sala y después vuelve a mano', async () => {
  const red = enMemoria()
  const { crearAnfitrion } = await import('../../src/net/anfitrion.ts')
  const anfitrion = crearAnfitrion()
  const conexiones: { cerrar(): void }[] = []
  await red.abrir('ABC234', (c) => {
    conexiones.push(c)
    anfitrion.conectar(c)
  })
  crearInvitado('Ana', () => {}, () => {}).conectar(await red.unirse('ABC234'))
  await llegar()
  await unirse('ABC234', 'Beto', red)
  await llegar()
  expect(estado().sala).toMatchObject({ soyAnfitrion: false, yo: 1, cortada: null })
  avisarListo(true)
  await llegar()
  expect(estado().sala!.jugadores[1]!.listo).toBe(true)

  conexiones[1]!.cerrar()
  expect(estado().sala!.cortada).toBeTruthy()
  await reconectar(enMemoria())
  expect(estado().aviso).toMatch(/No hay ninguna sala/)
  await reconectar(red)
  await llegar()
  expect(estado().sala).toMatchObject({ yo: 1, cortada: null })
  anfitrion.cerrar()
})

test('si no entra, queda en el inicio y dice por qué', async () => {
  await unirse('NOHAY1', 'Beto', enMemoria())
  expect(estado()).toMatchObject({ sala: null, mesa: null, aviso: expect.stringMatching(/No hay ninguna sala/) })
})

test('si el código está ocupado prueba con otro, y si no hay red lo dice', async () => {
  const red = enMemoria()
  const abrir = vi.fn<Transporte['abrir']>().mockRejectedValueOnce(new ErrorDeRed('ocupado', true)).mockImplementation(red.abrir)
  await crearSala('Ana', { ...red, abrir })
  await llegar()
  expect(abrir).toHaveBeenCalledTimes(2)
  expect(estado().sala!.codigo).toBe(abrir.mock.calls[1]![0])
  estado().salir()

  await crearSala('Ana', { ...red, abrir: () => Promise.reject(new ErrorDeRed('sin internet')) })
  expect(estado()).toMatchObject({ sala: null, aviso: 'sin internet' })
})

test('el código se entiende suelto, en minúsculas o con el enlace entero', () => {
  expect(leerCodigo(' abc234 ')).toBe('ABC234')
  expect(leerCodigo('#sala=ABC234')).toBe('ABC234')
  expect(leerCodigo('https://ejemplo.com/CATAN-PWA/#sala=abc234')).toBe('ABC234')
  for (const malo of ['', 'ABC', 'ABC2345', '#otra=ABC234']) expect(leerCodigo(malo)).toBeNull()
})
