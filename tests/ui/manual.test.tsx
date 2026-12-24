import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { apply, CARTAS, createGame, PIEZAS, RUTA_MINIMA } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import { largoDeRuta, producir } from '../../src/engine/comun.ts'
import { ayudaDe } from '../../src/ui/manual/Manual.tsx'
import { buscar, CAPITULOS, SECCIONES } from '../../src/ui/manual/contenido.ts'
import { AZUL, DIAGRAMAS } from '../../src/ui/manual/diagramas.ts'
import type { NombreDiagrama } from '../../src/ui/manual/diagramas.ts'
import { Escena } from '../../src/ui/manual/Escena.tsx'
import { codigo, dar, vacio } from '../engine/ayuda.ts'

const codigos = [...readFileSync('docs/reglas.md', 'utf8').matchAll(/^- \*\*([A-Z]+-\d+)/gm)].map((m) => m[1]!)

test('cada regla de docs/reglas.md está contada en alguna sección, y ninguna sección cita una que no existe', () => {
  expect(codigos.length).toBeGreaterThan(50)
  const citadas = new Set(SECCIONES.flatMap((s) => s.reglas))
  expect(codigos.filter((c) => !citadas.has(c))).toEqual([])
  expect([...citadas].filter((c) => !codigos.includes(c))).toEqual([])
})

test('no hay dos secciones con el mismo id, y cada carta tiene su ficha con un ejemplo', () => {
  expect(new Set(SECCIONES.map((s) => s.id)).size).toBe(SECCIONES.length)
  for (const c of CARTAS) {
    const ficha = SECCIONES.find((s) => s.id === `carta-${c}`)
    expect(ficha?.carta).toBe(c)
    expect(ficha?.cuerpo.some((b) => typeof b === 'object' && 'ejemplo' in b)).toBe(true)
  }
})

/** La escena, como una partida en la que el rojo puede pagar cualquier cosa. */
function partida(de: NombreDiagrama): GameState {
  const { tablero, edificios, caminos, ladron } = DIAGRAMAS[de]
  const s = vacio()
  Object.assign(s, { tablero, edificios: { ...edificios }, caminos: { ...caminos }, ladron: ladron ?? -1 })
  dar(s, 0, { madera: 2, ladrillo: 2, lana: 2, trigo: 2 })
  return s
}

test.each([['camino', 'CONS-2'], ['distancia', 'CONS-4']] as const)('el diagrama “%s” dice lo mismo que el motor (%s)', (nombre, regla) => {
  const { marcas } = DIAGRAMAS[nombre]
  expect(new Set(marcas.map((m) => m.puede)).size).toBe(2)
  for (const { en, id, puede } of marcas) {
    const accion = en === 'aristas' ? ({ tipo: 'construir-camino', arista: id } as const) : ({ tipo: 'construir-poblado', vertice: id } as const)
    expect(codigo(partida(nombre), 0, accion)).toBe(puede ? null : regla)
  }
})

test('PROD-1 y PROD-2: los diagramas de producción y del ladrón dicen lo que paga el motor', () => {
  const pagado = (de: NombreDiagrama) => {
    const s = partida(de)
    const antes = s.jugadores.map((j) => j.mano.trigo)
    producir(s, 8)
    return s.jugadores.map((j, i) => j.mano.trigo - antes[i]!)
  }
  expect(pagado('produccion')).toEqual([1, 0, 0, 2])
  expect(AZUL).toBe(3)
  expect(pagado('ladron')).toEqual([0, 0, 0, 0])
})

test('RUTA-1: la ruta del diagrama mide lo que dice, con una rama que no suma', () => {
  const s = partida('ruta')
  expect(largoDeRuta(s, 0)).toBe(RUTA_MINIMA)
  expect(Object.keys(s.caminos)).toHaveLength(RUTA_MINIMA + 1)
})

test('COM-7: en el diagrama del puerto, 2 lanas alcanzan', () => {
  const s = partida('puerto')
  expect(apply(s, 0, { tipo: 'comerciar-banco', doy: 'lana', pido: 'mineral' }).ok).toBe(true)
  expect(codigo(s, 0, { tipo: 'comerciar-banco', doy: 'trigo', pido: 'mineral' })).not.toBeNull()
})

test('los diagramas se dibujan y las cantidades salen del motor', () => {
  for (const de of Object.keys(DIAGRAMAS) as NombreDiagrama[]) expect(renderToStaticMarkup(<Escena de={de} descripcion="x" />)).toContain('<svg')
  expect(JSON.stringify(SECCIONES.find((s) => s.id === 'costos'))).toContain(`${PIEZAS.camino} caminos`)
})

test('el buscador no distingue acentos ni mayúsculas, pone primero los títulos y respeta el filtro', () => {
  expect(buscar('LADRON')[0]!.id).toBe('ladron')
  expect(buscar('siete mitad').map((s) => s.id)).toContain('ladron')
  expect(buscar('se corto').map((s) => s.id)).toContain('volver')
  expect(buscar('  ')).toEqual([])
  expect(buscar('zzz')).toEqual([])
  const base = CAPITULOS.filter((c) => !c.modulo)
  expect(buscar('segunda parte').map((s) => s.id)).toContain('segunda-parte')
  expect(buscar('segunda parte', base).map((s) => s.id)).not.toContain('segunda-parte')
})

test('la ayuda de cada momento lleva a una sección que existe', () => {
  const ids = SECCIONES.map((s) => s.id)
  const fases = [
    { tipo: 'poblado-inicial', paso: 0 },
    { tipo: 'tirar' },
    { tipo: 'accion' },
    { tipo: 'accion-emparejada' },
    { tipo: 'descartar', pendientes: {} },
    { tipo: 'mover-ladron', volverA: 'accion' },
    { tipo: 'caminos-gratis', restantes: 1, volverA: 'accion' },
    { tipo: 'fin', ganador: 0 },
  ] as const
  for (const fase of fases) expect(ids).toContain(ayudaDe({ fase }, null))
  for (const p of ['camino', 'poblado', 'ciudad'] as const) expect(ids).toContain(ayudaDe({ fase: { tipo: 'accion' } }, p))
})

test('el capítulo de cada módulo lleva el id que usa el motor', () => {
  const r = createGame({ jugadores: 6, escenario: 'inicial' }, 'x')
  for (const c of CAPITULOS) if (c.modulo) expect(r.modulos).toContain(c.modulo)
})
