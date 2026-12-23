import { useMesa } from '../store/mesa.ts'
import { Inicio } from './screens/Inicio.tsx'
import { Partida } from './screens/Partida.tsx'

export function App() {
  const mesa = useMesa((s) => s.mesa)
  return mesa ? <Partida mesa={mesa} /> : <Inicio />
}
