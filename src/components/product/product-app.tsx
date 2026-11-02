import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Bell, CalendarDays, Check, FileText, House, Layers, LayoutGrid, Menu, Pencil, Plus, Search, Square, Star, UserRound, X } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import '@/styles/product.css'

type Section = 'Обзор' | 'Возможности' | 'Мои заявки' | 'Календарь' | 'Портфолио' | 'Документы' | 'Мой профиль'
type Profile = { name: string; grade: string; region: string; interests: string[]; goal: string; complete: boolean }
type Task = { id: string; title: string; date: string; done: boolean }
type Saved = { profile: Profile; tasks: Task[] }
const key = 'postupish.workspace.v1'
const emptyProfile: Profile = { name: '', grade: '', region: '', interests: [], goal: '', complete: false }
const subjects = ['Математика', 'Физика', 'Химия', 'Русский язык', 'Информатика', 'Биология', 'История', 'Обществознание', 'Рисование', 'Литература', 'Иностранные языки', 'Другое']
const navigation = [{ title: 'Обзор', icon: House }, { title: 'Возможности', icon: LayoutGrid }, { title: 'Мои заявки', icon: Layers }, { title: 'Календарь', icon: CalendarDays }, { title: 'Портфолио', icon: Star }, { title: 'Документы', icon: FileText }] as const
function readSaved(): Saved {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    if (value?.profile && typeof value.profile.name === 'string' && Array.isArray(value.profile.interests) && value.profile.interests.every((v: unknown) => typeof v === 'string') && Array.isArray(value.tasks)) {
      return { profile: { ...emptyProfile, ...value.profile }, tasks: value.tasks.filter((t: Task) => typeof t?.id === 'string' && typeof t.title === 'string' && typeof t.date === 'string' && typeof t.done === 'boolean') }
    }
  } catch { /* A fresh workspace remains usable when storage is unavailable. */ }
  return { profile: emptyProfile, tasks: [] }
}
function Action({ children, onClick, type = 'button' }: { children: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit' }) {
  return <button type={type} className="p-action" onClick={onClick}>{children}<span><ArrowRight size={23} /></span></button>
}
function dateLabel(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
export default function ProductApp() {
  const [saved, setSaved] = useState<Saved>(readSaved)
  const [section, setSection] = useState<Section>('Обзор')
  const [step, setStep] = useState(1)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [taskOpen, setTaskOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDate, setTaskDate] = useState('')
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const taskInput = useRef<HTMLInputElement>(null)
  const profile = saved.profile
  const onboarding = !profile.complete && section === 'Обзор'
  const pending = saved.tasks.filter(t => !t.done)
  const dated = pending.filter(t => t.date).sort((a, b) => a.date.localeCompare(b.date))
  const nextTask = dated[0] || pending[0]
  useEffect(() => { document.title = 'Поступишь — мой маршрут' }, [])
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(saved)); setStorageError(false) } catch { setStorageError(true) }
  }, [saved])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); heading.current?.focus({ preventScroll: true }) }, [step, section, profile.complete])
  useEffect(() => {
    if (!taskOpen) return
    const prior = document.activeElement as HTMLElement | null
    taskInput.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTaskOpen(false)
      if (e.key === 'Tab') {
        const nodes = [...document.querySelectorAll<HTMLElement>('.p-dialog button, .p-dialog input')]
        if (e.shiftKey && document.activeElement === nodes[0]) { e.preventDefault(); nodes.at(-1)?.focus() }
        else if (!e.shiftKey && document.activeElement === nodes.at(-1)) { e.preventDefault(); nodes[0]?.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prior?.focus() }
  }, [taskOpen])
  useEffect(() => {
    if (!mobileOpen) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [mobileOpen])
  const update = (changes: Partial<Profile>) => setSaved(s => ({ ...s, profile: { ...s.profile, ...changes } }))
  const toggleInterest = (interest: string) => update({ interests: profile.interests.includes(interest) ? profile.interests.filter(i => i !== interest) : [...profile.interests, interest] })
  const addCustom = () => {
    const values = custom.split(',').map(i => i.trim()).filter(Boolean)
    if (values.length) { update({ interests: [...new Set([...profile.interests, ...values])] }); setCustom('') }
  }
  const finish = () => { addCustom(); update({ complete: true }); setStep(1) }
  const advance = () => { addCustom(); if (step < 3) setStep(step + 1); else finish() }
  const switchSection = (title: Section) => { setSection(title); setMobileOpen(false); setNoticeOpen(false) }
  const startEdit = () => { update({ complete: false }); setStep(1); switchSection('Обзор') }
  const saveTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!taskTitle.trim()) return
    const submittedDate = new FormData(event.currentTarget).get('taskDate')?.toString() || ''
    setSaved(s => ({ ...s, tasks: [...s.tasks, { id: crypto.randomUUID(), title: taskTitle.trim(), date: submittedDate, done: false }] }))
    setTaskTitle(''); setTaskDate(''); setTaskOpen(false)
  }
  const toggleTask = (id: string) => setSaved(s => ({ ...s, tasks: s.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t) }))
  return <div className="product-app">
    <a className="p-skip" href="#product-content">К содержимому</a>
    {mobileOpen && <button className="p-nav-scrim" aria-label="Закрыть меню" onClick={() => setMobileOpen(false)} />}
    <aside className={`p-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Навигация продукта">
      <a href="/" className="p-logo" aria-label="Поступишь — лендинг"><BrandLogo /></a>
      <nav aria-label="Основные разделы">{navigation.map(({ title, icon: Icon }) => <button key={title} aria-current={section === title ? 'page' : undefined} className={section === title ? 'is-active' : ''} onClick={() => switchSection(title)}><Icon size={25} strokeWidth={1.65} /><span>{title}</span></button>)}</nav>
      <div className="p-sidebar-bottom"><button aria-current={section === 'Мой профиль' ? 'page' : undefined} className={section === 'Мой профиль' ? 'is-active' : ''} onClick={() => switchSection('Мой профиль')}><UserRound size={25} strokeWidth={1.65} /><span>Мой профиль</span></button></div>
    </aside>
    <div className="p-workspace">
      <header className="p-topbar">
        <button className="p-mobile-toggle" aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button>
        <div className="p-topbar-right"><span className="p-local-badge">Локальный прототип</span><div className="p-notification-wrap"><button className="p-icon-button" aria-label="Уведомления" aria-expanded={noticeOpen} onClick={() => setNoticeOpen(!noticeOpen)}><Bell size={23} strokeWidth={1.6} /></button>{noticeOpen && <div className="p-notifications" role="status"><strong>Пока без уведомлений</strong><p>Твои ближайшие сроки — в обзоре.</p></div>}</div></div>
      </header>
      {storageError && <p className="p-storage-error" role="status">Браузер не позволяет сохранить данные. Они доступны до перезагрузки.</p>}
      <main id="product-content" className={onboarding ? 'p-main p-onboarding' : 'p-main'}>
        {onboarding ? <section className={`p-welcome p-step-${step}`} aria-label="Первое знакомство">
          <div className="p-stepper"><span>Первое знакомство</span><span className="p-step-count">{step} из 3</span><div className="p-step-dots" aria-hidden="true">{[1, 2, 3].map(i => <span key={i} className={i <= step ? 'filled' : ''} />)}</div></div>
          {step === 1 ? <>
            <h1 ref={heading} tabIndex={-1}>Давай <em>знакомиться.</em></h1><p className="p-subtitle">Начнём с тебя. Всё можно пропустить.</p>
            <div className="p-intro-fields"><label>Как тебя зовут?<input autoComplete="given-name" maxLength={50} value={profile.name} onChange={e => update({ name: e.target.value })} placeholder="Твоё имя" /></label><div className="p-field-pair"><label>Класс<select value={profile.grade} onChange={e => update({ grade: e.target.value })}><option value="">Выбрать</option>{['9', '10', '11'].map(g => <option key={g} value={g}>{g} класс</option>)}</select></label><label>Регион<input maxLength={80} value={profile.region} onChange={e => update({ region: e.target.value })} placeholder="Город или область" /></label></div></div>
          </> : step === 2 ? <>
            <h1 ref={heading} tabIndex={-1}>Что тебе <em>интересно?</em></h1><p className="p-subtitle">Можно выбрать сколько угодно и изменить позже.</p>
            <div className="p-subjects">{[...subjects, ...profile.interests.filter(i => !subjects.includes(i))].map(interest => <button className={profile.interests.includes(interest) ? 'is-selected' : ''} aria-pressed={profile.interests.includes(interest)} key={interest} onClick={() => toggleInterest(interest)}>{profile.interests.includes(interest) ? <Check size={21} /> : <Square size={21} />}<span>{interest}</span></button>)}</div>
            <form className="p-custom-interest" onSubmit={e => { e.preventDefault(); addCustom() }}><label htmlFor="custom-interest">Свой вариант (необязательно)</label><div><Pencil size={19} /><input id="custom-interest" maxLength={120} placeholder="Например, дизайн, фотография, музыка…" value={custom} onChange={e => setCustom(e.target.value)} />{custom.trim() && <button type="submit" aria-label="Добавить интерес"><Plus size={22} /></button>}</div></form>
          </> : <>
            <h1 ref={heading} tabIndex={-1}>К чему <em>идём?</em></h1><p className="p-subtitle">Любая цель. Или пока просто присмотрись.</p>
            <div className="p-goals">{['Найти интересные олимпиады', 'Поступить в вуз мечты', 'Попробовать новое'].map(goal => <button key={goal} aria-pressed={profile.goal === goal} className={profile.goal === goal ? 'is-selected' : ''} onClick={() => update({ goal: profile.goal === goal ? '' : goal })}>{goal}<span>{profile.goal === goal ? <Check size={20} /> : <Plus size={20} />}</span></button>)}</div><label className="p-personal-goal">Своя цель<input maxLength={140} placeholder="Что хочется попробовать или достичь?" value={profile.goal} onChange={e => update({ goal: e.target.value })} /></label>
          </>}
          <div className="p-welcome-actions">{step > 1 && <button className="p-back" onClick={() => setStep(step - 1)} aria-label="Предыдущий шаг"><ArrowLeft size={22} /></button>}<Action onClick={advance}>{step === 3 ? 'К моему обзору' : 'Продолжить'}</Action><button className="p-text-button" onClick={() => step === 3 ? finish() : setStep(step + 1)}>Пропустить</button></div>
        </section> : section === 'Обзор' ? <section className="p-overview">
          <div className="p-overview-heading"><div><span className="p-eyebrow">{profile.name ? `Привет, ${profile.name}` : 'Твой маршрут начинается здесь'}</span><h1 ref={heading} tabIndex={-1}>Твой следующий <em>шаг.</em></h1></div><button className="p-add-task" onClick={() => setTaskOpen(true)}><Plus size={19} />Добавить задачу</button></div>
          <div className="p-overview-first"><article className="p-priority"><span className="p-eyebrow">Сейчас в фокусе</span><h2>{nextTask ? nextTask.title : profile.goal || 'Начать свой маршрут'}</h2>{nextTask ? <><p>{nextTask.date ? `Личный срок · ${dateLabel(nextTask.date)}` : 'Твоя личная задача'}</p><Action onClick={() => toggleTask(nextTask.id)}>Отметить готовой</Action></> : <><p>Один небольшой шаг — уже начало.</p><Action onClick={() => setTaskOpen(true)}>Добавить первый шаг</Action></>}</article><article className="p-deadlines"><div className="p-block-heading"><h2>Ближайшие сроки</h2><CalendarDays size={21} /></div>{dated.length ? dated.slice(0, 3).map(t => <div className="p-deadline" key={t.id}><span>{t.title}</span><time className="p-date" dateTime={t.date}>{dateLabel(t.date)}</time></div>) : <div className="p-quiet-empty"><span className="p-empty-line">—</span><p>Пока свободно</p><span>Задачи со сроком появятся здесь.</span></div>}</article></div>
          <div className="p-overview-second"><article className="p-tasks"><div className="p-block-heading"><h2>Мои шаги <span>{pending.length || ''}</span></h2><button className="p-icon-button" aria-label="Добавить задачу" onClick={() => setTaskOpen(true)}><Plus size={21} /></button></div>{saved.tasks.length ? <ul>{saved.tasks.map(task => <li key={task.id}><button className={`p-task-check ${task.done ? 'done' : ''}`} aria-label={`${task.done ? 'Возобновить' : 'Завершить'}: ${task.title}`} onClick={() => toggleTask(task.id)}>{task.done && <Check size={15} />}</button><span className={task.done ? 'p-task-done' : ''}>{task.title}</span>{task.date && <time dateTime={task.date}>{dateLabel(task.date)}</time>}<button className="p-remove-task" aria-label={`Удалить задачу: ${task.title}`} onClick={() => setSaved(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== task.id) }))}><X size={16} /></button></li>)}</ul> : <button className="p-first-task" onClick={() => setTaskOpen(true)}><span className="p-plus-square"><Plus size={22} /></span><span>С чего начнём?</span><ArrowRight size={20} /></button>}</article><article className="p-interests-panel"><div className="p-block-heading"><h2>Твои интересы</h2><button className="p-icon-button" aria-label="Изменить интересы" onClick={() => { update({ complete: false }); setStep(2) }}><Pencil size={18} /></button></div><div className="p-overview-interests">{profile.interests.length ? profile.interests.map(i => <span key={i}>{i}</span>) : <span>Пока не выбраны</span>}</div><button className="p-explore" onClick={() => switchSection('Возможности')}><Search size={19} /><span>К возможностям</span><ArrowRight size={20} /></button></article></div>
          <div className="p-overview-footer"><span>{[profile.grade && `${profile.grade} класс`, profile.region].filter(Boolean).join(' · ') || 'В своём темпе. Своим путём.'}</span><button onClick={startEdit}>Изменить знакомство <Pencil size={14} /></button></div>
        </section> : null}
      </main>
    </div>
    {taskOpen && <div className="p-modal-backdrop" onClick={e => { if (e.target === e.currentTarget) setTaskOpen(false) }}><section className="p-dialog" role="dialog" aria-modal="true" aria-labelledby="task-heading"><button className="p-dialog-close p-icon-button" aria-label="Закрыть" onClick={() => setTaskOpen(false)}><X size={23} /></button><span className="p-eyebrow">Маленький шаг к большому</span><h2 id="task-heading">Новая задача</h2><form onSubmit={saveTask}><label>Что нужно сделать?<input ref={taskInput} required maxLength={120} value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Например, выбрать олимпиаду" /></label><label>Личный срок · необязательно<input type="date" name="taskDate" value={taskDate} onChange={e => setTaskDate(e.target.value)} /></label><Action type="submit">Добавить</Action></form></section></div>}
  </div>
}
