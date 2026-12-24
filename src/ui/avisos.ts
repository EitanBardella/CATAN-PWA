// Lo que llama la atención fuera de la pantalla: sonidos, vibración y título de la pestaña.
import { useEffect, useRef } from 'react'
import { APP_NAME } from '../config.ts'
import type { Evento, JugadorId } from '../engine/index.ts'
import { sonar } from '../pwa/sonido.ts'
import type { Sonido } from '../pwa/sonido.ts'
import { vibrar } from '../pwa/vibrar.ts'
import type { Mesa } from '../store/mesa.ts'
import { useMesa } from '../store/mesa.ts'
import { cantidadDe } from './cuentas.ts'

/** Cómo suena lo que acaba de pasar, para quien mira. */
export function sonidosDe(eventos: readonly Evento[], yo: JugadorId): Sonido[] {
  const suenan = eventos.flatMap((e): Sonido[] => {
    switch (e.tipo) {
      case 'tirada-inicial':
        return ['dados']
      case 'tirada':
        return e.dados[0] + e.dados[1] === 7 ? ['dados', 'ladron'] : ['dados']
      case 'produccion':
        return cantidadDe(e.cobros[yo]!) > 0 ? ['cobro'] : []
      case 'construccion':
        return ['construir']
      case 'ladron':
        return ['ladron']
      case 'descarte':
      case 'compra':
      case 'carta-jugada':
        return ['carta']
      case 'comercio':
      case 'abundancia':
      case 'monopolio':
        return ['comercio']
      case 'victoria':
        return ['victoria']
      default:
        return []
    }
  })
  return [...new Set(suenan)]
}

const OFRECEN = 'Te ofrecen un cambio'

/** Lo que se espera de quien mira, o `null`. En un solo celular no hace falta: lo dice la pantalla. */
export function llamadoDe({ vista, pistas, enLinea }: Mesa): string | null {
  const { fase, turno, yo, ofertas } = vista
  if (!enLinea || enLinea.cortada || fase.tipo === 'fin') return null
  if (fase.tipo === 'sorteo') return fase.pendientes.includes(yo.id) ? 'Tirá para ver quién empieza' : null
  if (pistas.descartar > 0) return 'Tenés que descartar'
  if (turno.activo === yo.id) return fase.tipo === 'descartar' ? null : 'Te toca'
  return fase.tipo === 'accion' && ofertas.some((o) => o.de !== yo.id && o.respuestas[yo.id] === undefined) ? OFRECEN : null
}

/** `mostrada` es lo que se ve: mientras se sacude el cubilete, ni el título ni la vibración adelantan qué salió. */
export function useAvisos(mesa: Mesa, mostrada: Mesa): void {
  const { vista, registro } = mesa
  const conSonido = useMesa((s) => s.sonido)
  const conVibracion = useMesa((s) => s.vibracion)
  const llamado = llamadoDe(mostrada)
  const miTurno = mostrada.vista.turno.activo === vista.yo.id && mostrada.vista.fase.tipo !== 'sorteo'
  // Lo que ya estaba al abrir no suena.
  const antes = useRef({ registro: registro.length, miTurno: false, llamado: null as string | null })

  useEffect(() => {
    const { registro: largo, miTurno: eraMio, llamado: previo } = antes.current
    antes.current = { registro: registro.length, miTurno, llamado }
    // Dentro del turno propio no hace falta avisar otra vez.
    const llama = llamado !== null && llamado !== previo && !(miTurno && eraMio)
    if (llama && conVibracion) vibrar(miTurno || llamado !== OFRECEN ? 'turno' : 'oferta')
    if (!conSonido) return
    const nuevos = registro.length === largo ? [] : sonidosDe(vista.eventos, vista.yo.id)
    sonar([...nuevos, ...(llama ? (['turno'] as const) : [])])
  }, [registro.length, vista, miTurno, llamado, conSonido, conVibracion])

  // Lo que se cobra se siente cuando se levanta el cubilete, igual que se ve.
  const largo = mostrada.registro.length
  const cobrado = useRef(largo)
  useEffect(() => {
    if (cobrado.current === largo) return
    cobrado.current = largo
    if (conVibracion && sonidosDe(mostrada.vista.eventos, vista.yo.id).includes('cobro')) vibrar('cobro')
  }, [largo, mostrada, vista.yo.id, conVibracion])

  const ultimo = mesa.enLinea?.chat.at(-1)
  const sonado = useRef(ultimo?.n ?? 0)
  const conChat = useMesa((s) => s.sonido && s.avisosDeChat)
  useEffect(() => {
    if (!ultimo || ultimo.n <= sonado.current) return
    sonado.current = ultimo.n
    if (conChat && ultimo.de !== vista.yo.id) sonar(['chat'])
  }, [ultimo, conChat, vista.yo.id])

  useEffect(() => {
    document.title = llamado ? `● ${llamado} - ${APP_NAME}` : APP_NAME
    return () => void (document.title = APP_NAME)
  }, [llamado])
}
