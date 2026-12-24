// Escenas del manual, con las mismas piezas del tablero. `tests/ui/manual.test.tsx` le pregunta al motor si lo que
// marcan como permitido y prohibido es así.
import { topologia } from '../../engine/index.ts'
import type { Edificio, Hex, Tablero, Terreno, TipoPuerto } from '../../engine/index.ts'

export type NombreDiagrama = 'produccion' | 'ladron' | 'puerto' | 'camino' | 'distancia' | 'ruta'

export interface Marca {
  en: 'vertices' | 'aristas'
  id: number
  puede: boolean
}

export interface Diagrama {
  tablero: Tablero
  edificios: Record<number, Edificio>
  caminos: Record<number, number>
  ladron: number | null
  marcas: Marca[]
}

const ROJO = 0
/** Con los colores del tablero inicial de 4, el azul es el cuarto. */
export const AZUL = 3

const h = (q: number, r: number, terreno: Terreno, ficha: number | null): Hex => ({ q, r, terreno, ficha })
const DOS = [h(0, 0, 'campo', 8), h(1, 0, 'pastura', 5)]
const TRES = [h(0, 0, 'bosque', 4), h(1, 0, 'campo', 9), h(0, 1, 'colina', 10)]

function escena(hexes: Hex[], poner: (t: ReturnType<typeof topologia>) => Partial<Omit<Diagrama, 'tablero'>>, puertos: Tablero['puertos'] = []): Diagrama {
  return { tablero: { hexes, puertos }, edificios: {}, caminos: {}, ladron: null, marcas: [], ...poner(topologia(hexes)) }
}
const poblado = (jugador: number): Edificio => ({ jugador, tipo: 'poblado' })
const enPuerto = (hexes: Hex[], hex: number, lado: number, tipo: TipoPuerto) => [{ arista: topologia(hexes).hexes[hex]!.aristas[lado]!, tipo }]

// Esquinas y lados de cada terreno: desde arriba (y desde el noreste), en sentido horario.
export const DIAGRAMAS: Record<NombreDiagrama, Diagrama> = {
  produccion: escena(DOS, ({ hexes: [campo] }) => ({
    edificios: { [campo!.vertices[5]!]: poblado(ROJO), [campo!.vertices[3]!]: { jugador: AZUL, tipo: 'ciudad' } },
  })),
  ladron: escena(DOS, ({ hexes: [campo] }) => ({
    edificios: { [campo!.vertices[0]!]: poblado(ROJO), [campo!.vertices[3]!]: poblado(AZUL) },
    ladron: 0,
  })),
  puerto: escena(
    DOS,
    ({ hexes: [, pastura] }) => ({ edificios: { [pastura!.vertices[1]!]: poblado(ROJO) }, caminos: { [pastura!.aristas[0]!]: ROJO } }),
    enPuerto(DOS, 1, 1, 'lana'),
  ),
  // El rojo sale de la izquierda y llega al centro; el azul le ocupa la esquina de arriba.
  camino: escena(TRES, ({ hexes: [bosque, campo] }) => ({
    edificios: { [bosque!.vertices[4]!]: poblado(ROJO), [bosque!.vertices[1]!]: poblado(AZUL) },
    caminos: { [bosque!.aristas[3]!]: ROJO, [bosque!.aristas[2]!]: ROJO, [bosque!.aristas[1]!]: ROJO },
    marcas: [
      { en: 'aristas', id: campo!.aristas[3]!, puede: true },
      { en: 'aristas', id: bosque!.aristas[4]!, puede: true },
      { en: 'aristas', id: bosque!.aristas[0]!, puede: false },
    ],
  })),
  distancia: escena(TRES, ({ hexes: [bosque, campo], vertices }) => {
    const centro = bosque!.vertices[2]!
    return {
      edificios: { [centro]: poblado(AZUL) },
      caminos: { [bosque!.aristas[1]!]: ROJO, [bosque!.aristas[0]!]: ROJO, [campo!.aristas[3]!]: ROJO },
      marcas: [
        ...vertices[centro]!.vecinos.map((id): Marca => ({ en: 'vertices', id, puede: false })),
        { en: 'vertices', id: bosque!.vertices[0]!, puede: true },
      ],
    }
  }),
  ruta: escena(TRES, ({ hexes: [bosque, campo] }) => ({
    edificios: { [bosque!.vertices[5]!]: poblado(ROJO) },
    caminos: Object.fromEntries(
      [bosque!.aristas[5]!, bosque!.aristas[0]!, bosque!.aristas[1]!, campo!.aristas[3]!, campo!.aristas[2]!, campo!.aristas[5]!].map((a) => [a, ROJO]),
    ),
  })),
}
