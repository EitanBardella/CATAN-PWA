import { useState } from 'react'
import { CHAT, REACCIONES } from '../../net/protocolo.ts'
import type { Mensaje } from '../../net/protocolo.ts'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { chatear, reaccionar } from '../../store/sala.ts'
import { useAtras } from '../atras.ts'
import { Icono, Insignia } from '../dibujos.tsx'
import { REACCION } from '../textos.ts'
import css from './paneles.module.css'

interface Props {
  mesa: Mesa
  mensajes: readonly Mensaje[]
  /** Lo que se estaba escribiendo queda en la partida: el chat se cierra solo si hay algo urgente. */
  borrador: string
  alEscribir(texto: string): void
  alCerrar(): void
  /** Lo que se espera de quien mira, si el chat lo está tapando. */
  llamado: string | null
}

export function Chat({ mesa: { vista, nombres }, mensajes, borrador, alEscribir, alCerrar, llamado }: Props) {
  const conAvisos = useMesa((s) => s.avisosDeChat)
  const cambiarAvisos = useMesa((s) => s.cambiarAvisosDeChat)
  const [motivo, setMotivo] = useState<string | null>(null)
  useAtras(alCerrar)

  return (
    <section className={css.chat} aria-label="Chat" onKeyDown={(e) => e.key === 'Escape' && alCerrar()}>
      <div className={css.chatArriba}>
        <div className={css.reacciones} role="group" aria-label="Reacciones">
          {REACCIONES.map((r) => (
            <button key={r} onClick={() => reaccionar(r)}>{REACCION[r]}</button>
          ))}
        </div>
        <button aria-label="Silenciar el chat" aria-pressed={!conAvisos} onClick={cambiarAvisos}>
          <Icono de={conAvisos ? 'sonido' : 'silencio'} />
        </button>
        <button aria-label="Cerrar el chat" onClick={alCerrar}><Icono de="cerrar" /></button>
      </div>
      <div className={css.charla} role="log" tabIndex={0} aria-label="Mensajes">
        <ol>
          {mensajes.length === 0 && <li>Todavía no escribió nadie. Lo que mandes lo ven todos.</li>}
          {mensajes.map((m) => (
            <li key={m.n}>
              <Insignia color={vista.jugadores[m.de]!.color} size={16} />
              <b>{nombres[m.de]}:</b> {m.texto}
            </li>
          ))}
        </ol>
      </div>
      <div className={css.chatAbajo}>
        {motivo ? <p role="alert" className={css.aviso}>{motivo}</p> : llamado && <button className={css.principal} onClick={alCerrar}>{llamado}: volver al juego</button>}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const no = chatear(borrador)
            setMotivo(no)
            if (!no) alEscribir('')
          }}
        >
          <input
            aria-label="Mensaje"
            placeholder="Escribí un mensaje"
            maxLength={CHAT.largo}
            autoComplete="off"
            enterKeyHint="send"
            value={borrador}
            onChange={(e) => {
              alEscribir(e.target.value)
              setMotivo(null)
            }}
          />
          <button type="submit">Enviar</button>
        </form>
      </div>
    </section>
  )
}
