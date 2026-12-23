// Entrada pública del motor. Se implementa en la Fase 1 (ver docs/plan.md y docs/reglas.md).
export const RECURSOS = ['madera', 'ladrillo', 'lana', 'trigo', 'mineral'] as const
export type Recurso = (typeof RECURSOS)[number]
