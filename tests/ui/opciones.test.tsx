import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Opciones } from '../../src/ui/panels/Opciones.tsx'
import type { Opciones as Valor } from '../../src/net/protocolo.ts'

const opciones = (valor: Partial<Valor>) =>
  renderToStaticMarkup(
    <Opciones valor={{ jugadores: 4, escenario: 'variable', puntosParaGanar: 10, ...valor }} alCambiar={() => {}} />,
  )
const elegido = (html: string) => /<input[^>]*name="numeros"[^>]*checked[^>]*><span><b>([^<]*)/.exec(html)?.[1]

test('TAB-6: los números se eligen solo con el tablero al azar, y van en espiral si no se toca nada', () => {
  expect(opciones({ escenario: 'inicial' })).not.toContain('Números')
  expect(elegido(opciones({}))).toBe('En espiral')
  expect(elegido(opciones({ numeros: 'sorteados' }))).toBe('Sorteados')
})
