// Arte propio, en SVG plano. Los recursos y símbolos se usan igual en el tablero y en los paneles.
import type { ReactNode } from 'react'
import type { Color, Pieza, Recurso } from '../engine/index.ts'

export const TINTA = '#22160e'

/** `sobre`: color del símbolo que va encima. Cada color tiene su forma para no depender del color. */
export const JUGADOR: Record<Color, { fondo: string; sobre: string; forma: string }> = {
  rojo: { fondo: '#cf2e2e', sobre: '#fff', forma: 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0z' },
  naranja: { fondo: '#f58a1f', sobre: TINTA, forma: 'M0-1.05 1.05.85H-1.05z' },
  blanco: { fondo: '#f7f4ec', sobre: TINTA, forma: 'M-.85-.85H.85V.85H-.85z' },
  azul: { fondo: '#2560c9', sobre: '#fff', forma: 'M0-1.15 1 0 0 1.15-1 0z' },
  verde: { fondo: '#17804a', sobre: '#fff', forma: 'M-.35-1H.35V-.35H1V.35H.35V1H-.35V.35H-1V-.35H-.35z' },
  violeta: {
    fondo: '#7b3bb5',
    sobre: '#fff',
    forma: 'M0-1.1.32-.38 1.05-.34.5.15.68.9 0 .5-.68.9-.5.15-1.05-.34-.32-.38z',
  },
}

/** Dibujos en una caja de 24 × 24 centrada en el origen. */
export const RECURSO: Record<Recurso, ReactNode> = {
  madera: (
    <g stroke={TINTA} strokeWidth="1">
      <rect x="-6" y="-8" width="16" height="7" rx="3.5" fill="#8a5a2b" />
      <circle cx="-6" cy="-4.5" r="3.5" fill="#e3b778" />
      <rect x="-8" y="0" width="17" height="7.5" rx="3.7" fill="#a06a35" />
      <circle cx="-7" cy="3.7" r="3.8" fill="#e3b778" />
      <circle cx="-7" cy="3.7" r="1.4" fill="none" />
    </g>
  ),
  ladrillo: (
    <g stroke={TINTA} strokeWidth="1" fill="#c4532d">
      <rect x="-10" y="1" width="9.5" height="6.5" rx="1" />
      <rect x=".5" y="1" width="9.5" height="6.5" rx="1" fill="#a9421f" />
      <rect x="-5" y="-6.5" width="10" height="6.5" rx="1" fill="#dc6a41" />
    </g>
  ),
  lana: (
    <g stroke={TINTA} strokeWidth="1">
      <path d="M-4 4v5M3.5 4v5" strokeWidth="2" />
      <path
        d="M-7 5a3.6 3.6 0 0 1-2-6.5a3.8 3.8 0 0 1 4-4.5a4.3 4.3 0 0 1 7.5 0a3.8 3.8 0 0 1 3.5 5a3.4 3.4 0 0 1-2 6z"
        fill="#fbf8ef"
      />
      <ellipse cx="7.5" cy="-2.5" rx="3" ry="3.9" fill="#3d342e" />
    </g>
  ),
  trigo: (
    <g stroke={TINTA} strokeWidth=".9" fill="#ffd75e">
      <path d="M0 10.5V-5" strokeWidth="1.6" />
      <ellipse cx="0" cy="-7.5" rx="2.3" ry="3.5" />
      <ellipse cx="-3.7" cy="-3.3" rx="2" ry="3.5" transform="rotate(-32-3.7-3.3)" />
      <ellipse cx="3.7" cy="-3.3" rx="2" ry="3.5" transform="rotate(32 3.7-3.3)" />
      <ellipse cx="-3.7" cy="2" rx="2" ry="3.5" transform="rotate(-32-3.7 2)" />
      <ellipse cx="3.7" cy="2" rx="2" ry="3.5" transform="rotate(32 3.7 2)" />
    </g>
  ),
  mineral: (
    <g stroke={TINTA} strokeWidth="1" strokeLinejoin="round">
      <path d="M-10 6-6.5-4 0-8.5 7-5 10 6z" fill="#7b8798" />
      <path d="M-6.5-4 0-8.5 1.5-1.5-3 1z" fill="#c3ccd8" />
      <path d="M1.5-1.5 7-5 10 6H2z" fill="#58647a" />
    </g>
  ),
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
  registro: 'M5 5h14M5 10h14M5 15h14M5 20h9',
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
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      {RECURSO[de]}
    </svg>
  )
}

export function Insignia({ color, size = 24 }: { color: Color; size?: number }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" role="img" aria-label={color}>
      <rect x="-11" y="-11" width="22" height="22" rx="6" fill={fondo} stroke={TINTA} strokeWidth="1.5" />
      <path d={forma} fill={sobre} transform="scale(5.5)" />
    </svg>
  )
}

const CASA = {
  poblado: { d: 'M-.26.24V-.06L0-.32.26-.06V.24z', y: 0.05, k: 0.12 },
  ciudad: { d: 'M-.38.3V-.18L-.17-.42.04-.18V-.06H.38V.3z', y: 0.1, k: 0.14 },
}

/** Poblado o ciudad centrados en el origen, en unidades del tablero. `null` es el color ausente (D5). */
export function Edificio({ tipo, color }: { tipo: 'poblado' | 'ciudad'; color: Color }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  const { d, y, k } = CASA[tipo]
  return (
    <>
      <path d={d} fill="#fff" stroke="#fff" strokeWidth=".17" strokeLinejoin="round" />
      <path d={d} fill={fondo} stroke={TINTA} strokeWidth=".07" strokeLinejoin="round" />
      <path d={forma} fill={sobre} transform={`translate(0 ${y}) scale(${k})`} />
    </>
  )
}

/** Camino acostado y centrado en el origen, en unidades del tablero. */
export function Camino({ color, giro = 0 }: { color: Color; giro?: number }) {
  const { fondo, sobre, forma } = JUGADOR[color]
  return (
    <>
      <rect x="-.36" y="-.13" width=".72" height=".26" rx=".07" fill="#fff" />
      <rect x="-.33" y="-.1" width=".66" height=".2" rx=".05" fill={fondo} stroke={TINTA} strokeWidth=".05" />
      <path d={forma} fill={sobre} transform={`rotate(${giro}) scale(.065)`} />
    </>
  )
}

export function IconoPieza({ de, color, size = 40 }: { de: Pieza; color: Color; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-.5 -.5 1 1" aria-hidden="true">
      {de === 'camino' ? <Camino color={color} /> : <Edificio tipo={de} color={color} />}
    </svg>
  )
}

const PUNTOS_DADO = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]] as const

export function Dado({ n, size = 44 }: { n: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="2" y="4" width="36" height="35" rx="8" fill={TINTA} opacity=".45" />
      <rect x="2" y="2" width="36" height="35" rx="8" fill="#fbf3dc" stroke={TINTA} strokeWidth="1.5" />
      {(PUNTOS_DADO[n] ?? []).map((i) => (
        <circle key={i} cx={11 + (i % 3) * 9} cy={10.5 + Math.floor(i / 3) * 9} r="3.3" fill={TINTA} />
      ))}
    </svg>
  )
}
