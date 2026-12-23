// Módulo de 5 y 6 jugadores: otro material y turno emparejado.
import { escenarios, FASE_SOLITARIA, terminarTurno } from './base.ts'
import { pasarA } from './comun.ts'
import { MATERIAL_5_6 } from './constantes.ts'
import type { RuleModule } from './tipos.ts'

/** El jugador 2 es el tercero a la izquierda del que tira (PAR-1). */
const DISTANCIA = 3

export const cincoSeis: RuleModule = {
  id: '5-6',
  boards: (n) => (n === 5 || n === 6 ? escenarios(MATERIAL_5_6) : []),
  actions: {
    'terminar-turno': {
      ...terminarTurno,
      aplicar(s, id, accion) {
        if (s.fase.tipo === 'accion-emparejada') terminarTurno.aplicar(s, id, accion)
        else pasarA(s, (s.turno.de + DISTANCIA) % s.jugadores.length, 'accion-emparejada')
      },
    },
  },
  phases: {
    'accion-emparejada': {
      acciones: FASE_SOLITARIA,
      espera: 'En la segunda parte del turno no se tira ni se comercia con otros jugadores.',
    },
  },
  score: () => 0,
  redact: () => ({}),
  manual: { titulo: '5 y 6 jugadores' },
}
