import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/global.css'
import Hero from './components/Hero.tsx'
import Cursor from './components/Cursor.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Hero />
    <Cursor />
  </StrictMode>,
)
