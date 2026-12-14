import { Component, type ReactNode } from 'react'
import { BrandLogo } from '@/components/ui/brand-logo'
import { sitePath } from '@/lib/site-path'
import { screen } from './screen'
import './app-boundary.css'

// This lightweight sheet also works if an application chunk fails to arrive.
// It never reads, rewrites or resets the workspace to recover from an error.
function EntrySheet({ failed = false }: { failed?: boolean }) {
  return <main className="orbit-entry-sheet">
    <BrandLogo compact />
    {failed ? <section role="alert">
      <h1>Не удалось открыть раздел</h1>
      <p>Попробуй загрузить страницу ещё раз.</p>
      <div>
        <button type="button" onClick={() => window.location.reload()}>Повторить</button>
        {(location.hash || location.search) && <a href={sitePath('app/')}>На главную</a>}
      </div>
    </section> : <p role="status">Открываем приложение…</p>}
  </main>
}

class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <EntrySheet failed />
    return this.props.children
  }
}

const ProductApp = screen(() => import('../product-app'), <EntrySheet />)

export function ProductRoot() {
  return <AppBoundary><ProductApp /></AppBoundary>
}
