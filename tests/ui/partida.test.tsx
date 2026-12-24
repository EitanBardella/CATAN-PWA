import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { legalActions, viewFor } from '../../src/engine/index.ts'
import type { GameState } from '../../src/engine/index.ts'
import type { Mesa } from '../../src/store/mesa.ts'
import { Comerciar } from '../../src/ui/panels/Comerciar.tsx'
import { Partida } from '../../src/ui/screens/Partida.tsx'
import { dar, enAccion, hacer, rec } from '../engine/ayuda.ts'

const mesa = (s: GameState, id: number, enLinea: Partial<NonNullable<Mesa['enLinea']>> = {}): Mesa => ({
  nombres: ['Ana', 'Beto', 'Caro', 'Dani'],
  vista: viewFor(s, id),
  pistas: legalActions(s, id),
  registro: [],
  tapada: false,
  enLinea: { soyAnfitrion: id === 0, ausentes: [], esperando: false, cortada: null, chat: [], ...enLinea },
})
const pantalla = (...de: Parameters<typeof mesa>) => renderToStaticMarkup(<Partida mesa={mesa(...de)} />)
const comercio = (...de: Parameters<typeof mesa>) => renderToStaticMarkup(<Comerciar mesa={mesa(...de)} alCerrar={() => {}} />)

test('LAD-3: online, quien tiró el 7 espera a que descarten los demás', () => {
  const s = enAccion()
  dar(s, 1, { madera: 8 })
  s.fase = { tipo: 'descartar', pendientes: { 1: 4 } }
  expect(pantalla(s, 0)).toContain('Falta que descarte Beto.')
  expect(pantalla(s, 0)).not.toContain('Terminar')
  expect(pantalla(s, 1)).toContain('Beto descarta 4 cartas')
  expect(pantalla(s, 0, { ausentes: [1] })).toContain('Sin conexión: Beto.')
})

test('online, a quien no le toca no se le ofrece jugar por otro', () => {
  const s = enAccion()
  expect(pantalla(s, 0)).toContain('Terminar')
  expect(pantalla(s, 1)).not.toContain('Terminar')
  expect(pantalla(s, 1)).toContain('Esperá tu turno')
  s.fase = { tipo: 'mover-ladron', volverA: 'accion' }
  expect(pantalla(s, 0)).toContain('data-lugar')
  expect(pantalla(s, 1)).not.toContain('data-lugar')
  expect(pantalla(s, 1)).toContain('Ana está moviendo el ladrón.')
})

/** Ana, que tiene el turno, da 1 madera y pide 2 lanas. */
function conOferta(lanasDeBeto: number) {
  const s = enAccion()
  dar(s, 0, { madera: 1 })
  dar(s, 1, { lana: lanasDeBeto })
  return hacer(s, 0, { tipo: 'ofrecer', doy: rec({ madera: 1 }), pido: rec({ lana: 2 }) })
}
const responder = (s: GameState, id: number, acepta: boolean) =>
  hacer(s, id, { tipo: 'responder-oferta', oferta: s.ofertas[0]!.id, acepta })

test('COM-2: la oferta que se rechaza deja de verse, y a los demás les sigue apareciendo', () => {
  const s = conOferta(2)
  expect(pantalla(s, 1)).toContain('Tocá para responder')
  const no = responder(s, 1, false)
  expect(pantalla(no, 1)).not.toContain('Tocá para')
  expect(comercio(no, 1)).not.toContain('Oferta de Ana')
  expect(comercio(no, 2)).toContain('Oferta de Ana')
  expect(comercio(no, 0)).toContain('Beto: no quiere')
})

test('COM-2: quien tiene el turno rechaza una propuesta y deja de verla', () => {
  const s = enAccion()
  dar(s, 0, { madera: 1 })
  dar(s, 1, { lana: 1 })
  const t = hacer(s, 1, { tipo: 'ofrecer', doy: rec({ lana: 1 }), pido: rec({ madera: 1 }) })
  expect(pantalla(t, 0)).toContain('Tocá para ver')
  expect(comercio(t, 0)).toContain('No, gracias')
  const no = responder(t, 0, false)
  expect(pantalla(no, 0)).not.toContain('Tocá para ver')
  expect(comercio(no, 0)).not.toContain('Oferta de Beto')
  expect(comercio(no, 1)).toContain('Ana no quiere')
})

test('COM-3: sin las cartas que piden, “Aceptar” está desactivado y dice cuáles faltan', () => {
  const aceptar = (html: string) => /<button[^>]*>Aceptar</.exec(html)![0]
  const falta = comercio(conOferta(1), 1)
  expect(falta).toContain('Te falta 1 lana.')
  expect(aceptar(falta)).toContain('aria-disabled="true"')
  const alcanza = comercio(conOferta(2), 1)
  expect(alcanza).not.toContain('Te falta')
  expect(aceptar(alcanza)).toContain('aria-disabled="false"')
})

test('COM-2: quien aceptó ve que falta que el otro cierre, también fuera del panel', () => {
  const s = responder(conOferta(2), 1, true)
  expect(pantalla(s, 1)).toContain('Aceptaste. Falta que Ana cierre el cambio.')
  expect(comercio(s, 1)).toContain('Falta que Ana cierre el cambio')
  expect(comercio(s, 1)).toContain('Me arrepentí')
})

test('mientras se mueve el ladrón, no se pide responder una oferta y se explica por qué', () => {
  const s = conOferta(2)
  s.jugadores[0]!.desarrollo.caballero = 1
  const t = hacer(s, 0, { tipo: 'jugar-caballero' })
  expect(pantalla(t, 1)).not.toContain('Tocá para responder')
  expect(pantalla(t, 1)).toContain('Ana está moviendo el ladrón.')
  expect(comercio(t, 1)).toContain('Primero Ana tiene que mover el ladrón.')
  expect(comercio(t, 1)).not.toContain('los dados')
  expect(comercio(t, 0)).toContain('Primero tenés que mover el ladrón.')
  t.fase = { tipo: 'caminos-gratis', restantes: 2, volverA: 'accion' }
  expect(comercio(t, 1)).toContain('Primero Ana tiene que colocar los caminos gratis.')
  t.fase = { tipo: 'tirar' }
  expect(comercio(t, 1)).toContain('después de que Ana tire los dados')
})

test('en un solo celular se ofrece pasarlo para que el otro responda, y no se dice si puede', () => {
  const local = (s: GameState, id: number, tapada: Mesa['tapada'] = false): Mesa => {
    const { enLinea: _, ...resto } = mesa(s, id)
    return { ...resto, tapada }
  }
  const panel = (m: Mesa) => renderToStaticMarkup(<Comerciar mesa={m} alCerrar={() => {}} />)
  const todo = (m: Mesa) => renderToStaticMarkup(<Partida mesa={m} />)
  // Se ve igual tenga Beto las lanas o no (la cantidad de cartas es pública y va aparte).
  expect(panel(local(conOferta(2), 0))).toBe(panel(local(conOferta(0), 0)))
  expect(panel(local(conOferta(2), 0))).toContain('Preguntarle a Beto')
  const pase = todo(local(conOferta(2), 1, 'pase'))
  expect(pase).toContain('Ana le propone un cambio.')
  expect(pase).not.toContain('Mano de')
  expect(todo(local(conOferta(2), 1))).toContain('Tocá para responder')
  const no = local(responder(conOferta(2), 1, false), 0)
  expect(todo(no)).toContain('Beto no quiere.')
  expect(panel(no)).not.toContain('Preguntarle a Beto')
  expect(panel(no)).toContain('Preguntarle a Caro')
})

test('PAR-1: se explica por qué juega esa persona la segunda parte', () => {
  const s = hacer(enAccion(6), 0, { tipo: 'terminar-turno' })
  const vista = viewFor(s, 3)
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
  const base = { ...mesa(s, 3), nombres, vista, registro: vista.eventos }
  const online = renderToStaticMarkup(<Partida mesa={base} />)
  expect(online).toContain('Te toca la segunda parte: sos la tercera persona a la izquierda de Ana.')
  const { enLinea: _, ...local } = base
  expect(renderToStaticMarkup(<Partida mesa={{ ...local, tapada: 'pase' }} />)).toContain('Tercera persona a la izquierda de Ana: juega la segunda parte.')
})
