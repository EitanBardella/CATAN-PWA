import { crearAnfitrion } from '../../src/net/anfitrion.ts'
import type { Arbitro } from '../../src/net/anfitrion.ts'
import { crearInvitado } from '../../src/net/invitado.ts'
import type { EstadoInvitado, Invitado } from '../../src/net/invitado.ts'
import type { Opciones } from '../../src/net/protocolo.ts'
import { enMemoria } from '../../src/net/transporte.ts'
import type { Conexion } from '../../src/net/transporte.ts'

/** Deja llegar todos los mensajes en vuelo. */
export const llegar = () => new Promise<void>((r) => setImmediate(r))

export interface Jugador {
  invitado: Invitado
  estado: EstadoInvitado
  avisos: string[]
  /** Todo lo que le llegó, tal como viajó. */
  recibido: string[]
  conexion: Conexion
  volver(): Promise<void>
  /** Como si recargara la página: se olvida de todo menos del token. */
  recargar(): Promise<void>
}

export const SEMILLA = 'semilla-que-no-sale-del-anfitrion'

export function abrirSala(semilla = SEMILLA) {
  const red = enMemoria()
  /** Lo último que guardó, tal como queda en el disco. */
  let guardado = ''
  const nuevo = (previo?: Arbitro) => crearAnfitrion(() => semilla, (a) => (guardado = JSON.stringify(a)), previo)
  let anfitrion = nuevo()
  const jugadores: Jugador[] = []
  let lista = red.abrir('SALA', (c) => anfitrion.conectar(c))

  /** Se le cierra la app a quien hospeda, sin despedirse, y la vuelve a abrir. Los demás quedan cortados. */
  async function recargarAnfitrion(): Promise<void> {
    const disco = guardado
    ;(await lista)()
    await llegar()
    anfitrion = nuevo(JSON.parse(disco) as Arbitro)
    lista = red.abrir('SALA', (c) => anfitrion.conectar(c))
    await lista
  }

  async function sumar(alias: string): Promise<Jugador> {
    await lista
    const j = { estado: { lobby: null, partida: null, reaccion: null, chat: [], esperando: false, cortada: null }, avisos: [], recibido: [] } as unknown as Jugador
    const token = `token-de-prueba-${jugadores.length}-${alias}`
    const presentar = () => {
      const yo = crearInvitado(alias, (e) => j.invitado === yo && (j.estado = e), (a) => j.avisos.push(a), token)
      j.invitado = yo
    }
    presentar()
    j.recargar = async () => {
      const vieja = j.conexion
      j.estado = { lobby: null, partida: null, reaccion: null, chat: [], esperando: false, cortada: null }
      presentar()
      vieja.cerrar()
      await llegar()
      await j.volver()
    }
    j.volver = async () => {
      const c = await red.unirse('SALA')
      j.conexion = c
      j.invitado.conectar(c)
      const original = c.alRecibir
      c.alRecibir = (texto) => {
        j.recibido.push(texto)
        original(texto)
      }
      await llegar()
    }
    await j.volver()
    jugadores.push(j)
    return j
  }

  /** PREP-1: tira cada uno el suyo hasta que se sabe quién empieza. En la revancha puede haber cambiado de asiento. */
  async function sortear(): Promise<void> {
    for (;;) {
      const { fase } = jugadores[0]!.estado.partida!.vista
      if (fase.tipo !== 'sorteo') return
      jugadores.find((j) => j.estado.partida!.vista.yo.id === fase.pendientes[0])!.invitado.enviar({ tipo: 'tirar-inicial' })
      await llegar()
    }
  }

  /** Una sala con todos listos y la partida empezada, ya sorteado quién empieza. */
  async function completar(opciones: Opciones, conSorteo = true): Promise<void> {
    const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
    await sumar(nombres[0]!)
    anfitrion.cambiarOpciones(opciones)
    for (let i = 1; i < opciones.jugadores; i++) (await sumar(nombres[i]!)).invitado.preparar({ listo: true })
    await llegar()
    const motivo = anfitrion.empezar()
    if (motivo) throw new Error(motivo)
    await llegar()
    if (conSorteo) await sortear()
  }

  return {
    red,
    get anfitrion() {
      return anfitrion
    },
    jugadores,
    sumar,
    completar,
    sortear,
    recargarAnfitrion,
  }
}
