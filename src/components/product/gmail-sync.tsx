import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowUpRight, ChevronDown, Mail, RefreshCw, Unplug } from 'lucide-react'
import type { Participation } from './season-data'
import { applyMailEvidence } from './gmail-evidence'
import { trackingProviders, isTrackingEvidence, providerForEvidence, type TrackingEvidence } from './tracking-providers'

const remoteOrigin = (import.meta.env.VITE_GMAIL_API_ORIGIN || '').replace(/\/$/, '')
const apiConfigured = !!remoteOrigin || ['http://127.0.0.1:5173', 'http://localhost:5173'].includes(window.location.origin)
const endpoint = (action: string) => `${remoteOrigin}/api/gmail/${action}`
const sessionKey = 'postupish.gmail.session.v1'
type SyncState = { configured: boolean; connected: boolean; lastChecked: string | null; error: string | null; evidence: TrackingEvidence[]; syncing: boolean; providers?: { id: string; name: string; confirmations: number }[] }
export function useGmailSync(setParticipation: Dispatch<SetStateAction<Participation[]>>, dismissedIds: string[]) {
  const token = useRef<string>('')
  const closeConnect = useRef<(() => void) | null>(null)
  useEffect(() => { try { token.current = sessionStorage.getItem(sessionKey) || '' } catch { /* A session can still live in memory. */ } return () => closeConnect.current?.() }, [])
  const auth = (): Record<string, string> => remoteOrigin && token.current ? { Authorization: `Bearer ${token.current}` } : {}
  const [state, setState] = useState<SyncState | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)
  const [availability, setAvailability] = useState<'loading' | 'available' | 'unavailable'>('loading')
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!apiConfigured) { setAvailability('unavailable'); setState(null); setRequestError(null); return }
    try {
      const response = await fetch(endpoint('status'), { headers: auth(), cache: 'no-store', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) { setAvailability('unavailable'); setState(null); setRequestError(null); return }
      const data = await response.json() as SyncState
      if (typeof data.connected !== 'boolean' || !Array.isArray(data.evidence)) throw new Error('Не удалось получить состояние подключения.')
      if (signal?.aborted) return
      setAvailability('available'); setState(data); setRequestError(null)
      const events = data.connected ? data.evidence.filter(isTrackingEvidence).filter(event => !dismissedIds.includes(providerForEvidence(event)?.id || '')) : []
      if (events.length) setParticipation(entries => applyMailEvidence(entries, events))
    } catch { if (!signal?.aborted) { setAvailability('unavailable'); setState(null); setRequestError('Не удалось связаться с почтовым сервисом. Повтори позже.') } }
  }, [setParticipation, dismissedIds])
  useEffect(() => {
    const controller = new AbortController(); void refresh(controller.signal)
    const retry = () => { if (!document.hidden) void refresh(controller.signal) }
    window.addEventListener('online', retry)
    window.addEventListener('focus', retry)
    return () => { controller.abort(); window.removeEventListener('online', retry); window.removeEventListener('focus', retry) }
  }, [refresh])
  useEffect(() => {
    if (availability !== 'available') return
    const controller = new AbortController()
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(controller.signal) }, 30000)
    return () => { window.clearInterval(timer); controller.abort() }
  }, [availability, refresh])
  async function act(action: 'sync' | 'disconnect') {
    try {
      const response = await fetch(endpoint(action), { method: 'POST', headers: auth(), signal: AbortSignal.timeout(120000) });
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Сервис синхронизации недоступен. Повтори позже.')
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.')
      if(action === 'disconnect') { token.current=''; try { sessionStorage.removeItem(sessionKey) } catch { /* Memory session cleared. */ } }
      await refresh()
    } catch (e) { setRequestError(e instanceof TypeError || !(e instanceof Error) ? 'Не удалось связаться с почтовым сервисом. Повтори позже.' : e.message) }
  }
  function connect() {
    if (!remoteOrigin) { window.location.assign(endpoint('connect')); return }
    closeConnect.current?.()
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2,'0')).join('')
    const popup = window.open(`${endpoint('connect')}?nonce=${nonce}`, 'postupish-gmail', 'popup,width=560,height=720')
    if (!popup) { setRequestError('Разреши всплывающее окно для подключения Google.'); return }
    const cleanup = () => { window.removeEventListener('message', receive); clearInterval(poll); closeConnect.current=null }
    const receive = (event: MessageEvent) => {
      if (event.origin !== remoteOrigin || event.source !== popup || event.data?.type !== 'postupish:gmail-connected' || event.data.nonce !== nonce || !/^[a-f0-9]{64}$/.test(event.data.token)) return
      token.current=event.data.token
      try { sessionStorage.setItem(sessionKey,token.current) } catch { /* Keep the token in memory if storage is blocked. */ }
      cleanup(); popup.close(); void refresh()
    }
    window.addEventListener('message',receive)
    const poll=window.setInterval(()=>{if(popup.closed)cleanup()},1000)
    closeConnect.current=cleanup
  }
  return { state, error: requestError, availability, refresh, act, connect }
}
export type GmailSync = ReturnType<typeof useGmailSync>
export default function GmailConnection({ sync }: { sync: GmailSync }) {
  const [busy, setBusy] = useState(false)
  const [setup, setSetup] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { state } = sync
  const run = async (action: 'sync' | 'disconnect') => { setBusy(true); await sync.act(action); setBusy(false) }
  return <section className={`a-gmail ${expanded ? 'is-expanded' : ''}`} aria-label="Автоматическое отслеживание Gmail">
    <div className="a-gmail-icon"><Mail size={19} /></div><div className="a-gmail-copy"><h2>{sync.availability === 'loading' ? 'Проверяем подключение…' : sync.availability === 'unavailable' ? 'Почтовая синхронизация недоступна' : state?.connected ? 'Gmail подключён' : 'Подключи автотрекинг'}</h2></div>
    <div className="a-gmail-actions">{sync.availability === 'unavailable' ? <button onClick={() => setSetup(!setup)} aria-expanded={setup}>Подробнее <ChevronDown size={17} /></button> : sync.availability === 'loading' ? null : state?.connected ? <><button disabled={busy || state.syncing} aria-label="Проверить письма Gmail" onClick={() => void run('sync')}><RefreshCw size={17} />{busy || state.syncing ? 'Проверяем' : 'Обновить'}</button><button className="a-gmail-expand" aria-label="Настройки Gmail" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><ChevronDown size={19} /></button></> : state?.configured ? <button onClick={sync.connect}>Подключить <ArrowUpRight size={17} /></button> : <button onClick={() => setSetup(!setup)}>Настроить <ArrowUpRight size={17} /></button>}</div>
    {expanded && state?.connected && <div className="a-gmail-details"><p>{state.lastChecked ? `Проверено ${new Date(state.lastChecked).toLocaleString('ru-RU')}` : 'Первая проверка писем…'}. Подтверждения проверяются автоматически каждые 5 минут.</p><div className="a-provider-list" aria-label="Источники автотрекинга">{trackingProviders.map(provider => { const count = state.providers?.find(p => p.id === provider.id)?.confirmations || 0; return <span key={provider.id}>{provider.name}<small>{count ? 'Найдены письма' : 'Проверка включена'}</small></span> })}</div><button className="a-disconnect" disabled={busy} onClick={() => void run('disconnect')}><Unplug size={16} />Отключить Gmail</button></div>}
    {(sync.error || state?.error) && <p className="a-gmail-error" role="status">{sync.error || state?.error}</p>}
    {setup && <div className="a-gmail-setup"><strong>{!apiConfigured ? 'Почтовый сервис ещё не подключён к сайту' : sync.availability === 'unavailable' ? 'Временно нет связи с почтовым сервисом' : 'Нужна настройка подключения Google'}</strong><p>{!apiConfigured ? 'Календарь и выбор олимпиад доступны. Автоматические подтверждения появятся после подключения сервиса.' : sync.availability === 'unavailable' ? 'Календарь работает. Новые подтверждения из писем появятся после восстановления подключения.' : 'После настройки владельцем сервиса здесь появится безопасный вход в Gmail.'}</p>{apiConfigured && sync.availability === 'unavailable' && <button onClick={() => void sync.refresh()}>Проверить подключение</button>}<p>Разрешение Google даёт чтение Gmail. Сайт ищет письма пяти олимпиад от доменов организаторов. Пароль в «Поступишь» не вводится.</p></div>}
  </section>
}
