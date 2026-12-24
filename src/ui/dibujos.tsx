// Arte propio. Los recursos, las piezas y los símbolos se usan igual en el tablero, en los paneles y en el manual.
import type { Color, Pieza, Recurso, TipoPuerto } from '../engine/index.ts'
import { barco, LADRON, RECURSO, TINTA } from './arte.ts'
import { combinaciones } from './cuentas.ts'

export { TINTA }

/** Lo que viene de `arte.ts`. Son constantes de la app: nunca texto de otra persona. */
const Dibujo = ({ de }: { de: string }) => <g dangerouslySetInnerHTML={{ __html: de }} />

/** `sobre`: color del símbolo que va encima. Cada color tiene su forma para no depender del color. */
export const JUGADOR: Record<Color, { fondo: string; sobre: string; forma: string }> = {
  rojo: { fondo: '#cf2f2b', sobre: '#fff', forma: 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0z' },
  naranja: { fondo: '#f08a1d', sobre: '#22160e', forma: 'M0-1.05 1.05.85H-1.05z' },
  blanco: { fondo: '#fbf6ea', sobre: '#22160e', forma: 'M-.85-.85H.85V.85H-.85z' },
  azul: { fondo: '#2a62c8', sobre: '#fff', forma: 'M0-1.15 1 0 0 1.15-1 0z' },
  verde: { fondo: '#1c8a4c', sobre: '#fff', forma: 'M-.35-1H.35V-.35H1V.35H.35V1H-.35V.35H-1V-.35H-.35z' },
  violeta: {
    fondo: '#8040b8',
    sobre: '#fff',
    forma: 'M0-1.1.32-.38 1.05-.34.5.15.68.9 0 .5-.68.9-.5.15-1.05-.34-.32-.38z',
  },
}

/** Íconos de un trazo, en una caja de 24 × 24. */
const ICONO = {
  mano: 'M5 6l7-2 3 13-7 2zM14 5l5 2-3 11',
  desarrollo: 'M6 3h12v18H6zM12 7.5l1.4 3 3.1.3-2.4 2.1.8 3.1-2.9-1.7L9.1 16l.8-3.1-2.4-2.1 3.1-.3z',
  caballero: 'M6 21V10a6 6 0 0 1 12 0v11h-4v-7h2v-3H8v3h2v7zM12 4V2',
  ruta: 'M4 20l5-6-2-5 7 2 6-8',
  construir: 'M4 20l9-9M10 5l6-2 5 5-3 3-2-2-3 2-3-3z',
  comerciar: 'M4 8h14l-4-4M20 16H6l4 4',
  cerrar: 'M5 5l14 14M19 5L5 19',
  anterior: 'M15 5l-7 7 7 7',
  siguiente: 'M9 5l7 7-7 7',
  registro: 'M5 5h14M5 10h14M5 15h14M5 20h9',
  reaccion: 'M4 5h16v11h-8l-5 4v-4H4zM9 9.5v.5M15 9.5v.5M9.5 12.5q2.5 1.5 5 0',
  ayuda: 'M8.5 9a3.5 3.5 0 1 1 5 3.2q-1.5.8-1.5 2.3M12 18.5v.2',
  sonido: 'M4 9h4l5-4v14l-5-4H4zM16 9q2 3 0 6M19 6q4 6 0 12',
  ajustes:
    'M10.3 3h3.4l.5 2.6 1.9 1.1 2.5-.9 1.7 3-2 1.7v2.2l2 1.7-1.7 3-2.5-.9-1.9 1.1-.5 2.6h-3.4l-.5-2.6-1.9-1.1-2.5.9-1.7-3 2-1.7v-2.2l-2-1.7 1.7-3 2.5.9 1.9-1.1zM9.2 11.6a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0',
  manual: 'M12 6.5Q8 3.5 3 4.5v14q5-1 9 2 4-3 9-2v-14q-5-1-9 2zM12 6.5v14',
  vibracion: 'M8 4h8v16H8zM4.5 8v8M19.5 8v8M1.5 10v4M22.5 10v4',
  quieto: 'M8 4h8v16H8zM3 3l18 18',
  salir: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
  silencio: 'M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6',
} as const

export function Icono({ de, size = 24 }: { de: keyof typeof ICONO; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONO[de]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function IconoRecurso({ de, size = 24 }: { de: Recurso; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-.66 -.64 1.32 1.32" aria-hidden="true">
      <Dibujo de={RECURSO[de]} />
    </svg>
  )
}

export function Insignia({ color, size = 24 }: { color: Color; size?: number }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" role="img" aria-label={color}>
      <rect x="-11" y="-9.5" width="22" height="21" rx="6" fill={TINTA} />
      <rect x="-11" y="-11" width="22" height="20.5" rx="6" fill={fondo} stroke={TINTA} strokeWidth="1.5" />
      <path d="M-6.5-8.8H6.5" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".5" />
      <path d={forma} fill={sobre} transform="translate(0 -.4) scale(5.3)" />
    </svg>
  )
}

/** Caras de cada pieza: el frente, los techos (con luz) y los costados (en sombra). */
const CASA = {
  poblado: {
    frente: 'M-.29.25V-.03L-.09-.27.11-.03V.25z',
    techo: 'M-.09-.27.09-.36.3-.12.11-.03z',
    costado: 'M.11-.03.3-.12V.15L.11.25z',
    todo: 'M-.29.25V-.03L-.09-.27.09-.36.3-.12V.15L.11.25z',
    simbolo: 'translate(-.09 .09) scale(.11)',
    piso: { cy: 0.25, rx: 0.36 },
  },
  ciudad: {
    frente: 'M-.41.31V-.13L-.22-.38-.03-.13V-.04H.24V.31z',
    techo: 'M-.22-.38-.06-.47.14-.22-.03-.13zM-.03-.04.14-.13H.41L.24-.04z',
    costado: 'M-.03-.13.14-.22V-.13L-.03-.04zM.24-.04.41-.13V.21L.24.31z',
    todo: 'M-.41.31V-.13L-.22-.38-.06-.47.14-.22V-.13H.41V.21L.24.31z',
    simbolo: 'translate(-.2 .1) scale(.135)',
    piso: { cy: 0.31, rx: 0.47 },
  },
}

/** Poblado o ciudad centrados en el origen, en unidades del tablero. */
export function Edificio({ tipo, color }: { tipo: 'poblado' | 'ciudad'; color: Color }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  const { frente, techo, costado, todo, simbolo, piso } = CASA[tipo]
  return (
    <>
      <ellipse cx=".08" ry=".1" {...piso} fill="#1e0f04" opacity=".5" />
      <path d={todo} fill="#fffaf0" stroke="#fffaf0" strokeWidth=".13" strokeLinejoin="round" />
      <path d={frente + techo + costado} fill={fondo} stroke={TINTA} strokeWidth=".035" strokeLinejoin="round" />
      <path d={techo} fill="#fff" opacity=".38" />
      <path d={costado} fill="#1a0a00" opacity=".38" />
      <path d={forma} fill={sobre} transform={simbolo} />
    </>
  )
}

/** Un listón centrado en el origen y girado `angulo` grados, en unidades del tablero. El espesor siempre queda abajo. */
export function Camino({ color, angulo = 0 }: { color: Color; angulo?: number }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  const liston = (baja: number, alto: number, resto: React.SVGProps<SVGRectElement>) => (
    <rect x="-.33" y={-alto / 2} width=".66" height={alto} rx=".05" transform={`translate(0 ${baja}) rotate(${angulo})`} {...resto} />
  )
  return (
    <>
      {liston(0.1, 0.2, { fill: '#1e0f04', opacity: 0.45 })}
      {liston(0.02, 0.24, { fill: '#fffaf0', stroke: '#fffaf0', strokeWidth: 0.07 })}
      {liston(0.045, 0.17, { fill: fondo, stroke: TINTA, strokeWidth: 0.035 })}
      {liston(0.045, 0.17, { fill: '#1a0a00', opacity: 0.4 })}
      {liston(-0.02, 0.17, { fill: fondo, stroke: TINTA, strokeWidth: 0.035 })}
      <path d="M-.28-.05H.28" stroke="#fff" strokeWidth=".025" opacity=".55" transform={`translate(0 -.02) rotate(${angulo})`} />
      <path d={forma} fill={sobre} transform="translate(0 -.02) scale(.064)" />
    </>
  )
}

export const Ladron = () => <Dibujo de={LADRON} />

/** El barco de un puerto, centrado en el origen. */
export const Barco = ({ tipo }: { tipo: TipoPuerto }) => <Dibujo de={barco(tipo)} />

/** Ficha de madera clara. El 6 y el 8 llevan un aro rojo grueso, además del número en rojo. */
export function Ficha({ n }: { n: number }) {
  const fuerte = n === 6 || n === 8
  const color = fuerte ? '#b3190f' : TINTA
  const c = combinaciones(n)
  return (
    <>
      <ellipse cx=".035" cy=".08" rx=".39" ry=".38" fill="#1e0f04" opacity=".45" />
      <circle r=".39" fill="#a98348" />
      <circle cy="-.018" r=".375" fill="#fbefcf" />
      <circle cx="-.05" cy="-.07" r=".28" fill="#fffae8" />
      <circle cy="-.018" r={fuerte ? 0.335 : 0.34} fill="none" stroke={fuerte ? '#cf1f14' : '#c2a064'} strokeWidth={fuerte ? 0.08 : 0.016} />
      <text y=".08" textAnchor="middle" fontSize=".42" fontWeight="700" letterSpacing="-.03" fill={color}>
        {n}
      </text>
      {Array.from({ length: c }, (_, i) => (
        <circle key={i} cx={(i - (c - 1) / 2) * 0.08} cy=".185" r=".03" fill={color} />
      ))}
    </>
  )
}

export function IconoPieza({ de, color, size = 40 }: { de: Pieza; color: Color; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-.52 -.55 1.04 1.04" aria-hidden="true">
      {de === 'camino' ? <Camino color={color} angulo={-30} /> : <Edificio tipo={de} color={color} />}
    </svg>
  )
}

const PUNTOS_DADO = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]] as const

export function Dado({ n, size = 44 }: { n: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="2" y="4" width="36" height="35" rx="8" fill="#a98348" stroke={TINTA} strokeWidth="1.5" />
      <rect x="2" y="1.5" width="36" height="34" rx="8" fill="#fbf1d8" stroke={TINTA} strokeWidth="1.5" />
      <path d="M9 4.5H31" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      {(PUNTOS_DADO[n] ?? []).map((i) => (
        <circle key={i} cx={11 + (i % 3) * 9} cy={9.7 + Math.floor(i / 3) * 9} r="3.3" fill={TINTA} />
      ))}
    </svg>
  )
}

/** Una cara de los dados que deja el cubilete. Los puntos, en los mismos lugares que en `Dado`. */
export function CaraDado({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x=".75" y=".75" width="38.5" height="38.5" rx="7" fill="#fbf1d8" stroke={TINTA} strokeWidth="1.5" />
      {(PUNTOS_DADO[n] ?? []).map((i) => (
        <circle key={i} cx={10 + (i % 3) * 10} cy={10 + Math.floor(i / 3) * 10} r="3.6" fill={TINTA} />
      ))}
    </svg>
  )
}

const CUERO = { claro: '#a8622f', medio: '#8a4a21', oscuro: '#54290f', hilo: '#ecc98a' }
const Costura = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke={CUERO.hilo} strokeWidth="1.8" strokeDasharray="5 4" strokeLinecap="round" />
)

/** El cubilete parado, visto un poco desde arriba. Los dados asoman por la boca, detrás del borde de adelante. */
export function CubileteBocaArriba({ className, claseDado }: { className?: string | undefined; claseDado?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="60" cy="20" rx="54" ry="14" fill={CUERO.claro} stroke={TINTA} strokeWidth="2" />
      <ellipse cx="60" cy="20" rx="47" ry="10" fill="#241005" />
      {[[30, 2], [57, 5]].map(([x, n]) => (
        <g key={n} transform={`translate(${x} -4)`}>
          <g className={claseDado}>
            <g transform="scale(.27)"><CaraDado n={n!} /></g>
          </g>
        </g>
      ))}
      <path d="M6 20A54 14 0 0 0 114 20L100 100A40 10 0 0 1 20 100z" fill={CUERO.medio} stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 30 34 107 48 109 40 33z" fill={CUERO.claro} opacity=".8" />
      <path d="M114 20 100 100A40 10 0 0 1 78 109L88 32Q108 28 114 20z" fill={CUERO.oscuro} opacity=".65" />
      <Costura d="M9 30Q22 43 60 43T111 30" />
      <Costura d="M20 91Q32 100 60 100T100 91" />
    </svg>
  )
}

/** El mismo cubilete apoyado boca abajo: arriba queda el fondo. */
export function CubileteBocaAbajo({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <path d="M20 20 6 100A54 14 0 0 0 114 100L100 20z" fill={CUERO.medio} stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
      <path d="M34 27 22 110 40 113 48 29z" fill={CUERO.claro} opacity=".8" />
      <path d="M100 20 114 100Q108 109 88 112L78 29Q96 27 100 20z" fill={CUERO.oscuro} opacity=".65" />
      <ellipse cx="60" cy="20" rx="40" ry="10" fill={CUERO.claro} stroke={TINTA} strokeWidth="2" />
      <ellipse cx="60" cy="20" rx="32" ry="6.5" fill="none" stroke={CUERO.hilo} strokeWidth="1.8" strokeDasharray="5 4" strokeLinecap="round" />
      <Costura d="M9 91Q22 104 60 104T111 91" />
      <Costura d="M19 32Q32 40 60 40T101 32" />
    </svg>
  )
}
