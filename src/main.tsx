import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ProductApp from './components/product/product-app'
import './styles/globals.css'
import './styles/feature-cards.css'
import './styles/brand.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{window.location.pathname === '/app' || window.location.pathname.startsWith('/app/') ? <ProductApp /> : <App />}</React.StrictMode>,
)

import './styles/minimal-sections.css'
