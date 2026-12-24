import { useEffect, useSyncExternalStore } from 'react'
import { mantenerDespierta } from '../pwa/pantalla.ts'
import { useMesa } from '../store/mesa.ts'
import { leerCodigo } from '../store/sala.ts'
import { Manual } from './manual/Manual.tsx'
import { SalirDeLaApp } from './panels/Salir.tsx'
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
  // Si se bloquea la pantalla, el celular corta la conexión. En un solo celular no hace falta.
  const online = sala !== null
  useEffect(() => (online ? mantenerDespierta() : undefined), [online])
  return (
    <>
      {mesa ? <Partida mesa={mesa} /> : sala ? <Sala sala={sala} /> : <Inicio key={codigo} codigo={codigo} />}
      {!mesa && !sala && <SalirDeLaApp />}
      <Manual />
    </>
  )
}
