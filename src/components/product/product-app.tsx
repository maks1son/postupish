import UniversityPicker from './university-picker'
import { readUniversityIds } from './universities'
import { sitePath } from '@/lib/site-path'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, FileText, House, Layers, LayoutGrid, Menu, Pencil, Plus, Sparkles, Square, Star, UserRound, X } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import '@/styles/product.css'
import '@/styles/dashboard-accents.css'
import '@/styles/postupish-plus.css'
import Opportunities from './opportunities'
import Overview from './overview'
import Applications from './applications'
import CalendarView from './calendar'
import RecordsPage from './records'
import ProfilePage from './profile'
import { PostupishPlusModal } from './postupish-plus-modal'
import BorderTraceButton from '@/components/ui/buildwithme-border-trace-button'
import { readDevPremium, writeDevPremium } from '@/lib/dev-mode'
import { useGmailSync } from './gmail-sync'
import { readParticipation, type Participation } from './season-data'
import { interestOptions, opportunities } from './opportunities-data'

type Section = 'Обзор' | 'Возможности' | 'Подготовка' | 'Мои заявки' | 'Календарь' | 'Портфолио' | 'Документы' | 'Мой профиль'
export type Profile = { name: string; grade: string; region: string; interests: string[]; universityIds: string[]; goal: string; format: string; complete: boolean }
type Task = { id: string; title: string; date: string; done: boolean }
type Saved = { profile: Profile; tasks: Task[] }
const sections: Section[] = ['Обзор', 'Возможности', 'Подготовка', 'Мои заявки', 'Календарь', 'Портфолио', 'Документы', 'Мой профиль']
function opportunityFromUrl(): string | null {
  const id = new URLSearchParams(window.location.hash.slice(1)).get('opportunity')
  return opportunities.some(item => item.id === id) ? id : null
}
function sectionFromUrl(): Section {
  if (opportunityFromUrl()) return 'Возможности'
  const params = new URLSearchParams(window.location.search)
  const hashSection = new URLSearchParams(window.location.hash.slice(1)).get('section')
  const section = (hashSection ?? params.get('section')) as Section
  return sections.includes(section) ? section : params.has('gmail') ? 'Мои заявки' : 'Обзор'
}
function shouldOpenPlusFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search)
  const hash = window.location.hash.toLowerCase()
  return params.has('plus') || hash.includes('plus')
}
const key = 'postupish.workspace.v1'
const emptyProfile: Profile = { name: '', grade: '', region: '', interests: [], universityIds: [], goal: '', format: '', complete: false }
const subjects = interestOptions
const navigation = [
  { title: 'Обзор', icon: House },
  { title: 'Возможности', icon: LayoutGrid },
  { title: 'Мои заявки', icon: Layers },
  { title: 'Календарь', icon: CalendarDays },
  { title: 'Портфолио', icon: Star },
  { title: 'Документы', icon: FileText }
] as const
function readSaved(): Saved {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    if (value?.profile && typeof value.profile.name === 'string' && Array.isArray(value.profile.interests) && value.profile.interests.every((v: unknown) => typeof v === 'string') && Array.isArray(value.tasks)) {
      return { profile: { ...emptyProfile, ...Object.fromEntries(['name', 'grade', 'region', 'goal', 'format'].map(field => [field, typeof value.profile[field] === 'string' ? value.profile[field] : ''])), interests: [...new Set<string>(value.profile.interests)], complete: value.profile.complete === true, universityIds: readUniversityIds(value.profile.universityIds) }, tasks: value.tasks.filter((t: Task) => typeof t?.id === 'string' && typeof t.title === 'string' && typeof t.date === 'string' && typeof t.done === 'boolean') }
    }
  } catch { /* A fresh workspace remains usable when storage is unavailable. */ }
  return { profile: emptyProfile, tasks: [] }
}
function Action({ children, onClick, type = 'button' }: { children: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit' }) {
  return <button type={type} className="p-action" onClick={onClick}>{children}<span><ArrowRight size={23} /></span></button>
}
export default function ProductApp() {
  const [saved, setSaved] = useState<Saved>(readSaved)
  const [section, setSection] = useState<Section>(sectionFromUrl)
  const [plusModalOpen, setPlusModalOpen] = useState(shouldOpenPlusFromUrl)
  const [devPremium, setDevPremium] = useState<boolean>(readDevPremium)
  const [step, setStep] = useState(1)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [allInterests, setAllInterests] = useState(false)
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try { const ids: unknown = JSON.parse(localStorage.getItem('postupish.selections.v1') || '[]'); return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string' && opportunities.some(o => o.id === id)) : [] } catch { return [] }
  })
  const [participation, setParticipation] = useState<Participation[]>(readParticipation)
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try { const ids = JSON.parse(localStorage.getItem('postupish.dismissed.v1') || '[]'); return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [] } catch { return [] }
  })
  const gmailSync = useGmailSync(setParticipation, dismissedIds)
  const [requestedOpportunity, setRequestedOpportunity] = useState<string | null>(opportunityFromUrl)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const restore = () => {
      setSection(sectionFromUrl())
      setRequestedOpportunity(opportunityFromUrl())
      setMobileOpen(false)
      if (shouldOpenPlusFromUrl()) setPlusModalOpen(true)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const profile = saved.profile
  const onboarding = !profile.complete && section === 'Обзор'
  const toggleSave = (id: string) => setSavedIds(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id])
  useEffect(() => { document.title = 'Поступишь — мой маршрут' }, [])
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(saved)); localStorage.setItem('postupish.selections.v1', JSON.stringify(savedIds)); localStorage.setItem('postupish.participation.v1', JSON.stringify(participation)); localStorage.setItem('postupish.dismissed.v1', JSON.stringify(dismissedIds)); setStorageError(false) } catch { setStorageError(true) }
  }, [saved, savedIds, participation, dismissedIds])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); heading.current?.focus({ preventScroll: true }) }, [step, section, profile.complete])
  useEffect(() => {
    if (!mobileOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const buttons = () => [...sidebar.current!.querySelectorAll<HTMLElement>('a,button')]
    buttons()[0]?.focus()
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMobileOpen(false); menuButton.current?.focus() }
      if (event.key === 'Tab') {
        const items = buttons(), first = items[0], last = items[items.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('keydown', close); document.body.style.overflow = previousOverflow }
  }, [mobileOpen])
  const update = (changes: Partial<Profile>) => setSaved(s => ({ ...s, profile: { ...s.profile, ...changes } }))
  const toggleInterest = (interest: string) => update({ interests: profile.interests.includes(interest) ? profile.interests.filter(i => i !== interest) : [...profile.interests, interest] })
  const addCustom = () => {
    const values = custom.split(',').map(i => i.trim()).filter(Boolean)
    if (values.length) { update({ interests: [...new Set([...profile.interests, ...values])] }); setCustom('') }
  }
  const finish = () => { addCustom(); update({ complete: true }); setStep(1) }
  const advance = () => { addCustom(); if (step < 4) setStep(step + 1); else finish() }
  const navigate = (title: Section, opportunity?: string) => {
    const url = new URL(window.location.href); url.searchParams.delete('gmail'); url.searchParams.delete('section'); url.hash = new URLSearchParams(opportunity ? { section: title, opportunity } : { section: title }).toString()
    window.history.pushState(null, '', url); setSection(title)
  }
  const switchSection = (title: Section) => { setRequestedOpportunity(null); navigate(title); setMobileOpen(false); setNoticeOpen(false) }
  const handleToggleDevPremium = (active: boolean) => {
    setDevPremium(active)
    writeDevPremium(active)
  }
  const openOpportunity = (id: string) => { setRequestedOpportunity(id); navigate('Возможности', id); setMobileOpen(false); setNoticeOpen(false) }
  const startTracking = (id: string) => { setDismissedIds(ids => ids.filter(value => value !== id)); setParticipation(entries => entries.some(p => p.id === id) ? entries : [...entries, { id, status: 'planned', stages: {} }]) }
  const stopTracking = (id: string) => { setDismissedIds(ids => [...new Set([...ids, id])]); setParticipation(entries => entries.filter(p => p.id !== id)) }
  const updateParticipation = (id: string, changes: Partial<Participation>) => setParticipation(entries => entries.some(entry => entry.id === id) ? entries.map(entry => entry.id === id ? { ...entry, ...changes, ...(changes.status && !changes.applicationPhase ? { applicationPhase: undefined } : {}), id: entry.id } : entry) : [...entries, { status: 'planned', stages: {}, ...changes, id }])
  return <div className={`product-app ${devPremium ? 'is-plus-active' : ''}`}>
    <a className="p-skip" href="#product-content">К содержимому</a>
    {mobileOpen && <button className="p-nav-scrim" aria-label="Закрыть меню" onClick={() => setMobileOpen(false)} />}
    <aside ref={sidebar} className={`p-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Навигация продукта">
      <div className="p-sidebar-header">
        <a href={sitePath()} className="p-logo" aria-label="Поступишь — лендинг"><BrandLogo /></a>
        {devPremium && (
          <span className="p-logo-plus-chip" title="Тариф Поступишь+ активен">
            <Sparkles size={11} className="p-logo-plus-sparkle" aria-hidden="true" />
            <span>PLUS</span>
          </span>
        )}
      </div>
      <nav aria-label="Основные разделы">{navigation.map(({ title, icon: Icon }) => <button key={title} aria-current={section === title ? 'page' : undefined} className={section === title ? 'is-active' : ''} onClick={() => switchSection(title)}><Icon size={25} strokeWidth={1.65} /><span>{title}</span></button>)}</nav>
      {devPremium ? (
        <div className="p-sidebar-plus-card">
          <button
            type="button"
            className="p-sidebar-member-pass"
            onClick={() => {
              setPlusModalOpen(true)
              setMobileOpen(false)
            }}
            aria-label="Тариф Поступишь+ активен. Посмотреть мои привилегии"
          >
            <div className="p-member-pass-header">
              <span className="p-member-status-beacon" aria-hidden="true" />
              <span className="p-member-pass-brand">
                <Sparkles size={12} className="p-member-pass-sparkle" aria-hidden="true" />
                <span>ПОСТУПИШЬ+</span>
              </span>
              <span className="p-member-active-pill">АКТИВЕН</span>
            </div>
            <div className="p-member-pass-body">
              <div className="p-member-pass-title">Персональный тариф</div>
              <div className="p-member-pass-meta">Льготы 100 вузов · Автопилот</div>
            </div>
            <div className="p-member-pass-footer">
              <span>Мои привилегии</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </div>
          </button>
        </div>
      ) : (
        <div className="p-sidebar-plus">
          <BorderTraceButton
            label="Поступишь+"
            icon={<Sparkles size={16} className="p-plus-icon" aria-hidden="true" />}
            onClick={() => {
              setPlusModalOpen(true)
              setMobileOpen(false)
            }}
          />
        </div>
      )}
      <div className="p-sidebar-bottom">
        <button
          aria-current={section === 'Мой профиль' ? 'page' : undefined}
          className={`${section === 'Мой профиль' ? 'is-active' : ''} ${devPremium ? 'is-plus-profile' : ''}`}
          onClick={() => switchSection('Мой профиль')}
        >
          <span className="p-sidebar-user-wrap">
            <UserRound size={25} strokeWidth={1.65} />
            {devPremium && <span className="p-sidebar-user-plus-dot" title="Плюс активен" />}
          </span>
          <span className="p-sidebar-user-labels">
            <span>Мой профиль</span>
            {devPremium && <small className="p-sidebar-user-sub">Поступишь+</small>}
          </span>
        </button>
      </div>
    </aside>
    <div className="p-workspace">
      <header className="p-topbar">
        <button ref={menuButton} className="p-mobile-toggle" aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button>
        <div className="p-topbar-mobile-plus">
          {devPremium ? (
            <button
              type="button"
              className="p-topbar-member-chip"
              onClick={() => setPlusModalOpen(true)}
              aria-label="Тариф Поступишь+ активен"
            >
              <span className="p-topbar-member-dot" aria-hidden="true" />
              <Sparkles size={12} className="p-topbar-member-sparkle" aria-hidden="true" />
              <span>Поступишь+</span>
            </button>
          ) : (
            <BorderTraceButton
              label="Поступишь+"
              icon={<Sparkles size={14} className="p-plus-icon" aria-hidden="true" />}
              onClick={() => setPlusModalOpen(true)}
            />
          )}
        </div>
        <div className="p-topbar-right">
          {devPremium && (
            <button
              type="button"
              className="p-topbar-desktop-member-pill"
              onClick={() => setPlusModalOpen(true)}
              title="Тариф Поступишь+ активен — посмотреть привилегии"
            >
              <span className="p-topbar-member-dot" aria-hidden="true" />
              <Sparkles size={13} className="p-topbar-member-sparkle" aria-hidden="true" />
              <span className="p-topbar-member-title">Поступишь+</span>
              <span className="p-topbar-member-tag">АКТИВЕН</span>
            </button>
          )}
          <div className="p-notification-wrap">
            <button className="p-icon-button" aria-label="Уведомления" aria-expanded={noticeOpen} onClick={() => setNoticeOpen(!noticeOpen)}><Bell size={23} strokeWidth={1.6} /></button>
            {noticeOpen && <div className="p-notifications" role="status"><strong>Пока без уведомлений</strong><p>Сохранённые возможности — в обзоре.</p></div>}
          </div>
        </div>
      </header>
      {storageError && <p className="p-storage-error" role="status">Браузер не позволяет сохранить данные. Они доступны до перезагрузки.</p>}
      <main id="product-content" className={onboarding ? 'p-main p-onboarding' : 'p-main'}>
        {onboarding ? <section className={`p-welcome p-step-${step}`} aria-label="Первое знакомство">
          <div className="p-stepper"><span>Первое знакомство</span><span className="p-step-count">{step} из 4</span><div className="p-step-dots" aria-hidden="true">{[1, 2, 3, 4].map(i => <span key={i} className={i <= step ? 'filled' : ''} />)}</div></div>
          {step === 1 ? <>
            <h1 ref={heading} tabIndex={-1}>Давай <em>знакомиться.</em></h1><p className="p-subtitle">Имя и другие настройки по желанию. Профиль сохраняется в этом браузере.</p>
            <div className="p-intro-fields"><label>Как тебя зовут?<input autoComplete="given-name" maxLength={50} value={profile.name} onChange={e => update({ name: e.target.value })} placeholder="Твоё имя" /></label><div className="p-field-pair"><label>Класс<select value={profile.grade} onChange={e => update({ grade: e.target.value })}><option value="">Выбрать</option>{['9', '10', '11'].map(g => <option key={g} value={g}>{g} класс</option>)}</select></label><label>Регион<input maxLength={80} value={profile.region} onChange={e => update({ region: e.target.value })} placeholder="Город или область" /></label></div></div>
          </> : step === 2 ? <>
            <h1 ref={heading} tabIndex={-1}>Что тебе <em>интересно?</em></h1><p className="p-subtitle">Можно выбрать сколько угодно и изменить позже.</p>
            <div className="p-subjects">{[...(allInterests ? subjects : subjects.slice(0, 12)), ...profile.interests.filter(i => !(allInterests ? subjects : subjects.slice(0, 12)).includes(i))].map(interest => <button className={profile.interests.includes(interest) ? 'is-selected' : ''} aria-pressed={profile.interests.includes(interest)} key={interest} onClick={() => toggleInterest(interest)}>{profile.interests.includes(interest) ? <Check size={21} /> : <Square size={21} />}<span>{interest}</span></button>)}</div>
            <button className="p-more-interests" onClick={() => setAllInterests(!allInterests)}>{allInterests ? 'Свернуть' : `Ещё ${subjects.length - 12} интересов`} <Plus size={15} /></button>
            <form className="p-custom-interest" onSubmit={e => { e.preventDefault(); addCustom() }}><label htmlFor="custom-interest">Свой вариант (необязательно)</label><div><Pencil size={19} /><input id="custom-interest" maxLength={120} placeholder="Например, дизайн, фотография, музыка…" value={custom} onChange={e => setCustom(e.target.value)} />{custom.trim() && <button type="submit" aria-label="Добавить интерес"><Plus size={22} /></button>}</div></form>
          </> : step === 3 ? <>
            <h1 ref={heading} tabIndex={-1}>Куда бы ты хотел <em>поступить?</em></h1><p className="p-subtitle">Выбери вузы, которые тебя вдохновляют. Можно несколько.</p>
            <UniversityPicker selected={profile.universityIds} onChange={universityIds => update({ universityIds })} />
          </> : <>
            <h1 ref={heading} tabIndex={-1}>Как тебе <em>удобнее?</em></h1><p className="p-subtitle">Выбирай формат. Или оставь все варианты.</p>
            <div className="p-goals">{['Онлайн', 'Очно', 'Любой формат'].map(format => <button key={format} aria-pressed={profile.format === format} className={profile.format === format ? 'is-selected' : ''} onClick={() => update({ format })}>{format}<span>{profile.format === format ? <Check size={20} /> : <Plus size={20} />}</span></button>)}</div>

          </>}
          <div className="p-welcome-actions">{step > 1 && <button className="p-back" onClick={() => setStep(step - 1)} aria-label="Предыдущий шаг"><ArrowLeft size={22} /></button>}<Action onClick={advance}>{step === 4 ? 'К моему обзору' : 'Продолжить'}</Action><button className="p-text-button" onClick={() => finish()}>Сразу к обзору</button></div>
        </section> : section === 'Обзор' ? <Overview universityIds={profile.universityIds} onUniversitiesChange={universityIds => update({ universityIds })} name={profile.name} interests={profile.interests} savedIds={savedIds} participation={participation} onTrack={startTracking} onUpdate={updateParticipation} onRemove={stopTracking} onOpen={openOpportunity} onExplore={() => switchSection('Возможности')} onEditInterests={() => { update({ complete: false }); setStep(2) }} isPremium={devPremium} /> : section === 'Портфолио' || section === 'Документы' ? <RecordsPage key={section} portfolio={section === 'Портфолио'} isPremium={devPremium} onOpenPlus={() => setPlusModalOpen(true)} /> : section === 'Календарь' ? <CalendarView trackedIds={participation.map(entry => entry.id)} onOpen={openOpportunity} /> : section === 'Мои заявки' ? <Applications onRemove={stopTracking} gmailSync={gmailSync} participation={participation} onUpdate={updateParticipation} onExplore={() => switchSection('Возможности')} onOpen={openOpportunity} /> : section === 'Возможности' ? <Opportunities key={requestedOpportunity || 'feed'} initialItemId={requestedOpportunity || undefined} savedIds={savedIds} onSave={toggleSave} trackedIds={participation.map(p => p.id)} onTrack={startTracking} onViewOverview={() => switchSection('Мои заявки')} /> : section === 'Подготовка' ? (
          <section className="p-archived-section" aria-labelledby="prep-archived-title">
            <div className="p-archived-card">
              <span className="p-archived-badge">Раздел обновляется</span>
              <h1 id="prep-archived-title">Раздел «Подготовка» временно недоступен</h1>
              <p>
                Мы архивировали старый формат занятий с репетиторами и готовим новый формат персонального сопровождения в «Поступишь+».
              </p>
              <p className="p-archived-note">
                Каталог олимпиад (55+ направлений), официальные условия участия и календарь доступны в полном объёме.
              </p>
              <div className="p-archived-actions">
                <button type="button" className="p-archived-btn" onClick={() => switchSection('Обзор')}>
                  Перейти в «Обзор»
                </button>
                <button type="button" className="p-archived-plus-btn" onClick={() => setPlusModalOpen(true)}>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>Узнать о «Поступишь+»</span>
                </button>
              </div>
            </div>
          </section>
        ) : section === 'Мой профиль' ? <ProfilePage profile={profile} onSave={changes => update(changes)} isPlus={devPremium} onTogglePlus={handleToggleDevPremium} /> : null}
      </main>
    </div>
    <PostupishPlusModal open={plusModalOpen} onClose={() => setPlusModalOpen(false)} isPlus={devPremium} />
  </div>
}
