import { useEffect, useState, useCallback } from 'react'
import { Check, ChevronRight, Download, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react'
import { isTrackingEvidence, type TrackingEvidence } from './tracking-providers'
import { sitePath } from '@/lib/site-path'

type Props = {
  onUpdateEvidence: (opportunityId: string, evidence: TrackingEvidence) => void
  verifiedCount: number
}

type ToastInfo = {
  id: number
  type: 'download' | 'success'
  message: string
}

export default function ExtensionSync({ onUpdateEvidence, verifiedCount }: Props) {
  const [installed, setInstalled] = useState(false)
  const [version, setVersion] = useState<string | null>(null)
  const [lastSync, setLastSync] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [toast, setToast] = useState<ToastInfo | null>(null)

  // Автозакрытие уведомления через 5 секунд
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  const showToast = useCallback((type: 'download' | 'success', message: string) => {
    setToast({ id: Date.now(), type, message })
  }, [])

  const downloadExtensionZip = useCallback(() => {
    try {
      const url = sitePath('/downloads/postupish-tracker-extension.zip')
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'postupish-tracker-extension.zip')
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      showToast(
        'download',
        'Архив postupish-tracker-extension.zip скачивается в папку «Загрузки». Распакуйте его и загрузите в chrome://extensions'
      )
    } catch {
      window.open(sitePath('/downloads/postupish-tracker-extension.zip'), '_blank')
      showToast(
        'download',
        'Загрузка архива началась. Проверьте папку «Загрузки» вашего браузера.'
      )
    }
  }, [showToast])

  const requestSync = useCallback(() => {
    setSyncing(true)
    window.postMessage({ type: 'POSTUPISH_SYNC_REQUEST' }, '*')
    setTimeout(() => {
      setSyncing(false)
      showToast('success', 'Синхронизация с браузерным расширением выполнена!')
    }, 800)
  }, [showToast])

  const triggerDemo = useCallback(() => {
    setSyncing(true)
    const now = new Date().toISOString()
    const demoItems: TrackingEvidence[] = [
      {
        opportunityId: 'hse',
        messageId: 'cabinet-hse-vp-2026-90412',
        receivedAt: now,
        phase: 'waiting-round',
        season: '2026/2027',
        source: 'extension-hse',
        portalName: 'Высшая проба (ВШЭ)',
        cabinetUrl: 'https://olymp.hse.ru/mmo/cabinet',
        participantCode: 'ВП-2026-90412',
        details: 'Регистрация подтверждена: Математика, Информатика. Статус: допущен к отборочному туру',
      },
      {
        opportunityId: 'spbu',
        messageId: 'cabinet-spbu-2026-3184',
        receivedAt: now,
        phase: 'submitted',
        season: '2026/2027',
        source: 'extension-spbu',
        portalName: 'Олимпиада СПбГУ',
        cabinetUrl: 'https://cabinet.spbu.ru/olympiad/',
        participantCode: 'СПбГУ-3184',
        details: 'Заявка подана. Документы участника проверены оргкомитетом',
      },
      {
        opportunityId: 'lomonosov',
        messageId: 'cabinet-msu-lom-7719',
        receivedAt: now,
        phase: 'round-submitted',
        season: '2026/2027',
        source: 'extension-lomonosov',
        portalName: 'Олимпиада «Ломоносов» (МГУ)',
        cabinetUrl: 'https://olymp.msu.ru/profile/applications',
        participantCode: 'ЛОМ-МГУ-7719',
        details: 'Работа 1-го тура отправлена на проверку. Ждём результатов',
      },
      {
        opportunityId: 'nto',
        messageId: 'cabinet-talent-nto-5501',
        receivedAt: now,
        phase: 'waiting-round',
        season: '2026/2027',
        source: 'extension-nto',
        portalName: 'НТО / Платформа «Талант»',
        cabinetUrl: 'https://talent.kruzhok.org/competitions/nto-2026',
        participantCode: 'НТО-5501-ИИ',
        details: 'Профиль: Искусственный интеллект. Команда сформирована',
      },
    ]

    for (const item of demoItems) {
      if (isTrackingEvidence(item)) {
        onUpdateEvidence(item.opportunityId!, item)
      }
    }
    setLastSync(now)

    if (installed) {
      window.postMessage({ type: 'POSTUPISH_DEMO_TRIGGER' }, '*')
    }

    showToast(
      'success',
      'Демо-синхронизация выполнена! 4 олимпиады (ВШЭ, СПбГУ, МГУ, НТО) подтверждены в личных кабинетах.'
    )
    setTimeout(() => setSyncing(false), 400)
  }, [installed, onUpdateEvidence, showToast])

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== window || !event.data || typeof event.data !== 'object') return

      if (event.data.type === 'POSTUPISH_EXT_AVAILABLE') {
        setInstalled(true)
        if (event.data.version) setVersion(String(event.data.version))
        requestSync()
      }

      if (event.data.type === 'POSTUPISH_SYNC_RESPONSE' && event.data.success) {
        setInstalled(true)
        if (event.data.version) setVersion(String(event.data.version))
        if (event.data.lastSync) setLastSync(String(event.data.lastSync))

        const list = Array.isArray(event.data.evidence) ? event.data.evidence : []
        for (const item of list) {
          if (isTrackingEvidence(item) && item.opportunityId) {
            onUpdateEvidence(item.opportunityId, item)
          }
        }
        setSyncing(false)
      }
    }

    function handleDocEvent(event: Event) {
      const custom = event as CustomEvent
      setInstalled(true)
      if (custom.detail?.version) setVersion(String(custom.detail.version))
      requestSync()
    }

    window.addEventListener('message', handleMessage)
    document.addEventListener('postupish:extension-ready', handleDocEvent)

    // Первичный пинг
    window.postMessage({ type: 'POSTUPISH_PING' }, '*')
    const t = setTimeout(() => {
      window.postMessage({ type: 'POSTUPISH_PING' }, '*')
    }, 400)

    return () => {
      window.removeEventListener('message', handleMessage)
      document.removeEventListener('postupish:extension-ready', handleDocEvent)
      clearTimeout(t)
    }
  }, [onUpdateEvidence, requestSync])

  return (
    <>
      <div className={`a-ext-banner ${installed ? 'is-connected' : 'is-standby'}`}>
        <div className="a-ext-icon-wrap">
          <ShieldCheck size={20} className="a-ext-shield" />
          <span className={`a-ext-beacon ${installed ? 'is-live' : ''}`} />
        </div>

        <div className="a-ext-content">
          <div className="a-ext-headline">
            <strong>{installed ? 'Браузерный трекер олимпиад активен' : 'Браузерный трекер личных кабинетов'}</strong>
            {installed && version && <span className="a-ext-version">v{version}</span>}
          </div>
          <p className="a-ext-sub">
            {installed
              ? `Синхронизировано подтверждений: ${verifiedCount}${lastSync ? ` · Обновлено: ${new Date(lastSync).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}` : ''}. Без паролей и задержек почты.`
              : 'Автоматический сбор статусов из личных кабинетов «Высшей пробы», СПбГУ, МГУ, НТО и ЕСР.'}
          </p>
        </div>

        <div className="a-ext-actions">
          <button
            type="button"
            className="a-ext-download-btn"
            onClick={downloadExtensionZip}
            title="Скачать zip-архив расширения в Загрузки"
          >
            <Download size={14} />
            <span>Скачать расширение (.zip)</span>
          </button>

          <button
            type="button"
            className="a-ext-demo-btn"
            onClick={triggerDemo}
            title="Попробовать демо-синхронизацию олимпиад"
          >
            <Sparkles size={13} />
            <span>Проверить демо</span>
          </button>

          {installed ? (
            <button
              type="button"
              className="a-ext-sync-btn"
              onClick={requestSync}
              disabled={syncing}
              title="Запросить свежие данные из расширения"
            >
              <RefreshCw size={14} className={syncing ? 'is-spinning' : ''} />
              <span>{syncing ? 'Проверка...' : 'Синхронизировать'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="a-ext-install-btn"
              onClick={() => setModalOpen(true)}
              title="Открыть инструкцию по установке"
            >
              <span>Инструкция</span>
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Всплывающее уведомление (Toast) */}
      {toast && (
        <aside className="a-ext-toast" role="status" aria-live="polite">
          <div className={`a-ext-toast-icon is-${toast.type}`}>
            {toast.type === 'download' ? <Download size={18} /> : <Check size={18} />}
          </div>
          <div className="a-ext-toast-text">
            <strong>{toast.type === 'download' ? 'Файл скачивается в «Загрузки»' : 'Статусы подтверждены'}</strong>
            <p>{toast.message}</p>
          </div>
          <button className="a-ext-toast-close" onClick={() => setToast(null)} aria-label="Закрыть уведомление">
            <X size={15} />
          </button>
        </aside>
      )}

      {/* Модальное окно установки */}
      {modalOpen && (
        <div className="a-ext-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="a-ext-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <header className="a-ext-modal-header">
              <div className="a-ext-modal-title-group">
                <ShieldCheck size={24} className="a-ext-modal-icon" />
                <h2 id="modal-title">Подключение трекера олимпиад</h2>
              </div>
              <button className="a-ext-modal-close" onClick={() => setModalOpen(false)} aria-label="Закрыть">
                <X size={18} />
              </button>
            </header>

            <div className="a-ext-modal-body">
              <div className="a-ext-modal-quick-actions">
                <button
                  type="button"
                  className="a-ext-modal-download-primary"
                  onClick={downloadExtensionZip}
                >
                  <Download size={22} />
                  <div className="a-ext-modal-dl-copy">
                    <strong>Скачать архив расширения (.zip)</strong>
                    <span>Файл поступит в вашу папку «Загрузки»</span>
                  </div>
                </button>
              </div>

              <div className="a-ext-modal-feature-list">
                <div className="a-ext-feature-item">
                  <Check size={16} className="a-feature-check" />
                  <div>
                    <strong>100% приватность</strong>
                    <p>Расширение не хранит пароли и работает под вашей уже открытой сессией.</p>
                  </div>
                </div>
                <div className="a-ext-feature-item">
                  <Check size={16} className="a-feature-check" />
                  <div>
                    <strong>Полная картина этапов</strong>
                    <p>Отслеживает баллы отборочных, допуск к финалу и дипломы, которые не приходят на почту.</p>
                  </div>
                </div>
                <div className="a-ext-feature-item">
                  <Check size={16} className="a-feature-check" />
                  <div>
                    <strong>Поддержка ключевых кабинетов</strong>
                    <p>Высшая проба (ВШЭ), СПбГУ, «Ломоносов» (МГУ), НТО (Талант), ЕСР, СПбПУ, УрФУ, МИФИ, ИТМО.</p>
                  </div>
                </div>
              </div>

              <div className="a-ext-install-steps">
                <h3>Как установить за 1 минуту:</h3>
                <ol>
                  <li>
                    Скачайте архив по кнопке выше и распакуйте его в удобную папку на компьютере.
                  </li>
                  <li>
                    Откройте в браузере страницу расширений:
                    <code>chrome://extensions/</code> или <code>browser://extensions/</code>
                  </li>
                  <li>
                    В правом верхнем углу включите тумблер <strong>«Режим разработчика»</strong>.
                  </li>
                  <li>
                    Нажмите <strong>«Загрузить распакованное расширение»</strong> и выберите распакованную папку.
                  </li>
                </ol>
              </div>
            </div>

            <footer className="a-ext-modal-footer">
              <button
                type="button"
                className="a-ext-modal-demo-btn"
                onClick={() => {
                  triggerDemo()
                  setModalOpen(false)
                }}
              >
                <Sparkles size={15} />
                <span>Проверить работу прямо сейчас (Демо)</span>
              </button>
              <button type="button" className="a-ext-modal-close-btn" onClick={() => setModalOpen(false)}>
                Понятно
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  )
}
