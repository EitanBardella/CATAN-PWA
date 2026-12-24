import { COSTOS, PUNTOS, RECURSOS } from '../../engine/index.ts'
import type { ActionHints, Pieza, PlayerView } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { Icono, IconoPieza, IconoRecurso } from '../dibujos.tsx'
import { faltaPara, listar, PIEZA, puntosTexto } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

const SIN_LUGAR: Record<Pieza, string> = {
  camino: 'No tenés dónde poner otro camino.',
  poblado: 'Tus caminos no llegan a un lugar libre. Entre dos poblados tiene que haber al menos dos tramos de camino.',
  ciudad: 'Una ciudad reemplaza a un poblado tuyo, y no tenés ninguno.',
}

/** `null` si se puede. El motor ya decidió: esto solo lo explica. */
export function porQueNo(que: keyof typeof COSTOS, vista: PlayerView, pistas: ActionHints): string | null {
  const tipo = que === 'desarrollo' ? 'comprar-carta' : (`construir-${que}` as const)
  if (pistas.acciones.some((a) => a.tipo === tipo)) return null
  if (vista.turno.activo !== vista.yo.id) return 'Esperá a tu turno.'
  if (vista.fase.tipo === 'tirar') return 'Primero hay que tirar los dados.'
  if (que === 'desarrollo') {
    if (vista.mazo === 0) return 'No quedan cartas de desarrollo.'
  } else if (vista.jugadores[vista.yo.id]!.piezas[que] === 0) {
    return `No te quedan piezas de ${que}.`
  }
  return faltaPara(vista.yo.mano, COSTOS[que]) ?? (que === 'desarrollo' ? 'Ahora no se puede.' : SIN_LUGAR[que])
}

interface Props {
  vista: PlayerView
  pistas: ActionHints
  alElegir(pieza: Pieza): void
  alCerrar(): void
}

export function Construir({ vista, pistas, alElegir, alCerrar }: Props) {
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const yo = vista.jugadores[vista.yo.id]!

  const opcion = (que: keyof typeof COSTOS, dibujo: React.ReactNode, titulo: string, resto: string) => {
    const motivo = porQueNo(que, vista, pistas)
    const costo: Partial<Record<string, number>> = COSTOS[que]
    return (
      <li key={que}>
        <button
          className={css.opcion}
          aria-disabled={motivo !== null}
          onClick={() => {
            if (motivo) avisar(motivo)
            else if (que !== 'desarrollo') alElegir(que)
            else if (enviar({ tipo: 'comprar-carta' })) alCerrar()
          }}
        >
          {dibujo}
          <span className={css.texto}>
            <span className={css.conCosto}>
              <b>{titulo}</b>
              <span className={css.costo} role="img" aria-label={`Cuesta ${listar(COSTOS[que])}`}>
                {RECURSOS.flatMap((r) => Array.from({ length: costo[r] ?? 0 }, (_, i) => <IconoRecurso key={r + i} de={r} size={22} />))}
              </span>
            </span>
            <small>{motivo ?? resto}</small>
          </span>
        </button>
      </li>
    )
  }
  const pieza = (p: Pieza, puntos: number) =>
    opcion(
      p,
      <IconoPieza de={p} color={yo.color} />,
      PIEZA[p],
      `${puntos > 0 ? `${puntosTexto(puntos)}. ` : ''}Te quedan ${yo.piezas[p]}.`,
    )

  return (
    <Hoja titulo="Construir" ayuda="costos" alCerrar={alCerrar}>
      <ul className={css.opciones}>
        {pieza('camino', 0)}
        {pieza('poblado', PUNTOS.poblado)}
        {pieza('ciudad', PUNTOS.ciudad)}
        {opcion('desarrollo', <Icono de="desarrollo" size={40} />, 'Carta de desarrollo', `Quedan ${vista.mazo} en el mazo.`)}
      </ul>
    </Hoja>
  )
}
