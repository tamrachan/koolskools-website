import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource-variable/noto-sans'
import '@fontsource-variable/fredoka'
import '@fontsource-variable/shantell-sans/full.css'
import '@fontsource/darumadrop-one'
import '@fontsource/gochi-hand'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
