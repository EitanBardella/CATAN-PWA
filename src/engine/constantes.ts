// Única fuente de cantidades, costos y tableros (docs/reglas.md). La interfaz y el manual los leen de acá.
export const RECURSOS = ['madera', 'ladrillo', 'lana', 'trigo', 'mineral'] as const
export type Recurso = (typeof RECURSOS)[number]
export type Recursos = Record<Recurso, number>

export const TERRENOS = ['bosque', 'colina', 'pastura', 'campo', 'montaña', 'desierto'] as const
export type Terreno = (typeof TERRENOS)[number]

export const PRODUCE: Record<Terreno, Recurso | null> = {
  bosque: 'madera',
  colina: 'ladrillo',
  pastura: 'lana',
  campo: 'trigo',
  montaña: 'mineral',
  desierto: null,
}

export const CARTAS = ['caballero', 'punto', 'caminos', 'abundancia', 'monopolio'] as const
export type Carta = (typeof CARTAS)[number]

export const COLORES = ['rojo', 'naranja', 'blanco', 'azul', 'verde', 'violeta'] as const
export type Color = (typeof COLORES)[number]

export const COSTOS = {
  camino: { madera: 1, ladrillo: 1 },
  poblado: { madera: 1, ladrillo: 1, lana: 1, trigo: 1 },
  ciudad: { trigo: 2, mineral: 3 },
  desarrollo: { lana: 1, trigo: 1, mineral: 1 },
} as const satisfies Record<string, Partial<Recursos>>

export const PIEZAS = { camino: 15, poblado: 5, ciudad: 4 } as const
export type Pieza = keyof typeof PIEZAS

export const PUNTOS = { poblado: 1, ciudad: 2, carta: 1, ruta: 2, ejercito: 2 } as const
export const PUNTOS_PARA_GANAR = 10
/** Lo que se puede elegir al crear la partida (VIC-4). Más de 10 no: puede no haber lugar para llegar (D9). */
export const PUNTOS_ELEGIBLES = [6, 8, PUNTOS_PARA_GANAR] as const
export const RUTA_MINIMA = 5
export const EJERCITO_MINIMO = 3
export const LIMITE_MANO = 7
export const TASA_BANCO = 4
export const TASA_PUERTO_GENERAL = 3
export const TASA_PUERTO_RECURSO = 2

/** Lados de un hexágono con un vértice arriba, en sentido horario. */
export const LADOS = ['NE', 'E', 'SE', 'SO', 'O', 'NO'] as const
export type Lado = (typeof LADOS)[number]

export type TipoPuerto = Recurso | '3:1'

/** Un poblado y su camino. Los hexágonos van como `fila.columna`: `'1.2 1.3 2.3'` es el vértice que toca solo a esos. */
export interface Salida {
  poblado: string
  camino: string
}

/** Material de una caja: lo que cambia entre 3-4 y 5-6 jugadores. */
export interface Material {
  filas: readonly number[]
  /** Tablero inicial, en orden de lectura. El variable baraja los mismos terrenos. */
  terrenos: readonly Terreno[]
  fichas: readonly (number | null)[]
  /** Fichas en orden de letras, para la espiral del tablero variable (TAB-2). */
  secuencia: readonly number[]
  puertos: readonly { hex: string; lado: Lado; tipo: TipoPuerto }[]
  /** Cartas de cada recurso. */
  banco: number
  mazo: Record<Carta, number>
  /** Colores del tablero inicial. El poblado `cobra` entrega recursos. */
  salidas: Partial<Record<Color, { cobra: Salida; otro: Salida }>>
}

export const MATERIAL_BASE: Material = {
  filas: [3, 4, 5, 4, 3],
  // prettier-ignore
  terrenos: [
    'desierto', 'campo', 'pastura',
    'colina', 'pastura', 'bosque', 'montaña',
    'bosque', 'campo', 'colina', 'bosque', 'pastura',
    'campo', 'colina', 'montaña', 'bosque',
    'montaña', 'campo', 'pastura',
  ],
  fichas: [null, 8, 11, 6, 3, 4, 9, 10, 5, 12, 11, 5, 2, 9, 4, 8, 6, 3, 10],
  secuencia: [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11],
  puertos: [
    { hex: '1.1', lado: 'NO', tipo: '3:1' },
    { hex: '1.2', lado: 'NE', tipo: 'lana' },
    { hex: '2.4', lado: 'NE', tipo: '3:1' },
    { hex: '3.5', lado: 'E', tipo: '3:1' },
    { hex: '4.4', lado: 'SE', tipo: 'ladrillo' },
    { hex: '5.2', lado: 'SE', tipo: 'madera' },
    { hex: '5.1', lado: 'SO', tipo: '3:1' },
    { hex: '4.1', lado: 'O', tipo: 'trigo' },
    { hex: '2.1', lado: 'O', tipo: 'mineral' },
  ],
  banco: 19,
  mazo: { caballero: 14, punto: 5, caminos: 2, abundancia: 2, monopolio: 2 },
  salidas: {
    rojo: {
      cobra: { poblado: '1.2 1.3 2.3', camino: '1.2 2.3' },
      otro: { poblado: '4.1 4.2 5.1', camino: '4.1 5.1' },
    },
    naranja: {
      cobra: { poblado: '2.1 2.2 3.2', camino: '2.1 3.2' },
      otro: { poblado: '2.3 2.4 3.4', camino: '2.3 2.4' },
    },
    blanco: {
      cobra: { poblado: '3.2 3.3 4.2', camino: '3.2 4.2' },
      otro: { poblado: '4.3 4.4 5.3', camino: '4.3 5.3' },
    },
    azul: {
      cobra: { poblado: '4.2 4.3 5.2', camino: '4.2 5.2' },
      otro: { poblado: '3.4 3.5 4.4', camino: '3.4 4.4' },
    },
  },
}

export const MATERIAL_5_6: Material = {
  filas: [3, 4, 5, 6, 5, 4, 3],
  // prettier-ignore
  terrenos: [
    'colina', 'pastura', 'desierto',
    'colina', 'campo', 'montaña', 'colina',
    'bosque', 'montaña', 'bosque', 'campo', 'pastura',
    'desierto', 'pastura', 'campo', 'montaña', 'pastura', 'campo',
    'bosque', 'montaña', 'pastura', 'colina', 'bosque',
    'bosque', 'campo', 'bosque', 'campo',
    'colina', 'pastura', 'montaña',
  ],
  // prettier-ignore
  fichas: [
    10, 6, null,
    6, 2, 9, 11,
    3, 11, 5, 10, 4,
    null, 5, 4, 6, 3, 8,
    12, 10, 2, 4, 11,
    8, 3, 9, 5,
    9, 12, 8,
  ],
  // prettier-ignore
  secuencia: [
    2, 5, 4, 6, 3, 9, 8, 11, 11, 10, 6, 3, 8, 4,
    8, 10, 11, 12, 10, 5, 4, 9, 5, 9, 12, 3, 2, 6,
  ],
  puertos: [
    { hex: '1.1', lado: 'NO', tipo: '3:1' },
    { hex: '1.2', lado: 'NE', tipo: 'lana' },
    { hex: '2.4', lado: 'NE', tipo: '3:1' },
    { hex: '4.6', lado: 'E', tipo: '3:1' },
    { hex: '5.5', lado: 'SE', tipo: 'ladrillo' },
    { hex: '7.3', lado: 'E', tipo: 'lana' },
    { hex: '7.2', lado: 'SE', tipo: 'madera' },
    { hex: '7.1', lado: 'SO', tipo: '3:1' },
    { hex: '6.1', lado: 'O', tipo: 'trigo' },
    { hex: '4.1', lado: 'SO', tipo: '3:1' },
    { hex: '3.1', lado: 'O', tipo: 'mineral' },
  ],
  banco: 24,
  mazo: { caballero: 20, punto: 5, caminos: 3, abundancia: 3, monopolio: 3 },
  salidas: {
    verde: {
      cobra: { poblado: '3.2 3.3 4.3', camino: '3.2 3.3' },
      otro: { poblado: '1.1 1.2', camino: '1.1 1.2' },
    },
    blanco: {
      cobra: { poblado: '3.3 3.4 4.4', camino: '3.3 3.4' },
      otro: { poblado: '2.4 3.5', camino: '2.4 3.5' },
    },
    rojo: {
      cobra: { poblado: '4.2 4.3 5.2', camino: '4.2 5.2' },
      otro: { poblado: '2.1 3.1', camino: '2.1 3.1' },
    },
    naranja: {
      cobra: { poblado: '4.3 4.4 5.3', camino: '4.3 5.3' },
      otro: { poblado: '6.1 7.1', camino: '6.1 7.1' },
    },
    azul: {
      cobra: { poblado: '4.4 4.5 5.4', camino: '4.4 4.5' },
      otro: { poblado: '4.6 5.5', camino: '4.6 5.5' },
    },
    violeta: {
      cobra: { poblado: '5.3 5.4 6.3', camino: '5.4 6.3' },
      otro: { poblado: '6.4 7.3', camino: '6.4 7.3' },
    },
  },
}
