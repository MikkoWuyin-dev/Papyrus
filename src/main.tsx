import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installAppFonts } from './lib/fonts'
import { installer } from './lib/install'

// Lets the font picker in Reading settings show each font in its own style.
installAppFonts()

// Catch Chrome's "can be installed" event early, before any screen has drawn.
installer.attach(window)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
