import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccionDe, Fase, Pieza } from '../../engine/index.ts'
import type { Mesa } from '../../store/mesa.ts'
import { useMesa } from '../../store/mesa.ts'
import { Cobros } from '../board/Cobros.tsx'
import { Cubilete } from '../board/Cubilete.tsx'
import { alrededor } from '../board/Detalle.tsx'
import { Tablero } from '../board/Tablero.tsx'
import type { Lugares } from '../board/Tablero.tsx'
import { Icono, Insignia } from '../dibujos.tsx'
import { ayudaDe } from '../manual/Manual.tsx'
import { Ajustes } from '../panels/Ajustes.tsx'
import { Aviso } from '../panels/Aviso.tsx'
import { Cartas } from '../panels/Cartas.tsx'
import { Comerciar } from '../panels/Comerciar.tsx'
import { Chat } from '../panels/Chat.tsx'
import { Construir } from '../panels/Construir.tsx'
import { Cortada } from '../panels/Cortada.tsx'
import { Descartar } from '../panels/Descartar.tsx'
import { Jugadores } from '../panels/Jugadores.tsx'
import { cartasEnMano, Mano } from '../panels/Mano.tsx'
import paneles from '../panels/paneles.module.css'
import { Pase } from '../panels/Pase.tsx'
import { Registro } from '../panels/Registro.tsx'
import { Globo, Tiempo } from '../panels/Reacciones.tsx'
import { Rivales } from '../panels/Rivales.tsx'
import { SalirDeLaPartida } from '../panels/Salir.tsx'
import { Sorteo } from '../panels/Sorteo.tsx'
import { cartas, enLista, hexConRecurso, listar, mientrasEsperabas, narrar } from '../textos.ts'
import { salidaDe } from '../salio.ts'
import { useAtras } from '../atras.ts'
import { siEsSuelto } from '../toques.ts'
import { llamadoDe, useAvisos } from '../avisos.ts'
import { usePc, useTabletApaisada } from '../usePc.ts'
import { useTirada } from '../useTirada.ts'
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

type Abierta = 'construir' | 'comerciar' | 'cartas' | 'registro' | 'jugadores' | 'ajustes'

export function Partida({ mesa: real }: { mesa: Mesa }) {
  const { mostrada: mesa, clave, paso, recien } = useTirada(real)
  const agitando = paso === 'agitando'
  const { registro } = mesa
  const salida = useMemo(() => salidaDe(mesa.vista, registro), [mesa.vista, registro])
  const { vista, pistas, nombres, tapada, enLinea } = mesa
  const { fase, yo, turno } = vista
  const miTurno = turno.activo === yo.id && fase.tipo !== 'sorteo'
  const activo = nombres[turno.activo]!
  const miNombre = nombres[yo.id]
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const [hoja, setHoja] = useState<Abierta | null>(null)
  const [saliendo, setSaliendo] = useState(false)
  useAtras(() => setSaliendo(true))
  const [pieza, setPieza] = useState<Pieza | null>(null)
  const [elegido, setElegido] = useState<number | null>(null)
  const termino = fase.tipo === 'fin'
  // Online, el resultado del sorteo queda a la vista hasta que se toca Seguir o alguien juega.
  const [vioQuienEmpieza, setVioQuienEmpieza] = useState(false)
  const sorteando = fase.tipo === 'sorteo' || (!!enLinea && !vioQuienEmpieza && vista.eventos.some((e) => e.tipo === 'empieza'))
  useAvisos(real, mesa)

  // El chat va en el panel de abajo y no encima del tablero. En PC se suma; en las demás pantallas reemplaza lo demás.
  const tablet = useTabletApaisada()
  const pc = usePc() && !tablet
  const [chat, setChat] = useState(false)
  const [borrador, setBorrador] = useState('')
  const ultimoMensaje = enLinea?.chat.at(-1)?.n ?? 0
  const [leido, setLeido] = useState(ultimoMensaje)
  const conAvisos = useMesa((s) => s.avisosDeChat)
  const sinLeer = chat || !conAvisos ? 0 : (enLinea?.chat.filter((m) => m.n > leido && m.de !== yo.id).length ?? 0)
  const abrirChat = (si: boolean) => {
    setChat(si)
    setLeido(ultimoMensaje)
  }

  // La partida se guarda sola. Si el navegador no deja, que un toque en “recargar” no la borre sin preguntar.
  const sinGuardar = useMesa((s) => s.sinGuardar)
  useEffect(() => {
    if (termino || !sinGuardar) return
    const frenar = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', frenar)
    return () => removeEventListener('beforeunload', frenar)
  }, [termino, sinGuardar])

  const colocando = tapada || sorteando || !miTurno ? null : (OBLIGADA[fase.tipo] ?? (pieza ? (`construir-${pieza}` as const) : null))
  const posibles = pistas.acciones.filter((a): a is Colocacion => a.tipo === colocando)
  const lugares: Lugares | null = colocando && {
    ...DONDE[colocando],
    ids: [...new Set(posibles.map(lugarDe))],
    elegido,
  }
  const opciones = posibles.filter((a) => lugarDe(a) === elegido)

  // Online, a cualquiera le puede tocar algo impostergable mientras mira una hoja, que lo taparía. En un solo celular,
  // al pasarlo no puede quedar abierta una hoja con la mano del que sigue.
  const urgente = !!tapada || sorteando || pistas.descartar > 0 || termino || !!enLinea?.cortada || (miTurno && OBLIGADA[fase.tipo] !== undefined)
  const [eraUrgente, setEraUrgente] = useState(urgente)
  if (urgente !== eraUrgente) {
    setEraUrgente(urgente)
    if (urgente) {
      setHoja(null)
      if (chat && !pc) abrirChat(false)
    }
  }

  const cerrarHoja = () => {
    setHoja(null)
    avisar(null)
  }
  const soltar = () => {
    setPieza(null)
    setElegido(null)
  }

  // En la colocación no hay manos que tapar: alcanza con decir de quién es el turno, sin un paso más.
  const primeroDeRonda = fase.tipo === 'poblado-inicial' && fase.paso % vista.jugadores.length === 0
  const pasarCelular = !enLinea && fase.tipo === 'poblado-inicial' && !primeroDeRonda && elegido === null

  /** Hasta dos renglones: con más, el tablero se correría mientras se elige. */
  function instruccion(tipo: Colocacion['tipo']): ReactNode {
    if (elegido !== null) {
      if (tipo === 'mover-ladron') {
        const produce = vista.tablero.hexes[elegido]!.ficha !== null
        return `El ladrón va a ${hexConRecurso(vista, elegido)}${produce ? ': deja de producir' : ''}.`
      }
      if (tipo !== 'construir-camino') return `${alrededor(vista, elegido)}.`
    }
    if (fase.tipo === 'poblado-inicial') {
      const segundo = fase.paso >= vista.jugadores.length
      return (
        <>
          <Insignia color={vista.jugadores[yo.id]!.color} size={28} />
          <span>
            <b>
              {enLinea ? 'Te toca colocar' : pasarCelular ? `Pasale el celular a ${miNombre}` : `${miNombre}: ${segundo ? 'seguís' : 'empezás'} vos`}
            </b>
            <br />
            {segundo ? 'Elegí tu segundo poblado: da recursos.' : 'Elegí dónde va tu primer poblado.'}
          </span>
        </>
      )
    }
    if (fase.tipo === 'camino-inicial') return enLinea ? 'Elegí el camino que sale de ese poblado.' : `${miNombre}: elegí el camino que sale de ese poblado.`
    if (fase.tipo === 'caminos-gratis') return `Elegí dónde va el camino gratis. Te quedan ${fase.restantes}.`
    if (tipo === 'mover-ladron') {
      const porCaballero = vista.eventos.some((e) => e.tipo === 'carta-jugada')
      return `${porCaballero ? '' : 'Salió 7: nadie cobra. '}Mové el ladrón: frena un terreno y robás 1 carta.`
    }
    return `Elegí dónde va ${tipo === 'construir-ciudad' ? 'la ciudad' : tipo === 'construir-camino' ? 'el camino' : 'el poblado'}.`
  }

  const confirmar = (a: Colocacion) => {
    if (a.tipo !== 'mover-ladron') {
      const que = `onstruir ${DONDE[a.tipo].pieza} acá`
      return turno.numero === 0 && !enLinea ? `${miNombre}: c${que}` : `C${que}`
    }
    if (a.victima === null) return 'Mover el ladrón acá'
    return `Robarle a ${nombres[a.victima]} (${cartas(vista.jugadores[a.victima]!.cartas)})`
  }

  /** Al empezar una parte del turno, además, lo que pasó desde la anterior. */
  function ultimo(): string {
    const e = vista.eventos.at(-1)
    if (e?.tipo === 'turno' && e.jugador === yo.id) {
      const resumen = mientrasEsperabas(mesa.registro, yo.id, nombres)
      if (e.fase === 'accion-emparejada') {
        return `Te toca la segunda parte: sos la tercera persona a la izquierda de ${nombres[turno.de]}. ${resumen}`
      }
      if (resumen) return `Te toca. ${resumen}`
    }
    const pasó = vista.eventos.map((x) => narrar(x, nombres, vista))
    if (!enLinea) return pasó.join(' ')
    return [...aQuienSeEspera(), ...pasó].join(' ')
  }

  /** Qué frena la partida cuando no depende de quien mira. */
  function aQuienSeEspera(): string[] {
    if (fase.tipo === 'fin') return []
    const faltan = fase.tipo === 'descartar' ? Object.keys(fase.pendientes).map(Number) : miTurno ? [] : [turno.activo]
    const idos = faltan.filter((i) => enLinea?.ausentes.includes(i)).map((i) => nombres[i]!)
    if (idos.length > 0) return [`Sin conexión: ${enLista(idos)}. Hay que esperar que vuelva${idos.length > 1 ? 'n' : ''}.`]
    if (fase.tipo === 'descartar') return [`Falta que descarte${faltan.length > 1 ? 'n' : ''} ${enLista(faltan.map((i) => nombres[i]!))}.`]
    if (miTurno || !OBLIGADA[fase.tipo]) return []
    return [`${activo} ${fase.tipo === 'mover-ladron' ? 'está moviendo el ladrón' : 'está colocando'}.`]
  }

  /** Una oferta que espera algo de quien mira, o que ya aceptó. */
  function oferta(): string | null {
    if (fase.tipo !== 'accion') return null
    const mia = vista.ofertas.find((o) => o.de === yo.id)
    if (!miTurno) {
      const o = vista.ofertas.find((x) => x.de === turno.activo)
      if (!o) return null
      if (o.respuestas[yo.id]) return `Aceptaste. Falta que ${activo} cierre el cambio. Tocá para ver.`
      return `${activo} te da ${listar(o.doy)} y pide ${listar(o.pido)}. Tocá para responder.`
    }
    const aceptan = Object.entries(mia?.respuestas ?? {}).flatMap(([i, si]) => (si ? [nombres[Number(i)]!] : []))
    if (aceptan.length > 0) return `${enLista(aceptan)} acepta${aceptan.length > 1 ? 'n' : ''} tu oferta. Tocá para cerrar el cambio.`
    const otra = vista.ofertas.find((o) => o !== mia)
    if (otra) return `${nombres[otra.de]} te da ${listar(otra.doy)} y pide ${listar(otra.pido)}. Tocá para ver.`
    // En un solo celular, es lo que se quiere saber al recibirlo de vuelta.
    const no = enLinea ? [] : Object.keys(mia?.respuestas ?? {}).map((i) => nombres[Number(i)]!)
    return no.length > 0 ? `${enLista(no)} no quiere${no.length > 1 ? 'n' : ''}. Tocá para ver tu oferta.` : null
  }

  function zona() {
    if (enLinea?.cortada && !termino) return <><Aviso /><Cortada motivo={enLinea.cortada} enPartida /></>
    const pendiente = oferta()
    if (fase.tipo === 'fin') return <Final mesa={mesa} ganador={fase.ganador} />
    if (tapada) return <Pase mesa={mesa} />
    if (sorteando) return <><Aviso /><Sorteo mesa={mesa} alSeguir={() => setVioQuienEmpieza(true)} /></>
    if (pistas.descartar > 0) return <Descartar key={yo.id} vista={vista} nombres={nombres} debe={pistas.descartar} />
    return (
      <>
        <div className={css.mensaje}>
          {colocando ? (
            <p role="status" className={css.renglon} data-pase={pasarCelular}>{instruccion(colocando)}</p>
          ) : pendiente ? (
            <button className={css.renglon} data-pase="true" onClick={() => setHoja('comerciar')}>
              <span role="status">{pendiente}</span>
              <span className={css.verTodo}><Icono de="comerciar" /></span>
            </button>
          ) : (
            <button className={css.renglon} onClick={() => setHoja('registro')}>
              <span role="status">{ultimo()}</span>
              <span className={css.verTodo}><Icono de="registro" /><span className={css.oculto}>Ver qué pasó</span></span>
            </button>
          )}
          {!hoja && <Aviso />}
        </div>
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
            <button className={css.conIcono} aria-label={`Cartas (${cartasEnMano(vista)})`} onClick={() => setHoja('cartas')}>
              <span className={css.cuantas}><Icono de="desarrollo" />{cartasEnMano(vista)}</span>Cartas
            </button>
            {/* Con `key` son dos botones distintos: si no, el foco pasa de uno al otro y Enter apretado termina el turno. */}
            {!miTurno || fase.tipo === 'descartar' ? (
              <button
                key="esperar"
                className={paneles.principal}
                aria-disabled="true"
                onClick={() => avisar(miTurno ? 'Todavía hay jugadores descartando.' : `Es el turno de ${activo}.`)}
              >
                {miTurno ? 'Esperá' : 'Esperá tu turno'}
              </button>
            ) : fase.tipo === 'tirar' ? (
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
    <main className={css.partida} aria-busy={enLinea?.esperando ?? false}>
      <div className={css.costado}>
        <Rivales mesa={mesa} alTocar={() => setHoja('jugadores')} />
        {pc && <Cubilete mesa={real} clave={clave} paso={paso} fijo />}
      </div>
      <Tablero
        key={vista.tablero.hexes.map((h) => h.terreno + h.ficha).join()}
        vista={vista}
        nombres={nombres}
        lugares={lugares}
        onElegir={setElegido}
        salida={salida}
      >
        {!pc && !tablet && <Cubilete mesa={real} clave={clave} paso={paso} fijo={false} />}
        {enLinea?.reloj && <Tiempo key={enLinea.reloj.desde} {...enLinea.reloj} esMio={miTurno} />}
        {enLinea?.reaccion && <Globo key={enLinea.reaccion.numero} {...enLinea.reaccion} vista={vista} nombres={nombres} />}
        <div className={css.esquina}>
          <button className={css.ajustes} aria-label="Ajustes" onClick={() => setHoja('ajustes')}><Icono de="ajustes" /></button>
          {enLinea && (
            <button aria-label={sinLeer > 0 ? `Chat (${sinLeer} sin leer)` : 'Chat'} aria-expanded={chat} onClick={() => abrirChat(!chat)}>
              <Icono de="reaccion" />
              {sinLeer > 0 && <b className={css.sinLeer}>{sinLeer > 9 ? '9+' : sinLeer}</b>}
            </button>
          )}
        </div>
      </Tablero>
      {recien && !agitando && <Cobros key={clave} mesa={mesa} />}
      {tablet && <div className={css.dados}><Cubilete mesa={real} clave={clave} paso={paso} fijo /></div>}
      <div className={css.abajo}>
        {/* Lo que se ve es de antes de la tirada: no se puede jugar con eso. */}
        {(pc || !chat) && <div className={css.zona} inert={agitando}>{zona()}</div>}
        {chat && enLinea && (
          <Chat
            mesa={mesa}
            mensajes={enLinea.chat}
            borrador={borrador}
            alEscribir={setBorrador}
            alCerrar={() => abrirChat(false)}
            llamado={pc ? null : llamadoDe(mesa)}
          />
        )}
      </div>
      <div className={css.zona} inert={agitando}>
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
        {hoja === 'comerciar' && <Comerciar mesa={mesa} alCerrar={cerrarHoja} />}
        {hoja === 'cartas' && <Cartas vista={vista} pistas={pistas} alCerrar={cerrarHoja} />}
        {hoja === 'ajustes' && (
          <Ajustes
            ayuda={ayudaDe(vista, pieza)}
            alSalir={() => {
              cerrarHoja()
              setSaliendo(true)
            }}
            alCerrar={cerrarHoja}
          />
        )}
        {hoja === 'registro' && <Registro mesa={mesa} alCerrar={cerrarHoja} />}
        {hoja === 'jugadores' && <Jugadores vista={vista} nombres={nombres} alCerrar={cerrarHoja} />}
      </div>
      {saliendo && <SalirDeLaPartida mesa={mesa} alQuedarse={() => setSaliendo(false)} />}
    </main>
  )
}
