import { useState } from 'react'
import { RECURSOS, tasa } from '../../engine/index.ts'
import type { Oferta, Recurso, Recursos } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { cantidadDe } from '../cuentas.ts'
import { IconoRecurso, Insignia } from '../dibujos.tsx'
import { contar, faltaPara, listar, narrar } from '../textos.ts'
import { Cantidades } from './Cantidades.tsx'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

type ConQuien = 'jugadores' | 'banco'

export function Comerciar({ mesa, alCerrar }: { mesa: Mesa; alCerrar(): void }) {
  const { vista, pistas } = mesa
  const [con, setCon] = useState<ConQuien>(pistas.ofrecer || vista.ofertas.length > 0 ? 'jugadores' : 'banco')
  const pestaña = (cual: ConQuien, nombre: string) => (
    <button aria-pressed={con === cual} onClick={() => setCon(cual)}>{nombre}</button>
  )
  return (
    <Hoja titulo="Comerciar" ayuda={con === 'banco' ? 'banco' : 'comercio'} alCerrar={alCerrar}>
      <div className={css.pestañas}>
        {pestaña('jugadores', 'Con jugadores')}
        {pestaña('banco', 'Banco y puertos')}
      </div>
      {con === 'banco' ? <ConBanco mesa={mesa} /> : <ConJugadores mesa={mesa} alCerrar={alCerrar} />}
    </Hoja>
  )
}

// --- Banco y puertos ---

interface PropsFila {
  nombre: string
  elegido: Recurso | null
  elegir(r: Recurso): void
  /** Cuántas pide el banco por 1. */
  tasa?(r: Recurso): number
  hay(r: Recurso): string
  sirve(r: Recurso): boolean
}

function Fila({ nombre, elegido, elegir, tasa: pide, hay, sirve }: PropsFila) {
  return (
    <fieldset className={css.fila}>
      <legend>{nombre}</legend>
      <div className={css.mano}>
        {RECURSOS.map((r) => (
          <button
            key={r}
            className={css.carta}
            data-recurso={r}
            data-vacia={!sirve(r)}
            aria-pressed={elegido === r}
            aria-label={`${nombre} ${r}${pide ? `, ${pide(r)} por 1` : ''}: ${hay(r)}`}
            onClick={() => elegir(r)}
          >
            <IconoRecurso de={r} size={30} />
            {pide && <b>{pide(r)}:1</b>}
            <span>{r}</span>
            <span>{hay(r)}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Con la mejor tasa ya aplicada. */
function ConBanco({ mesa: { vista, registro, nombres } }: { mesa: Mesa }) {
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const [doy, setDoy] = useState<Recurso | null>(null)
  const [pido, setPido] = useState<Recurso | null>(null)
  const { mano, id } = vista.yo
  // Lo que se cambió desde que se abrió: sale del registro, así que solo aparece si de verdad se hizo.
  const [desde] = useState(registro.length)
  const hechos = registro.slice(desde).filter((e) => e.tipo === 'comercio' && e.jugador === id && e.con === 'banco')
  const pide = (r: Recurso) => tasa(vista, id, r)

  return (
    <>
      {hechos.length > 0 && (
        <p role="status" key={hechos.length} className={css.hecho}>✓ Listo. {narrar(hechos.at(-1)!, nombres, vista)}</p>
      )}
      <Fila nombre="Doy" elegido={doy} elegir={setDoy} tasa={pide} hay={(r) => `tenés ${mano[r]}`} sirve={(r) => mano[r] >= pide(r)} />
      <Fila
        nombre="Recibo"
        elegido={pido}
        elegir={setPido}
        hay={(r) => `hay ${vista.banco[r]}`}
        sirve={(r) => vista.banco[r] > 0 && r !== doy}
      />
      <button
        className={css.principal}
        onClick={() => {
          if (!doy || !pido) avisar('Elegí qué das y qué recibís.')
          else if (enviar({ tipo: 'comerciar-banco', doy, pido })) setPido(null)
        }}
      >
        {doy && pido ? `Cambiar ${contar(pide(doy), doy)} por 1 ${pido}` : 'Cambiar'}
      </button>
    </>
  )
}

// --- Entre jugadores ---

const NADA: Recursos = { madera: 0, ladrillo: 0, lana: 0, trigo: 0, mineral: 0 }
const porRecurso = (f: (r: Recurso) => number) => Object.fromEntries(RECURSOS.map((r) => [r, f(r)])) as Recursos

function ConJugadores({ mesa, alCerrar }: { mesa: Mesa; alCerrar(): void }) {
  const { vista, pistas, nombres, enLinea } = mesa
  const { ofertas, turno, fase, jugadores, yo } = vista
  const enviar = useMesa((s) => s.enviar)
  const consultar = useMesa((s) => s.consultar)
  const avisar = useMesa((s) => s.avisar)
  const [doy, setDoy] = useState(NADA)
  const [pido, setPido] = useState(NADA)

  const miTurno = turno.activo === yo.id
  const activo = nombres[turno.activo]
  const mia = ofertas.find((o) => o.de === yo.id)
  // El motor manda solo las que puede responder (COM-10).
  const ajenas = ofertas.filter((o) => o.de !== yo.id)
  const cerrar = (oferta: number, con: number) => {
    if (enviar({ tipo: 'cerrar-trato', oferta, con })) alCerrar()
  }

  if (fase.tipo !== 'accion') {
    const falta = fase.tipo === 'mover-ladron' ? 'mover el ladrón' : fase.tipo === 'caminos-gratis' ? 'colocar los caminos gratis' : null
    return (
      <p>
        {fase.tipo === 'accion-emparejada' || ('volverA' in fase && fase.volverA === 'accion-emparejada')
          ? 'En la segunda parte del turno no se comercia con otros jugadores.'
          : fase.tipo === 'descartar'
          ? 'Primero tienen que descartar los que tienen cartas de más.'
          : falta
          ? `Primero ${miTurno ? 'tenés' : `${activo} tiene`} que ${falta}.`
          : `Se puede comerciar después de que ${miTurno ? 'tires' : `${activo} tire`} los dados.`}
      </p>
    )
  }

  const ajena = (o: Oferta) => {
    const acepte = o.respuestas[yo.id]
    const responder = (acepta: boolean) => {
      // Lo que sigue se ve en la pantalla principal, salvo que quede otra oferta por mirar.
      if (enviar({ tipo: 'responder-oferta', oferta: o.id, acepta }) && ajenas.length === 1 && !mia) alCerrar()
    }
    const motivo = faltaPara(yo.mano, o.pido)
    return (
      <li key={o.id} className={css.oferta} aria-label={`Oferta de ${nombres[o.de]}`}>
        <p className={css.quien}>
          <Insignia color={jugadores[o.de]!.color} />
          <span><b>{nombres[o.de]}</b> te da {listar(o.doy)} y pide {listar(o.pido)}.</span>
        </p>
        {acepte && <p><b>Aceptaste.</b> Falta que {activo} cierre el cambio. Puede elegir a otro jugador.</p>}
        {motivo && <p>{motivo}</p>}
        <div className={css.dos}>
          <button onClick={() => responder(false)}>{acepte ? 'Me arrepentí' : 'No, gracias'}</button>
          {!acepte && (
            <button
              className={css.principal}
              aria-disabled={motivo !== null}
              onClick={() => {
                if (motivo) avisar(motivo)
                else if (miTurno) cerrar(o.id, o.de)
                else responder(true)
              }}
            >
              {miTurno ? `Cambiar con ${nombres[o.de]}` : 'Aceptar'}
            </button>
          )}
        </div>
      </li>
    )
  }

  const propia = (o: Oferta) => (
    <section className={css.oferta} aria-label="Tu oferta">
      <p><b>Tu oferta:</b> das {listar(o.doy)} por {listar(o.pido)}.</p>
      {!miTurno && <p>{o.respuestas[turno.activo] === false ? `${activo} no quiere. Retirala para proponer otra.` : `Falta que ${activo} la acepte.`}</p>}
      {miTurno && !enLinea && <p>Elegí a quién preguntarle: le pasás el celular y responde con su mano a la vista.</p>}
      {miTurno && (
        <ul className={css.opciones}>
          {jugadores.map((j, i) => {
            if (i === yo.id) return null
            const acepto = o.respuestas[i]
            return (
              <li key={j.color} className={css.respuesta}>
                <Insignia color={j.color} />
                {acepto || (!enLinea && acepto === undefined) ? (
                  <button
                    className={css.principal}
                    onClick={() => {
                      if (enLinea) cerrar(o.id, i)
                      else if (consultar(i)) alCerrar()
                    }}
                  >
                    {enLinea ? 'Cambiar con' : 'Preguntarle a'} {nombres[i]}
                  </button>
                ) : (
                  <span>
                    {nombres[i]}: {enLinea?.ausentes.includes(i) ? 'sin conexión' : acepto === false ? 'no quiere' : 'está pensando…'}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <button onClick={() => enviar({ tipo: 'retirar-oferta' })}>Retirar la oferta</button>
    </section>
  )

  const falta = cantidadDe(doy) === 0 || cantidadDe(pido) === 0
  return (
    <>
      {ajenas.length > 0 && <ul className={css.opciones}>{ajenas.map(ajena)}</ul>}
      {mia && propia(mia)}
      {!mia && !pistas.ofrecer && <p>No tenés cartas para ofrecer.</p>}
      {!mia && pistas.ofrecer && (
        <>
          {!miTurno && ajenas.length > 0 && <h3>O proponé otra cosa</h3>}
          {/* Un recurso no puede estar en los dos lados (COM-4). */}
          <fieldset className={css.fila}>
            <legend>Doy</legend>
            <Cantidades valor={doy} tope={porRecurso((r) => (pido[r] > 0 ? 0 : yo.mano[r]))} total={Infinity} alCambiar={setDoy} />
          </fieldset>
          <fieldset className={css.fila}>
            <legend>Pido</legend>
            <Cantidades valor={pido} tope={porRecurso((r) => (doy[r] > 0 ? 0 : Infinity))} total={Infinity} alCambiar={setPido} />
          </fieldset>
          <button
            className={css.principal}
            aria-disabled={falta}
            onClick={() => {
              if (falta) return avisar('Elegí qué das y qué pedís: los dos tienen que entregar algo.')
              if (!enviar({ tipo: 'ofrecer', doy, pido })) return
              setDoy(NADA)
              setPido(NADA)
            }}
          >
            {miTurno ? 'Ofrecer a todos' : `Proponerle a ${activo}`}
          </button>
        </>
      )}
    </>
  )
}
