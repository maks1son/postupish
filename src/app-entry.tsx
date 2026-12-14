import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductRoot } from './components/product/orbit/app-boundary'
import './styles/globals.css'
import './styles/brand.css'

// The student's workspace has its own entry. It needs neither a round trip
// for the landing's external typefaces nor the motion library for its hero.
createRoot(document.getElementById('root')!).render(<StrictMode><ProductRoot /></StrictMode>)
