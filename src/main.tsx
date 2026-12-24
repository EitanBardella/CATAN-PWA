import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { prepararPwa } from './pwa/instalar'
import { despertarSonido } from './pwa/sonido'
import { alAbrir } from './store/sala'
import { App } from './ui/App'
import { vigilarAtras } from './ui/atras'
import { vigilarToques } from './ui/toques'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-700.css'
import './ui/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('Falta el elemento #root en index.html')

vigilarToques()
vigilarAtras()
void prepararPwa()
addEventListener('click', despertarSonido, true)
alAbrir(location.hash)
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
