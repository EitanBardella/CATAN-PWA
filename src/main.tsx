import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { vigilarToques } from './ui/toques'
import './ui/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('Falta el elemento #root en index.html')

vigilarToques()
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
