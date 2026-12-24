import { useState } from 'react'
import type { ReactNode } from 'react'
import { APP_NAME, AVISO_NO_OFICIAL } from '../../config'
import { PUNTOS_PARA_GANAR } from '../../engine/index.ts'
import { LARGO_ALIAS } from '../../net/protocolo.ts'
import type { Opciones as Valor } from '../../net/protocolo.ts'
import { actualizar, instalar, usePwa } from '../../pwa/instalar.ts'
import { useMesa } from '../../store/mesa.ts'
import { crearSala, leerCodigo, retomar, unirse } from '../../store/sala.ts'
import { Icono } from '../dibujos.tsx'
import { Ajustes } from '../panels/Ajustes.tsx'
import { Aviso } from '../panels/Aviso.tsx'
import { Opciones } from '../panels/Opciones.tsx'
import paneles from '../panels/paneles.module.css'
import css from './Inicio.module.css'

/** `codigo` es el del enlace con el que se abrió la app. */
export function Inicio({ codigo = '' }: { codigo?: string }) {
  const [online, setOnline] = useState(true)
  const [ajustes, setAjustes] = useState(false)
  const guardada = useMesa((s) => s.guardada)
  const abrirManual = useMesa((s) => s.abrirManual)
  const { nueva, pedido, instalada } = usePwa()
  const modo = (valor: boolean, nombre: string, texto: string) => (
    <label>
      <input type="radio" name="modo" checked={online === valor} onChange={() => setOnline(valor)} />
      <span>
        <b>{nombre}</b>
        <small>{texto}</small>
      </span>
    </label>
  )
  const botones = (
    <div className={paneles.dos}>
      <button type="button" className={paneles.ajuste} onClick={() => setAjustes(true)}><Icono de="ajustes" /> Ajustes</button>
      <button type="button" className={paneles.ajuste} onClick={() => abrirManual('')}><Icono de="manual" /> Manual</button>
      {ajustes && <Ajustes alCerrar={() => setAjustes(false)} />}
    </div>
  )
  // Hasta decidir qué se hace con la que quedó, no se empieza otra: la pisaría.
  if (guardada) return <Retomar {...guardada}>{botones}</Retomar>
  return (
    <main className={css.inicio}>
      <h1>{APP_NAME}</h1>
      {nueva && (
        <div className={css.nueva}>
          <p>Hay una versión nueva.</p>
          <button onClick={actualizar}>Actualizar</button>
        </div>
      )}
      <fieldset>
        <legend>Cómo juegan</legend>
        <div className={css.tableros}>
          {modo(true, 'Online', 'Cada uno en su dispositivo, estén donde estén.')}
          {modo(false, 'Un solo celular', 'Se lo van pasando en cada turno. No necesita internet.')}
        </div>
      </fieldset>
      {online ? <Online codigo={codigo} /> : <EnUnCelular />}
      {botones}
      {/* Donde el navegador no ofrece instalar, como en el iPhone, el manual dice cómo se hace. */}
      {!instalada && <button type="button" onClick={() => (pedido ? void instalar() : abrirManual('instalar'))}>Instalar la app</button>}
      <p className={css.aviso}>{AVISO_NO_OFICIAL}</p>
    </main>
  )
}

function Retomar({ codigo, volviendo, children }: { codigo?: string; volviendo: boolean; children: ReactNode }) {
  const dejar = useMesa((s) => s.salir)
  const [seguro, setSeguro] = useState(false)
  const donde = codigo ? `la sala ${codigo}` : 'este celular'
  return (
    <main className={css.inicio}>
      <h1>{APP_NAME}</h1>
      <p role="status">{volviendo ? `Volviendo a ${codigo ? donde : 'la partida'}…` : `Tenías una partida empezada en ${donde}.`}</p>
      <Aviso />
      {!volviendo && <button className={paneles.principal} onClick={() => void retomar()}>Volver a la partida</button>}
      {seguro ? (
        <>
          <p>Si la dejás, este dispositivo deja de recordarla.</p>
          <button onClick={dejar}>Sí, dejarla</button>
          <button onClick={() => setSeguro(false)}>No, conservarla</button>
        </>
      ) : (
        <button onClick={() => setSeguro(true)}>Dejarla y hacer otra cosa</button>
      )}
      {children}
    </main>
  )
}

function Online({ codigo: delEnlace }: { codigo: string }) {
  const avisar = useMesa((s) => s.avisar)
  const [alias, setAlias] = useState('')
  const [codigo, setCodigo] = useState(delEnlace)
  const [ocupado, setOcupado] = useState<'crear' | 'unirse' | null>(null)

  const hacer = async (que: 'crear' | 'unirse') => {
    if (ocupado) return
    const leido = leerCodigo(codigo)
    if (que === 'unirse' && !leido) return avisar('El código tiene 6 letras o números. También podés abrir el enlace que te mandaron.')
    avisar(null)
    setOcupado(que)
    await (que === 'crear' ? crearSala(alias) : unirse(leido!, alias))
    setOcupado(null)
  }

  const boton = (que: 'crear' | 'unirse', texto: string, espera: string, principal: boolean): ReactNode => (
    <button key={que} value={que} className={principal ? paneles.principal : undefined} aria-disabled={ocupado !== null}>
      {ocupado === que ? espera : texto}
    </button>
  )
  const crear = boton('crear', 'Crear una sala', 'Creando la sala…', !delEnlace)
  const entrar = (
    <div key="entrar" className={css.codigo}>
      <input
        aria-label="Código de la sala"
        placeholder="Código"
        autoComplete="off"
        autoCapitalize="characters"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
      />
      {boton('unirse', 'Unirme', 'Conectando…', !!delEnlace)}
    </div>
  )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const { submitter } = e.nativeEvent as SubmitEvent
        void hacer((submitter as HTMLButtonElement | null)?.value === 'unirse' ? 'unirse' : 'crear')
      }}
    >
      <label className={css.alias}>
        Tu nombre
        <input maxLength={LARGO_ALIAS} autoComplete="off" value={alias} onChange={(e) => setAlias(e.target.value)} />
      </label>
      <Aviso />
      {delEnlace ? [entrar, crear] : [crear, entrar]}
    </form>
  )
}

function EnUnCelular() {
  const empezar = useMesa((s) => s.empezar)
  const avisar = useMesa((s) => s.avisar)
  const [opciones, setOpciones] = useState<Valor>({ jugadores: 4, escenario: 'inicial', puntosParaGanar: PUNTOS_PARA_GANAR })
  const [nombres, setNombres] = useState<string[]>(() => Array.from({ length: 6 }, () => ''))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const elegidos = nombres.slice(0, opciones.jugadores).map((n, i) => n.trim() || `Jugador ${i + 1}`)
        // Con dos iguales no se sabe a quién pasarle el celular.
        const iguales = elegidos.map((n) => n.toLowerCase())
        const repetido = elegidos.find((_, i) => iguales.indexOf(iguales[i]!) !== i)
        if (repetido) avisar(`Hay dos jugadores que se llaman ${repetido}. Cambiá uno de los nombres.`)
        else empezar(opciones, elegidos)
      }}
    >
      <Opciones valor={opciones} alCambiar={setOpciones} />
      <fieldset>
        <legend>Nombres, en orden de turno</legend>
        <div className={css.nombres}>
          {nombres.slice(0, opciones.jugadores).map((nombre, i) => (
            <input
              key={i}
              aria-label={`Nombre del jugador ${i + 1}`}
              placeholder={`Jugador ${i + 1}`}
              maxLength={LARGO_ALIAS}
              autoComplete="off"
              value={nombre}
              onChange={(e) => setNombres(nombres.with(i, e.target.value))}
            />
          ))}
        </div>
      </fieldset>
      <Aviso />
      <button className={paneles.principal}>Empezar partida</button>
    </form>
  )
}
