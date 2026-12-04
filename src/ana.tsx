import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './bilesen/tema.css'
import { Uygulama } from './kabuk/Uygulama'

createRoot(document.getElementById('kok')!).render(
  <StrictMode>
    <Uygulama />
  </StrictMode>,
)
