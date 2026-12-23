// Lo que no cambia en toda la partida: mar, terrenos, fichas y puertos.
import { memo } from 'react'
import type { ReactNode } from 'react'
import { topologia } from '../../engine/index.ts'
import type { Tablero, Terreno } from '../../engine/index.ts'
import { combinaciones } from '../cuentas.ts'
import { RECURSO, TINTA } from '../dibujos.tsx'
import { ESQUINAS, MARCO } from './geometria.ts'
import type { Geometria } from './geometria.ts'

const HEX = ESQUINAS.map(({ x, y }) => `${x} ${y}`).join(' ')

const COLOR: Record<Terreno, string> = {
  bosque: '#2f7041',
  colina: '#cf7547',
  pastura: '#a3cf5d',
  campo: '#ecbd42',
  montaña: '#98a2b1',
  desierto: '#e2cd9b',
}

/** Textura de cada terreno: dos tonos parecidos, que no compiten con las piezas. */
const TEXTURA: Record<Terreno, ReactNode> = {
  bosque: <path d="M.02.2.1.02.18.2zM.14.34.22.16.3.34z" fill="#26603a" />,
  colina: <path d="M0 .01H.32M0 .17H.32M.08.01V.17M.24.17V.32" stroke="#b9623a" strokeWidth=".025" fill="none" />,
  pastura: <path d="M.05.12v-.07M.09.12.12.05M.2.28v-.07M.24.28.27.21" stroke="#7fae3d" strokeWidth=".025" fill="none" />,
  campo: <path d="M-.08.08.08-.08M0 .32.32 0M.24.4.4.24" stroke="#d6a12b" strokeWidth=".045" fill="none" />,
  montaña: <path d="M0 .16.08.05.16.16.24.05.32.16M0 .32.08.21.16.32.24.21.32.32" stroke="#828d9e" strokeWidth=".025" fill="none" />,
  desierto: <path d="M.06.08h.01M.22.2h.01M.1.27h.01M.27.05h.01" stroke="#c4aa6c" strokeWidth=".035" strokeLinecap="round" />,
}

const pino = (
  <g stroke={TINTA} strokeWidth="1" strokeLinejoin="round">
    <path d="M-1.5 6h3v5h-3z" fill="#7a4a22" />
    <path d="M0-3 8 7H-8z" fill="#1d5231" />
    <path d="M0-11 6 0H-6z" fill="#2b7a47" />
  </g>
)
const pico = (
  <g stroke={TINTA} strokeWidth="1" strokeLinejoin="round">
    <path d="M-11 9 0-11 11 9z" fill="#667286" />
    <path d="M0-11-4.5-3-1.5-4.5 0-2 2-4.5 4.5-3z" fill="#fff" />
  </g>
)
const cactus = (
  <path d="M0 10V-8M0 3H-6V-3M0 0H6V-6" stroke="#4e7d43" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
)
const MOTIVO: Record<Terreno, ReactNode> = {
  bosque: pino,
  colina: RECURSO.ladrillo,
  pastura: RECURSO.lana,
  campo: RECURSO.trigo,
  montaña: pico,
  desierto: cactus,
}

function Ficha({ n }: { n: number }) {
  const fuerte = n === 6 || n === 8
  const color = fuerte ? '#b3190f' : TINTA
  const c = combinaciones(n)
  return (
    <g transform="translate(0 .3)">
      <circle r=".37" fill="#fbf3dc" stroke={color} strokeWidth={fuerte ? 0.06 : 0.03} />
      <text y=".08" textAnchor="middle" fontSize=".42" fontWeight={fuerte ? 900 : 700} fill={color}>
        {n}
      </text>
      {Array.from({ length: c }, (_, i) => (
        <circle key={i} cx={(i - (c - 1) / 2) * 0.085} cy=".2" r=".032" fill={color} />
      ))}
    </g>
  )
}

export const Isla = memo(function Isla({ tablero, geo }: { tablero: Tablero; geo: Geometria }) {
  const enCadaHex = (props: React.SVGProps<SVGPolygonElement>) =>
    geo.centros.map(({ x, y }, i) => <polygon key={i} points={HEX} transform={`translate(${x} ${y})`} {...props} />)
  const { aristas } = topologia(tablero.hexes)

  return (
    <>
      <defs>
        {(Object.keys(TEXTURA) as Terreno[]).map((t) => (
          <pattern key={t} id={`textura-${t}`} width=".32" height=".32" patternUnits="userSpaceOnUse">
            <rect width=".32" height=".32" fill={COLOR[t]} />
            {TEXTURA[t]}
          </pattern>
        ))}
      </defs>
      {/* Con un borde bien grueso, los mismos hexágonos forman la sombra, el marco, el mar y la playa. */}
      <g strokeLinejoin="round">
        <g transform="translate(.07 .14)" opacity=".4">
          {enCadaHex({ fill: '#000', stroke: '#000', strokeWidth: MARCO * 2 - 0.14 })}
        </g>
        {enCadaHex({ fill: '#0f3c55', stroke: '#0f3c55', strokeWidth: MARCO * 2 - 0.14 })}
        {enCadaHex({ fill: '#2b86a3', stroke: '#2b86a3', strokeWidth: MARCO * 2 - 0.34 })}
        {enCadaHex({ fill: '#56abc0', stroke: '#56abc0', strokeWidth: 0.5 })}
        {enCadaHex({ fill: '#f0dfb0', stroke: '#f0dfb0', strokeWidth: 0.22 })}
      </g>
      {tablero.puertos.map(({ arista, tipo }, i) => {
        const p = geo.puertos[i]!
        return (
          <g key={arista}>
            {aristas[arista]!.vertices.map((v) => {
              const { x, y } = geo.vertices[v]!
              return (
                <g key={v} strokeLinecap="round">
                  <path d={`M${p.x} ${p.y}L${x} ${y}`} stroke={TINTA} strokeWidth=".15" />
                  <path d={`M${p.x} ${p.y}L${x} ${y}`} stroke="#c08a4e" strokeWidth=".09" />
                </g>
              )
            })}
            <g transform={`translate(${p.x} ${p.y})`}>
              <circle r=".34" fill="#fbf3dc" stroke={TINTA} strokeWidth=".04" />
              {tipo === '3:1' ? (
                <text y=".1" textAnchor="middle" fontSize=".29" fontWeight="800" fill={TINTA}>
                  3:1
                </text>
              ) : (
                <>
                  <g transform="translate(0 -.1) scale(.0165)">{RECURSO[tipo]}</g>
                  <text y=".27" textAnchor="middle" fontSize=".21" fontWeight="800" fill={TINTA}>
                    2:1
                  </text>
                </>
              )}
            </g>
          </g>
        )
      })}
      {tablero.hexes.map(({ terreno, ficha }, i) => {
        const { x, y } = geo.centros[i]!
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <polygon points={HEX} transform="scale(.965)" fill={`url(#textura-${terreno})`} />
            <g transform="translate(-.47 -.2) scale(.019)">{MOTIVO[terreno]}</g>
            <g transform="translate(.47 -.2) scale(.019)">{MOTIVO[terreno]}</g>
            <g transform="translate(0 -.48) scale(.025)">{MOTIVO[terreno]}</g>
            {ficha !== null && <Ficha n={ficha} />}
          </g>
        )
      })}
    </>
  )
})
