import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowUpRight, Mail, RefreshCw, Unplug } from 'lucide-react'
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
  const { state } = sync
  const run = async (action: 'sync' | 'disconnect') => { setBusy(true); await sync.act(action); setBusy(false) }
  return <section className="a-gmail" aria-label="Автоматическое отслеживание Gmail"><div className="a-gmail-icon"><Mail size={22} /></div><div className="a-gmail-copy"><h2>{state?.connected ? 'Gmail подключён' : 'Пусть заявка обновляется сама'}</h2><p>{state?.connected ? `Основные олимпиады · ${state.lastChecked ? `проверено ${new Date(state.lastChecked).toLocaleString('ru-RU')}` : 'Первая проверка писем…'}` : 'Высшая проба, СПбГУ, Ломоносов, НТО и Политехническая — по письмам организаторов.'}</p>{state?.connected && <small>{state.evidence.length ? `Распознано подтверждений: ${state.evidence.length}` : 'Подтверждений пока нет. Статус не меняем.'} · проверка каждые 5 минут, пока работает локальный сервер</small>}</div><div className="a-gmail-actions">{state?.connected ? <><button disabled={busy || state.syncing} onClick={() => void run('sync')}><RefreshCw size={15} />{busy || state.syncing ? 'Проверяем…' : 'Проверить'}</button><button disabled={busy} aria-label="Отключить Gmail" onClick={() => void run('disconnect')}><Unplug size={17} /></button></> : state?.configured ? <a href="/api/gmail/connect">Подключить Gmail <ArrowUpRight size={17} /></a> : <button onClick={() => setSetup(!setup)}>Настроить Gmail <ArrowUpRight size={17} /></button>}</div>
    {state?.connected && <div className="a-provider-list" aria-label="Источники автотрекинга">{trackingProviders.map(provider => { const count = state.providers?.find(p => p.id === provider.id)?.confirmations || 0; return <span key={provider.id} className={count ? 'has-evidence' : ''}>{provider.name}<small>{count ? 'Есть подтверждения' : 'Проверяем письма'}</small></span> })}</div>}
    {(sync.error || state?.error) && <p className="a-gmail-error" role="status">{sync.error || state?.error}</p>}
    {setup && <div className="a-gmail-setup"><strong>Нужна настройка подключения Google</strong><p>Подключение Google ещё не подготовлено. После настройки владельцем сервиса здесь появится безопасный вход в Gmail.</p><p>Google запрашивает доступ на чтение Gmail. Сайт ищет письма пяти олимпиад от доменов их организаторов. Пароль в «Поступишь» не вводится.</p></div>}
  </section>
}
