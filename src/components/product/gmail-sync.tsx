import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowUpRight, ChevronDown, Mail, RefreshCw, Unplug } from 'lucide-react'
import type { Participation } from './season-data'
import { applyMailEvidence } from './gmail-evidence'
import { trackingProviders, type TrackingEvidence } from './tracking-providers'

type SyncState = { configured: boolean; connected: boolean; lastChecked: string | null; error: string | null; evidence: TrackingEvidence[]; syncing: boolean; providers?: { id: string; name: string; confirmations: number }[] }
export function useGmailSync(setParticipation: Dispatch<SetStateAction<Participation[]>>) {
  const [state, setState] = useState<SyncState | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)
  async function refresh() {
    try {
      const response = await fetch('/api/gmail/status', { cache: 'no-store' })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Автотрекинг доступен при локальном запуске pnpm dev.')
      const data = await response.json() as SyncState; setState(data); setRequestError(null)
      const events = data.connected ? data.evidence : []
      if (events.length) setParticipation(entries => applyMailEvidence(entries, events))
    } catch (e) { setRequestError(e instanceof Error ? e.message : 'Не удалось проверить подключение.') }
  }
  useEffect(() => {
    void refresh(); const timer = window.setInterval(() => void refresh(), 30000)
    return () => window.clearInterval(timer)
  }, [setParticipation])
  async function act(action: 'sync' | 'disconnect') {
    try {
      const response = await fetch(`/api/gmail/${action}`, { method: 'POST' }); const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.')
      await refresh()
    } catch (e) { setRequestError(e instanceof Error ? e.message : 'Ошибка подключения.') }
  }
  return { state, error: requestError, act }
}
export type GmailSync = ReturnType<typeof useGmailSync>
export default function GmailConnection({ sync }: { sync: GmailSync }) {
  const [busy, setBusy] = useState(false)
  const [setup, setSetup] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { state } = sync
  const run = async (action: 'sync' | 'disconnect') => { setBusy(true); await sync.act(action); setBusy(false) }
  return <section className={`a-gmail ${expanded ? 'is-expanded' : ''}`} aria-label="Автоматическое отслеживание Gmail">
    <div className="a-gmail-icon"><Mail size={19} /></div><div className="a-gmail-copy"><h2>{state?.connected ? 'Gmail подключён' : 'Подключи автотрекинг'}</h2></div>
    <div className="a-gmail-actions">{state?.connected ? <><button disabled={busy || state.syncing} aria-label="Проверить письма Gmail" onClick={() => void run('sync')}><RefreshCw size={17} />{busy || state.syncing ? 'Проверяем' : 'Обновить'}</button><button className="a-gmail-expand" aria-label="Настройки Gmail" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><ChevronDown size={19} /></button></> : state?.configured ? <a href="/api/gmail/connect">Подключить <ArrowUpRight size={17} /></a> : <button onClick={() => setSetup(!setup)}>Настроить <ArrowUpRight size={17} /></button>}</div>
    {expanded && state?.connected && <div className="a-gmail-details"><p>{state.lastChecked ? `Проверено ${new Date(state.lastChecked).toLocaleString('ru-RU')}` : 'Первая проверка писем…'}. Проверяем каждые 5 минут, пока работает локальный сервер.</p><div className="a-provider-list" aria-label="Источники автотрекинга">{trackingProviders.map(provider => { const count = state.providers?.find(p => p.id === provider.id)?.confirmations || 0; return <span key={provider.id}>{provider.name}<small>{count ? 'Найдены письма' : 'Проверка включена'}</small></span> })}</div><button className="a-disconnect" disabled={busy} onClick={() => void run('disconnect')}><Unplug size={16} />Отключить Gmail</button></div>}
    {(sync.error || state?.error) && <p className="a-gmail-error" role="status">{sync.error || state?.error}</p>}
    {setup && <div className="a-gmail-setup"><strong>Нужна настройка подключения Google</strong><p>После настройки владельцем сервиса здесь появится безопасный вход в Gmail.</p><p>Разрешение Google даёт чтение Gmail. Сайт ищет письма пяти олимпиад от доменов организаторов. Пароль в «Поступишь» не вводится.</p></div>}
  </section>
}
