import { sitePath } from '@/lib/site-path'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
const Concept = React.lazy(() => import('./components/concept/concept'))
const ProductApp = React.lazy(() => import('./components/product/product-app'))
import './styles/globals.css'
import './styles/feature-cards.css'
import './styles/brand.css'

import './styles/minimal-sections.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{window.location.pathname === sitePath('app') || window.location.pathname.startsWith(sitePath('app/')) ? <React.Suspense fallback={<div role="status" style={{ padding: 32 }}>Загружаем…</div>}><ProductApp /></React.Suspense> : window.location.pathname.replace(/\/$/, '') === sitePath('concept') ? <React.Suspense fallback={null}><Concept /></React.Suspense> : <App />}</React.StrictMode>,
)
