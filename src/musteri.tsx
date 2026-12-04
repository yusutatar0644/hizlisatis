import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './bilesen/tema.css'
import { MusteriEkrani } from './kabuk/satis/MusteriEkrani'

createRoot(document.getElementById('kok')!).render(
  <StrictMode>
    <MusteriEkrani />
  </StrictMode>,
)
