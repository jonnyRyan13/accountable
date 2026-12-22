import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/pipeline.css'
import './styles/dashboard.css'
import './styles/signin.css'
import './styles/topbar.css'
import './styles/menu.css'
import App from './App'
import { followDevice } from './lib/theme'

// While System is the chosen theme, the page keeps in step with the device (THEME-5).
followDevice()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
