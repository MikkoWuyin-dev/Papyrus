import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { browserAppFonts, keepAppFontsOnCopies } from './lib/appFonts'
import { fontCache, startFontCache } from './lib/fontCache'
import { installAppFonts } from './lib/fonts'
import { installer } from './lib/install'

// Lets the font picker in Reading settings show each font in its own style.
installAppFonts()
// Copy the reading fonts into memory now, so books never wait on the network for them.
startFontCache()
// Once those copies are in, the app's own text (menus, headings) reads from them too.
keepAppFontsOnCopies({ cache: fontCache, ...browserAppFonts() })

// Catch Chrome's "can be installed" event early, before any screen has drawn.
installer.attach(window)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
