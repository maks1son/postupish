import { useEffect, useState, type FormEvent } from 'react'
import { Award, Download, FileText, Plus, Trash2 } from 'lucide-react'
import '@/styles/records.css'

type Achievement = { id: string; title: string; organizer: string; date: string; result: string }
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

export default function RecordsPage({ portfolio, onSwitch }: { portfolio: boolean; onSwitch: () => void }) {
  const [records, setRecords] = useState<Records | null>(null)
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
      setFormOpen(false)
      setEditing(null)
      setNotice(message)
    } catch {
      setError('Не удалось сохранить изменения. Проверь свободное место и повтори попытку.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const field = (name: string) => String(fields.get(name) ?? '').trim()
    if (portfolio) {
      if (!field('title') || !field('result')) {
        setError('Заполни название и результат.')
        return
      }
      const achievement = {
        id: editing?.id ?? crypto.randomUUID(),
        title: field('title'),
        organizer: field('organizer'),
        date: field('date'),
        result: field('result'),
      }
      void save(current => ({
        ...current,
        achievements: editing
          ? current.achievements.map(item => item.id === achievement.id ? achievement : item)
          : [achievement, ...current.achievements],
      }), 'Достижение сохранено.')
      return
    }

    const file = fields.get('file')
    if (!(file instanceof File) || !file.size || file.size > maxFileSize || !/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) {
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
  return (
    <section className="records-page">
      <header className="records-heading">
        <div>
          <h1>{portfolio ? 'Портфолио' : 'Документы'}</h1>
          <p>{portfolio ? 'Олимпиады, проекты и другие достижения' : 'Дипломы, сертификаты и подтверждения'}</p>
        </div>
        <button className="records-primary" disabled={!records || busy} onClick={() => { setEditing(null); setFormOpen(true) }}>
          <Plus size={18} /> {portfolio ? 'Добавить достижение' : 'Добавить документ'}
        </button>
      </header>

      <p className="records-local">Записи и файлы хранятся в этом браузере.</p>
      {error && <p className="records-error" role="alert">{error}</p>}
      {notice && <p className="records-notice" role="status">{notice}</p>}

      {formOpen && <form className="records-form" key={editing?.id ?? 'new'} onSubmit={submit}>
        <h2>{editing ? 'Редактировать достижение' : portfolio ? 'Новое достижение' : 'Новый документ'}</h2>
        {portfolio ? <>
          <label>Название<input name="title" required maxLength={140} defaultValue={editing?.title} /></label>
          <label>Результат<input name="result" required maxLength={100} placeholder="Например, призёр или участник" defaultValue={editing?.result} /></label>
          <label>Организатор<input name="organizer" maxLength={100} defaultValue={editing?.organizer} /></label>
          <label>Дата<input type="date" name="date" defaultValue={editing?.date} /></label>
        </> : <>
          <label>Файл<input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required /><small>PDF, PNG, JPG или WebP до 10 МБ</small></label>
          <label>Название<input name="title" maxLength={140} placeholder="По умолчанию — имя файла" /></label>
          <label>Достижение<select name="achievement">
            <option value="">Без привязки</option>
            {records?.achievements.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select></label>
        </>}
        <div className="records-actions">
          <button className="records-primary" disabled={busy}>Сохранить</button>
          <button type="button" disabled={busy} onClick={() => { setFormOpen(false); setError('') }}>Отмена</button>
        </div>
      </form>}

      {records && count === 0 && !formOpen && <div className="records-empty">
        <span className="records-icon"><Icon size={28} /></span>
        <h2>{portfolio ? 'Первое достижение' : 'Первый документ'}</h2>
        <p>{portfolio ? 'Добавь результат олимпиады, конкурса или проекта. Диплом можно прикрепить через «Документы».' : 'Загрузи диплом или сертификат. Его можно связать с достижением в портфолио.'}</p>
        <button className="records-primary" onClick={() => setFormOpen(true)}><Plus size={17} /> Добавить</button>
      </div>}

      <div className={portfolio ? 'records-grid' : 'records-list'}>
        {portfolio ? records?.achievements.map(item => {
          const files = records.documents.filter(file => file.achievementId === item.id)
          return <article className="records-card" key={item.id}>
            <span className="records-result">{item.result}</span>
            <h2>{item.title}</h2>
            <p>{[item.organizer, item.date && dateFormat.format(new Date(item.date))].filter(Boolean).join(' · ')}</p>
            {files.map(file => <button className="records-download" key={file.id} onClick={() => download(file)}><Download size={16} /> {file.name}</button>)}
            <div className="records-actions">
              <button disabled={busy} onClick={() => { setEditing(item); setFormOpen(true) }}>Изменить</button>
              <button disabled={busy} aria-label={'Удалить ' + item.title} onClick={() => {
                if (window.confirm('Удалить достижение? Прикреплённые файлы останутся в документах.')) void save(current => ({
                  achievements: current.achievements.filter(record => record.id !== item.id),
                  documents: current.documents.map(file => file.achievementId === item.id ? { ...file, achievementId: '' } : file),
                }), 'Достижение удалено.')
              }}><Trash2 size={17} /></button>
            </div>
          </article>
        }) : records?.documents.map(file => (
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
              <button aria-label={'Скачать ' + file.name} onClick={() => download(file)}><Download size={18} /></button>
              <button disabled={busy} aria-label={'Удалить ' + file.name} onClick={() => {
                if (window.confirm('Удалить файл из этого браузера?')) void save(current => ({
                  ...current, documents: current.documents.filter(item => item.id !== file.id),
                }), 'Документ удалён.')
              }}><Trash2 size={18} /></button>
            </div>
          </article>
        ))}
      </div>
      <button className="records-switch" onClick={onSwitch}>{portfolio ? 'Перейти к документам' : 'Перейти в портфолио'} <span aria-hidden="true">↗</span></button>
    </section>
  )
}
