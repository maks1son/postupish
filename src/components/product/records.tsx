import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, Check, ChevronDown, ChevronRight, Download, FileText, GripVertical, Pencil, Pin, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { diplomaFields, type DiplomaFields } from './diploma-fields'
import { DiplomaBenefits, hasDiplomaBenefit } from './diploma-benefits'
import { AchievementModal } from './achievement-modal'
import {
  documentIndex, fileCount, folderMark, inRecentYears, matchesAward, matchingFiles, moveDocument, RecordConflict,
  rememberedFolder, removeRecord,
  saveAchievement, schoolGrades, searchTerm, type Achievement, type Records, type StoredDocument,
} from './orbit/records-model'
import { LiveObject } from './orbit/live-object'
import { RecordsSheet } from './orbit/records-sheet'
import { sitePath } from '@/lib/site-path'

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
function cacheThumbnail(key: string, preview: string) {
  pdfThumbnailCache.set(key, preview)
  if (pdfThumbnailCache.size > 48) pdfThumbnailCache.delete(pdfThumbnailCache.keys().next().value!)
}
let pdfModulePromise: Promise<typeof import('pdfjs-dist')> | null = null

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
  const inMem = key && pdfThumbnailCache.get(key)
  if (inMem) return inMem

  const stored = key && await getStoredThumbnail(key)
  if (stored && !stored.startsWith('data:image/svg+xml')) {
    cacheThumbnail(key, stored)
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
      const targetScale = Math.min(2.5, 750 / maxDim)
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
        if (key) {
          cacheThumbnail(key, dataUrl)
          void setStoredThumbnail(key, dataUrl)
        }
        return dataUrl
      }
    } finally {
      await loading.destroy()
    }
  } catch (err) {
    if (signal?.aborted) throw err
  }

  // Never show a made-up certificate when PDF.js could not read the page.
  return ''
}

// Only saved documents are allowed to leave a thumbnail in IndexedDB.
// A scan inspected in the editor and then discarded stays in memory.
export async function renderPdfThumbnail(file: File, signal?: AbortSignal, staged = false): Promise<string> {
  // A phone can export two different scans with identical names, sizes
  // and timestamps. Do not serve one document's thumbnail for another.
  const hash = !staged && globalThis.crypto?.subtle && await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  const cacheKey = hash ? Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('') : ''
  const cached = pdfThumbnailCache.get(cacheKey)
  if (cached) return cached

  return new Promise((resolve, reject) => {
    renderQueue.push({ file, key: cacheKey, signal, resolve, reject })
    processRenderQueue()
  })
}

const fieldOrder = ['title', 'result', 'profile', 'kind', 'grade', 'degree', 'year']
const editFields = [...diplomaFields].sort((a, b) => fieldOrder.indexOf(a.key) - fieldOrder.indexOf(b.key))

function scanSize(file: File) {
  return file.size < 1024 * 1024
    ? sizeFormat.format(file.size / 1024) + ' КБ'
    : sizeFormat.format(file.size / (1024 * 1024)) + ' МБ'
}

/** Decode the real file only when it approaches the viewport. */
export function ScanPreview({ file, alt, openOriginal = false, label = false, staged = false }: {
  file: File
  alt: string
  openOriginal?: boolean
  label?: boolean
  staged?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(openOriginal)
  const [preview, setPreview] = useState<string | null>(null)
  const [original, setOriginal] = useState('')
  const pdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? ''
  const types: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }
  const mime = file.type || types[extension]

  useEffect(() => {
    if (near) return
    if (!box.current || !('IntersectionObserver' in window)) { setNear(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); observer.disconnect() }
    }, { rootMargin: '240px' })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [near])

  useEffect(() => {
    if (!near) return
    const job = new AbortController()
    const url = URL.createObjectURL(!file.type && mime ? file.slice(0, file.size, mime) : file)
    setOriginal(url)
    if (!pdf) {
      setPreview(url)
    } else {
      setPreview(null)
      void renderPdfThumbnail(file, job.signal, staged).then(value => {
        if (!job.signal.aborted) setPreview(value)
      }).catch(() => {
        if (!job.signal.aborted) setPreview('')
      })
    }
    return () => {
      job.abort()
      URL.revokeObjectURL(url)
    }
  }, [file, near, pdf, mime, staged])

  const picture = preview
    ? <img src={preview} alt={alt} decoding="async" draggable={false} onError={() => setPreview('')} />
    : <span className="records-preview-status">
        <FileText size={23} aria-hidden />
        <span>{preview === null ? 'Загрузка…' : 'Нет превью'}</span>
      </span>
  return (
    <div ref={box} className="records-preview" aria-busy={preview === null}>
      {openOriginal && original && /^(application\/pdf|image\/(png|jpe?g|webp))$/i.test(mime)
        ? <a href={original} target="_blank" rel="noreferrer" aria-label={'Открыть оригинал в новой вкладке: ' + alt}
            data-label={label || undefined} title="Открыть оригинал в новой вкладке">
            {picture}
            {label && <span className="records-open-original">Открыть оригинал <ArrowUpRight size={16} aria-hidden /></span>}
          </a>
        : picture}
    </div>
  )
}

function ScanInput({ busy, source, onChange, required, label }: {
  busy: boolean
  source: File | null
  onChange: (file?: File) => void
  required?: boolean
  label: string
}) {
  return <div className="records-picker">
    <label className="records-scan">
      <Upload size={19} aria-hidden />
      <span>{label}</span>
      <input type="file" name="file" accept={supportedFormats} required={required && !source} disabled={busy}
        aria-describedby="scan-help" onChange={event => {
          const next = event.target.files?.[0]
          event.target.value = ''
          if (next) onChange(next)
        }} />
    </label>
    {source && <p className="records-filename">{source.name}</p>}
    <p id="scan-help" className="orbit-meta">{fileHelp}.</p>
  </div>
}

function EmptyPreview() {
  return <span className="records-preview-status"><Award size={28} aria-hidden /><span>Без скана</span></span>
}

type RecordsView = {
  key: string
  portfolio: boolean
  benefitsOnly: boolean
  recentOnly: boolean
  gradeFilter: string
  unlinkedOnly: boolean
  query: string
  folder: string | null
  expanded: boolean
  preview: string | null
  parent?: string
}
const clearFilters = { benefitsOnly: false, recentOnly: false, gradeFilter: '', unlinkedOnly: false, query: '' }

// Never put searches, filenames, award IDs or student data in the URL or
// history. A short in-memory journal lets Back restore the actual folder,
// scroll position and filters. A pasted link simply opens the collection.
const visits = new Map<string, RecordsView>()
function viewKey(): string { return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) }

type FolderHint = { key: string; parent: string; mark: string }
function rootView(portfolio: boolean, key = viewKey()): RecordsView {
  return { key, portfolio, ...clearFilters, folder: null, preview: null, expanded: false }
}

function useRecordsView(portfolio: boolean) {
  const [resume] = useState<FolderHint | undefined>(() => {
    const hint = history.state?.recordsFolder
    if (!portfolio && hint && hint.key === history.state.recordsView && !visits.has(hint.key)) return hint
  })
  const [view, setView] = useState<RecordsView>(() => {
    const saved = visits.get(history.state?.recordsView)
    return saved?.portfolio === portfolio ? saved : rootView(portfolio, resume?.key)
  })
  const focus = useRef<{ target: string; top: number } | null>(null)
  useLayoutEffect(() => {
    visits.delete(view.key)
    visits.set(view.key, view)
    if (visits.size > 32) {
      // A folder can have many previews. Retain the active chain to the root.
      const root = view.parent && visits.get(view.parent)?.parent
      const oldest = [...visits.keys()].find(key => key !== view.parent && key !== root)
      if (oldest) visits.delete(oldest)
    }
    if (history.state?.recordsView !== view.key) {
      history.replaceState({ ...history.state, recordsView: view.key }, '')
    }
    if (focus.current) {
      const { target, top } = focus.current
      focus.current = null
      window.scrollTo({ top, behavior: 'instant' })
      const el = document.querySelector<HTMLElement>(target) ?? document.querySelector<HTMLElement>('.records-heading h1')
      el?.focus({ preventScroll: true })
    }
  }, [view])
  useEffect(() => {
    const restore = () => {
      const saved = visits.get(history.state?.recordsView)
      if (!saved || saved.portfolio !== portfolio) return
      if (view.folder !== saved.folder) {
        const target = view.folder !== null ? '[data-folder="' + CSS.escape(view.folder) + '"]' : '.records-heading h1'
        focus.current = { target, top: history.state?.shellTop ?? 0 }
      }
      setView(saved)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [view.folder, portfolio])

  function adjust(changes: Partial<RecordsView>) {
    setView(current => ({ ...current, ...changes }))
  }

  function open(changes: { folder: string } | { preview: string }) {
    const next = { ...view, ...changes, key: viewKey(), parent: view.key }
    const entering = 'folder' in changes
    if (entering) {
      Object.assign(next, clearFilters)
      focus.current = { target: '.records-heading h1', top: 0 }
    }
    history.replaceState({ ...history.state, shellTop: window.scrollY }, '')
    history.pushState({ ...history.state, recordsView: next.key, shellTop: entering ? 0 : window.scrollY }, '')
    setView(next)
    if (entering) {
      void folderMark(next.key, changes.folder).then(mark => {
        if (history.state?.recordsView !== next.key) return
        const recordsFolder: FolderHint = { key: next.key, parent: view.key, mark }
        history.replaceState({ ...history.state, recordsFolder }, '')
      }).catch(() => { /* Without Web Crypto the next reload opens the file index. */ })
    }
  }

  async function restoreFolder(records: Records) {
    if (!resume) return
    const id = await rememberedFolder(records, resume.key, resume.mark).catch(() => null)
    if (id === null || history.state?.recordsView !== resume.key) return
    if (!visits.has(resume.parent)) visits.set(resume.parent, rootView(false, resume.parent))
    return { folder: id, parent: resume.parent }
  }

  function back() {
    if (view.parent && visits.has(view.parent)) history.back()
    else adjust(view.preview ? { preview: null } : { folder: null })
  }
  // Back on a phone closes the editor before leaving its collection.
  // From a preview reuse that same entry, without a second sheet in history.
  function editorEntry() {
    const parent = view.preview && view.parent ? visits.get(view.parent) : undefined
    const key = parent?.key ?? view.key
    const token = viewKey()
    const state = { ...history.state, shellTop: window.scrollY, recordsView: key, recordsEditor: token }
    if (parent) {
      history.replaceState(state, '')
      setView(parent)
    } else {
      history.pushState(state, '')
      if (view.preview) adjust({ preview: null })
    }
    return { key, token }
  }

  return { view, adjust, open, back, editorEntry, restoreFolder }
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
  const { view, adjust, open, back, editorEntry, restoreFolder } = useRecordsView(portfolio)
  const { benefitsOnly, recentOnly, gradeFilter, query, unlinkedOnly, folder, expanded } = view
  const [records, setRecords] = useState<Records | null>(null)
  const [drag, setDrag] = useState<{ from: string; to: string } | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const dragRef = useRef<{ from: string; to: string } | null>(null)
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const editor = useRef<ReturnType<typeof editorEntry> | null>(null)
  const [receiving, setReceiving] = useState(false)
  const [portfolioSource, setPortfolioSource] = useState<StoredDocument | null>(null)
  const diplomaForm = portfolio || portfolioSource !== null

  const [pendingDelete, setPendingDelete] = useState<Achievement | StoredDocument | null>(null)
  const [shownScans, setShownScans] = useState<Record<string, string>>({})
  const suggested = useRef<Partial<DiplomaFields>>({})
  const [dirty, setDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [replacing, setReplacing] = useState<StoredDocument>()
  const [keepPrevious, setKeepPrevious] = useState(false)
  const lastField = useRef<HTMLElement | null>(null)
  const touched = useRef(new Set<keyof DiplomaFields>())
  const [retry, setRetry] = useState(0)
  const [revision, setRevision] = useState(0)
  const opener = useRef<HTMLElement | null>(null)
  const focusAfterSave = useRef<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [recent, setRecent] = useState<{ id: string; view: RecordsView } | null>(null)
  const [draft, setDraft] = useState<DiplomaFields>(blankDiploma)
  const [scan, setScan] = useState<File | null>(null)
  const [reading, setReading] = useState(false)
  const [scanStatus, setScanStatus] = useState('')
  const [recognizedText, setRecognizedText] = useState('')
  const scanJob = useRef<AbortController | null>(null)

  useEffect(() => () => { scanJob.current?.abort() }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function resetFilters() { adjust(clearFilters) }

  function openForm(item: Achievement | null = null, fileId?: string) {
    editor.current = editorEntry()
    const files = item ? byAward.get(item.id) : undefined
    const currentId = fileId ?? (item && shownScans[item.id])
    setReplacing(files?.find(file => file.id === currentId) ?? files?.[0])
    setKeepPrevious(false)
    setDirty(false)
    touched.current.clear()
    setNotice('')
    suggested.current = {}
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

  function requestClose() {
    if (!dirty) { closeForm(); return }
    lastField.current = document.activeElement as HTMLElement
    setConfirmDiscard(true)
  }

  function closeForm() {
    if (editor.current && history.state?.recordsEditor === editor.current.token) history.back()
    editor.current = null
    stopReading()
    setConfirmDiscard(false)
    setDirty(false)
    setScan(null)
    setRecognizedText('')
    setFormOpen(false)
    setPortfolioSource(null)
    setEditing(null)
    setReplacing(undefined)
    setError('')
  }

  useEffect(() => {
    if (!formOpen) return
    const onBack = () => {
      const current = editor.current
      if (!current || history.state?.recordsView !== current.key || history.state?.recordsEditor === current.token) return
      if (!busy && !dirty) { closeForm(); return }
      // Never discard an upload or interrupt a write on an accidental Back.
      history.pushState({ ...history.state, recordsEditor: current.token }, '')
      if (busy) return
      if (confirmDiscard) setConfirmDiscard(false)
      else requestClose()
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [formOpen, busy, dirty, confirmDiscard])

  async function selectScan(file: File | undefined) {
    if (file && !validScan(file)) {
      setError('Выбери ' + fileHelp + '.' + (scan ? ' Предыдущий файл не изменён.' : ''))
      return
    }
    scanJob.current?.abort()
    setScan(null)
    setRecognizedText('')
    setScanStatus('')
    setReading(false)
    setError('')
    // On replacement discard only untouched suggestions from the prior scan.
    const previous = suggested.current
    suggested.current = {}
    if (Object.keys(previous).length) setDraft(current => {
      const next = { ...current }
      for (const { key } of diplomaFields) {
        if (previous[key] && previous[key] === current[key]) next[key] = ''
      }
      return next
    })
    if (!file) return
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
    job.signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true })
    try {
      const { inspectDiploma } = await import('./diploma-reader')
      const result = await inspectDiploma(file, message => { if (!job.signal.aborted) setScanStatus(message) }, job.signal)
      if (job.signal.aborted) return
      const filled: Partial<DiplomaFields> = {}
      for (const { key } of diplomaFields) {
        if ((!draft[key] || previous[key] === draft[key]) && result.fields[key]) filled[key] = result.fields[key]
      }
      suggested.current = filled
      setDraft(current => {
        const next = { ...current }
        for (const { key } of diplomaFields) {
          if (!next[key] && !touched.current.has(key) && result.fields[key]) next[key] = result.fields[key]
        }
        return next
      })
      setRecognizedText(result.text)
      const found = Object.values(result.fields).some(Boolean)
      setScanStatus((found ? 'Сверь поля с оригиналом и дополни пропущенное.'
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
    accessRecords().then(async value => {
      const restored = await restoreFolder(value)
      if (!active) return
      if (restored) adjust(restored)
      setRecords(value)
    }).catch(() => {
      if (active) setError('Не удалось открыть хранилище. Проверь разрешения браузера или закрой другие вкладки приложения.')
    })
    return () => { active = false }
  }, [retry])

  // Sorting and pinning can remount a card. Keep repeated keyboard moves possible.
  useEffect(() => {
    if (busy || !focusAfterSave.current) return
    const target = document.querySelector<HTMLElement>(focusAfterSave.current)
      ?? document.querySelector<HTMLElement>('.records-filters .records-reset')
      ?? document.querySelector<HTMLElement>('.records-heading .records-primary')
    focusAfterSave.current = null
    if (document.activeElement === document.body) target?.focus()
  }, [busy, revision, error])

  useEffect(() => {
    if (!notice) return
    const hide = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(hide)
  }, [notice, revision])

  async function save(change: (records: Records) => Records, message: string, id?: string) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setRecords(await accessRecords(change))
      closeForm()
      setPendingDelete(null)
      setNotice(message)
      setRecent(id ? { id, view } : null)
      setRevision(value => value + 1)
    } catch (reason) {
      setError(reason instanceof RecordConflict
        ? 'Запись уже изменилась в другой вкладке. Обнови страницу перед повторной попыткой.'
        : 'Не удалось сохранить изменения. Проверь свободное место и повтори попытку.')
    } finally {
      setBusy(false)
    }
  }

  function updateDropTarget() {
    const current = dragRef.current
    if (!current) return
    const { x, y } = pointer.current
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-achievement]')?.dataset.achievement
    const source = records?.achievements.find(item => item.id === current.from)
    const hovered = records?.achievements.find(item => item.id === target)
    const next = hovered && !!source?.pinned === !!hovered.pinned ? hovered.id : current.from
    if (next !== current.to) {
      dragRef.current = { ...current, to: next }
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

  function togglePinned(item: Achievement, keyboard: boolean) {
    if (keyboard) focusAfterSave.current = '[data-achievement="' + CSS.escape(item.id) + '"] button[aria-pressed]'
    void save(current => {
      if (!current.achievements.some(record => record.id === item.id && !!record.pinned === !!item.pinned)) throw new RecordConflict()
      return {
        ...current,
        achievements: current.achievements.map(record => record.id === item.id ? { ...record, pinned: !record.pinned } : record),
      }
    }, item.pinned ? 'Награда откреплена.' : 'Награда закреплена.')
  }

  function moveAchievement(from: string, to: string) {
    if (from === to) return
    const source = records?.achievements.find(item => item.id === from)
    const target = records?.achievements.find(item => item.id === to)
    if (!source || !target || !!source.pinned !== !!target.pinned) return
    void save(current => {
      const achievements = [...current.achievements]
      const start = achievements.findIndex(item => item.id === from)
      const end = achievements.findIndex(item => item.id === to)
      if (start < 0 || end < 0 || !!achievements[start].pinned !== !!achievements[end].pinned) throw new RecordConflict()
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
        title: field('title'),
        organizer: field('organizer'),
        date: field('date'),
        result: field('result'),
        diploma,
      }
      const upload = scan && !portfolioSource ? { id: crypto.randomUUID(), name: scan.name, file: scan, achievementId: achievement.id } : null
      const attachment = portfolioSource ? { source: portfolioSource } : upload
        ? { upload, replace: keepPrevious ? undefined : replacing } : null
      void save(current => saveAchievement(current, achievement, editing, attachment),
        portfolioSource ? 'Добавлено в портфолио без копирования файла.' : 'Достижение сохранено.',
        portfolio ? achievement.id : undefined)
      return
    }

    const file = scan
    if (!file || !validScan(file)) {
      setError('Выбери ' + fileHelp + '.')
      return
    }
    const id = crypto.randomUUID()
    const achievementId = field('achievement')
    void save(current => {
      if (achievementId && !current.achievements.some(item => item.id === achievementId)) throw new RecordConflict()
      return {
        ...current,
        documents: [{ id, name: field('title') || file.name, file, achievementId }, ...current.documents],
      }
    }, 'Документ сохранён.', id)
  }

  function download(document: StoredDocument) {
    const url = URL.createObjectURL(document.file)
    const link = window.document.createElement('a')
    link.href = url
    link.download = document.file.name
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function confirmDelete(record: Achievement | StoredDocument) {
    void save(current => removeRecord(current, record, documents),
      'file' in record ? 'Документ удалён.' : 'Достижение удалено. Сканы остались в документах.')
  }

  function linkFile(file: StoredDocument, achievementId: string) {
    focusAfterSave.current = '[data-document="' + CSS.escape(file.id) + '"] select'
    void save(current => moveDocument(current, file, achievementId),
      achievementId ? 'Документ связан с достижением.' : 'Привязка снята.')
  }

  const { achievements, documents } = records ?? empty
  const { awards, byAward } = useMemo(() => documentIndex(records ?? empty), [records])
  const folderAward = folder ? awards.get(folder) : undefined
  const folderFiles = folder === null ? documents : byAward.get(folder) ?? []
  const count = portfolio ? achievements.length : folderFiles.length
  const currentYear = new Date().getFullYear()
  const term = searchTerm(query)
  const selectedAchievement = portfolio && view.preview ? awards.get(view.preview) : undefined
  const selectedDocument = !portfolio && view.preview ? documents.find(file => file.id === view.preview) : undefined
  const grades = useMemo(() => [...new Set([...schoolGrades, ...achievements.map(item => item.diploma?.grade?.trim() || '')])]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, 'ru', { numeric: true })), [achievements])
  const visibleAchievements = useMemo(() => achievements.filter(item => {
    return (!recentOnly || inRecentYears(item, currentYear))
      && (!gradeFilter || item.diploma?.grade?.trim() === gradeFilter)
      && (!benefitsOnly || hasDiplomaBenefit({ ...blankDiploma, ...item.diploma, title: item.title, result: item.result }))
      && matchesAward(item, term)
  }), [achievements, currentYear, recentOnly, gradeFilter, benefitsOnly, term])
  const unlinkedFiles = byAward.get('') ?? []
  const unlinkedCount = unlinkedFiles.length
  const visibleFiles = useMemo(() => matchingFiles(unlinkedOnly ? byAward.get('') ?? [] : folderFiles, awards, term),
    [awards, byAward, folderFiles, term, unlinkedOnly])
  const visibleCount = portfolio ? visibleAchievements.length : visibleFiles.length
  const filtered = benefitsOnly || recentOnly || gradeFilter || unlinkedOnly || !!term
  // Keep the receipt mounted underneath the preview: its button is the
  // keyboard return point, not the unrelated primary upload button.
  const listView = view.preview && view.parent ? visits.get(view.parent) : view
  const outsideView = !!recent && recent.view === listView &&
    !(portfolio ? visibleAchievements : visibleFiles).some(item => item.id === recent.id)
  const pinnedCount = visibleAchievements.filter(item => item.pinned).length
  const previewFile = scan ?? replacing?.file
  const atRoot = folder === null
  const initial = atRoot && !count
  const emptyDesk = !portfolio && initial && !!records
  const folderTitle = folderAward?.title || 'Без привязки'
  const folders = useMemo(() => [...byAward.entries()].sort(([a], [b]) => Number(!!a) - Number(!!b)), [byAward])
  const formTitle = editing ? 'Редактировать достижение' : portfolioSource ? 'Добавить в портфолио' : portfolio ? 'Новое достижение' : 'Новый документ'
  const context = portfolio ? 'Портфолио' : atRoot ? 'Документы' : folderTitle
  const titleCounts = useMemo(() => {
    const titleCounts = new Map<string, number>()
    for (const item of achievements) titleCounts.set(item.title, (titleCounts.get(item.title) ?? 0) + 1)
    return titleCounts
  }, [achievements])
  const documentOptions = useMemo(() => {
    return <>
      <option value="">Без привязки</option>
      {achievements.map(item => {
        const full = [item.title, item.diploma?.profile, item.diploma?.year, item.diploma?.grade && item.diploma.grade + ' класс', item.result].filter(Boolean).join(' · ')
        return <option value={item.id} key={item.id} title={full}>{titleCounts.get(item.title) === 1 ? item.title : full}</option>
      })}
    </>
  }, [achievements, titleCounts])
  const search = <label className="records-search">
    <Search size={17} aria-hidden />
    <input type="search" value={query} onChange={event => adjust({ query: event.target.value })}
      aria-label={portfolio ? 'Найти достижение' : 'Найти документ'} placeholder={portfolio ? 'Название или профиль' : atRoot ? 'Файл или достижение' : 'Найти в папке'} />
  </label>

  function fileDrop(event: DragEvent<HTMLElement>) {
    if (portfolio || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    if (busy || !records || pendingDelete || selectedDocument || formOpen) return
    if (event.type === 'dragover') {
      event.dataTransfer.dropEffect = 'copy'
      setReceiving(true)
      return
    }
    setReceiving(false)
    const files = event.dataTransfer.files
    opener.current = event.currentTarget.querySelector('.records-primary')
    openForm()
    if (files.length !== 1 || !validScan(files[0])) {
      setError('Выбери один файл: ' + fileHelp + '.')
      return
    }
    setScan(files[0])
    setDirty(true)
  }

  // The desk remains unchanged while a form is being typed in or OCR reports progress.
  // Keep the underlying collection out of that render path, including its per-file options.
  const collection = useMemo(() => portfolio ? [true, false].map(pinned => {
    const group = visibleAchievements.filter(item => !!item.pinned === pinned)
    if (!group.length) return null
    return <section className="records-group" key={String(pinned)}>
      {pinnedCount > 0 && <h2 className="orbit-kicker records-group-title">{pinned ? 'Закреплённые' : 'Другие достижения'}</h2>}
      <div className="records-grid" data-dense={!pinned && group.length >= 12 || undefined}>
        {group.map(item => {
          const files = byAward.get(item.id) ?? []
          const shown = Math.max(0, files.findIndex(file => file.id === shownScans[item.id]))
          const diploma = { ...blankDiploma, ...item.diploma, title: item.title, result: item.result }
          const result = [item.result, diploma.degree && diploma.degree + ' степень'].filter(Boolean).join(' · ')
          const details = [diploma.profile, diploma.grade && diploma.grade + ' класс',
            diploma.year || (item.date && dateFormat.format(new Date(item.date)))].filter(Boolean)
          const Heading = pinnedCount > 0 ? 'h3' : 'h2'
          const pinLabel = pinned ? 'Открепить награду' : 'Закрепить награду'
          return <article className="records-card" key={item.id} data-achievement={item.id}
            data-dragging={drag?.from === item.id || undefined}
            data-drop-target={drag?.to === item.id && drag.from !== item.id || undefined}
            onClick={event => {
              if ((event.target as HTMLElement).closest('button, a, input, select, textarea, .records-actions')) return
              opener.current = event.currentTarget.querySelector('.records-card-open-modal-btn')
              open({ preview: item.id })
            }}>
            <div className="records-exhibit">
              {files.length ? <ScanPreview key={files[shown].id} file={files[shown].file} alt={item.title} /> : <EmptyPreview />}
              {files.length > 1 && <button type="button" className="records-more-scans"
                aria-label={'Скан ' + (shown + 1) + ' из ' + files.length + '. Следующий скан'}
                title="Следующий скан" onClick={() => {
                  const next = files[(shown + 1) % files.length]
                  setShownScans(current => ({ ...current, [item.id]: next.id }))
                }}>
                <span>{shown + 1} / {files.length}</span>
              </button>}
            </div>
            <div className="records-card-body">
              <p className="records-result">{result || 'Достижение'}</p>
              <Heading className="orbit-subhead" title={item.title}>{item.title}</Heading>
              <p className="orbit-meta records-card-details">{details.length ? details.join(' · ') : item.organizer || diploma.kind}</p>
              <DiplomaBenefits diploma={diploma} />
            </div>
            <div className="records-card-footer">
              <button type="button" className="records-card-open-modal-btn" aria-label={'Подробнее: ' + item.title}
                onClick={event => {
                  opener.current = event.currentTarget
                  open({ preview: item.id })
                }}>Подробнее <ArrowRight size={16} aria-hidden /></button>
              <div className="records-actions">
                {group.length > 1 &&
                  <button type="button" className="orbit-icon records-grip" title="Перетащить или переместить стрелками" disabled={busy}
                    aria-label={`Переместить «${item.title}». Используй стрелки вверх и вниз`}
                    onKeyDown={event => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                      event.preventDefault()
                      const index = group.indexOf(item)
                      const target = group[index + (event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1)]
                      if (!target) return
                      focusAfterSave.current = '[data-achievement="' + CSS.escape(item.id) + '"] .records-grip'
                      moveAchievement(item.id, target.id)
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
                  ><GripVertical size={18} aria-hidden /></button>
                }
                <button className="orbit-icon" type="button" disabled={busy} aria-pressed={pinned}
                  title={pinLabel} aria-label={pinLabel + ': ' + item.title}
                  onClick={event => togglePinned(item, event.detail === 0)}>
                  <Pin size={17} fill={pinned ? 'currentColor' : 'none'} aria-hidden />
                </button>
                {files.length > 0 && <button type="button" className="orbit-icon" disabled={busy}
                  title={'Скачать скан: ' + files[shown].name} aria-label={'Скачать скан: ' + files[shown].name} onClick={() => download(files[shown])}>
                  <Download size={17} aria-hidden />
                </button>}
                <button type="button" className="orbit-icon" disabled={busy}
                  title="Редактировать достижение" aria-label={'Изменить ' + item.title} onClick={event => {
                    opener.current = event.currentTarget
                    openForm(item)
                  }}><Pencil size={16} aria-hidden /></button>
                <button type="button" className="orbit-icon" disabled={busy} title={'Удалить ' + item.title}
                  aria-label={'Удалить ' + item.title} onClick={event => {
                    opener.current = event.currentTarget
                    setError('')
                    setPendingDelete(item)
                  }}><Trash2 size={17} aria-hidden /></button>
              </div>
            </div>
          </article>
        })}
      </div>
    </section>
  }) : <div className="records-list">
    {visibleFiles.length > 0 && <div className="records-file-index orbit-kicker" aria-hidden>
      <span>Файл</span><span>Достижение</span><span>Действия</span>
    </div>}
    {visibleFiles.map(file => (
      <article className="records-file" key={file.id} data-document={file.id}>
        <button type="button" className="records-file-open" aria-label={'Открыть ' + file.name} onClick={event => {
          opener.current = event.currentTarget
          open({ preview: file.id })
        }}>
          <ScanPreview file={file.file} alt="" />
          <span>
            <strong>{file.name}</strong>
            <span className="orbit-meta">{file.file.name.split('.').at(-1)?.toUpperCase()} · {scanSize(file.file)}</span>
          </span>
        </button>
        <select aria-label={'Достижение для ' + file.name} value={awards.has(file.achievementId) ? file.achievementId : ''} disabled={busy}
          onChange={event => linkFile(file, event.currentTarget.value)}>
          {documentOptions}
        </select>
        <div className="records-actions">
          {!awards.has(file.achievementId) && <button type="button" className="records-to-portfolio" disabled={busy || reading} onClick={event => {
            opener.current = event.currentTarget
            openForm()
            setPortfolioSource(file)
            void selectScan(file.file)
          }}><Plus size={16} aria-hidden /> В портфолио</button>}
          <button type="button" className="orbit-icon" aria-label={'Скачать ' + file.name} title="Скачать" onClick={() => download(file)}>
            <Download size={18} aria-hidden />
          </button>
          <button type="button" className="orbit-icon" disabled={busy} aria-label={'Удалить ' + file.name} title="Удалить" onClick={event => {
            opener.current = event.currentTarget
            setError('')
            setPendingDelete(file)
          }}><Trash2 size={17} aria-hidden /></button>
        </div>
      </article>
    ))}
  </div>, [
    portfolio, visibleAchievements, visibleFiles, pinnedCount, byAward, documentOptions,
    drag, shownScans, busy, reading, formOpen, editing, view, awards,
  ])

  // IndexedDB decides between two different compositions: the first item
  // invitation and the working collection. Never flash the wrong toolbar.
  if (!records && !error) return <p className="orbit-loading" role="status">Открываем записи…</p>

  return (
    <section className={'orbit-page records-page ' + (portfolio ? 'records-collection' : 'records-desk')}
      data-empty={records && initial || undefined} data-in-folder={!atRoot || undefined}>
      <header className="records-heading" data-receiving={receiving || undefined}
        onDragOver={fileDrop} onDrop={fileDrop} onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setReceiving(false)
        }}>
        <div className="records-heading-title-row">
          {!atRoot && <button className="records-reset records-back" type="button" onClick={back}>
            <ArrowLeft size={17} aria-hidden />К папкам
          </button>}
          <h1 className={atRoot ? 'orbit-title' : 'orbit-heading'} tabIndex={-1}>{context}</h1>
          {records && count > 0 && atRoot && <span className="records-count" aria-label={'Всего: ' + count}>{count}</span>}
        </div>
        <div className="records-intro">
          {records && initial && <p className="orbit-deck">{!portfolio
            ? 'Собери файлы для заявок. Сканы из портфолио появятся здесь в отдельных папках.'
            : unlinkedCount
              ? 'В «Документах» есть ' + fileCount(unlinkedCount) + ' без привязки. Выбери оттуда скан или загрузи новый.'
              : 'Начни со скана диплома, грамоты или сертификата. Проверь распознанные поля перед сохранением.'}</p>}
          <p className="orbit-meta records-local">{!atRoot
            ? [fileCount(count), folderAward?.diploma?.profile, folderAward?.diploma?.year].filter(Boolean).join(' · ')
            : portfolio ? 'Достижения и сканы хранятся в этом браузере.' : 'Файлы хранятся только в этом браузере.'}</p>
        </div>
        <div className="records-heading-actions">
          {emptyDesk && <div className="orbit-rule orbit-rule--key" aria-hidden />}
          <button type="button" className="orbit-action records-primary" disabled={!records || busy} onClick={event => {
            opener.current = event.currentTarget
            openForm()
          }}>
            <Plus size={19} aria-hidden /> {portfolio ? 'Добавить диплом' : atRoot ? 'Добавить документ' : 'Добавить файл'}
          </button>
          {emptyDesk && <p className="orbit-meta records-drop-hint">
            <span>Или перетащи файл сюда. </span>{fileHelp}.
          </p>}
          {portfolio && isPremium && <span className="records-plus-member-tag">Поступишь+</span>}
          {!portfolio && count > 0 && search}
        </div>
        <div className="records-sculpture">
          <LiveObject kind={portfolio ? 'portfolio' : 'documents'} count={count} value={visibleCount}
            revision={[revision, recentOnly, gradeFilter, benefitsOnly, unlinkedOnly, folder].join(':')}
            completed={revision > 0 && count > 0} />
        </div>
      </header>

      {!emptyDesk && <div className="orbit-rule orbit-rule--key" aria-hidden />}
      {error && !formOpen && !pendingDelete && <div className="records-error" role="alert">
        <p>{error}</p>
        {!records && <button type="button" className="orbit-quiet" onClick={() => {
          setError('')
          setRetry(value => value + 1)
        }}>Попробовать снова</button>}
      </div>}
      <div className="records-notice" role="status">
        {notice && !outsideView && (!recent || recent.view === listView) && <span><Check size={17} aria-hidden />{notice}</span>}
      </div>

      {records && !portfolio && atRoot && !term && !unlinkedOnly && count > 0 && <section className="records-folders" aria-labelledby="records-folders-title">
        <div className="records-index-head">
          <h2 className="orbit-heading" id="records-folders-title">Папки</h2>
          {folders.length > 3 && <button type="button" className="records-reset" aria-expanded={expanded}
            aria-controls="records-folder-grid" onClick={() => adjust({ expanded: !expanded })}>
            {expanded ? 'Свернуть' : 'Все папки · ' + folders.length}<ChevronDown size={16} aria-hidden />
          </button>}
        </div>
        <div className="records-folder-grid" id="records-folder-grid">
          {(expanded ? folders : folders.slice(0, 3)).map(([id, files]) => {
            const award = awards.get(id)
            const title = award?.title || 'Без привязки'
            const sameTitle = (titleCounts.get(title) ?? 0) > 1
            const detail = [fileCount(files.length), award?.diploma?.profile, award?.diploma?.year,
              sameTitle && award?.diploma?.grade && award.diploma.grade + ' класс', sameTitle && award?.result].filter(Boolean).join(' · ')
            return <button key={id} type="button" className="records-folder" data-folder={id}
              aria-label={'Открыть папку «' + title + '» · ' + detail} onClick={() => open({ folder: id })}>
              <span className="records-pocket" aria-hidden>
                <ScanPreview file={files[0].file} alt="" />
              </span>
              <span className="records-folder-label">
                <strong>{title}</strong>
                <span className="orbit-meta">{detail}</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </button>
          })}
        </div>
      </section>}

      {(count > 0 || filtered) && <div className="records-filters" role="group" aria-label={portfolio ? 'Фильтры наград' : 'Отбор документов'}>
        {portfolio ? <>
          {search}
          <select aria-label="Период" value={recentOnly ? 'recent' : 'all'} onChange={event => adjust({ recentOnly: event.target.value === 'recent' })}>
            <option value="all">Все годы</option>
            <option value="recent">Последние 3 года</option>
          </select>
          <select aria-label="Класс" value={gradeFilter} onChange={event => adjust({ gradeFilter: event.target.value })}>
            <option value="">Все классы</option>
            {grades.map(grade => <option key={grade} value={grade}>{/^\d+$/.test(grade) ? grade + ' класс' : grade}</option>)}
          </select>
          <label className="records-benefit-filter">
            <input type="checkbox" checked={benefitsOnly} onChange={event => adjust({ benefitsOnly: event.target.checked })} />
            Льготы при поступлении · 2026
          </label>
        </> : <>
          {atRoot && <h2 className="orbit-heading">{term ? 'Результаты поиска' : 'Все файлы'}</h2>}
          {atRoot && (unlinkedCount > 0 || unlinkedOnly) && <label className="records-benefit-filter">
            <input type="checkbox" checked={unlinkedOnly} onChange={event => adjust({ unlinkedOnly: event.target.checked })} />
            Без привязки · {unlinkedCount}
          </label>}
        </>}
        {filtered && <button type="button" className="records-reset" onClick={resetFilters}><X size={15} aria-hidden />Сбросить</button>}
      </div>}
      {outsideView && <div className="records-receipt">
        <p role="status" className="orbit-meta">
          {portfolio ? 'Диплом сохранён, но скрыт фильтрами.' :
            filtered ? 'Файл сохранён, но скрыт фильтрами.' : 'Файл сохранён в другой папке.'}
        </p>
        <button type="button" className="records-reset" onClick={event => {
          opener.current = event.currentTarget
          open({ preview: recent.id })
        }}>{portfolio ? 'Открыть диплом' : 'Открыть файл'} <ArrowRight size={16} aria-hidden /></button>
      </div>}
      {filtered && <p role="status" className="records-message orbit-meta">
        {visibleCount ? 'Показано: ' + visibleCount + ' из ' + count : 'Ничего не найдено. Измени запрос или сбрось фильтры.'}
      </p>}
      {!atRoot && !count && !filtered && <p className="records-message orbit-meta" role="status">
        В этой папке пока нет файлов. {folderAward ? 'Новый файл будет связан с достижением.' : 'Здесь появятся файлы без привязки к достижениям.'}
      </p>}

      {collection}

      {selectedDocument && <RecordsSheet className="records-document-sheet" title={selectedDocument.name} eyebrow="Документы"
        returnTo={opener.current} onClose={back}>
        <div className="records-sheet-body">
          <ScanPreview file={selectedDocument.file} alt={selectedDocument.name} openOriginal label />
        </div>
        <div className="records-sheet-foot">
          <p className="orbit-meta">{selectedDocument.name === selectedDocument.file.name
            ? selectedDocument.file.name.split('.').at(-1)?.toUpperCase() : selectedDocument.file.name} · {scanSize(selectedDocument.file)}</p>
          <div className="records-actions">
            {!awards.has(selectedDocument.achievementId) && <button type="button" className="records-to-portfolio"
              onClick={() => {
                openForm()
                setPortfolioSource(selectedDocument)
                void selectScan(selectedDocument.file)
              }}><Plus size={16} aria-hidden />В портфолио</button>}
            <button type="button" className="orbit-quiet" onClick={() => download(selectedDocument)}>
              <Download size={17} aria-hidden />Скачать
            </button>
          </div>
        </div>
      </RecordsSheet>}

      {portfolio && selectedAchievement && <AchievementModal
        achievement={selectedAchievement}
        initialFileId={shownScans[selectedAchievement.id]}
        files={byAward.get(selectedAchievement.id) ?? []}
        isPremium={isPremium}
        returnTo={opener.current}
        onClose={back}
        onOpenPlus={onOpenPlus}
        onEdit={openForm}
        onDownloadScan={download}
      />}

      {formOpen && <RecordsSheet title={formTitle} returnTo={opener.current} onClose={requestClose} busy={busy}
        dismissOutside={false} className={diplomaForm ? 'records-editor' : 'records-add-file'}>
        <form className="records-form" key={editing?.id ?? 'new'} onSubmit={submit} onChange={() => setDirty(true)} aria-busy={busy}>
          <div className="records-sheet-body">
            {diplomaForm ? <div className="records-form-split">
              <div className="records-form-source">
                {portfolio && !editing && unlinkedCount > 0 && <label className="records-source-choice">
                  Из документов
                  <select value={portfolioSource?.id ?? ''} disabled={busy} onChange={event => {
                    const source = unlinkedFiles.find(file => file.id === event.target.value) ?? null
                    setPortfolioSource(source)
                    void selectScan(source?.file)
                  }}>
                    <option value="">Выбрать сохранённый файл</option>
                    {unlinkedFiles.map(file => <option value={file.id} key={file.id}>{file.name}</option>)}
                  </select>
                </label>}
                {portfolioSource ? <p className="records-filename">{portfolioSource.name}</p> :
                  <ScanInput busy={busy} required={!editing} source={scan} onChange={file => void selectScan(file)}
                    label={replacing || scan ? 'Заменить скан' : 'Выбрать скан'} />}
                {previewFile && <ScanPreview file={previewFile} openOriginal staged={!!scan && !portfolioSource} alt={previewFile.name} />}
                {replacing && <div className="records-replace">
                  {scan && <label className="records-benefit-filter">
                    <input type="checkbox" checked={keepPrevious} onChange={e => setKeepPrevious(e.target.checked)} />
                    Оставить оба скана
                  </label>}
                  <p className="orbit-meta">{keepPrevious
                    ? 'Оба файла будут связаны с достижением.'
                    : 'При замене «' + replacing.name + '» останется в «Документах» без привязки.'}</p>
                </div>}
                <div className="records-scan-status" data-reading={reading || undefined}>
                  <p role="status">{scanStatus || 'Распознавание выполняется в этом браузере.'}</p>
                  {reading && <button className="orbit-quiet" type="button" onClick={() => {
                    stopReading()
                    setScanStatus('Распознавание остановлено. Заполни поля вручную.')
                  }}>Заполнить вручную</button>}
                </div>
                {recognizedText && <details className="records-scan-text">
                  <summary>Распознанный текст</summary><pre>{recognizedText}</pre>
                </details>}
              </div>
              <div className="records-fields">
                {editFields.map(({ key, label, placeholder }) => <label key={key} data-field={key}>
                  {label}{(key === 'title' || key === 'result') && ' *'}
                  <input name={key} value={draft[key]} required={key === 'title' || key === 'result'}
                    inputMode={key === 'grade' ? 'numeric' : undefined} list={key === 'grade' ? 'records-grades' : undefined}
                    maxLength={key === 'title' ? 140 : 100} placeholder={key === 'result' ? 'Призёр' : placeholder}
                    onChange={event => {
                      touched.current.add(key)
                      delete suggested.current[key]
                      const value = event.currentTarget.value
                      setDraft(current => ({ ...current, [key]: value }))
                    }} />
                </label>)}
                <datalist id="records-grades">{grades.map(grade => <option key={grade} value={grade} />)}</datalist>
                <label data-field="date">Дата выдачи<input type="date" name="date" defaultValue={editing?.date} /></label>
                <label data-field="organizer">Организатор<input name="organizer" maxLength={100} defaultValue={editing?.organizer} /></label>
              </div>
            </div> : <div className="records-fields">
              <ScanInput busy={busy} required source={scan} label={scan ? 'Сменить файл' : 'Выбрать файл'} onChange={file => {
                if (!file || !validScan(file)) {
                  setError('Выбери ' + fileHelp + '.' + (scan ? ' Предыдущий файл не изменён.' : ''))
                  return
                }
                setScan(file)
                setError('')
              }} />
              {scan && <ScanPreview file={scan} openOriginal staged alt={scan.name} />}
              <label>Название<input name="title" maxLength={140} placeholder="По умолчанию — имя файла" /></label>
              <label>Достижение<select name="achievement" defaultValue={folder ?? ''}>{documentOptions}</select></label>
            </div>}
          </div>
          <div className="records-sheet-foot">
            {error ? <p className="records-error" role="alert">{error}</p> :
              <p className="orbit-meta">{busy ? 'Сохраняем…' : diplomaForm ? '* Обязательные поля' : 'Файл останется в этом браузере.'}</p>}
            <div className="records-actions">
              <button type="button" className="orbit-quiet" disabled={busy} onClick={requestClose}>Отмена</button>
              <button type="submit" className="records-primary orbit-action" disabled={busy || reading}>Сохранить</button>
            </div>
          </div>
        </form>
      </RecordsSheet>}

      {confirmDiscard && <RecordsSheet title="Закрыть без сохранения?" className="records-delete-dialog"
        returnTo={lastField.current} onClose={() => setConfirmDiscard(false)}>
        <div className="records-sheet-body"><p>Изменения в этой форме будут потеряны. Сохранённые файлы останутся на месте.</p></div>
        <div className="records-sheet-foot">
          <div className="records-actions">
            <button type="button" className="orbit-quiet" onClick={closeForm}>Не сохранять</button>
            <button type="button" className="orbit-action" onClick={() => setConfirmDiscard(false)}>Продолжить</button>
          </div>
        </div>
      </RecordsSheet>}

      {pendingDelete && <RecordsSheet
        title={'file' in pendingDelete ? 'Удалить документ?' : 'Удалить достижение?'}
        className="records-delete-dialog" busy={busy} returnTo={opener.current}
        onClose={() => { setError(''); setPendingDelete(null) }}>
        <div className="records-sheet-body">
          <p>{'file' in pendingDelete
            ? '«' + pendingDelete.name + '» исчезнет из этого браузера.' + (pendingDelete.achievementId ? ' Достижение останется в портфолио.' : '')
            : '«' + pendingDelete.title + '» исчезнет из портфолио. Сканы останутся в «Документах».'}</p>
          {error && <p className="records-error" role="alert">{error}</p>}
        </div>
        <div className="records-sheet-foot">
          <div className="records-actions">
            <button type="button" className="orbit-quiet" disabled={busy} onClick={() => {
              setError('')
              setPendingDelete(null)
            }}>Отмена</button>
            <button type="button" className="orbit-action records-primary" disabled={busy} onClick={() => confirmDelete(pendingDelete)}>
              Удалить {'file' in pendingDelete ? 'документ' : 'достижение'}
            </button>
          </div>
        </div>
      </RecordsSheet>}
    </section>
  )
}
