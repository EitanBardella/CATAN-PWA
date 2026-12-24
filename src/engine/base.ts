// Módulo del juego base: todas las reglas de 3 y 4 jugadores.
import { entero, tirarDados } from './azar.ts'
import {
  alcanza,
  cantidad,
  cobrarVertice,
  contarEjercitos,
  esPaquete,
  fallo,
  jugador,
  mapa,
  medirRutas,
  mover,
  pasarA,
  producir,
  sinRecursos,
} from './comun.ts'
import {
  COSTOS,
  LIMITE_MANO,
  MATERIAL_BASE,
  PIEZAS,
  PUNTOS,
  PUNTOS_PARA_GANAR,
  RECURSOS,
  TASA_BANCO,
  TASA_PUERTO_GENERAL,
  TASA_PUERTO_RECURSO,
} from './constantes.ts'
import type { Carta, Material, Pieza, Recurso } from './constantes.ts'
import type {
  ActionHandler,
  AccionDe,
  AristaId,
  Evento,
  Fallo,
  FaseLibre,
  GameState,
  HexId,
  JugadorId,
  Oferta,
  PhaseDefinition,
  RuleModule,
  Scenario,
  TipoAccion,
  VerticeId,
} from './tipos.ts'

export const escenarios = (material: Material): Scenario[] => [
  { id: 'inicial', material, puntosParaGanar: PUNTOS_PARA_GANAR },
  { id: 'variable', material, puntosParaGanar: PUNTOS_PARA_GANAR },
]

type Handler<T extends TipoAccion> = ActionHandler<AccionDe<T>>

/** Una carta se juega en una fase libre, y a esa fase se vuelve. */
const faseLibre = (s: GameState): FaseLibre => {
  const { tipo } = s.fase
  if (tipo === 'tirar' || tipo === 'accion' || tipo === 'accion-emparejada') return tipo
  throw new Error(`Fase inesperada: ${tipo}`)
}

// --- Construcción ---

function validarPago(s: GameState, id: JugadorId, pieza: Pieza): Fallo | null {
  const { piezas, mano } = jugador(s, id)
  if (piezas[pieza] === 0) return fallo('CONS-1', `No te quedan piezas de ${pieza}.`)
  return alcanza(mano, COSTOS[pieza]) ? null : fallo('CONS-1', `No te alcanzan los recursos para ${pieza}.`)
}

const conCamino = (s: GameState, id: JugadorId, v: VerticeId) =>
  mapa(s).vertices[v]!.aristas.some((a) => s.caminos[a] === id)

function validarArista(s: GameState, id: JugadorId, a: AristaId): Fallo | null {
  const arista = mapa(s).aristas[a]
  if (!arista || s.caminos[a] !== undefined) return fallo('CONS-2', 'Ese lugar no existe o ya tiene un camino.')
  const conecta = arista.vertices.some((v) => {
    const e = s.edificios[v]
    return e ? e.jugador === id : conCamino(s, id, v)
  })
  return conecta ? null : fallo('CONS-2', 'El camino tiene que seguir de algo tuyo, sin atravesar a un rival.')
}

const entraCamino = (s: GameState, id: JugadorId) =>
  jugador(s, id).piezas.camino > 0 && mapa(s).aristas.some((_, a) => validarArista(s, id, a) === null)

const construirCamino: Handler<'construir-camino'> = {
  candidatas: (s, id) =>
    s.fase.tipo === 'accion' && validarPago(s, id, 'camino')
      ? []
      : mapa(s).aristas.map((_, arista) => ({ tipo: 'construir-camino', arista })),
  validar(s, id, { arista }) {
    if (s.fase.tipo === 'camino-inicial') {
      return mapa(s).vertices[s.fase.vertice]!.aristas.includes(arista)
        ? validarArista(s, id, arista)
        : fallo('PREP-3', 'El camino tiene que tocar el poblado que acabás de poner.')
    }
    const pago = s.fase.tipo === 'caminos-gratis' ? null : validarPago(s, id, 'camino')
    return pago ?? validarArista(s, id, arista)
  },
  aplicar(s, id, { arista }) {
    const { fase } = s
    const j = jugador(s, id)
    s.caminos[arista] = id
    j.piezas.camino--
    s.eventos.push({ tipo: 'construccion', jugador: id, pieza: 'camino', lugar: arista })
    medirRutas(s)
    if (fase.tipo === 'camino-inicial') {
      siguienteColocacion(s, fase.paso + 1)
    } else if (fase.tipo === 'caminos-gratis') {
      const restantes = fase.restantes - 1
      // D6: si el que falta no entra, se pierde.
      s.fase = restantes > 0 && entraCamino(s, id) ? { ...fase, restantes } : { tipo: fase.volverA }
    } else {
      mover(j.mano, s.banco, COSTOS.camino)
    }
  },
}

/** Serpiente (PREP-2). Al terminar, arranca el jugador inicial (PREP-6). */
function siguienteColocacion(s: GameState, paso: number): void {
  const n = s.jugadores.length
  if (paso === 2 * n) {
    s.turno.numero = 1
    pasarA(s, s.turno.de, 'tirar')
    return
  }
  s.turno.activo = (s.turno.de + (paso < n ? paso : 2 * n - 1 - paso)) % n
  s.fase = { tipo: 'poblado-inicial', paso }
}

const construirPoblado: Handler<'construir-poblado'> = {
  candidatas: (s, id) =>
    s.fase.tipo !== 'poblado-inicial' && validarPago(s, id, 'poblado')
      ? []
      : mapa(s).vertices.map((_, vertice) => ({ tipo: 'construir-poblado', vertice })),
  validar(s, id, { vertice }) {
    const inicial = s.fase.tipo === 'poblado-inicial'
    const pago = inicial ? null : validarPago(s, id, 'poblado')
    if (pago) return pago
    const lugar = mapa(s).vertices[vertice]
    if (!lugar || s.edificios[vertice]) return fallo('CONS-3', 'Ese lugar no existe o está ocupado.')
    if (lugar.vecinos.some((v) => s.edificios[v])) {
      return fallo('CONS-4', 'Tiene que haber al menos dos tramos de camino hasta cualquier otro poblado o ciudad.')
    }
    return inicial || conCamino(s, id, vertice) ? null : fallo('CONS-3', 'El poblado tiene que tocar un camino tuyo.')
  },
  aplicar(s, id, { vertice }) {
    const { fase } = s
    const j = jugador(s, id)
    s.edificios[vertice] = { jugador: id, tipo: 'poblado' }
    j.piezas.poblado--
    s.eventos.push({ tipo: 'construccion', jugador: id, pieza: 'poblado', lugar: vertice })
    if (fase.tipo === 'poblado-inicial') {
      if (fase.paso >= s.jugadores.length) cobrarVertice(s, id, vertice)
      s.fase = { tipo: 'camino-inicial', paso: fase.paso, vertice }
    } else {
      mover(j.mano, s.banco, COSTOS.poblado)
      medirRutas(s)
    }
  },
}

const construirCiudad: Handler<'construir-ciudad'> = {
  candidatas: (s, id) =>
    validarPago(s, id, 'ciudad')
      ? []
      : Object.keys(s.edificios).map((v) => ({ tipo: 'construir-ciudad', vertice: Number(v) })),
  validar(s, id, { vertice }) {
    const e = s.edificios[vertice]
    return (
      validarPago(s, id, 'ciudad') ??
      (e?.jugador === id && e.tipo === 'poblado' ? null : fallo('CONS-5', 'Una ciudad solo reemplaza a un poblado tuyo.'))
    )
  },
  aplicar(s, id, { vertice }) {
    const j = jugador(s, id)
    s.edificios[vertice] = { jugador: id, tipo: 'ciudad' }
    j.piezas.poblado++
    j.piezas.ciudad--
    mover(j.mano, s.banco, COSTOS.ciudad)
    s.eventos.push({ tipo: 'construccion', jugador: id, pieza: 'ciudad', lugar: vertice })
  },
}

// --- Sorteo ---

const tirarInicial: Handler<'tirar-inicial'> = {
  candidatas: () => [{ tipo: 'tirar-inicial' }],
  validar: (s, id) =>
    s.fase.tipo === 'sorteo' && s.fase.pendientes.includes(id) ? null : fallo('PREP-1', 'Ya tiraste. Faltan los demás.'),
  aplicar(s, id) {
    if (s.fase.tipo !== 'sorteo') return
    const dados = tirarDados(s.azar)
    s.tiradaInicial[id]!.push(dados)
    s.eventos.push({ tipo: 'tirada-inicial', jugador: id, dados })
    const pendientes = s.fase.pendientes.filter((j) => j !== id)
    if (pendientes.length > 0) {
      s.fase = { tipo: 'sorteo', pendientes }
      return
    }
    // Se comparan los que tiraron en esta vuelta: los demás ya habían quedado afuera.
    const vuelta = s.tiradaInicial[id]!.length
    const sumas = s.tiradaInicial.map((t) => (t.length === vuelta ? t[vuelta - 1]![0] + t[vuelta - 1]![1] : 0))
    const mayor = Math.max(...sumas)
    const primeros = sumas.flatMap((n, j) => (n === mayor ? [j] : []))
    if (primeros.length > 1) s.fase = { tipo: 'sorteo', pendientes: primeros }
    else empezar(s, primeros[0]!)
  },
}

/** Con el tablero inicial las piezas ya están puestas (PREP-5) y se juega directamente. */
function empezar(s: GameState, id: JugadorId): void {
  const colocan = s.config.escenario === 'variable'
  s.turno = { ...s.turno, numero: colocan ? 0 : 1, de: id, activo: id }
  s.fase = colocan ? { tipo: 'poblado-inicial', paso: 0 } : { tipo: 'tirar' }
  s.eventos.push({ tipo: 'empieza', jugador: id })
}

// --- Dados y ladrón ---

const tirar: Handler<'tirar'> = {
  candidatas: () => [{ tipo: 'tirar' }],
  validar: () => null,
  aplicar(s, id) {
    const dados = tirarDados(s.azar)
    const suma = dados[0] + dados[1]
    s.dados = dados
    s.eventos.push({ tipo: 'tirada', jugador: id, dados })
    if (suma !== 7) {
      producir(s, suma)
      s.fase = { tipo: 'accion' }
      return
    }
    const pendientes: Record<JugadorId, number> = {}
    s.jugadores.forEach(({ mano }, i) => {
      if (cantidad(mano) > LIMITE_MANO) pendientes[i] = Math.floor(cantidad(mano) / 2)
    })
    s.fase = Object.keys(pendientes).length > 0
      ? { tipo: 'descartar', pendientes }
      : { tipo: 'mover-ladron', volverA: 'accion' }
  },
}

const descartar: Handler<'descartar'> = {
  candidatas: () => [], // Son demasiadas: `legalActions` informa la cantidad.
  validar(s, id, { cartas }) {
    const debe = s.fase.tipo === 'descartar' ? s.fase.pendientes[id] : undefined
    if (debe === undefined) return fallo('LAD-2', 'No tenés que descartar.')
    return esPaquete(cartas) && cantidad(cartas) === debe && alcanza(jugador(s, id).mano, cartas)
      ? null
      : fallo('LAD-2', `Tenés que descartar ${debe} de tus cartas.`)
  },
  aplicar(s, id, { cartas }) {
    if (s.fase.tipo !== 'descartar') return
    mover(jugador(s, id).mano, s.banco, cartas)
    s.eventos.push({ tipo: 'descarte', jugador: id, cantidad: cantidad(cartas) })
    delete s.fase.pendientes[id]
    if (Object.keys(s.fase.pendientes).length === 0) s.fase = { tipo: 'mover-ladron', volverA: 'accion' }
  },
}

function victimas(s: GameState, id: JugadorId, hex: HexId): JugadorId[] {
  const dueños = mapa(s).hexes[hex]!.vertices.map((v) => s.edificios[v]?.jugador ?? null)
  return [...new Set(dueños)].filter((d): d is JugadorId => d !== null && d !== id)
}

const moverLadron: Handler<'mover-ladron'> = {
  candidatas: (s, id) =>
    s.tablero.hexes.flatMap((_, hex) => {
      const posibles = victimas(s, id, hex)
      return (posibles.length > 0 ? posibles : [null]).map((victima) => ({ tipo: 'mover-ladron', hex, victima }))
    }),
  validar(s, id, { hex, victima }) {
    if (!s.tablero.hexes[hex] || hex === s.ladron) return fallo('LAD-4', 'El ladrón tiene que ir a otro hexágono.')
    const posibles = victimas(s, id, hex)
    const correcta = victima === null ? posibles.length === 0 : posibles.includes(victima)
    return correcta ? null : fallo('LAD-5', 'Hay que elegir a un rival de ese hexágono, si hay alguno.')
  },
  aplicar(s, id, { hex, victima }) {
    if (s.fase.tipo !== 'mover-ladron') return
    s.ladron = hex
    s.fase = { tipo: s.fase.volverA }
    s.eventos.push({ tipo: 'ladron', jugador: id, hex })
    if (victima === null) return
    const { mano } = jugador(s, victima)
    const cartas = RECURSOS.flatMap((r) => Array.from({ length: mano[r] }, () => r))
    const carta = cartas.length > 0 ? cartas[entero(s.azar, cartas.length)] : undefined
    if (!carta) {
      s.eventos.push({ tipo: 'robo', jugador: id, victima, cantidad: 0 })
      return
    }
    mover(mano, jugador(s, id).mano, { [carta]: 1 })
    s.eventos.push({ tipo: 'robo', jugador: id, victima, cantidad: 1, secreto: { para: [id, victima], carta } })
  },
}

// --- Cartas de desarrollo ---

const comprarCarta: Handler<'comprar-carta'> = {
  candidatas: () => [{ tipo: 'comprar-carta' }],
  validar(s, id) {
    if (s.mazo.length === 0) return fallo('DES-1', 'No quedan cartas de desarrollo.')
    return alcanza(jugador(s, id).mano, COSTOS.desarrollo)
      ? null
      : fallo('CONS-1', 'No te alcanzan los recursos para una carta de desarrollo.')
  },
  aplicar(s, id) {
    const carta = s.mazo.pop()!
    const j = jugador(s, id)
    mover(j.mano, s.banco, COSTOS.desarrollo)
    j.nuevas[carta]++
    s.eventos.push({ tipo: 'compra', jugador: id, secreto: { para: [id], carta } })
  },
}

function validarCarta(s: GameState, id: JugadorId, carta: Carta): Fallo | null {
  if (s.turno.cartaJugada) return fallo('DES-2', 'Ya jugaste una carta de desarrollo en este turno.')
  const j = jugador(s, id)
  if (j.desarrollo[carta] > 0) return null
  return fallo('DES-2', j.nuevas[carta] > 0 ? 'No se puede jugar una carta comprada en este turno.' : 'No tenés esa carta.')
}

function gastarCarta(s: GameState, id: JugadorId, carta: Carta): void {
  jugador(s, id).desarrollo[carta]--
  s.turno.cartaJugada = true
  s.eventos.push({ tipo: 'carta-jugada', jugador: id, carta })
}

const jugarCaballero: Handler<'jugar-caballero'> = {
  candidatas: () => [{ tipo: 'jugar-caballero' }],
  validar: (s, id) => validarCarta(s, id, 'caballero'),
  aplicar(s, id) {
    gastarCarta(s, id, 'caballero')
    jugador(s, id).caballeros++
    contarEjercitos(s, id)
    s.fase = { tipo: 'mover-ladron', volverA: faseLibre(s) }
  },
}

const jugarCaminos: Handler<'jugar-caminos'> = {
  candidatas: () => [{ tipo: 'jugar-caminos' }],
  validar: (s, id) =>
    validarCarta(s, id, 'caminos') ??
    (entraCamino(s, id) ? null : fallo('DES-5', 'No tenés dónde poner un camino, o no te quedan.')),
  aplicar(s, id) {
    gastarCarta(s, id, 'caminos')
    s.fase = { tipo: 'caminos-gratis', restantes: 2, volverA: faseLibre(s) }
  },
}

const paquete = (recursos: readonly Recurso[]) => {
  const p = sinRecursos()
  for (const r of recursos) p[r]++
  return p
}

const jugarAbundancia: Handler<'jugar-abundancia'> = {
  candidatas: (s, id) =>
    validarCarta(s, id, 'abundancia')
      ? []
      : RECURSOS.flatMap((a, i) => [[a], ...RECURSOS.slice(i).map((b) => [a, b])]).map((recursos) => ({
          tipo: 'jugar-abundancia',
          recursos,
        })),
  validar(s, id, { recursos }) {
    const carta = validarCarta(s, id, 'abundancia')
    if (carta) return carta
    const debe = Math.min(2, cantidad(s.banco))
    if (debe === 0) return fallo('DES-6', 'El banco está vacío.')
    if (recursos.length !== debe || !recursos.every((r) => RECURSOS.includes(r))) {
      return fallo('DES-6', `Tenés que elegir ${debe} ${debe === 1 ? 'recurso' : 'recursos'}.`)
    }
    return alcanza(s.banco, paquete(recursos)) ? null : fallo('DES-6', 'El banco no tiene esos recursos.')
  },
  aplicar(s, id, { recursos }) {
    gastarCarta(s, id, 'abundancia')
    mover(s.banco, jugador(s, id).mano, paquete(recursos))
    s.eventos.push({ tipo: 'abundancia', jugador: id, recursos: [...recursos] })
  },
}

const jugarMonopolio: Handler<'jugar-monopolio'> = {
  candidatas: () => RECURSOS.map((recurso) => ({ tipo: 'jugar-monopolio', recurso })),
  validar: (s, id, { recurso }) =>
    validarCarta(s, id, 'monopolio') ??
    (RECURSOS.includes(recurso) ? null : fallo('DES-7', 'Ese recurso no existe.')),
  aplicar(s, id, { recurso }) {
    gastarCarta(s, id, 'monopolio')
    const { mano } = jugador(s, id)
    const cantidades = s.jugadores.map((j, i) => (i === id ? 0 : j.mano[recurso]))
    s.jugadores.forEach((j, i) => mover(j.mano, mano, { [recurso]: cantidades[i]! }))
    s.eventos.push({ tipo: 'monopolio', jugador: id, recurso, cantidades })
  },
}

// --- Comercio ---

/** Cuántas cartas iguales pide el banco por 1 (COM-6 y COM-7). */
export function tasa(s: Pick<GameState, 'tablero' | 'edificios'>, id: JugadorId, recurso: Recurso): number {
  let mejor: number = TASA_BANCO
  for (const { arista, tipo } of s.tablero.puertos) {
    if (tipo !== '3:1' && tipo !== recurso) continue
    if (!mapa(s).aristas[arista]!.vertices.some((v) => s.edificios[v]?.jugador === id)) continue
    mejor = Math.min(mejor, tipo === '3:1' ? TASA_PUERTO_GENERAL : TASA_PUERTO_RECURSO)
  }
  return mejor
}

const comerciarBanco: Handler<'comerciar-banco'> = {
  candidatas: (s, id) =>
    RECURSOS.filter((doy) => jugador(s, id).mano[doy] >= TASA_PUERTO_RECURSO).flatMap((doy) =>
      RECURSOS.map((pido) => ({ tipo: 'comerciar-banco', doy, pido })),
    ),
  validar(s, id, { doy, pido }) {
    if (!RECURSOS.includes(doy) || !RECURSOS.includes(pido) || doy === pido) {
      return fallo('COM-4', 'Hay que elegir dos recursos distintos.')
    }
    const pide = tasa(s, id, doy)
    if (jugador(s, id).mano[doy] < pide) return fallo('COM-6', `El banco te pide ${pide} de ${doy}.`)
    return s.banco[pido] > 0 ? null : fallo('COM-8', `Al banco no le queda ${pido}.`)
  },
  aplicar(s, id, { doy, pido }) {
    const entrega = { ...sinRecursos(), [doy]: tasa(s, id, doy) }
    const recibe = { ...sinRecursos(), [pido]: 1 }
    const { mano } = jugador(s, id)
    mover(mano, s.banco, entrega)
    mover(s.banco, mano, recibe)
    s.eventos.push({ tipo: 'comercio', jugador: id, con: 'banco', entrega, recibe })
  },
}

const ofrecer: Handler<'ofrecer'> = {
  candidatas: () => [], // Son demasiadas: `legalActions` solo avisa que se puede.
  validar(s, id, { doy, pido }) {
    if (!esPaquete(doy) || !esPaquete(pido) || cantidad(doy) === 0 || cantidad(pido) === 0) {
      return fallo('COM-3', 'Los dos tienen que entregar al menos una carta.')
    }
    if (RECURSOS.some((r) => doy[r] > 0 && pido[r] > 0)) {
      return fallo('COM-4', 'Un mismo recurso no puede estar en los dos lados.')
    }
    if (RECURSOS.some((r) => pido[r] > s.jugadores.reduce((n, j) => n + j.mano[r], s.banco[r]))) {
      return fallo('COM-3', 'Pedís más cartas de las que hay en el juego.')
    }
    return alcanza(jugador(s, id).mano, doy) ? null : fallo('COM-3', 'No tenés las cartas que ofrecés.')
  },
  aplicar(s, id, { doy, pido }) {
    // Una oferta por jugador. Con id nuevo, nadie acepta por error la anterior.
    s.ofertas = s.ofertas.filter((o) => o.de !== id)
    s.ofertas.push({ id: s.proximaOferta++, de: id, doy: { ...doy }, pido: { ...pido }, respuestas: {} })
  },
}

const retirarOferta: Handler<'retirar-oferta'> = {
  candidatas: () => [{ tipo: 'retirar-oferta' }],
  validar: (s, id) => (s.ofertas.some((o) => o.de === id) ? null : fallo('COM-2', 'No tenés ninguna oferta.')),
  aplicar(s, id) {
    s.ofertas = s.ofertas.filter((o) => o.de !== id)
  },
}

const buscarOferta = (s: GameState, oferta: number): Oferta | undefined => s.ofertas.find((o) => o.id === oferta)

const yaRechazada = fallo('COM-2', 'Ya rechazaste esa oferta.')

const responderOferta: Handler<'responder-oferta'> = {
  candidatas: (s) =>
    s.ofertas.flatMap(({ id }) => [true, false].map((acepta) => ({ tipo: 'responder-oferta', oferta: id, acepta }))),
  validar(s, id, { oferta, acepta }) {
    const o = buscarOferta(s, oferta)
    if (!o) return fallo('COM-2', 'Esa oferta ya no está.')
    if (o.respuestas[id] === false) return yaRechazada
    // El activo no acepta: cierra. Pero puede rechazar lo que le proponen.
    if (id === s.turno.activo) return o.de !== id && !acepta ? null : fallo('TURNO', 'Eso lo responden los demás.')
    if (o.de !== s.turno.activo) return fallo('COM-1', 'Solo se comercia con quien está en su turno.')
    return !acepta || alcanza(jugador(s, id).mano, o.pido) ? null : fallo('COM-3', 'No tenés las cartas que pide.')
  },
  aplicar(s, id, { oferta, acepta }) {
    buscarOferta(s, oferta)!.respuestas[id] = acepta
  },
}

const cerrarTrato: Handler<'cerrar-trato'> = {
  candidatas: (s, id) =>
    s.ofertas.flatMap((o) =>
      (o.de === id ? Object.keys(o.respuestas).map(Number) : [o.de]).map((con) => ({
        tipo: 'cerrar-trato',
        oferta: o.id,
        con,
      })),
    ),
  validar(s, id, { oferta, con }) {
    const o = buscarOferta(s, oferta)
    if (!o) return fallo('COM-2', 'Esa oferta ya no está.')
    if (o.respuestas[id] === false) return yaRechazada
    if (o.de === id ? o.respuestas[con] !== true : o.de !== con) return fallo('COM-2', 'Ese jugador no aceptó el trato.')
    const quienAcepta = o.de === id ? con : id
    return alcanza(jugador(s, o.de).mano, o.doy) && alcanza(jugador(s, quienAcepta).mano, o.pido)
      ? null
      : fallo('COM-3', 'Alguno de los dos ya no tiene las cartas.')
  },
  aplicar(s, id, { oferta, con }) {
    const o = buscarOferta(s, oferta)!
    const [entrega, recibe] = o.de === id ? [o.doy, o.pido] : [o.pido, o.doy]
    mover(jugador(s, id).mano, jugador(s, con).mano, entrega)
    mover(jugador(s, con).mano, jugador(s, id).mano, recibe)
    s.ofertas = []
    s.eventos.push({ tipo: 'comercio', jugador: id, con, entrega, recibe })
  },
}

/** COM-3: se retira la oferta de quien ya no tiene lo que da, y la aceptación de quien ya no tiene lo que le piden. */
export function revisarOfertas(s: GameState): void {
  s.ofertas = s.ofertas.filter((o) => alcanza(jugador(s, o.de).mano, o.doy))
  for (const { respuestas, pido } of s.ofertas) {
    for (const id of Object.keys(respuestas).map(Number)) {
      if (respuestas[id] && !alcanza(jugador(s, id).mano, pido)) delete respuestas[id]
    }
  }
}

/** COM-10: solo la propia y las que se pueden responder, sin contar qué contestaron los demás. */
const verOfertas = (s: GameState, id: JugadorId): Oferta[] =>
  s.ofertas.flatMap((o) => {
    if (o.de === id) return [o]
    if ((o.de !== s.turno.activo && id !== s.turno.activo) || o.respuestas[id] === false) return []
    return [{ ...o, respuestas: o.respuestas[id] ? { [id]: true } : {} }]
  })

export const terminarTurno: Handler<'terminar-turno'> = {
  candidatas: () => [{ tipo: 'terminar-turno' }],
  validar: () => null,
  aplicar(s) {
    s.turno.de = (s.turno.de + 1) % s.jugadores.length
    s.turno.numero++
    pasarA(s, s.turno.de, 'tirar')
  },
}

// --- Fases ---

const CARTAS_JUGABLES = {
  'jugar-caballero': 'activo',
  'jugar-caminos': 'activo',
  'jugar-abundancia': 'activo',
  'jugar-monopolio': 'activo',
} as const

/** Lo que hace el activo sin tratar con otros jugadores. */
export const FASE_SOLITARIA: PhaseDefinition['acciones'] = {
  ...CARTAS_JUGABLES,
  'construir-camino': 'activo',
  'construir-poblado': 'activo',
  'construir-ciudad': 'activo',
  'comprar-carta': 'activo',
  'comerciar-banco': 'activo',
  'terminar-turno': 'activo',
}

const cartasDePunto = (s: GameState, id: JugadorId) => {
  const { desarrollo, nuevas } = jugador(s, id)
  return desarrollo.punto + nuevas.punto
}

const puntaje = (s: GameState, id: JugadorId) => {
  const { piezas } = jugador(s, id)
  return (
    (PIEZAS.poblado - piezas.poblado) * PUNTOS.poblado +
    (PIEZAS.ciudad - piezas.ciudad) * PUNTOS.ciudad +
    cartasDePunto(s, id) * PUNTOS.carta +
    (s.premios.ruta === id ? PUNTOS.ruta : 0) +
    (s.premios.ejercito === id ? PUNTOS.ejercito : 0)
  )
}

const suma = (cartas: Record<Carta, number>) => Object.values(cartas).reduce((a, b) => a + b, 0)

function verEvento(e: Evento, id: JugadorId): Evento {
  if (!('secreto' in e) || !e.secreto || e.secreto.para.includes(id)) return e
  const { secreto: _, ...publico } = e
  return publico
}

export const base: RuleModule = {
  id: 'base',
  boards: (n) => (n === 3 || n === 4 ? escenarios(MATERIAL_BASE) : []),
  actions: {
    'tirar-inicial': tirarInicial,
    tirar,
    descartar,
    'mover-ladron': moverLadron,
    'construir-camino': construirCamino,
    'construir-poblado': construirPoblado,
    'construir-ciudad': construirCiudad,
    'comprar-carta': comprarCarta,
    'jugar-caballero': jugarCaballero,
    'jugar-caminos': jugarCaminos,
    'jugar-abundancia': jugarAbundancia,
    'jugar-monopolio': jugarMonopolio,
    'comerciar-banco': comerciarBanco,
    ofrecer,
    'retirar-oferta': retirarOferta,
    'responder-oferta': responderOferta,
    'cerrar-trato': cerrarTrato,
    'terminar-turno': terminarTurno,
  },
  phases: {
    sorteo: { acciones: { 'tirar-inicial': 'todos' }, espera: 'Primero hay que ver quién empieza.' },
    'poblado-inicial': { acciones: { 'construir-poblado': 'activo' }, espera: 'Falta colocar un poblado inicial.' },
    'camino-inicial': { acciones: { 'construir-camino': 'activo' }, espera: 'Falta colocar un camino inicial.' },
    tirar: { acciones: { ...CARTAS_JUGABLES, tirar: 'activo' }, espera: 'Primero hay que tirar los dados.' },
    descartar: { acciones: { descartar: 'todos' }, espera: 'Todavía hay jugadores descartando.' },
    'mover-ladron': { acciones: { 'mover-ladron': 'activo' }, espera: 'Primero hay que mover el ladrón.' },
    'caminos-gratis': { acciones: { 'construir-camino': 'activo' }, espera: 'Primero hay que colocar los caminos gratis.' },
    accion: {
      acciones: {
        ...FASE_SOLITARIA,
        ofrecer: 'todos',
        'retirar-oferta': 'todos',
        'responder-oferta': 'todos',
        'cerrar-trato': 'activo',
      },
      espera: 'Eso no se puede hacer en este momento.',
    },
    fin: { acciones: {}, espera: 'La partida terminó.' },
  },
  score: puntaje,
  redact: (s, id) => {
    const { mano, desarrollo, nuevas } = jugador(s, id)
    const ganador = s.fase.tipo === 'fin' ? s.fase.ganador : null
    return {
      config: s.config,
      modulos: s.modulos,
      tablero: s.tablero,
      ladron: s.ladron,
      edificios: s.edificios,
      caminos: s.caminos,
      colorAusente: s.colorAusente,
      banco: s.banco,
      premios: s.premios,
      puntosParaGanar: s.puntosParaGanar,
      tiradaInicial: s.tiradaInicial,
      dados: s.dados,
      turno: s.turno,
      fase: s.fase,
      ofertas: verOfertas(s, id),
      estadisticas: s.estadisticas,
      eventos: s.eventos.map((e) => verEvento(e, id)),
      mazo: s.mazo.length,
      jugadores: s.jugadores.map((j, i) => ({
        color: j.color,
        cartas: cantidad(j.mano),
        desarrollo: suma(j.desarrollo) + suma(j.nuevas),
        caballeros: j.caballeros,
        ruta: j.ruta,
        piezas: j.piezas,
        puntos: puntaje(s, i) - (i === ganador ? 0 : cartasDePunto(s, i) * PUNTOS.carta),
      })),
      yo: { id, mano, desarrollo, nuevas, puntos: puntaje(s, id) },
    }
  },
}
