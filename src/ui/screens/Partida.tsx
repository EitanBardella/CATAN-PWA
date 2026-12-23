import { useEffect, useState } from 'react'
import type { AccionDe, Fase, Pieza } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { alrededor } from '../board/Detalle.tsx'
import { Tablero } from '../board/Tablero.tsx'
import type { Lugares } from '../board/Tablero.tsx'
import { Icono } from '../dibujos.tsx'
import { Aviso } from '../panels/Aviso.tsx'
import { Cartas } from '../panels/Cartas.tsx'
import { Comerciar } from '../panels/Comerciar.tsx'
import { Construir } from '../panels/Construir.tsx'
import { Descartar } from '../panels/Descartar.tsx'
import { Jugadores } from '../panels/Jugadores.tsx'
import { cartasEnMano, Mano } from '../panels/Mano.tsx'
import paneles from '../panels/paneles.module.css'
import { Pase } from '../panels/Pase.tsx'
import { Registro } from '../panels/Registro.tsx'
import { Rivales } from '../panels/Rivales.tsx'
import { cartas, describirHex, narrar } from '../textos.ts'
import { siEsSuelto } from '../toques.ts'
import { Final } from './Final.tsx'
import css from './Partida.module.css'

type Colocacion = AccionDe<`construir-${Pieza}` | 'mover-ladron'>

/** Fases en las que hay que elegir un lugar del tablero sí o sí. */
const OBLIGADA: Partial<Record<Fase['tipo'], Colocacion['tipo']>> = {
  'poblado-inicial': 'construir-poblado',
  'camino-inicial': 'construir-camino',
  'caminos-gratis': 'construir-camino',
  'mover-ladron': 'mover-ladron',
}
const DONDE = {
  'construir-camino': { en: 'aristas', pieza: 'camino' },
  'construir-poblado': { en: 'vertices', pieza: 'poblado' },
  'construir-ciudad': { en: 'vertices', pieza: 'ciudad' },
  'mover-ladron': { en: 'hexes', pieza: 'ladron' },
} as const

const lugarDe = (a: Colocacion) => ('hex' in a ? a.hex : 'arista' in a ? a.arista : a.vertice)

type Abierta = 'construir' | 'comerciar' | 'cartas' | 'registro' | 'jugadores'

export function Partida({ mesa }: { mesa: Mesa }) {
  const { vista, pistas, nombres, tapada } = mesa
  const { fase, yo } = vista
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const [hoja, setHoja] = useState<Abierta | null>(null)
  const [pieza, setPieza] = useState<Pieza | null>(null)
  const [elegido, setElegido] = useState<number | null>(null)
  const termino = fase.tipo === 'fin'

  // Hasta la Fase 4 la partida no se guarda: que un toque en “recargar” no la borre sin preguntar.
  useEffect(() => {
    if (termino) return
    const frenar = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', frenar)
    return () => removeEventListener('beforeunload', frenar)
  }, [termino])

  const colocando = tapada ? null : (OBLIGADA[fase.tipo] ?? (pieza ? (`construir-${pieza}` as const) : null))
  const posibles = pistas.acciones.filter((a): a is Colocacion => a.tipo === colocando)
  const lugares: Lugares | null = colocando && {
    ...DONDE[colocando],
    ids: [...new Set(posibles.map(lugarDe))],
    elegido,
  }
  const opciones = posibles.filter((a) => lugarDe(a) === elegido)

  const cerrarHoja = () => {
    setHoja(null)
    avisar(null)
  }
  const soltar = () => {
    setPieza(null)
    setElegido(null)
  }

  function instruccion(tipo: Colocacion['tipo']): string {
    if (elegido !== null) {
      if (tipo === 'mover-ladron') return `${describirHex(vista, elegido)}.`
      if (tipo !== 'construir-camino') return `${alrededor(vista, elegido)}.`
    }
    if (fase.tipo === 'poblado-inicial') {
      const segundo = fase.paso >= vista.jugadores.length
      return `${nombres[yo.id]}: elegí dónde va tu ${segundo ? 'segundo poblado. Este cobra recursos' : 'primer poblado'}.`
    }
    if (fase.tipo === 'camino-inicial') return `${nombres[yo.id]}: elegí el camino que sale de ese poblado.`
    if (fase.tipo === 'caminos-gratis') return `Elegí dónde va el camino gratis. Te quedan ${fase.restantes}.`
    if (tipo === 'mover-ladron') return 'Elegí a qué hexágono va el ladrón.'
    return `Elegí dónde va ${tipo === 'construir-ciudad' ? 'la ciudad' : tipo === 'construir-camino' ? 'el camino' : 'el poblado'}.`
  }

  const confirmar = (a: Colocacion) => {
    if (a.tipo !== 'mover-ladron') return `Construir ${DONDE[a.tipo].pieza} acá`
    if (a.victima === null) return 'Mover el ladrón acá'
    return `Robarle a ${nombres[a.victima]} (${cartas(vista.jugadores[a.victima]!.cartas)})`
  }

  function zona() {
    if (fase.tipo === 'fin') return <Final mesa={mesa} ganador={fase.ganador} />
    if (tapada) return <Pase mesa={mesa} />
    if (pistas.descartar > 0) return <Descartar key={yo.id} vista={vista} nombres={nombres} debe={pistas.descartar} />
    return (
      <>
        {colocando ? (
          <p role="status" className={css.renglon}>{instruccion(colocando)}</p>
        ) : (
          <button className={css.renglon} onClick={() => setHoja('registro')}>
            <span role="status">{vista.eventos.map((e) => narrar(e, nombres, vista)).join(' ')}</span>
            <span className={css.verTodo}><Icono de="registro" /><span className={css.oculto}>Ver qué pasó</span></span>
          </button>
        )}
        <Mano vista={vista} nombres={nombres} />
        {colocando ? (
          <div className={css.botones}>
            {pieza && !OBLIGADA[fase.tipo] && <button onClick={soltar}>Cancelar</button>}
            {opciones.length === 0 && (
              <button className={paneles.principal} aria-disabled="true" onClick={() => avisar('Tocá uno de los lugares que brillan en el tablero.')}>
                Tocá un lugar del tablero
              </button>
            )}
            {opciones.map((a) => (
              <button
                key={confirmar(a)}
                className={paneles.principal}
                onClick={() => {
                  if (enviar(a)) soltar()
                }}
              >
                {confirmar(a)}
              </button>
            ))}
          </div>
        ) : (
          <div className={css.botones}>
            <button className={css.conIcono} onClick={() => setHoja('construir')}><Icono de="construir" />Construir</button>
            <button className={css.conIcono} onClick={() => setHoja('comerciar')}><Icono de="comerciar" />Comerciar</button>
            <button className={css.conIcono} onClick={() => setHoja('cartas')}><Icono de="desarrollo" />Cartas ({cartasEnMano(vista)})</button>
            {/* Con `key` son dos botones distintos: si no, el foco pasa de uno al otro y Enter apretado termina el turno. */}
            {fase.tipo === 'tirar' ? (
              <button key="tirar" className={paneles.principal} onClick={() => enviar({ tipo: 'tirar' })}>Tirar dados</button>
            ) : (
              <button key="terminar" className={paneles.principal} onClick={siEsSuelto(() => enviar({ tipo: 'terminar-turno' }))}>Terminar</button>
            )}
          </div>
        )}
      </>
    )
  }

  return (
    <main className={css.partida}>
      <Rivales vista={vista} nombres={nombres} alTocar={() => setHoja('jugadores')} />
      <Tablero key={vista.tiradaInicial.join()} vista={vista} nombres={nombres} lugares={lugares} onElegir={setElegido} />
      <div className={css.abajo}>
        {!hoja && <Aviso />}
        {zona()}
      </div>
      {hoja === 'construir' && (
        <Construir
          vista={vista}
          pistas={pistas}
          alCerrar={cerrarHoja}
          alElegir={(p) => {
            setPieza(p)
            cerrarHoja()
          }}
        />
      )}
      {hoja === 'comerciar' && <Comerciar vista={vista} alCerrar={cerrarHoja} />}
      {hoja === 'cartas' && <Cartas vista={vista} pistas={pistas} alCerrar={cerrarHoja} />}
      {hoja === 'registro' && <Registro mesa={mesa} alCerrar={cerrarHoja} />}
      {hoja === 'jugadores' && <Jugadores vista={vista} nombres={nombres} alCerrar={cerrarHoja} />}
    </main>
  )
}
