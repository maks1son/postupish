import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Award, Download, FileText, GripVertical, Pin, Plus, Trash2 } from 'lucide-react'
import { diplomaFields, type DiplomaFields } from './diploma-fields'
import { DiplomaBenefits, hasDiplomaBenefit } from './diploma-benefits'
import '@/styles/records.css'

type Achievement = { id: string; title: string; organizer: string; date: string; result: string; diploma?: DiplomaFields; scanHidden?: boolean; pinned?: boolean }
type StoredDocument = { id: string; name: string; file: File; achievementId: string }
type Records = { achievements: Achievement[]; documents: StoredDocument[] }
const empty: Records = { achievements: [], documents: [] }

function openRecords(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('postupish.records', 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result) }
    request.onerror = () => reject(request.error)
    request.onblocked = () => { blocked = true; reject(new Error('Хранилище занято другой вкладкой.')) }
  })
}

async function accessRecords(change?: (records: Records) => Records): Promise<Records> {
  const db = await openRecords()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('workspace', change ? 'readwrite' : 'readonly')
      const store = transaction.objectStore('workspace')
      const request = store.get('records')
      let result = empty
      request.onsuccess = () => {
        try {
          const stored = request.result ?? empty
          // Fail without overwriting damaged records or silently dropping uploaded files.
          if (!Array.isArray(stored.achievements) || !Array.isArray(stored.documents)
            || !stored.achievements.every((item: Achievement) => item && ['id', 'title', 'organizer', 'date', 'result'].every(field => typeof item[field as keyof Achievement] === 'string') && (!item.date || Number.isFinite(Date.parse(item.date))))
            || !stored.documents.every((item: StoredDocument) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.achievementId === 'string' && item.file instanceof File)) throw new Error('Invalid stored records')
          result = change ? change(stored) : stored
          if (change) store.put(result, 'records')
        } catch (error) { transaction.abort(); reject(error) }
      }
      transaction.oncomplete = () => resolve(result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeZone: 'UTC' })
const sizeFormat = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 })
const maxFileSize = 10 * 1024 * 1024
const supportedFormats = '.pdf,.png,.jpg,.jpeg,.webp'
const fileHelp = 'PDF, PNG, JPG или WebP до 10 МБ'
const blankDiploma: DiplomaFields = { kind: '', title: '', profile: '', year: '', grade: '', degree: '', result: '' }

function validScan(file: File) {
  return file.size > 0 && file.size <= maxFileSize && /\.(pdf|png|jpe?g|webp)$/i.test(file.name)
}

function ScanPreview({ file }: { file: StoredDocument }) {
  const host = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState('')
  const [ratio, setRatio] = useState<number>()
  const [original, setOriginal] = useState('')
  useEffect(() => {
    let active = true
    let objectUrl = ''
    let originalUrl = ''
    let cancel = () => {}
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      originalUrl = URL.createObjectURL(file.file)
      setOriginal(originalUrl)
      void (async () => {
        let preview: Blob = file.file
        if (/\.pdf$/i.test(file.name)) {
          const [pdf, worker] = await Promise.all([
            import('pdfjs-dist'),
            import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
          ])
          if (!active) return
          pdf.GlobalWorkerOptions.workerSrc = worker.default
          const loading = pdf.getDocument({ data: new Uint8Array(await file.file.arrayBuffer()), isEvalSupported: false })
          cancel = () => { void loading.destroy().catch(() => {}) }
          try {
            const document = await loading.promise
            const page = await document.getPage(1)
            const base = page.getViewport({ scale: 1 })
            const viewport = page.getViewport({ scale: 750 / Math.max(base.width, base.height) })
            const canvas = window.document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvas, viewport }).promise
            preview = await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob ?? file.file), 'image/png'))
          } finally {
            if (active) await loading.destroy()
          }
        }
        if (!active) return
        objectUrl = preview === file.file ? originalUrl : URL.createObjectURL(preview)
        setUrl(objectUrl)
      })().catch(() => {})
    }, { rootMargin: '160px' })
    if (host.current) observer.observe(host.current)
    return () => {
      active = false
      observer.disconnect()
      cancel()
      if (objectUrl && objectUrl !== originalUrl) URL.revokeObjectURL(objectUrl)
      if (originalUrl) URL.revokeObjectURL(originalUrl)
    }
  }, [file])
  return <div ref={host} className="records-preview" style={ratio ? { aspectRatio: ratio } : undefined}>
    {original && <a href={original} target="_blank" rel="noreferrer" aria-label="Открыть оригинал скана">
      {url && !/\.pdf$/i.test(file.name) || url && url !== original
        ? <img src={url} alt="Скан документа" draggable={false} onLoad={event => {
          const image = event.currentTarget
          if (image.naturalHeight) setRatio(image.naturalWidth / image.naturalHeight)
        }} onError={() => setUrl('')} />
        : <>Открыть оригинал</>}
    </a>}
  </div>
}

function achievementYear(item: Achievement) {
  if (item.date) return Number(item.date.slice(0, 4))
  const years = item.diploma?.year.match(/\b20\d{2}\b/g)
  return Number(years?.at(-1)) || null
}

export default function RecordsPage({ portfolio }: { portfolio: boolean }) {
  const [benefitsOnly, setBenefitsOnly] = useState(false)
  const [recentOnly, setRecentOnly] = useState(false)
  const [gradeFilter, setGradeFilter] = useState('')
  const [records, setRecords] = useState<Records | null>(null)
  const [drag, setDrag] = useState<{ from: string; to: string } | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const dragRef = useRef<{ from: string; to: string } | null>(null)
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [portfolioSource, setPortfolioSource] = useState<StoredDocument | null>(null)
  const diplomaForm = portfolio || portfolioSource !== null
  const formHeading = useRef<HTMLHeadingElement>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const [pendingDelete, setPendingDelete] = useState<Achievement | null>(null)
  useEffect(() => {
    if (!formOpen || (!portfolioSource && !editing)) return
    formHeading.current?.focus({ preventScroll: true })
    formHeading.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' })
  }, [formOpen, portfolioSource, editing])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState<DiplomaFields>(blankDiploma)
  const [scan, setScan] = useState<File | null>(null)
  const [reading, setReading] = useState(false)
  const [scanStatus, setScanStatus] = useState('')
  const [recognizedText, setRecognizedText] = useState('')
  const scanJob = useRef<AbortController | null>(null)

  useEffect(() => () => { scanJob.current?.abort() }, [])

  function openForm(item: Achievement | null = null) {
    setEditing(item)
    setPortfolioSource(null)
    setDraft(item ? { ...blankDiploma, ...item.diploma, title: item.title, result: item.result } : blankDiploma)
    setScan(null)
    setScanStatus('')
    setRecognizedText('')
    setError('')
    setFormOpen(true)
  }

  function stopReading() {
    scanJob.current?.abort()
    scanJob.current = null
    setReading(false)
  }

  function closeForm() {
    stopReading()
    setScan(null)
    setRecognizedText('')
    setFormOpen(false)
    setPortfolioSource(null)
    setEditing(null)
    setError('')
  }

  async function selectScan(file: File | undefined) {
    scanJob.current?.abort()
    setScan(null)
    setRecognizedText('')
    setScanStatus('')
    setReading(false)
    setError('')
    if (!file) return
    if (!validScan(file)) {
      setError('Выбери ' + fileHelp + '.')
      return
    }
    const job = new AbortController()
    scanJob.current = job
    setScan(file)
    setReading(true)
    setScanStatus('Готовим файл к распознаванию…')
    const timeout = window.setTimeout(() => {
      if (job.signal.aborted) return
      stopReading()
      setScanStatus('Распознавание заняло слишком много времени. Заполни поля вручную, файл можно сохранить.')
    }, 90_000)
    try {
      const { inspectDiploma } = await import('./diploma-reader')
      const result = await inspectDiploma(file, message => { if (!job.signal.aborted) setScanStatus(message) }, job.signal)
      if (job.signal.aborted) return
      setDraft(current => {
        const next = { ...current }
        for (const { key } of diplomaFields) {
          if (!next[key] && result.fields[key]) next[key] = result.fields[key]
        }
        return next
      })
      setRecognizedText(result.text)
      const found = Object.values(result.fields).some(Boolean)
      setScanStatus((found ? 'Проверь заполненные поля по оригиналу. Пустые поля можно заполнить вручную.'
        : 'Не удалось извлечь поля. Заполни их вручную, файл можно сохранить.') +
        (result.limited ? ' Проверены первые 8 страниц.' : ''))
    } catch {
      if (!job.signal.aborted) setScanStatus('Не удалось прочитать файл. Проверь его и заполни поля вручную.')
    } finally {
      window.clearTimeout(timeout)
      if (!job.signal.aborted) { setReading(false); scanJob.current = null }
    }
  }

  useEffect(() => {
    let active = true
    accessRecords().then(value => {
      if (active) setRecords(value)
    }).catch(() => {
      if (active) setError('Хранилище браузера недоступно. Проверь настройки и обнови страницу.')
    })
    return () => { active = false }
  }, [])

  async function save(change: (records: Records) => Records, message: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setRecords(await accessRecords(change))
      closeForm()
      setNotice(message)
    } catch {
      setError('Не удалось сохранить изменения. Проверь свободное место и повтори попытку.')
    } finally {
      setBusy(false)
    }
  }

  function updateDropTarget() {
    const current = dragRef.current
    if (!current) return
    const { x, y } = pointer.current
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-achievement]')?.dataset.achievement
    if (target && target !== current.to) {
      dragRef.current = { ...current, to: target }
      setDrag(dragRef.current)
    }
  }

  const dragging = !!drag
  useEffect(() => {
    if (!dragging) return
    const timer = window.setInterval(() => {
      const { y } = pointer.current
      const edge = 75
      if (y < edge) window.scrollBy(0, -15)
      else if (y > window.innerHeight - edge) window.scrollBy(0, 15)
      else return
      updateDropTarget()
    }, 20)
    return () => window.clearInterval(timer)
  }, [dragging])

  function moveAchievement(from: string, to: string) {
    if (from === to) return
    void save(current => {
      const achievements = [...current.achievements]
      const start = achievements.findIndex(item => item.id === from)
      const end = achievements.findIndex(item => item.id === to)
      if (start < 0 || end < 0) return current
      if (!!achievements[start].pinned !== !!achievements[end].pinned) return current
      const [item] = achievements.splice(start, 1)
      achievements.splice(end, 0, item)
      return { ...current, achievements }
    }, 'Порядок сохранён.')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || reading) return
    const fields = new FormData(event.currentTarget)
    const field = (name: string) => String(fields.get(name) ?? '').trim()
    if (diplomaForm) {
      if (!field('title') || !field('result')) {
        setError('Заполни название и результат.')
        return
      }
      if (!editing && !scan) {
        setError('Прикрепи скан диплома, грамоты или сертификата.')
        return
      }
      const diploma = { ...draft, title: field('title'), result: field('result') }
      for (const { key } of diplomaFields) diploma[key] = diploma[key].trim()
      const achievement = {
        id: editing?.id ?? crypto.randomUUID(),
        scanHidden: editing?.scanHidden,
        pinned: editing?.pinned,
        title: field('title'),
        organizer: field('organizer'),
        date: field('date'),
        result: field('result'),
        diploma,
      }
      const attachment = scan && !portfolioSource ? { id: crypto.randomUUID(), name: scan.name, file: scan, achievementId: achievement.id } : null
      void save(current => {
        if (portfolioSource && !current.documents.some(file => file.id === portfolioSource.id && !file.achievementId)) {
          throw new Error('Document has already been linked or removed')
        }
        return {
          ...current,
          achievements: editing
            ? current.achievements.map(item => item.id === achievement.id ? achievement : item)
            : [achievement, ...current.achievements],
          documents: portfolioSource
            ? current.documents.map(file => file.id === portfolioSource.id ? { ...file, achievementId: achievement.id } : file)
            : attachment ? [attachment, ...current.documents.map(file => editing && file.achievementId === editing.id ? { ...file, achievementId: '' } : file)] : current.documents,
        }
      }, 'Достижение сохранено.')
      return
    }

    const file = fields.get('file')
    if (!(file instanceof File) || !validScan(file)) {
      setError('Выбери PDF, PNG, JPG или WebP размером до 10 МБ.')
      return
    }
    const id = crypto.randomUUID()
    void save(current => ({
      ...current,
      documents: [{ id, name: field('title') || file.name, file, achievementId: field('achievement') }, ...current.documents],
    }), 'Документ сохранён.')
  }

  function download(document: StoredDocument) {
    const url = URL.createObjectURL(document.file)
    const link = window.document.createElement('a')
    link.href = url
    link.download = document.file.name
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const count = portfolio ? records?.achievements.length : records?.documents.length
  const Icon = portfolio ? Award : FileText
  const achievements = records?.achievements ?? []
  const currentYear = new Date().getFullYear()
  const visibleAchievements = achievements.filter(item => {
    const year = achievementYear(item)
    return (!recentOnly || (year !== null && year >= currentYear - 2 && year <= currentYear))
      && (!gradeFilter || item.diploma?.grade.trim() === gradeFilter)
      && (!benefitsOnly || hasDiplomaBenefit({ ...blankDiploma, ...item.diploma, title: item.title, result: item.result }))
  })
  const pinnedCount = visibleAchievements.filter(item => item.pinned).length
  return (
    <section className="records-page">
      <header className="records-heading">
        <div>
          <h1>{portfolio ? 'Портфолио' : 'Документы'}</h1>
          <p>{portfolio ? 'Олимпиады, проекты и другие достижения' : 'Храни документы под рукой, чтобы быстрее заполнять заявки.'}</p>
        </div>
        <button className="records-primary" disabled={!records || busy} onClick={() => openForm()}>
          <Plus size={18} /> {portfolio ? 'Добавить скан' : 'Добавить документ'}
        </button>
      </header>

      <p className="records-local">Записи и файлы хранятся в этом браузере.</p>
      {error && <p className="records-error" role="alert">{error}</p>}
      {notice && <p className="records-notice" role="status">{notice}</p>}

      {formOpen && <form className="records-form" key={editing?.id ?? 'new'} onSubmit={submit}>
        <h2 ref={formHeading} tabIndex={-1}>{editing ? 'Редактировать достижение' : portfolioSource ? 'Добавить в портфолио' : portfolio ? 'Новое достижение' : 'Новый документ'}</h2>
        {diplomaForm ? <>
          {portfolioSource ? <p className="records-scan"><strong>Файл из документов</strong><br />{portfolioSource.name}</p> :
          <label className="records-scan">Скан диплома, грамоты или сертификата
            <input type="file" accept={supportedFormats} disabled={busy || reading} onChange={event => void selectScan(event.target.files?.[0])} />
            <small>{fileHelp}. Распознавание выполняется в этом браузере.</small>
          </label>}
          {scanStatus && <div className="records-scan-status">
            <p role="status">{scanStatus}</p>
            {reading && <button type="button" onClick={() => {
              stopReading()
              setScanStatus('Распознавание остановлено. Заполни поля вручную.')
            }}>Заполнить вручную</button>}
          </div>}
          {recognizedText && <details className="records-scan-text"><summary>Распознанный текст</summary><pre>{recognizedText}</pre></details>}
          {diplomaFields.map(({ key, label, placeholder }) => <label key={key}>{label}
            <input name={key} value={draft[key]} required={key === 'title' || key === 'result'}
              inputMode={key === 'grade' ? 'numeric' : undefined}
              maxLength={key === 'title' ? 140 : 100} placeholder={placeholder}
              onChange={event => setDraft(current => ({ ...current, [key]: event.target.value }))} />
          </label>)}
          <label>Организатор<input name="organizer" maxLength={100} defaultValue={editing?.organizer} /></label>
          <label>Дата выдачи<input type="date" name="date" defaultValue={editing?.date} /></label>
        </> : <>
          <label>Файл<input type="file" name="file" accept={supportedFormats} required /><small>{fileHelp}</small></label>
          <label>Название<input name="title" maxLength={140} placeholder="По умолчанию — имя файла" /></label>
          <label>Достижение<select name="achievement">
            <option value="">Без привязки</option>
            {records?.achievements.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select></label>
        </>}
        <div className="records-actions">
          <button className="records-primary" disabled={busy || reading}>Сохранить</button>
          <button type="button" disabled={busy} onClick={closeForm}>Отмена</button>
        </div>
      </form>}

      {records && count === 0 && !formOpen && <div className="records-empty">
        <span className="records-icon"><Icon size={28} /></span>
        <h2>{portfolio ? 'Первое достижение' : 'Первый документ'}</h2>
        <p>{portfolio ? 'Загрузи скан диплома или грамоты. Мы попробуем заполнить карточку по тексту документа.' : 'Загрузи файл, который пригодится при регистрации. Диплом или грамоту можно добавить в портфолио.'}</p>
        <button className="records-primary" onClick={() => openForm()}><Plus size={17} /> Добавить</button>
      </div>}

      {portfolio && <dialog ref={deleteDialog} className="records-delete-dialog" onClose={() => setPendingDelete(null)}>
        <h2>Удалить это достижение?</h2>
        <p>«{pendingDelete?.title}» исчезнет из портфолио. Сканы останутся в документах.</p>
        <div className="records-actions">
          <button type="button" autoFocus onClick={() => deleteDialog.current?.close()}>Отмена</button>
          <button type="button" className="records-primary" onClick={() => {
            const id = pendingDelete?.id
            deleteDialog.current?.close()
            if (id) void save(current => ({
              achievements: current.achievements.filter(record => record.id !== id),
              documents: current.documents.map(file => file.achievementId === id ? { ...file, achievementId: '' } : file),
            }), 'Достижение удалено.')
          }}>Удалить достижение</button>
        </div>
      </dialog>}

      {portfolio && achievements.length > 0 && <div className="records-filters">
        <label>Период<select value={recentOnly ? 'recent' : 'all'} onChange={event => setRecentOnly(event.target.value === 'recent')}>
          <option value="all">Все годы</option>
          <option value="recent">Последние 3 года</option>
        </select></label>
        <label>Класс<select value={gradeFilter} onChange={event => setGradeFilter(event.target.value)}>
          <option value="">Все классы</option>
          {['9', '10', '11'].map(grade => <option key={grade} value={grade}>{grade} класс</option>)}
        </select></label>
        <label className="records-benefit-filter"><input type="checkbox" checked={benefitsOnly} onChange={event => setBenefitsOnly(event.target.checked)} /> Есть льготы при поступлении · 2026</label>
        {(recentOnly || gradeFilter || benefitsOnly) && <button type="button" onClick={() => { setRecentOnly(false); setGradeFilter(''); setBenefitsOnly(false) }}>Сбросить</button>}
      </div>}
      {portfolio && achievements.length > 0 && visibleAchievements.length === 0 && <p className="records-empty">По этим фильтрам наград нет.</p>}
      {portfolio && pinnedCount > 0 && <h2 className="records-group-title">Основные награды</h2>}
      {portfolio ? [true, false].map(pinned => {
        const group = visibleAchievements.filter(item => !!item.pinned === pinned)
        if (!group.length) return null
        return <div key={String(pinned)}>
          {!pinned && pinnedCount > 0 && <h2 className="records-group-title">Все остальные награды</h2>}
          <div className="records-grid" data-dense={!pinned && group.length >= 12 || undefined}>
          {group.map(item => {
          const files = (records?.documents ?? []).filter(file => file.achievementId === item.id)
          const diploma = { ...blankDiploma, ...item.diploma, title: item.title, result: item.result }
          return <article className="records-card" key={item.id} data-achievement={item.id}
            data-dragging={drag?.from === item.id || undefined} data-drop-target={drag?.to === item.id && drag.from !== item.id || undefined}>
            <button type="button" className="records-grip" disabled={busy}
              aria-label={`Переместить «${item.title}». Используй стрелки вверх и вниз`}
              onKeyDown={event => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                event.preventDefault()
                const index = group.indexOf(item)
                const target = group[index + (event.key === 'ArrowUp' ? -1 : 1)]
                if (target) moveAchievement(item.id, target.id)
              }}
              onPointerDown={event => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                pointer.current = { x: event.clientX, y: event.clientY }
                dragRef.current = { from: item.id, to: item.id }
                setDrag(dragRef.current)
              }}
              onPointerMove={event => {
                pointer.current = { x: event.clientX, y: event.clientY }
                updateDropTarget()
              }}
              onPointerUp={() => {
                const current = dragRef.current
                dragRef.current = null
                setDrag(null)
                if (current) moveAchievement(current.from, current.to)
              }}
              onLostPointerCapture={() => { dragRef.current = null; setDrag(null) }}
            ><GripVertical size={20} /></button>
            {!item.scanHidden && files[0] && <ScanPreview file={files[0]} />}
            <div className="records-card-title">
              <h2 title={item.title}>{item.title}</h2>
              <span className="records-result">{[item.result, item.diploma?.degree && item.diploma.degree + ' степень'].filter(Boolean).join(' · ')}</span>
            </div>
            <p>{[item.organizer, item.date && dateFormat.format(new Date(item.date))].filter(Boolean).join(' · ')}</p>
            {item.diploma && <dl className="records-diploma-meta">
              {diplomaFields.filter(({ key }) => !['title', 'result', 'degree'].includes(key) && item.diploma?.[key]).map(({ key, label }) =>
                <div key={key} data-field={key}><dt>{label}</dt><dd title={item.diploma?.[key]}>{item.diploma?.[key]}</dd></div>)}
            </dl>}
            <DiplomaBenefits diploma={diploma} />
            <div className="records-actions">
              <button disabled={busy} aria-pressed={!!item.pinned} onClick={() => void save(current => ({
                ...current, achievements: current.achievements.map(record => record.id === item.id ? { ...record, pinned: !record.pinned } : record),
              }), item.pinned ? 'Награда откреплена.' : 'Награда закреплена.')}>
                <Pin size={14} /> {item.pinned ? 'Открепить' : 'Закрепить'}
              </button>
              {files.length > 0 && <button disabled={busy} aria-pressed={!!item.scanHidden} onClick={() => void save(current => ({
                ...current, achievements: current.achievements.map(record => record.id === item.id ? { ...record, scanHidden: !record.scanHidden } : record),
              }), item.scanHidden ? 'Скан показан.' : 'Скан скрыт.')}>{item.scanHidden ? 'Показать скан' : 'Скрыть скан'}</button>}
              <button disabled={busy} onClick={() => openForm(item)}>Изменить</button>
              <button disabled={busy} aria-label={'Удалить ' + item.title} onClick={() => {
                setPendingDelete(item)
                deleteDialog.current?.showModal()
              }}><Trash2 size={17} /></button>
            </div>
          </article>
          })}
          </div>
        </div>
      }) : <div className="records-list">{records?.documents.map(file => (
          <article className="records-file" key={file.id}>
            <span className="records-icon"><FileText size={22} /></span>
            <div>
              <h2>{file.name}</h2>
              <p>{sizeFormat.format(file.file.size / 1024)} КБ</p>
              <label>Достижение<select aria-label={'Достижение для ' + file.name} value={file.achievementId} disabled={busy} onChange={event => {
                const achievementId = event.currentTarget.value
                void save(current => ({ ...current, documents: current.documents.map(item => item.id === file.id ? { ...item, achievementId } : item) }), 'Связь сохранена.')
              }}>
                <option value="">Без привязки</option>
                {records.achievements.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
              </select></label>
            </div>
            <div className="records-actions">
              {!file.achievementId && <button disabled={busy || reading} onClick={() => {
                openForm()
                setPortfolioSource(file)
                void selectScan(file.file)
              }}><Plus size={16} /> Добавить в портфолио</button>}
              <button aria-label={'Скачать ' + file.name} onClick={() => download(file)}><Download size={18} /></button>
              <button disabled={busy} aria-label={'Удалить ' + file.name} onClick={() => {
                if (window.confirm('Удалить файл из этого браузера?')) void save(current => ({
                  ...current, documents: current.documents.filter(item => item.id !== file.id),
                }), 'Документ удалён.')
              }}><Trash2 size={18} /></button>
            </div>
          </article>
        ))}</div>}
    </section>
  )
}
