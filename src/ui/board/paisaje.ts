// El fondo pintado: mesa, mar, olas, muelles y terrenos. Es siempre el mismo para el mismo tablero.
import { topologia } from '../../engine/index.ts'
import type { Tablero, Terreno } from '../../engine/index.ts'
import { GAVILLA, grupo, LADRILLOS, linea, OVEJA, relleno } from '../arte.ts'
import { ESQUINAS, MARCO } from './geometria.ts'
import type { Geometria } from './geometria.ts'

type Sorteo = (desde: number, hasta: number) => number

/** Repetible, para que el paisaje no cambie al volver a dibujar. No tiene que ver con el azar del juego. */
function sorteo(semilla: number): Sorteo {
  let k = semilla * 7919 + 13
  return (desde, hasta) => {
    k = (k * 48271) % 2147483647
    return desde + ((hasta - desde) * k) / 2147483647
  }
}

const n = (x: number) => String(Math.round(x * 1000) / 1000)
const veces = (cuantas: number, f: (i: number) => string) => Array.from({ length: cuantas }, (_, i) => f(i)).join('')
const HEX = ESQUINAS.map(({ x, y }) => `${n(x)} ${n(y)}`).join(' ')

const ABAJO = 'x1="0" y1="0" x2="0" y2="1"'
const CRUZADO = 'x1="0" y1="0" x2="1" y2="1"'
const degradado = (id: string, a: string, b: string, hacia = ABAJO) =>
  `<linearGradient id="${id}" ${hacia}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`

/** De la luz a la sombra: el sol viene de arriba a la izquierda. */
type Tonos = readonly [claro: string, medio: string, oscuro: string]

const pino = ([a, b, c]: Tonos) =>
  '<ellipse cx=".14" cy=".5" rx=".46" ry=".14" fill="#0c2713" opacity=".5"/><path d="M-.06.3H.07V.54H-.06z" fill="#5a3a1c"/>' +
  ([[-0.12, 0.42, 0.46], [-0.42, 0.33, 0.12], [-0.72, 0.23, -0.2]] as const)
    .map(([alto, w, y]) => {
      const punta = `M0 ${n(alto - 0.3)}`
      const derecha = `Q${n(w * 0.35)} ${n(y - 0.18)} ${w} ${y}Q${n(w * 0.55)} ${n(y + 0.03)} ${n(w * 0.45)} ${n(y + 0.09)}`
      return (
        relleno(`${punta}${derecha}Q0 ${n(y + 0.02)} ${n(-w * 0.45)} ${n(y + 0.09)}Q${n(-w * 0.55)} ${n(y + 0.03)} ${-w} ${y}Q${n(-w * 0.35)} ${n(y - 0.18)} 0 ${n(alto - 0.3)}z`, b) +
        relleno(`${punta}Q${n(-w * 0.35)} ${n(y - 0.18)} ${-w} ${y}Q${n(-w * 0.5)} ${y} ${n(-w * 0.1)} ${n(y - 0.02)}z`, a) +
        relleno(`${punta}${derecha}L${n(w * 0.2)} ${n(y + 0.03)}z`, c)
      )
    })
    .join('')

const copa = ([a, b, c]: Tonos) =>
  '<ellipse cx=".14" cy=".46" rx=".46" ry=".14" fill="#0c2713" opacity=".5"/><path d="M-.07.1H.07V.5H-.07z" fill="#5a3a1c"/>' +
  `<circle cx=".12" cy="-.02" r=".36" fill="${c}"/><circle cx="-.17" r=".31" fill="${b}"/><circle cy="-.26" r=".33" fill="${b}"/>` +
  `<circle cx="-.09" cy="-.33" r=".2" fill="${a}"/><circle cx="-.26" cy="-.06" r=".15" fill="${a}"/>`

function pico(x: number, y: number, w: number, h: number, corre: number, nieve = false): string {
  const punta = `${n(x + corre)} ${n(y - h)}`
  const [filo, medio, pie] = [`${n(x + w * 0.12)} ${n(y - h * 0.66)}`, `${n(x - w * 0.08)} ${n(y - h * 0.4)}`, `${n(x + w * 0.2)} ${y}`]
  const izquierda = `${n(x - w * 0.3)} ${n(y - h * 0.62)}`
  const derecha = `${n(x + w * 0.34)} ${n(y - h * 0.64)}`
  return (
    relleno(`M${punta}L${izquierda} ${n(x - w * 0.46)} ${n(y - h * 0.56)} ${n(x - w * 0.72)} ${n(y - h * 0.2)} ${n(x - w)} ${y}L${pie} ${medio} ${filo}z`, 'url(#roca)') +
    relleno(`M${punta}L${derecha} ${n(x + w * 0.5)} ${n(y - h * 0.52)} ${n(x + w * 0.74)} ${n(y - h * 0.24)} ${n(x + w)} ${y}L${pie} ${medio} ${filo}z`, 'url(#roca-sombra)') +
    relleno(`M${izquierda}L${n(x - w * 0.2)} ${n(y - h * 0.3)} ${n(x - w * 0.46)} ${y} ${n(x - w * 0.72)} ${n(y - h * 0.2)} ${n(x - w * 0.46)} ${n(y - h * 0.56)}z`, '#e4ddcd', 'opacity=".75"') +
    relleno(`M${derecha}L${n(x + w * 0.4)} ${n(y - h * 0.3)} ${n(x + w * 0.66)} ${y} ${n(x + w)} ${y} ${n(x + w * 0.74)} ${n(y - h * 0.24)}z`, '#2f343d', 'opacity=".45"') +
    linea(`M${n(x - w * 0.05)} ${n(y - h * 0.3)}l${n(-w * 0.1)} ${n(h * 0.17)}M${n(x + w * 0.28)} ${n(y - h * 0.42)}l${n(w * 0.05)} ${n(h * 0.18)}`, '#33363d', 0.018, 'opacity=".6"') +
    (nieve
      ? relleno(`M${punta}L${izquierda} ${n(x - w * 0.17)} ${n(y - h * 0.68)} ${n(x - w * 0.1)} ${n(y - h * 0.55)} ${n(x + w * 0.05)} ${n(y - h * 0.69)}z`, '#fff') +
        relleno(`M${punta}L${n(x + w * 0.05)} ${n(y - h * 0.69)} ${n(x + w * 0.15)} ${n(y - h * 0.58)} ${n(x + w * 0.24)} ${n(y - h * 0.7)} ${derecha}z`, '#b9cbe0')
      : '')
  )
}

/** Un montículo de arcilla con sus vetas. */
function loma(x: number, y: number, w: number, h: number): string {
  const d =
    `M${n(x - w)} ${y}C${n(x - w * 0.85)} ${n(y - h * 0.75)} ${n(x - w * 0.45)} ${n(y - h)} ${n(x - w * 0.05)} ${n(y - h)}` +
    `S${n(x + w * 0.8)} ${n(y - h * 0.7)} ${n(x + w)} ${y}Q${x} ${n(y + h * 0.42)} ${n(x - w)} ${y}z`
  const vetas = ([[0.12, '#99401d'], [0.4, '#f9c795'], [0.66, '#99401d']] as const).map(([k, color]) => {
    const a = w * Math.sqrt(1 - k * k) * 0.93
    const alto = y - h * k
    return linea(`M${n(x - a)} ${n(alto)}Q${x} ${n(alto + h * 0.38)} ${n(x + a)} ${n(alto)}`, color, 0.034, 'opacity=".7"')
  })
  const enSombra =
    `M${n(x + w * 0.15)} ${n(y - h * 0.99)}C${n(x + w * 0.62)} ${n(y - h * 0.9)} ${n(x + w * 0.85)} ${n(y - h * 0.6)} ${n(x + w)} ${y}` +
    `Q${n(x + w * 0.6)} ${n(y + h * 0.2)} ${n(x + w * 0.3)} ${n(y + h * 0.2)}Q${n(x + w * 0.62)} ${n(y - h * 0.4)} ${n(x + w * 0.15)} ${n(y - h * 0.99)}z`
  return (
    relleno(d, '#4f1e0c', 'opacity=".45" transform="translate(.03 -.035)"') +
    relleno(d, 'url(#arcilla)') +
    vetas.join('') +
    relleno(enSombra, '#6b2510', 'opacity=".38"') +
    linea(`M${n(x - w * 0.78)} ${n(y - h * 0.5)}Q${n(x - w * 0.55)} ${n(y - h * 0.88)} ${n(x - w * 0.18)} ${n(y - h * 0.95)}`, '#ffe0bd', 0.035, 'opacity=".9"')
  )
}

const pasto = (azar: Sorteo, matas: number, desde: number, color: string, ancho = 0.022) =>
  linea(
    veces(matas, () => {
      const en = `M${n(azar(-0.85, 0.85))} ${n(azar(desde, 0.95))}`
      return `${en}l-.025-.06${en}l.005-.08${en}l.035-.055`
    }),
    color,
    ancho,
  )
const usar = (id: string, x: number, y: number, escala: number) =>
  `<use href="#${id}" transform="translate(${n(x)} ${n(y)}) scale(${n(escala)})"/>`

const PINTAR: Record<Terreno, (azar: Sorteo) => string> = {
  bosque(azar) {
    const arboles: [number, number][] = []
    for (let f = 0; f < 9; f++) {
      for (let c = 0; c < 7; c++) arboles.push([-0.93 + c * 0.31 + (f % 2) * 0.155 + azar(-0.05, 0.05), -0.86 + f * 0.23 + azar(-0.04, 0.04)])
    }
    return arboles
      .filter(([x]) => Math.abs(x) < 0.98)
      .toSorted((a, b) => a[1] - b[1]) // los de adelante tapan a los de atrás
      .map(([x, y]) => {
        const cual = azar(0, 1)
        return usar(cual < 0.45 ? 'pino' : cual < 0.78 ? 'pino-claro' : 'copa', x, y, cual < 0.78 ? azar(0.3, 0.38) : azar(0.28, 0.33))
      })
      .join('')
  },
  montaña(azar) {
    const corre = () => azar(-0.04, 0.04)
    return (
      pico(-0.5, -0.02, 0.44, 0.5, corre(), true) +
      pico(0.5, 0, 0.46, 0.56, corre(), true) +
      pico(0, 0.1, 0.56, 0.9, corre(), true) +
      pico(-0.62, 0.5, 0.42, 0.48, corre()) +
      pico(0.64, 0.5, 0.42, 0.46, corre()) +
      pico(-0.3, 0.92, 0.4, 0.34, corre()) +
      pico(0.34, 0.92, 0.42, 0.36, corre()) +
      usar('pino', -0.52, 0.62, 0.2) +
      usar('pino', 0.55, 0.64, 0.2) +
      usar('pino', 0.7, 0.5, 0.2) +
      usar('pino', -0.72, 0.46, 0.2)
    )
  },
  campo() {
    const surcos = veces(19, (i) => {
      const f = i - 9
      const d = `M${n(f * 0.07)} -1.02Q${n(f * 0.115 + 0.07)} -.2 ${n(f * 0.2)} 1.02`
      const espigas = ([[-0.022, '#ffe48e', 0.05], [0.03, '#b8781a', 0.032]] as const).map(
        ([x, color, ancho]) =>
          `<path d="${d}" transform="translate(${x} 0)" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round" stroke-dasharray=".035 .07" stroke-dashoffset="${(i % 2) * 0.06}"/>`,
      )
      return linea(d, i % 2 ? '#eab53a' : '#e0a42c', 0.115) + espigas.join('')
    })
    return (
      surcos +
      linea('M-1 .02Q-.3-.2 .25-.08T1-.2', '#8a5714', 0.12) +
      linea('M-1 0Q-.3-.22 .25-.1T1-.22', '#dcae66', 0.09) +
      usar('gavilla', -0.45, -0.26, 0.5) +
      usar('gavilla', 0.45, -0.3, 0.5) +
      usar('gavilla', 0, -0.42, 0.6)
    )
  },
  pastura(azar) {
    const cresta = 'M-1-.12Q-.55-.5-.05-.24T1-.3'
    const lomada = 'M-1 .36Q-.4.05.15.28T1 .2'
    return (
      pasto(azar, 16, -0.85, '#8fbf4a') +
      relleno(`${cresta}V1H-1z`, 'url(#prado-medio)') +
      linea(cresta, '#e2f29a', 0.03) +
      usar('copa', -0.66, -0.34, 0.26) +
      usar('copa', -0.5, -0.42, 0.22) +
      usar('oveja', 0.2, -0.42, 0.44) +
      relleno(`${lomada}V1H-1z`, 'url(#prado-cerca)') +
      linea(lomada, '#cbe67c', 0.03) +
      pasto(azar, 30, 0, '#3f7a28') +
      pasto(azar, 14, 0, '#dcf08e') +
      veces(12, (i) => `<circle cx="${n(azar(-0.8, 0.8))}" cy="${n(azar(-0.1, 0.9))}" r=".024" fill="${['#fff', '#ffe15a', '#f6a5b8'][i % 3]}"/>`) +
      usar('oveja', -0.47, -0.02, 0.44) +
      usar('oveja', 0.6, 0.12, 0.36)
    )
  },
  colina: (azar) =>
    loma(-0.48, -0.3, 0.44, 0.36) +
    loma(0.5, -0.26, 0.46, 0.42) +
    usar('ladrillos', 0, -0.5, 0.66) +
    loma(0, 0.06, 0.5, 0.36) +
    loma(-0.62, 0.3, 0.44, 0.42) +
    loma(0.62, 0.32, 0.44, 0.42) +
    loma(-0.3, 0.78, 0.5, 0.36) +
    loma(0.42, 0.82, 0.48, 0.36) +
    pasto(azar, 9, 0.3, '#6f8f35', 0.03),
  desierto: () =>
    relleno('M-1-.2Q-.6-.55-.1-.3 .3-.1 1-.42V1H-1z', 'url(#duna)') +
    relleno('M-.35-.38Q0-.3.1-.2.45-.05 1-.42V-.1Q.5.12.1 0-.2-.12-.35-.38z', '#b9803a', 'opacity=".35"') +
    relleno('M-1 .28Q-.5-.08.0.14.5.36 1 .06V1H-1z', 'url(#duna)') +
    relleno('M-.3.05Q.1.12.25.25.6.4 1 .06V.4Q.6.62.2.5-.1.35-.3.05z', '#b9803a', 'opacity=".35"') +
    relleno('M-1 .72Q-.4.42.2.62T1 .55V1H-1z', 'url(#duna)') +
    linea('M-.7.5q.15-.07.3 0M.3.72q.15-.07.3 0M-.4.8q.15-.07.3 0M-.75-.02q.12-.06.24 0', '#c08f48', 0.022) +
    '<ellipse cx="-.02" cy="-.04" rx=".24" ry=".05" fill="#7a4d18" opacity=".45"/>' +
    grupo(
      -0.1,
      -0.32,
      0.72,
      linea('M0 .36V-.42', '#3f7d3c', 0.2) +
        linea('M0 .1H-.28V-.12M0-.02H.27V-.24', '#3f7d3c', 0.14) +
        linea('M-.05.32V-.42M-.31.06V-.12M.23-.06V-.24', '#8cc46a', 0.045) +
        '<circle cy="-.53" r=".06" fill="#e8588a"/>',
    ) +
    grupo(0.5, -0.04, 0.5, relleno('M-.34.2-.24-.1 0-.22.2-.12.32.2z', '#a08a6c') + relleno('M0-.22.2-.12.32.2H.06z', '#6d5a45')),
}

const SUELO: Record<Terreno, readonly [string, string]> = {
  bosque: ['#5e9140', '#234d25'],
  colina: ['#eeb07c', '#b9592f'],
  pastura: ['#c4e272', '#7cb443'],
  campo: ['#a8701c', '#a8701c'],
  montaña: ['#c9c3b2', '#77736c'],
  desierto: ['#fbe9b6', '#e0b468'],
}

const DEFINICIONES =
  Object.entries(SUELO).map(([t, [a, b]]) => degradado(`suelo-${t}`, a, b)).join('') +
  degradado('prado-medio', '#b3d95f', '#5f9c38') +
  degradado('prado-cerca', '#93c74c', '#477f2b') +
  degradado('roca', '#cfc8b8', '#8d8a86') +
  degradado('roca-sombra', '#6f737c', '#454a54') +
  degradado('arcilla', '#f0a06a', '#b4502a', CRUZADO) +
  degradado('duna', '#ffedb9', '#d9a557', CRUZADO) +
  `<linearGradient id="luz" ${CRUZADO}><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a0d00" stop-opacity=".28"/></linearGradient>` +
  `<clipPath id="recorte"><polygon points="${HEX}"/></clipPath>` +
  `<g id="pino">${pino(['#6fae55', '#35763a', '#1d4f2b'])}</g><g id="pino-claro">${pino(['#86b955', '#437f35', '#255627'])}</g>` +
  `<g id="copa">${copa(['#a5cb5c', '#5d9a3c', '#33692b'])}</g><g id="oveja">${OVEJA}</g><g id="gavilla">${GAVILLA}</g><g id="ladrillos">${LADRILLOS}</g>`

/** Luz arriba a la izquierda y sombra abajo a la derecha, para que cada terreno parezca una pieza con espesor. */
const RELIEVE =
  `<polygon points="${HEX}" fill="url(#luz)"/>` +
  linea('M-.84.47V-.485L0-.97.84-.485', '#fff', 0.045, 'opacity=".45"') +
  linea('M.84-.485V.485L0 .97-.84.485', '#2a1405', 0.055, 'opacity=".42"')

/** Marco de madera, mar cada vez más claro, espuma y playa: ancho desde la costa. */
const ORILLAS = [['#3b2110', MARCO], ['#b98148', MARCO - 0.03], ['#2f7fa6', MARCO - 0.11], ['#5db4dc', MARCO - 0.15], ['#74c4e6', 0.9], ['#90d5ee', 0.62], ['#b6e6f4', 0.36], ['#ffffff', 0.2], ['#f3dfad', 0.15]] as const

function olas(geo: Geometria): string {
  const azar = sorteo(5)
  const { x, y, w, h } = geo.total
  let todas = ''
  for (let f = y; f < y + h; f += 0.27) {
    for (let c = x; c < x + w; c += 0.42) {
      const en = { x: c + azar(-0.12, 0.12), y: f + azar(-0.08, 0.08) }
      const costa = Math.min(...geo.centros.map((p) => Math.hypot(p.x - en.x, p.y - en.y)))
      if (costa < 1.3 || costa > 1.8 || geo.puertos.some((p) => Math.hypot(p.x - en.x, p.y - en.y) < 0.6)) continue
      todas +=
        linea(`M${n(en.x - 0.13)} ${n(en.y)}q.065-.07.13 0t.13 0`, '#fff', 0.03, 'opacity=".8"') +
        linea(`M${n(en.x - 0.1)} ${n(en.y + 0.05)}q.065-.06.13 0`, '#2f86b4', 0.025, 'opacity=".6"')
    }
  }
  return todas
}

const cache = new WeakMap<Tablero, string>()

/** Todo el fondo, en unidades del tablero. */
export function paisaje(tablero: Tablero, geo: Geometria): string {
  const hecho = cache.get(tablero)
  if (hecho) return hecho
  const { aristas } = topologia(tablero.hexes)
  const isla = (color: string, ancho: number) =>
    `<g fill="${color}" stroke="${color}" stroke-width="${n(ancho * 2)}">` +
    geo.centros.map((c) => `<polygon points="${HEX}" transform="translate(${n(c.x)} ${n(c.y)})"/>`).join('') +
    '</g>'
  const muelles = tablero.puertos.flatMap(({ arista }, i) => {
    const p = geo.puertos[i]!
    return aristas[arista]!.vertices.map((v) => {
      const { x, y } = geo.vertices[v]!
      const largo = n(Math.hypot(x - p.x, y - p.y))
      const giro = n((Math.atan2(y - p.y, x - p.x) * 180) / Math.PI)
      return (
        `<g transform="translate(${n(p.x)} ${n(p.y)}) rotate(${giro})"><path d="M.2 .03H${largo}" stroke="#1f4a62" stroke-width=".17" opacity=".4"/>` +
        `<path d="M.2 0H${largo}" stroke="#6b4320" stroke-width=".15"/><path d="M.22 0H${largo}" stroke="#cf9a5e" stroke-width=".125" stroke-dasharray=".055 .02"/></g>`
      )
    })
  })
  const terrenos = tablero.hexes.map(({ terreno }, i) => {
    const { x, y } = geo.centros[i]!
    return (
      `<g transform="translate(${n(x)} ${n(y)}) scale(.97)"><g clip-path="url(#recorte)"><polygon points="${HEX}" fill="url(#suelo-${terreno})"/>` +
      `${PINTAR[terreno](sorteo(i + 3))}${RELIEVE}</g></g>`
    )
  })
  const todo =
    `<defs>${DEFINICIONES}</defs><g stroke-linejoin="round"><g transform="translate(.05 .14)" opacity=".3">${isla('#000', MARCO)}</g>` +
    `${ORILLAS.map(([color, ancho]) => isla(color, ancho)).join('')}</g>${olas(geo)}${muelles.join('')}${terrenos.join('')}`
  cache.set(tablero, todo)
  return todo
}
