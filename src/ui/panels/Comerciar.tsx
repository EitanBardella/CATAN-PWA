import { useState } from 'react'
import { RECURSOS, tasa } from '../../engine/index.ts'
import type { PlayerView, Recurso } from '../../engine/index.ts'
import { useMesa } from '../../store/mesa.ts'
import { IconoRecurso } from '../dibujos.tsx'
import { contar } from '../textos.ts'
import { Hoja } from './Hoja.tsx'
import css from './paneles.module.css'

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

/** Banco y puertos, con la mejor tasa ya aplicada. */
export function Comerciar({ vista, alCerrar }: { vista: PlayerView; alCerrar(): void }) {
  const enviar = useMesa((s) => s.enviar)
  const avisar = useMesa((s) => s.avisar)
  const [doy, setDoy] = useState<Recurso | null>(null)
  const [pido, setPido] = useState<Recurso | null>(null)
  const { mano, id } = vista.yo
  const pide = (r: Recurso) => tasa(vista, id, r)

  return (
    <Hoja titulo="Comerciar con el banco" alCerrar={alCerrar}>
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
    </Hoja>
  )
}
