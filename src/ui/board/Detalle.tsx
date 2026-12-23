import { PRODUCE, topologia } from '../../engine/index.ts'
import type { PlayerView } from '../../engine/index.ts'
import { enLista, hexConRecurso, PIEZA, probabilidad, PUERTO, TERRENO } from '../textos.ts'
import type { Punto } from './geometria.ts'
import css from './Tablero.module.css'

export interface Objeto {
  tipo: 'hex' | 'edificio' | 'puerto'
  id: number
}

type Partida = Pick<PlayerView, 'tablero' | 'edificios' | 'ladron'>

/** Lo que rodea a un vértice: “Campo 8 (trigo), Pastura 11 (lana) y Puerto 3:1”. */
export function alrededor(vista: Partida, vertice: number): string {
  const { vertices, aristas } = topologia(vista.tablero.hexes)
  const puerto = vista.tablero.puertos.find((p) => aristas[p.arista]!.vertices.includes(vertice))
  const partes = vertices[vertice]!.hexes.map((h) => hexConRecurso(vista, h))
  return enLista(puerto ? [...partes, PUERTO(puerto.tipo)] : partes)
}

export function detalleDe({ tipo, id }: Objeto, vista: Partida, nombres: readonly string[]): { titulo: string; renglones: string[] } {
  const { tablero, edificios, ladron } = vista
  const dueño = (j: number | null) => (j === null ? 'un color que no juega' : (nombres[j] ?? '?'))

  if (tipo === 'puerto') {
    const puerto = tablero.puertos[id]!.tipo
    return {
      titulo: PUERTO(puerto),
      renglones: [`Con un poblado o ciudad acá, cambiás ${puerto === '3:1' ? '3 iguales' : `2 de ${puerto}`} por 1 a elección.`],
    }
  }
  if (tipo === 'edificio') {
    const e = edificios[id]!
    return {
      titulo: `${PIEZA[e.tipo]} de ${dueño(e.jugador)}`,
      renglones: [`${alrededor(vista, id)}.`, ...(e.jugador === null ? ['Ocupa lugar, pero no cobra.'] : [])],
    }
  }

  const { terreno, ficha } = tablero.hexes[id]!
  const recurso = PRODUCE[terreno]
  const cobran = new Map<number, number>()
  for (const v of topologia(tablero.hexes).hexes[id]!.vertices) {
    const e = edificios[v]
    if (e && e.jugador !== null) cobran.set(e.jugador, (cobran.get(e.jugador) ?? 0) + (e.tipo === 'ciudad' ? 2 : 1))
  }
  const quienes = [...cobran].map(([j, n]) => `${dueño(j)} (${n})`)
  return {
    titulo: ficha === null ? TERRENO[terreno] : `${TERRENO[terreno]}, número ${ficha}`,
    renglones: [
      recurso && ficha !== null ? `Da ${recurso}. ${probabilidad(ficha)}` : 'No produce nada.',
      ...(id === ladron ? ['Está el ladrón: mientras siga acá, no produce.'] : []),
      ...(recurso ? [quienes.length > 0 ? `Cobran: ${enLista(quienes)}.` : 'Nadie cobra acá.'] : []),
    ],
  }
}

interface Props {
  objeto: Objeto
  en: Punto
  ancho: number
  alto: number
  vista: PlayerView
  nombres: readonly string[]
}

const ANCHO = 240

export function Detalle({ objeto, en, ancho, alto, vista, nombres }: Props) {
  const { titulo, renglones } = detalleDe(objeto, vista, nombres)
  const abajo = en.y < alto / 2
  return (
    <div
      role="tooltip"
      className={css.detalle}
      style={{
        width: ANCHO,
        left: Math.min(Math.max(en.x - ANCHO / 2, 8), ancho - ANCHO - 8),
        ...(abajo ? { top: en.y + 34 } : { bottom: alto - en.y + 34 }),
      }}
    >
      <strong>{titulo}</strong>
      {renglones.map((r) => (
        <p key={r}>{r}</p>
      ))}
    </div>
  )
}
