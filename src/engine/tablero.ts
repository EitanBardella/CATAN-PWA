import { barajar, entero } from './azar.ts'
import type { Azar } from './azar.ts'
import { LADOS } from './constantes.ts'
import type { Material, Terreno } from './constantes.ts'
import type { AristaId, GameConfig, HexId, Tablero, VerticeId } from './tipos.ts'

/** Coordenadas axiales, con un vértice arriba: +q va al este y +r al sudeste. */
export interface Coordenada {
  q: number
  r: number
}

export interface Topologia {
  hexes: {
    /** Desde el vértice de arriba, en sentido horario. */
    vertices: VerticeId[]
    /** En el orden de `LADOS`: la arista i une los vértices i e i+1. */
    aristas: AristaId[]
    /** En el orden de `LADOS`; `null` es el mar. */
    vecinos: (HexId | null)[]
  }[]
  vertices: { hexes: HexId[]; aristas: AristaId[]; vecinos: VerticeId[] }[]
  aristas: { vertices: [VerticeId, VerticeId]; hexes: HexId[] }[]
}

const PASOS = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]] as const

/** Filas centradas, en orden de lectura. */
export function armarHexes(filas: readonly number[]): Coordenada[] {
  const medio = (filas.length - 1) / 2
  return filas.flatMap((largo, i) => {
    const r = i - medio
    const q0 = Math.ceil(-(largo - 1) / 2 - r / 2)
    return Array.from({ length: largo }, (_, k) => ({ q: q0 + k, r }))
  })
}

function calcular(hexes: readonly Coordenada[]): Topologia {
  const porCoordenada = new Map(hexes.map(({ q, r }, i) => [`${q},${r}`, i]))
  const idVertice = new Map<string, VerticeId>()
  const idArista = new Map<string, AristaId>()
  const t: Topologia = { hexes: [], vertices: [], aristas: [] }

  hexes.forEach(({ q, r }, h) => {
    // Cada vértice es el de arriba (N) o el de abajo (S) de un único hexágono, aunque ese quede en el mar.
    const claves = [`${q},${r},N`, `${q + 1},${r - 1},S`, `${q},${r + 1},N`, `${q},${r},S`, `${q - 1},${r + 1},N`, `${q},${r - 1},S`]
    const vertices = claves.map((clave) => {
      let v = idVertice.get(clave)
      if (v === undefined) {
        v = t.vertices.push({ hexes: [], aristas: [], vecinos: [] }) - 1
        idVertice.set(clave, v)
      }
      t.vertices[v]!.hexes.push(h)
      return v
    })
    const aristas = vertices.map((a, i) => {
      const b = vertices[(i + 1) % 6]!
      const clave = `${Math.min(a, b)}-${Math.max(a, b)}`
      let e = idArista.get(clave)
      if (e === undefined) {
        e = t.aristas.push({ vertices: [a, b], hexes: [] }) - 1
        idArista.set(clave, e)
        t.vertices[a]!.aristas.push(e)
        t.vertices[b]!.aristas.push(e)
        t.vertices[a]!.vecinos.push(b)
        t.vertices[b]!.vecinos.push(a)
      }
      t.aristas[e]!.hexes.push(h)
      return e
    })
    const vecinos = PASOS.map(([dq, dr]) => porCoordenada.get(`${q + dq},${r + dr}`) ?? null)
    t.hexes.push({ vertices, aristas, vecinos })
  })
  return t
}

const memoria = new WeakMap<readonly Coordenada[], Topologia>()

/** Adyacencias del tablero. Se calculan una vez por lista de hexágonos. */
export function topologia(hexes: readonly Coordenada[]): Topologia {
  let t = memoria.get(hexes)
  if (!t) memoria.set(hexes, (t = calcular(hexes)))
  return t
}

// --- Referencias `fila.columna` de docs/reglas.md ---

export function hexEn(hexes: readonly Coordenada[], ref: string): HexId {
  const [fila = 0, columna = 0] = ref.split('.').map(Number)
  const primeraFila = hexes[0]?.r ?? 0
  const h = hexes.findIndex((x) => x.r === primeraFila + fila - 1) + columna - 1
  if (hexes[h]?.r !== primeraFila + fila - 1) throw new Error(`No existe el hexágono ${ref}`)
  return h
}

function buscar(lista: readonly { hexes: HexId[] }[], hexes: readonly Coordenada[], refs: string): number {
  const ids = refs.split(' ').map((ref) => hexEn(hexes, ref))
  const i = lista.findIndex((x) => x.hexes.length === ids.length && ids.every((h) => x.hexes.includes(h)))
  if (i < 0) throw new Error(`No existe el lugar ${refs}`)
  return i
}

/** El vértice que toca exactamente esos hexágonos (dos, si da a la costa). */
export const verticeEn = (hexes: readonly Coordenada[], refs: string): VerticeId =>
  buscar(topologia(hexes).vertices, hexes, refs)
/** La arista que separa esos dos hexágonos. */
export const aristaEn = (hexes: readonly Coordenada[], refs: string): AristaId =>
  buscar(topologia(hexes).aristas, hexes, refs)

// --- Tablero variable ---

/** Hexágonos de las seis puntas: extremos de la primera fila, la más larga y la última. */
export function esquinasDe(hexes: readonly Coordenada[]): HexId[] {
  return topologia(hexes).hexes.flatMap((h, i) => (h.vecinos.filter((v) => v !== null).length === 3 ? [i] : []))
}

/** Recorrido antihorario desde una punta, de afuera hacia adentro (TAB-2). */
export function espiral(hexes: readonly Coordenada[], esquina: HexId): HexId[] {
  const { hexes: h } = topologia(hexes)
  const vecino = (i: HexId, lado: number) => h[i]!.vecinos[(lado + 6) % 6] ?? null
  // Se arranca por la costa: hay tierra adelante y mar a la derecha.
  let lado = LADOS.findIndex((_, l) => vecino(esquina, l) !== null && vecino(esquina, l + 1) === null)
  const orden = [esquina]
  let actual = esquina
  while (orden.length < hexes.length) {
    const sigue = vecino(actual, lado)
    if (sigue === null || orden.includes(sigue)) {
      lado = (lado + 5) % 6 // gira a la izquierda
    } else {
      orden.push(sigue)
      actual = sigue
    }
  }
  return orden
}

export function ponerFichas(
  hexes: readonly Coordenada[],
  terrenos: readonly Terreno[],
  secuencia: readonly number[],
  esquina: HexId,
): (number | null)[] {
  const fichas = hexes.map((): number | null => null)
  let siguiente = 0
  for (const h of espiral(hexes, esquina)) {
    if (terrenos[h] !== 'desierto') fichas[h] = secuencia[siguiente++] ?? null
  }
  return fichas
}

/** Sortea hasta que ningún 6 ni 8 quede vecino de otro (TAB-6). Así todas las distribuciones válidas son igual de probables. */
function sortearFichas(hexes: readonly Coordenada[], terrenos: readonly Terreno[], secuencia: readonly number[], azar: Azar) {
  const { aristas } = topologia(hexes)
  for (;;) {
    const mezcla = barajar(azar, secuencia)
    const fichas = terrenos.map((t) => (t === 'desierto' ? null : mezcla.pop()!))
    const roja = (h: HexId) => fichas[h] === 6 || fichas[h] === 8
    if (!aristas.some((a) => a.hexes.length === 2 && a.hexes.every(roja))) return fichas
  }
}

export function crearTablero(material: Material, variable: boolean, azar: Azar, numeros: GameConfig['numeros'] = 'espiral'): Tablero {
  const coordenadas = armarHexes(material.filas)
  let { terrenos, fichas } = material
  let tipos = material.puertos.map((p) => p.tipo)
  if (variable) {
    const esquinas = esquinasDe(coordenadas)
    terrenos = barajar(azar, terrenos)
    fichas =
      numeros === 'sorteados'
        ? sortearFichas(coordenadas, terrenos, material.secuencia, azar)
        : ponerFichas(coordenadas, terrenos, material.secuencia, esquinas[entero(azar, esquinas.length)]!)
    tipos = barajar(azar, tipos)
  }
  const { hexes } = topologia(coordenadas)
  return {
    hexes: coordenadas.map((c, i) => ({ ...c, terreno: terrenos[i]!, ficha: fichas[i] ?? null })),
    puertos: material.puertos.map(({ hex, lado }, i) => ({
      arista: hexes[hexEn(coordenadas, hex)]!.aristas[LADOS.indexOf(lado)]!,
      tipo: tipos[i]!,
    })),
  }
}
