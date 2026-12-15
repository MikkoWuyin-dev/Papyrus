import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startFontCache } from './lib/fontCache'
import { installAppFonts } from './lib/fonts'
import { installer } from './lib/install'
import { armSplashFailsafe } from './lib/splash'

// Lets the font picker in Reading settings show each font in its own style.
installAppFonts()
// Copy the reading fonts into memory now, so books never wait on the network for them.
startFontCache()

// Never let the loading screen hide the app for long if something goes wrong.
armSplashFailsafe()

// Catch Chrome's "can be installed" event early, before any screen has drawn.
installer.attach(window)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
