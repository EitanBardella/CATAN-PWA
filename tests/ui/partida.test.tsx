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
  enLinea: { soyAnfitrion: id === 0, ausentes: [], esperando: false, cortada: null, ...enLinea },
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
