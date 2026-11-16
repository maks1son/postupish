import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Award, Download, FileText, GripVertical, Pencil, Pin, Plus, Sparkles, Trash2 } from 'lucide-react'
import { diplomaFields, type DiplomaFields } from './diploma-fields'
import { DiplomaBenefits, hasDiplomaBenefit } from './diploma-benefits'
import { AchievementModal } from './achievement-modal'
import { sitePath } from '@/lib/site-path'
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

const pdfThumbnailCache = new Map<string, string>()
let pdfModulePromise: Promise<typeof import('pdfjs-dist')> | null = null

function generateFallbackDiplomaPreview(title: string, filename: string): string {
  const safeTitle = (title || 'Диплом').slice(0, 45).replace(/[<>&"']/g, '')
  const safeName = (filename || 'Документ').slice(0, 35).replace(/[<>&"']/g, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 594" width="420" height="594">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f8fafc"/>
    </linearGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
  </defs>
  <rect width="420" height="594" fill="url(#bg)"/>
  <rect x="18" y="18" width="384" height="558" fill="none" stroke="#e2e8f0" stroke-width="2" rx="6"/>
  <rect x="25" y="25" width="370" height="544" fill="none" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4,2" rx="4"/>
  <g transform="translate(210, 115)" text-anchor="middle">
    <circle cx="0" cy="0" r="32" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
    <path d="M-12 -6 L0 -18 L12 -6 L8 14 L0 8 L-8 14 Z" fill="#2563eb"/>
    <path d="M-6 12 L-10 24 L-4 21 L2 24 L-1 13 Z" fill="#1d4ed8"/>
    <path d="M6 12 L10 24 L4 21 L-2 24 L1 13 Z" fill="#1d4ed8"/>
  </g>
  <text x="210" y="195" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="800" fill="#0f172a" text-anchor="middle" letter-spacing="1.5">СЕРТИФИКАТ</text>
  <text x="210" y="222" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="600" fill="#64748b" text-anchor="middle" letter-spacing="1">ПОДТВЕРЖДЕНИЕ ДОСТИЖЕНИЯ</text>
  <line x1="90" y1="245" x2="330" y2="245" stroke="#e2e8f0" stroke-width="1"/>
  <text x="210" y="295" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#1e293b" text-anchor="middle">${safeTitle}</text>
  <text x="210" y="330" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="500" fill="#94a3b8" text-anchor="middle">${safeName}</text>
  <g transform="translate(210, 440)">
    <circle cx="0" cy="0" r="34" fill="url(#gold)" opacity="0.95"/>
    <circle cx="0" cy="0" r="28" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="3,2"/>
    <text x="0" y="4" font-family="system-ui, -apple-system, sans-serif" font-size="9" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="1">ПОСТУПИШЬ</text>
    <text x="0" y="16" font-family="system-ui, -apple-system, sans-serif" font-size="7" font-weight="600" fill="#fef3c7" text-anchor="middle">ПОРТФОЛИО</text>
  </g>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function getPdfModule(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfModulePromise) {
    pdfModulePromise = (async () => {
      const [pdf, workerModule, workerUrlImport] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ])
      if (typeof window !== 'undefined') {
        (window as any).pdfjsWorker = workerModule
      }
      const rawWorkerUrl = workerUrlImport.default
      const safeWorkerUrl = typeof window !== 'undefined'
        ? new URL(sitePath(rawWorkerUrl), window.location.origin).href
        : rawWorkerUrl
      pdf.GlobalWorkerOptions.workerSrc = safeWorkerUrl
      return pdf
    })()
  }
  return pdfModulePromise
}

// Persistent IndexedDB Thumbnail Storage
async function getStoredThumbnail(key: string): Promise<string | null> {
  try {
    const db = await openRecords()
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction('workspace', 'readonly')
      const store = tx.objectStore('workspace')
      const req = store.get(`thumb:${key}`)
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null)
      }
      req.onerror = () => resolve(null)
      tx.onabort = () => resolve(null)
    }).finally(() => {
      try { db.close() } catch {}
    })
  } catch {
    return null
  }
}

async function setStoredThumbnail(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await openRecords()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('workspace', 'readwrite')
      const store = tx.objectStore('workspace')
      store.put(dataUrl, `thumb:${key}`)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    }).finally(() => {
      try { db.close() } catch {}
    })
  } catch {
    // Ignore IDB errors or quota exceptions silently
  }
}

type RenderQueueItem = {
  file: File
  key: string
  signal?: AbortSignal
  resolve: (url: string) => void
  reject: (err: unknown) => void
}

const renderQueue: RenderQueueItem[] = []
let activeRenders = 0
const MAX_CONCURRENT_RENDERS = 2

function processRenderQueue() {
  if (activeRenders >= MAX_CONCURRENT_RENDERS || renderQueue.length === 0) return

  const item = renderQueue.shift()
  if (!item) return

  if (item.signal?.aborted) {
    item.reject(new DOMException('Aborted', 'AbortError'))
    processRenderQueue()
    return
  }

  activeRenders++
  executePdfRender(item.file, item.key, item.signal)
    .then(url => item.resolve(url))
    .catch(err => item.reject(err))
    .finally(() => {
      activeRenders--
      processRenderQueue()
    })
}

async function executePdfRender(file: File, key: string, signal?: AbortSignal): Promise<string> {
  const inMem = pdfThumbnailCache.get(key)
  if (inMem) return inMem

  const stored = await getStoredThumbnail(key)
  if (stored) {
    pdfThumbnailCache.set(key, stored)
    return stored
  }

  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  try {
    const pdf = await getPdfModule()
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

    const buffer = await file.arrayBuffer()
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

    const rawWasm = sitePath('pdfjs-wasm/')
    const wasmUrl = typeof window !== 'undefined'
      ? new URL(rawWasm, window.location.origin).href
      : rawWasm
    const rawCmaps = sitePath('pdfjs-cmaps/')
    const cMapUrl = typeof window !== 'undefined'
      ? new URL(rawCmaps, window.location.origin).href
      : rawCmaps
    const rawFonts = sitePath('pdfjs-fonts/')
    const standardFontDataUrl = typeof window !== 'undefined'
      ? new URL(rawFonts, window.location.origin).href
      : rawFonts

    const loading = pdf.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      wasmUrl,
      cMapUrl,
      cMapPacked: true,
      standardFontDataUrl,
      stopAtErrors: false,
      verbosity: 0,
    })

    let document: import('pdfjs-dist').PDFDocumentProxy | null = null
    try {
      document = await loading.promise
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

      const page = await document.getPage(1)
      const base = page.getViewport({ scale: 1 })
      const maxDim = Math.max(base.width, base.height)
      const targetScale = Math.min(2.5, Math.max(0.75, 750 / maxDim))
      const viewport = page.getViewport({ scale: targetScale })

      const canvas = window.document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)

      const renderTask = page.render({
        canvas,
        viewport,
        background: '#ffffff',
      })

      if (signal) {
        signal.addEventListener('abort', () => {
          try { renderTask.cancel() } catch {}
        }, { once: true })
      }

      await renderTask.promise
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

      let dataUrl = ''
      try {
        dataUrl = canvas.toDataURL('image/jpeg', 0.88)
      } catch {
        dataUrl = canvas.toDataURL('image/png')
      }

      page.cleanup()
      canvas.width = canvas.height = 0

      if (dataUrl) {
        pdfThumbnailCache.set(key, dataUrl)
        void setStoredThumbnail(key, dataUrl)
        return dataUrl
      }
    } finally {
      if (document) {
        try { document.cleanup() } catch {}
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err
    console.warn('PDF.js render failed, using visual diploma fallback for', file.name, err)
  }

  // Guaranteed fallback visual preview
  const fallbackUrl = generateFallbackDiplomaPreview(file.name, file.name)
  pdfThumbnailCache.set(key, fallbackUrl)
  void setStoredThumbnail(key, fallbackUrl)
  return fallbackUrl
}

export async function renderPdfThumbnail(file: File, signal?: AbortSignal): Promise<string> {
  const cacheKey = `${file.name}_${file.size}_${file.lastModified}`
  const cached = pdfThumbnailCache.get(cacheKey)
  if (cached) return cached

  return new Promise((resolve, reject) => {
    renderQueue.push({ file, key: cacheKey, signal, resolve, reject })
    processRenderQueue()
  })
}

export function ScanPreview({
  file,
  title,
  index,
  total,
}: {
  file: StoredDocument
  title?: string
  index?: number
  total?: number
}) {
  const [thumbUrl, setThumbUrl] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [ratio, setRatio] = useState<number>()
  const originalUrl = useRef<string>('')

  const isPdf = /\.pdf$/i.test(file.name) || (file.file && file.file.type === 'application/pdf')
  const fileId = file.id
  const fileName = file.name
  const fileSize = file.file?.size ?? 0
  const fileModified = file.file?.lastModified ?? 0

  useEffect(() => {
    let active = true
    const abort = new AbortController()

    if (!file?.file) {
      setLoading(false)
      setLoadError(true)
      return
    }

    if (!originalUrl.current) {
      try {
        originalUrl.current = URL.createObjectURL(file.file)
      } catch {
        setLoadError(true)
        setLoading(false)
        return
      }
    }

    if (!isPdf) {
      const imgUrl = URL.createObjectURL(file.file)
      setThumbUrl(imgUrl)
      setLoading(false)
      setLoadError(false)
      return () => {
        abort.abort()
        URL.revokeObjectURL(imgUrl)
      }
    }

    const actualFileName = file.file?.name || file.name
    const key = `${actualFileName}_${fileSize}_${fileModified}`
    const cached = pdfThumbnailCache.get(key)
    if (cached) {
      setThumbUrl(cached)
      setLoading(false)
      setLoadError(false)
      return
    }

    // Check persistent IDB storage before queueing render
    getStoredThumbnail(key).then(stored => {
      if (!active) return
      if (stored) {
        pdfThumbnailCache.set(key, stored)
        setThumbUrl(stored)
        setLoading(false)
        setLoadError(false)
        return
      }

      setLoading(true)
      setLoadError(false)

      renderPdfThumbnail(file.file, abort.signal)
        .then(dataUrl => {
          if (!active) return
          setThumbUrl(dataUrl)
          setLoading(false)
          setLoadError(false)
        })
        .catch(err => {
          if (!active || abort.signal.aborted) return
          if (err?.name === 'AbortError') return
          console.warn('PDF thumbnail generation failed for', file.name, err)
          const fallback = generateFallbackDiplomaPreview(title || file.name, file.name)
          setThumbUrl(fallback)
          setLoading(false)
          setLoadError(false)
        })
    }).catch(() => {
      if (!active || abort.signal.aborted) return
      const fallback = generateFallbackDiplomaPreview(title || file.name, file.name)
      setThumbUrl(fallback)
      setLoading(false)
      setLoadError(false)
    })

    return () => {
      active = false
      abort.abort()
    }
  }, [fileId, fileName, fileSize, fileModified, isPdf])

  useEffect(() => () => {
    if (originalUrl.current) {
      URL.revokeObjectURL(originalUrl.current)
      originalUrl.current = ''
    }
  }, [])

  const href = originalUrl.current || undefined

  return (
    <div className="records-preview" style={ratio ? { aspectRatio: ratio } : undefined}>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          title={`Открыть оригинал: ${file.name}`}
          aria-label={`Открыть оригинал скана: ${file.name}`}
        >
          {loading && !thumbUrl ? (
            <div className="records-preview-loading" aria-label="Загрузка скана…">
              <span className="records-preview-spinner" />
              <small>Загрузка скана…</small>
            </div>
          ) : thumbUrl ? (
            <img
              src={thumbUrl}
              alt={title ? `Скан: ${title}` : `Скан документа ${file.name}`}
              draggable={false}
              onLoad={e => {
                const img = e.currentTarget
                if (img.naturalHeight && img.naturalWidth) {
                  setRatio(img.naturalWidth / img.naturalHeight)
                }
              }}
              onError={() => {
                if (!isPdf) setLoadError(true)
              }}
            />
          ) : loadError ? (
            <div className="records-preview-fallback">
              <div className="records-preview-fallback-content">
                <FileText size={28} className="records-preview-fallback-icon" />
                <span className="records-preview-fallback-name" title={file.name}>{file.name}</span>
                <span className="records-preview-fallback-action">Открыть оригинал</span>
              </div>
            </div>
          ) : (
            <div className="records-preview-loading" aria-label="Загрузка скана…">
              <span className="records-preview-spinner" />
              <small>Загрузка скана…</small>
            </div>
          )}
        </a>
      ) : (
        <div className="records-preview-loading">
          <span className="records-preview-spinner" />
        </div>
      )}
      <span className="records-preview-badge" aria-hidden="true">
        {isPdf ? 'PDF' : 'Скан'}
        {total && total > 1 && typeof index === 'number' ? ` · ${index + 1}/${total}` : ''}
      </span>
    </div>
  )
}

function AchievementScans({
  files,
  title,
  onAttachMore,
}: {
  files: StoredDocument[]
  title: string
  onAttachMore?: () => void
}) {
  const [active, setActive] = useState(0)

  if (!files.length) {
    return (
      <div className="records-preview records-preview-empty">
        <div className="records-preview-placeholder">
          <Award size={26} strokeWidth={1.4} />
          <span>Скан не прикреплён</span>
        </div>
        {onAttachMore && (
          <button type="button" className="records-preview-attach-btn" onClick={onAttachMore}>
            <Plus size={14} /> Прикрепить скан
          </button>
        )}
      </div>
    )
  }

  const activeIndex = Math.min(active, files.length - 1)
  const currentFile = files[activeIndex]

  return (
    <div className="records-scans-wrapper">
      {files.length > 1 && (
        <div className="records-scans-tabs" role="tablist" aria-label="Сканы достижения">
          {files.map((file, idx) => (
            <button
              key={file.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              className={`records-scan-tab ${idx === activeIndex ? 'is-active' : ''}`}
              onClick={e => {
                e.stopPropagation()
                setActive(idx)
              }}
              title={file.name}
            >
              Скан {idx + 1}
            </button>
          ))}
          <span className="records-scans-count">
            {files.length} {files.length >= 2 && files.length <= 4 ? 'скана' : 'сканов'}
          </span>
        </div>
      )}
      <ScanPreview
        key={currentFile.id}
        file={currentFile}
        title={title}
        index={activeIndex}
        total={files.length}
      />
    </div>
  )
}

function achievementYear(item: Achievement) {
  if (item.date) return Number(item.date.slice(0, 4))
  const years = item.diploma?.year.match(/\b20\d{2}\b/g)
  return Number(years?.at(-1)) || null
}

export default function RecordsPage({
  portfolio,
  isPremium = false,
  onOpenPlus,
}: {
  portfolio: boolean
  isPremium?: boolean
  onOpenPlus?: () => void
}) {
  const [benefitsOnly, setBenefitsOnly] = useState(false)
  const [recentOnly, setRecentOnly] = useState(false)
  const [gradeFilter, setGradeFilter] = useState('')
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null)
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
    if (/\.pdf$/i.test(file.name)) {
      void renderPdfThumbnail(file).catch(() => {})
    }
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

  useEffect(() => {
    if (!records?.documents?.length) return
    for (const doc of records.documents) {
      if (doc.file && (/\.pdf$/i.test(doc.name) || doc.file.type === 'application/pdf')) {
        const key = `${doc.file.name || doc.name}_${doc.file.size}_${doc.file.lastModified}`
        if (!pdfThumbnailCache.has(key)) {
          void renderPdfThumbnail(doc.file).catch(() => {})
        }
      }
    }
  }, [records?.documents])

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
          <div className="records-heading-title-row">
            <h1>{portfolio ? 'Портфолио' : 'Документы'}</h1>
            {portfolio && isPremium && (
              <span className="records-plus-member-tag" title="Премиальный доступ к льготам Топ-100 вузов активен">
                <Sparkles size={13} aria-hidden="true" />
                <span>Топ-100 вузов разблокирован</span>
              </span>
            )}
          </div>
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
          let files = (records?.documents ?? []).filter(file => file.achievementId === item.id)
          if (!files.length && records?.documents) {
            const titleLower = item.title.trim().toLowerCase()
            const matched = records.documents.filter(file => {
              if (file.achievementId && file.achievementId !== item.id) return false
              const nameLower = file.name.trim().toLowerCase().replace(/\.[^.]+$/, '')
              return nameLower === titleLower || nameLower.includes(titleLower) || titleLower.includes(nameLower)
            })
            if (matched.length) files = matched
          }
          const diploma = { ...blankDiploma, ...item.diploma, title: item.title, result: item.result }
          return <article className="records-card" key={item.id} data-achievement={item.id}
            data-dragging={drag?.from === item.id || undefined} data-drop-target={drag?.to === item.id && drag.from !== item.id || undefined}
            onClick={event => {
              const target = event.target as HTMLElement
              if (target.closest('button, a, input, select, textarea, .records-grip, .records-actions')) return
              setSelectedAchievement(item)
            }}>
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
            <AchievementScans files={files} title={item.title} onAttachMore={() => openForm(item)} />
            <div className="records-card-body">
              <div className="records-card-title">
                <h2 title={item.title}>{item.title}</h2>
                <span className="records-result">{[item.result, item.diploma?.degree && item.diploma.degree + ' степень'].filter(Boolean).join(' · ') || 'Достижение'}</span>
              </div>
              <p className="records-card-org">{[item.organizer, item.date && dateFormat.format(new Date(item.date))].filter(Boolean).join(' · ') || 'Личное портфолио'}</p>
              {item.diploma && <dl className="records-diploma-meta">
                {diplomaFields.filter(({ key }) => !['title', 'result', 'degree'].includes(key) && item.diploma?.[key]).map(({ key, label }) =>
                  <div key={key} data-field={key}><dt>{label}</dt><dd title={item.diploma?.[key]}>{item.diploma?.[key]}</dd></div>)}
              </dl>}
              <DiplomaBenefits diploma={diploma} />
            </div>
            <div className="records-card-footer">
              <button
                type="button"
                className={`records-card-open-modal-btn ${isPremium ? 'is-premium-member-btn' : ''}`}
                onClick={event => {
                  event.stopPropagation()
                  setSelectedAchievement(item)
                }}
              >
                <Sparkles size={14} className={isPremium ? 'records-card-plus-sparkle' : ''} aria-hidden="true" />
                <span>Подробнее</span>
              </button>
              <div className="records-actions">
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={!!item.pinned}
                  title={item.pinned ? 'Открепить награду' : 'Закрепить награду'}
                  onClick={() => void save(current => ({
                    ...current, achievements: current.achievements.map(record => record.id === item.id ? { ...record, pinned: !record.pinned } : record),
                  }), item.pinned ? 'Награда откреплена.' : 'Награда закреплена.')}
                >
                  <Pin size={12} />
                  <span>{item.pinned ? 'Открепить' : 'Закрепить'}</span>
                </button>
                {files.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => download(files[0])}
                    title={`Скачать скан: ${files[0].name}`}
                  >
                    <Download size={12} />
                    <span>Скачать</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  title="Редактировать достижение"
                  onClick={() => openForm(item)}
                >
                  <Pencil size={12} />
                  <span>Изменить</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={'Удалить ' + item.title}
                  title={`Удалить ${item.title}`}
                  onClick={() => {
                    setPendingDelete(item)
                    deleteDialog.current?.showModal()
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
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

      {portfolio && selectedAchievement && (
        <AchievementModal
          achievement={selectedAchievement}
          files={
            records?.documents.filter(
              file => file.achievementId === selectedAchievement.id ||
                file.name.toLowerCase().includes(selectedAchievement.title.toLowerCase())
            ) ?? []
          }
          isPremium={isPremium}
          onClose={() => setSelectedAchievement(null)}
          onOpenPlus={onOpenPlus}
          onEdit={achievement => {
            setSelectedAchievement(null)
            openForm(achievement)
          }}
          onDownloadScan={download}
        />
      )}
    </section>
  )
}
