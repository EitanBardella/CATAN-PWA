import { useSyncExternalStore } from 'react'
import { useMesa } from '../store/mesa.ts'
import { leerCodigo } from '../store/sala.ts'
import { Inicio } from './screens/Inicio.tsx'
import { Partida } from './screens/Partida.tsx'
import { Sala } from './screens/Sala.tsx'

function alCambiarEnlace(avisar: () => void) {
  addEventListener('hashchange', avisar)
  return () => removeEventListener('hashchange', avisar)
}

export function App() {
  const mesa = useMesa((s) => s.mesa)
  const sala = useMesa((s) => s.sala)
  const codigo = useSyncExternalStore(alCambiarEnlace, () => leerCodigo(location.hash)) ?? ''
  if (mesa) return <Partida mesa={mesa} />
  return sala ? <Sala sala={sala} /> : <Inicio key={codigo} codigo={codigo} />
}
