import { sitePath } from '@/lib/site-path'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ProductRoot } from './components/product/orbit/app-boundary'
const Concept = React.lazy(() => import('./components/concept/concept'))
import './styles/globals.css'
import './styles/feature-cards.css'
import './styles/brand.css'

import './styles/minimal-sections.css'

const isProduct = location.pathname === sitePath('app') || location.pathname.startsWith(sitePath('app/'))
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isProduct ? <ProductRoot />
      : location.pathname.replace(/\/$/, '') === sitePath('concept')
        ? <React.Suspense fallback={null}><Concept /></React.Suspense> : <App />}
  </React.StrictMode>,
)
