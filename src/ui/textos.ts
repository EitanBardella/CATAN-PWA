// Cómo se nombra cada cosa del motor en pantalla.
import { cantidadDe, combinaciones } from './cuentas.ts'
import { EJERCITO_MINIMO, PRODUCE, PUNTOS, RECURSOS } from '../engine/index.ts'
import type { Reaccion } from '../net/protocolo.ts'
import type { Carta, Evento, JugadorId, Pieza, PlayerView, Recurso, Recursos, Terreno, TipoPuerto } from '../engine/index.ts'

export const TERRENO: Record<Terreno, string> = {
  bosque: 'Bosque',
  colina: 'Colina',
  pastura: 'Pastura',
  campo: 'Campo',
  montaña: 'Montaña',
  desierto: 'Desierto',
}

export const REACCION: Record<Reaccion, string> = {
  bien: '¡Bien ahí!',
  no: '¡Nooo!',
  suerte: '¡Qué suerte!',
  risa: 'Jajaja',
  gracias: '¡Gracias!',
  dale: 'Dale, te toca',
}

export const PIEZA: Record<Pieza, string> = { camino: 'Camino', poblado: 'Poblado', ciudad: 'Ciudad' }

export const CARTA: Record<Carta, { nombre: string; texto: string }> = {
  caballero: {
    nombre: 'Caballero',
    texto: `Mové el ladrón y robá una carta. Con ${EJERCITO_MINIMO} jugados podés tener el ejército más grande.`,
  },
  punto: {
    nombre: 'Punto de victoria',
    texto: `Vale ${PUNTOS.carta} punto. No se juega: se muestra sola al ganar.`,
  },
  caminos: { nombre: 'Construcción de caminos', texto: 'Colocá 2 caminos sin pagarlos.' },
  abundancia: { nombre: 'Abundancia', texto: 'Tomá 2 recursos cualesquiera del banco.' },
  monopolio: { nombre: 'Monopolio', texto: 'Nombrá un recurso: los demás te dan todos los que tengan.' },
}

export const enLista = (partes: readonly string[]) => new Intl.ListFormat('es').format(partes)

/** “1 mineral”, “3 minerales”. */
export const contar = (n: number, r: Recurso) => cuantos(n, r, r === 'mineral' ? 'minerales' : `${r}s`)

export const listar = (r: Partial<Recursos>) =>
  enLista(RECURSOS.filter((x) => (r[x] ?? 0) > 0).map((x) => contar(r[x]!, x)))

export const PUERTO = (tipo: TipoPuerto) => (tipo === '3:1' ? 'Puerto 3:1' : `Puerto 2:1 de ${tipo}`)

export function describirHex({ tablero }: Pick<PlayerView, 'tablero'>, hex: number): string {
  const { terreno, ficha } = tablero.hexes[hex]!
  return ficha === null ? TERRENO[terreno] : `${TERRENO[terreno]} ${ficha}`
}

/** Con lo que da el terreno: “Campo 8 (trigo)”. */
export function hexConRecurso(vista: Pick<PlayerView, 'tablero'>, hex: number): string {
  const recurso = PRODUCE[vista.tablero.hexes[hex]!.terreno]
  return describirHex(vista, hex) + (recurso ? ` (${recurso})` : '')
}

export const probabilidad = (ficha: number) => {
  const n = combinaciones(ficha)
  return `Sale en ${n} de cada 36 tiradas (${Math.round((n / 36) * 100)} %).`
}

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
export const cartas = (n: number) => cuantos(n, 'carta', 'cartas')
export const puntosTexto = (n: number) => cuantos(n, 'punto', 'puntos')

/** Un evento en palabras, según lo que sabe quien mira. */
export function narrar(e: Evento, nombres: readonly string[], vista: Pick<PlayerView, 'tablero'>): string {
  const n = (id: number) => nombres[id] ?? '?'
  switch (e.tipo) {
    case 'tirada-inicial':
      return `${n(e.jugador)} sacó ${e.dados[0] + e.dados[1]} para ver quién empieza.`
    case 'empieza':
      return `Empieza ${n(e.jugador)}.`
    case 'tirada':
      return `${n(e.jugador)} sacó ${e.dados[0] + e.dados[1]}.`
    case 'produccion': {
      const cobran = e.cobros.flatMap((c, i) => (cantidadDe(c) > 0 ? [`${n(i)} cobra ${listar(c)}.`] : []))
      const faltan = e.faltantes.length > 0 ? [`Al banco no le alcanza: ${enLista(e.faltantes)}.`] : []
      return [...(cobran.length > 0 ? cobran : ['Nadie cobra.']), ...faltan].join(' ')
    }
    case 'descarte':
      return `${n(e.jugador)} descartó ${cartas(e.cantidad)}.`
    case 'ladron':
      return `${n(e.jugador)} movió el ladrón (${describirHex(vista, e.hex).toLowerCase()}).`
    case 'robo':
      if (e.cantidad === 0) return `${n(e.victima)} no tenía cartas para robar.`
      return `${n(e.jugador)} le robó ${e.secreto ? `1 ${e.secreto.carta}` : '1 carta'} a ${n(e.victima)}.`
    case 'construccion':
      return `${n(e.jugador)} construyó ${e.pieza === 'ciudad' ? 'una' : 'un'} ${e.pieza}.`
    case 'compra':
      return e.secreto
        ? `${n(e.jugador)} compró una carta: ${CARTA[e.secreto.carta as Carta].nombre.toLowerCase()}.`
        : `${n(e.jugador)} compró una carta de desarrollo.`
    case 'carta-jugada':
      return `${n(e.jugador)} jugó ${CARTA[e.carta].nombre.toLowerCase()}.`
    case 'abundancia':
      return `${n(e.jugador)} tomó ${enLista(RECURSOS.flatMap((r) => {
        const cuantas = e.recursos.filter((x) => x === r).length
        return cuantas > 0 ? [contar(cuantas, r)] : []
      }))} del banco.`
    case 'monopolio':
      return `${n(e.jugador)} se llevó ${contar(e.cantidades.reduce((a, b) => a + b, 0), e.recurso)} de los demás.`
    case 'comercio':
      return `${n(e.jugador)} cambió ${listar(e.entrega)} por ${listar(e.recibe)} con ${e.con === 'banco' ? 'el banco' : n(e.con)}.`
    case 'premio': {
      const premio = e.premio === 'ruta' ? 'la ruta más larga' : 'el ejército más grande'
      return e.jugador === null ? `Nadie tiene ${premio}.` : `${n(e.jugador)} tiene ${premio}.`
    }
    case 'turno':
      return e.fase === 'accion-emparejada' ? `${n(e.jugador)} juega la segunda parte: es la tercera persona a la izquierda de quien tiró.` : `Turno de ${n(e.jugador)}.`
    case 'victoria':
      return `Ganó ${n(e.jugador)} con ${puntosTexto(e.puntos)}.`
  }
}

/** Lo que le pasó a `yo` desde que terminó su turno anterior. `registro` termina en el aviso de su turno nuevo. */
export function mientrasEsperabas(registro: readonly Evento[], yo: JugadorId, nombres: readonly string[]): string {
  const previos = registro.slice(0, -1)
  const mio = previos.findLastIndex((e) => e.tipo === 'turno' && e.jugador === yo)
  // Sin turno anterior se cuenta desde la primera tirada: lo de la colocación ya lo vio.
  const desde = previos.findIndex((e, i) => i > mio && e.tipo === (mio < 0 ? 'tirada' : 'turno'))
  if (desde < 0) return ''
  const cobrado: Partial<Recursos> = {}
  const perdidas: string[] = []
  for (const e of previos.slice(desde)) {
    if (e.tipo === 'produccion') {
      for (const r of RECURSOS) cobrado[r] = (cobrado[r] ?? 0) + e.cobros[yo]![r]
    } else if (e.tipo === 'robo' && e.victima === yo && e.secreto) {
      perdidas.push(`${nombres[e.jugador]} te robó 1 ${e.secreto.carta}.`)
    } else if (e.tipo === 'monopolio' && e.cantidades[yo]! > 0) {
      perdidas.push(`${nombres[e.jugador]} te sacó ${contar(e.cantidades[yo]!, e.recurso)} con monopolio.`)
    }
  }
  const total = listar(cobrado)
  return [...perdidas, total ? `Cobraste ${total}.` : 'No cobraste nada.'].join(' ')
}

/** Qué falta para pagar algo, o `null` si alcanza. */
export function faltaPara(mano: Recursos, costo: Partial<Recursos>): string | null {
  const falta: Partial<Record<Recurso, number>> = {}
  for (const r of RECURSOS) falta[r] = Math.max(0, (costo[r] ?? 0) - mano[r])
  const texto = listar(falta)
  const total = RECURSOS.reduce((n, r) => n + falta[r]!, 0)
  return texto ? `Te ${total === 1 ? 'falta' : 'faltan'} ${texto}.` : null
}
