// Dibujos propios como texto SVG. Van así y no en JSX porque el paisaje tiene miles de trazos calculados y porque el
// mismo dibujo se usa en el tablero, en las cartas y en los botones.
import type { Recurso, TipoPuerto } from '../engine/index.ts'

export const TINTA = '#3a2412'

export const relleno = (d: string, color: string, resto = '') => `<path d="${d}" fill="${color}" ${resto}/>`
export const linea = (d: string, color: string, ancho: number, resto = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round" ${resto}/>`
export const grupo = (x: number, y: number, escala: number, dentro: string) => `<g transform="translate(${x} ${y}) scale(${escala})">${dentro}</g>`
const circulos = (color: string, lista: readonly (readonly [number, number, number])[]) =>
  lista.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('')
const sombra = (x: number, y: number, rx: number, ry: number, color: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" opacity=".45"/>`

// --- Lo que hay en los terrenos y también es un recurso. Caja de ±0,6 ---

const ovejaSola =
  linea('M-.24.2V.48M-.08.24V.5M.14.24V.5M.28.2V.48', '#4b382c', 0.085) +
  circulos('#cfc3a8', [[-0.34, 0.05, 0.2], [0.3, 0.05, 0.2], [-0.12, 0.14, 0.23], [0.12, 0.14, 0.22]]) +
  circulos('#f6efdf', [[-0.32, -0.03, 0.19], [-0.12, -0.14, 0.23], [0.12, -0.14, 0.22], [0.29, -0.02, 0.18], [0, 0.02, 0.24]]) +
  circulos('#fff', [[-0.2, -0.2, 0.12], [0.04, -0.22, 0.13], [-0.32, -0.07, 0.09]]) +
  '<ellipse cx=".47" cy="-.1" rx=".14" ry=".19" fill="#584437" transform="rotate(-18 .47 -.1)"/>' +
  '<ellipse cx=".34" cy="-.2" rx=".1" ry=".05" fill="#3f2f25" transform="rotate(25 .34 -.2)"/>' +
  circulos('#fff', [[0.5, -0.15, 0.025]])

const gavillaSola =
  relleno('M-.24.46Q-.05.12-.1.02H.1Q.05.12.24.46z', '#dea43a') +
  linea('M-.13.44-.05.08M0 .45V.08M.13.44.05.08', '#a4690f', 0.03) +
  [-38, -19, 0, 19, 38]
    .map(
      (a) =>
        `<g transform="rotate(${a} 0 .1)">${linea('M0 .1V-.3', '#c98a1b', 0.045)}` +
        relleno('M0-.68Q.12-.5.09-.26L0-.16-.09-.26Q-.12-.5 0-.68z', a < 0 ? '#ffe48a' : a > 0 ? '#e3a42a' : '#f8cd55', 'stroke="#9a6110" stroke-width=".022"') +
        linea('M-.08-.44 0-.36.08-.44M-.08-.3 0-.23.08-.3', '#9a6110', 0.022) +
        '</g>',
    )
    .join('') +
  linea('M-.11.06Q0 .11.11.06', '#8d3d1b', 0.07)

/** Con las tres caras a la vista. */
const ladrillo = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})">${relleno('M0 0H.4V.2H0z', '#cb5c33')}${relleno('M0 0 .1-.09H.5L.4 0z', '#f0a072')}${relleno('M.4 0 .5-.09V.11L.4.2z', '#8c3a1e')}</g>`
const pilaSola = ladrillo(-0.5, 0.06) + ladrillo(-0.06, 0.06) + ladrillo(-0.28, -0.16)

export const OVEJA = sombra(0.06, 0.5, 0.56, 0.12, '#24501c') + ovejaSola
export const GAVILLA = sombra(0.08, 0.46, 0.36, 0.1, '#6b430c') + gavillaSola
export const LADRILLOS = sombra(0.08, 0.28, 0.66, 0.12, '#5b2411') + pilaSola

const borde = `stroke="${TINTA}" stroke-width=".045" stroke-linejoin="round"`
const tronco = (x: number, y: number) =>
  grupo(
    x,
    y,
    1,
    relleno('M-.3-.19H.44a.19.19 0 0 1 0 .38H-.3z', '#8f5a2c', borde) +
      linea('M-.05-.09H.4M.05.07H.46', '#d39a5c', 0.035) +
      `<circle cx="-.3" r=".19" fill="#f0cd95" ${borde}/><circle cx="-.3" r=".1" fill="none" stroke="#b98148" stroke-width=".035"/>`,
  )

export const RECURSO: Record<Recurso, string> = {
  madera: tronco(-0.02, -0.22) + tronco(-0.08, 0.2),
  ladrillo: `<g ${borde}>${grupo(-0.02, 0.06, 1.08, pilaSola)}</g>`,
  lana: grupo(-0.04, -0.04, 1.02, ovejaSola),
  trigo: grupo(0, 0.08, 1.02, gavillaSola),
  mineral:
    `<g ${borde}>${relleno('M-.56.38-.44-.1-.14-.44.2-.36.46-.06.56.38z', '#8b929f')}</g>` +
    relleno('M-.44-.1-.14-.44.02-.08-.2.1z', '#d9dee6') +
    relleno('M-.14-.44.2-.36.02-.08z', '#b4bcc9') +
    relleno('M.2-.36.46-.06.56.38 .2.38 .02-.08z', '#5a6170') +
    relleno('M-.44-.1-.2.1-.26.38H-.56z', '#aab1bd') +
    relleno('M-.14.18.0.1.08.24-.06.32z', '#f2c65a') +
    relleno('M.26.02.36.06.32.18.22.12z', '#f2c65a'),
}

// --- Puertos ---

const VELA = 'M-.42-.62Q0-.69.42-.62Q.49-.22.42.2Q0 .14-.42.2Q-.35-.22-.42-.62z'
const CASCO = 'M-.46.2Q0 .27.46.2Q.43.38.28.42H-.26Q-.42.38-.46.2z'
const cambio = (texto: string, y: number, alto: number) =>
  `<text y="${y}" text-anchor="middle" font-size="${alto}" font-weight="700" letter-spacing="-.03" fill="${TINTA}">${texto}</text>`

/** Un barco con el cambio en la vela. Centrado en el puerto; mide 0,92 × 1,2, y `PUERTO_A` lo aleja de los vértices. */
export const barco = (tipo: TipoPuerto) =>
  '<ellipse cy=".42" rx=".5" ry=".08" fill="#fff" opacity=".65"/>' +
  linea('M0-.74V.2', '#5e3616', 0.05) +
  relleno('M0-.78.17-.73 0-.68z', '#cf2f2b') +
  relleno(VELA, '#fdf5df', `stroke="${TINTA}" stroke-width=".03" stroke-linejoin="round"`) +
  relleno('M.26-.645.42-.62Q.49-.22.42.2L.28.175Q.35-.22.26-.645z', '#dcc797', 'opacity=".5"') +
  relleno(CASCO, '#8a5428', `stroke="${TINTA}" stroke-width=".03" stroke-linejoin="round"`) +
  linea('M-.38.31Q0 .37.38.31', '#d8a566', 0.02) +
  (tipo === '3:1' ? cambio('3:1', -0.1, 0.4) : grupo(0, -0.36, 0.44, RECURSO[tipo]) + cambio('2:1', 0.11, 0.31))

// --- Ladrón ---

const CAPA = 'M-.32.38Q-.3.06-.17-.06-.24-.42.02-.5.27-.42.18-.06.31.06.33.38Q0 .46-.32.38z'
export const LADRON =
  sombra(0.08, 0.38, 0.36, 0.1, '#1e0f04') +
  relleno(CAPA, '#352c40', 'stroke="#fffaf0" stroke-width=".12" stroke-linejoin="round"') +
  relleno(CAPA, '#352c40', 'stroke="#120d17" stroke-width=".035"') +
  relleno('M.02-.5Q.27-.42.18-.06.31.06.33.38.2.42.08.42.16.1.06-.05.16-.3.02-.5z', '#120d17', 'opacity=".45"') +
  relleno('M-.13-.14Q-.14-.36.01-.38.15-.36.14-.14 0-.04-.13-.14z', '#0c0910') +
  linea('M-.06-.2h.005M.07-.2h.005', '#ffd23f', 0.065) +
  linea('M-.2.34Q-.18.12-.08.0', '#8d819c', 0.035)
