import { crearAnfitrion } from '../../src/net/anfitrion.ts'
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
}

export const SEMILLA = 'semilla-que-no-sale-del-anfitrion'

export function abrirSala(semilla = SEMILLA) {
  const red = enMemoria()
  const anfitrion = crearAnfitrion(() => semilla)
  const jugadores: Jugador[] = []
  const lista = red.abrir('SALA', (c) => anfitrion.conectar(c))

  async function sumar(alias: string): Promise<Jugador> {
    await lista
    const j = { estado: { lobby: null, partida: null, esperando: false, cortada: null }, avisos: [], recibido: [] } as unknown as Jugador
    j.invitado = crearInvitado(alias, (e) => (j.estado = e), (a) => j.avisos.push(a))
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

  /** Una sala con todos listos y la partida empezada. */
  async function completar(opciones: Opciones): Promise<void> {
    const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Euge', 'Fede']
    await sumar(nombres[0]!)
    anfitrion.cambiarOpciones(opciones)
    for (let i = 1; i < opciones.jugadores; i++) (await sumar(nombres[i]!)).invitado.preparar({ listo: true })
    await llegar()
    const motivo = anfitrion.empezar()
    if (motivo) throw new Error(motivo)
    await llegar()
  }

  return { red, anfitrion, jugadores, sumar, completar }
}
