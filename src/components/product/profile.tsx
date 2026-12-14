import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, Check, ChevronDown, Trash2, UserRound } from 'lucide-react'
import type { Profile } from './product-app'
import { InterestChoices } from './orbit/interest-choices'
import UniversityPicker from './university-picker'
import { universities } from './universities'
import { LiveObject } from './orbit/live-object'
import { schoolGrades } from './orbit/records-model'
import { sitePath } from '@/lib/site-path'
import '@/styles/one-profile.css'

type Draft = Pick<Profile, 'name' | 'grade' | 'region' | 'format' | 'goal' | 'avatar' | 'interests' | 'universityIds'> & { custom: string }
// Leaving the profile for another section must not publish half-finished
// choices to the rest of the cabinet. Keep the draft in this tab only,
// and only for the exact version of the profile the student started from.
const localDrafts = new WeakMap<Profile, Draft>()
function initialDraft({ name, grade, region, format, goal, avatar, interests, universityIds }: Profile): Draft {
  return { name, grade, region, format, goal, avatar, interests, universityIds, custom: '' }
}

async function resizeAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Не удалось загрузить изображение'))
      img.src = url
    })
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    const minSide = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - minSide) / 2
    const sy = (img.naturalHeight - minSide) / 2
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function ProfilePage({
  profile,
  onSave,
  saveFailed = false,
  isPlus = false,
  onTogglePlus,
}: {
  profile: Profile
  onSave: (changes: Partial<Profile>) => void
  saveFailed?: boolean
  isPlus?: boolean
  onTogglePlus?: (active: boolean) => void
}) {
  const [draft, setDraft] = useState<Draft>(() => localDrafts.get(profile) ?? initialDraft(profile))
  const { interests, universityIds, avatar, custom } = draft
  const [notice, setNotice] = useState<'saved' | 'discarded' | ''>('')
  const [avatarError, setAvatarError] = useState('')
  const [photoPending, setPhotoPending] = useState(false)
  const [choicesRevision, setChoicesRevision] = useState(0)
  const [showPicker, setShowPicker] = useState(false)
  const [revision, setRevision] = useState(0)
  const dirty = (['name', 'grade', 'region', 'format', 'goal', 'avatar'] as const).some(key =>
    draft[key] !== profile[key]) || !!custom ||
    interests.join('\0') !== profile.interests.join('\0') || universityIds.join('\0') !== profile.universityIds.join('\0')
  const saveButton = useRef<HTMLButtonElement>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const photoRequest = useRef(0)
  const targets = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (dirty) localDrafts.set(profile, draft)
    else localDrafts.delete(profile)
  }, [dirty, draft, profile])
  useEffect(() => {
    if (!dirty && !saveFailed) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, saveFailed])

  function edit(changes: Partial<Draft>) {
    setDraft(current => ({ ...current, ...changes }))
    setNotice('')
  }

  // On a short screen the newly revealed options can otherwise sit entirely
  // behind the sticky Save action. Move only as far as the expanded field needs.
  useLayoutEffect(() => {
    if (showPicker) targets.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [showPicker])

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const request = ++photoRequest.current
    setAvatarError('')
    setPhotoPending(false)
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      setAvatarError('Выбери PNG, JPG или WebP.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setAvatarError('Файл больше 10 МБ.')
      return
    }
    setPhotoPending(true)
    try {
      const dataUrl = await resizeAvatar(file)
      if (request !== photoRequest.current) return
      edit({ avatar: dataUrl })
      setRevision(value => value + 1)
    } catch {
      if (request === photoRequest.current) setAvatarError('Не удалось обработать изображение.')
    } finally {
      if (request === photoRequest.current) setPhotoPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (photoPending) return
    const selected = [...new Set([...interests, ...custom.split(',').map(value => value.trim()).filter(Boolean)])]
    const changes = {
      name: draft.name.trim(), grade: draft.grade, region: draft.region.trim(),
      format: draft.format, goal: draft.goal.trim(), interests: selected, universityIds, avatar,
    }
    onSave(changes)
    setDraft({ ...changes, custom: '' })
    setNotice('saved')
    setAvatarError('')
    setRevision(value => value + 1)
    setChoicesRevision(value => value + 1)
    setShowPicker(false)
  }

  function discard() {
    photoRequest.current++
    setPhotoPending(false)
    setAvatarError('')
    setDraft(initialDraft(profile))
    setNotice('discarded')
    setShowPicker(false)
    setChoicesRevision(value => value + 1)
    saveButton.current?.focus({ preventScroll: true })
  }

  function toggleInterest(interest: string) {
    edit({ interests: interests.includes(interest) ? interests.filter(value => value !== interest) : [...interests, interest] })
    setRevision(value => value + 1)
  }

  function removePhoto() {
    photoRequest.current++
    setPhotoPending(false)
    edit({ avatar: profile.avatar ? '' : profile.avatar })
    setAvatarError('')
    setRevision(value => value + 1)
  }

  const initial = Array.from(draft.name.trim())[0]?.toLocaleUpperCase('ru')
  const selected = universities.filter(u => universityIds.includes(u.id))
  const explainEconomics = interests.includes('Экономика') &&
    !(interests.includes('Финграм') && interests.includes('Предпринимательство'))
  const grades = [...new Set([...schoolGrades, profile.grade].filter(Boolean))]
  const formats = [...new Set(['Онлайн', 'Очно', profile.format].filter(f => f && f !== 'Любой формат'))]
  return <section className="orbit-page orbit-profile">
    <header className="my-profile-head">
      <h1 className="orbit-title">Мой профиль</h1>
      <div className="my-profile-object">
        <LiveObject kind="profile" count={interests.length} value={universityIds.length} revision={revision} completed={notice === 'saved' && !saveFailed} />
      </div>
      <div className="my-photo">
        <button type="button" className="my-avatar" onClick={() => avatarInputRef.current?.click()} aria-label="Загрузить аватарку">
          {avatar ? <img src={avatar} alt="" /> : initial || <UserRound size={32} strokeWidth={1.6} />}
          <span aria-hidden="true"><Camera size={15} /></span>
        </button>
        <div>
          <div className="my-photo-tools">
            <button type="button" className="my-link" onClick={() => avatarInputRef.current?.click()}>
              {avatar ? 'Сменить фото' : 'Загрузить фото'}
            </button>
            {avatar && <button type="button" className="my-link" onClick={removePhoto}><Trash2 size={16} /> Удалить</button>}
          </div>
          {avatarError ? <small role="alert">{avatarError}</small> :
            <small role="status">{photoPending ? 'Готовим фото…' : avatar !== profile.avatar
              ? (avatar ? 'Сохрани профиль, чтобы сменить фото.' : 'Фото удалится после сохранения.')
              : 'JPG, PNG или WebP до 10 МБ'}</small>}
        </div>
        <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => void handleAvatarChange(event)} />
      </div>
    </header>
    <hr className="orbit-rule orbit-rule--key" />
    <form className="my-profile-form" onSubmit={submit}>
      <div className="my-fields">
        <label>Имя<input name="name" autoComplete="given-name" maxLength={50} value={draft.name}
          onChange={event => edit({ name: event.target.value })} placeholder="Твоё имя" /></label>
        <label>Класс<select name="grade" value={draft.grade} onChange={event => edit({ grade: event.target.value })}>
          <option value="">Не указан</option>{grades.map(grade => <option key={grade} value={grade}>{grade} класс</option>)}
        </select></label>
        <label>Город или область<input name="region" maxLength={80} value={draft.region}
          onChange={event => edit({ region: event.target.value })} placeholder="Не указан" /></label>
        <label>Формат<select name="format" value={draft.format} onChange={event => edit({ format: event.target.value })}>
          <option value={profile.format ? 'Любой формат' : ''}>Любой формат</option>
          {formats.map(format => <option key={format}>{format}</option>)}
        </select></label>
      </div>
      {!draft.grade && <p className="orbit-meta my-grade-note">Укажи класс, чтобы точнее подобрать олимпиады.</p>}
      <div className="my-profile-options">
        <section className="my-profile-interests" aria-labelledby="my-interests-title">
          <h2 className="orbit-heading" id="my-interests-title">Мои интересы</h2>
          <InterestChoices key={choicesRevision} compact previous={profile.interests} selected={interests} onToggle={toggleInterest} />
          {explainEconomics && <p className="orbit-meta my-economics-note">В экономику входят финграм и предпринимательство.</p>}
          <label>Свой интерес<input maxLength={120} placeholder="Можно несколько через запятую" value={custom} onChange={event => edit({ custom: event.target.value })} /></label>
        </section>
        <section ref={targets} className="my-profile-targets" aria-labelledby="my-targets-title">
          <h2 className="orbit-heading" id="my-targets-title">Куда хочу поступить</h2>
          {!showPicker && (selected.length ? <ul className="my-campus-line">
            {selected.map(u => <li key={u.id}>
              <img src={sitePath('images/campus/' + u.photo)} width={44} height={44} alt="" decoding="async" />
              <span>{u.name}</span>
            </li>)}
          </ul> : <p className="orbit-meta">Вузы пока не выбраны</p>)}
          <button type="button" className="my-link my-expand" aria-expanded={showPicker} onClick={() => setShowPicker(!showPicker)}>
            {showPicker ? 'Свернуть' : selected.length ? 'Изменить вузы' : 'Выбрать вузы'} <ChevronDown size={16} />
          </button>
          {showPicker && <UniversityPicker selected={universityIds} onChange={ids => { edit({ universityIds: ids }); setRevision(value => value + 1) }} />}
          <label>Моя цель<input name="goal" maxLength={160} value={draft.goal} onChange={event => edit({ goal: event.target.value })} placeholder="Например, выйти в финал" /></label>
        </section>
      </div>
      <div className="my-save" data-changing={dirty || !!notice || saveFailed}>
        <button ref={saveButton} className="orbit-action" type="submit" disabled={photoPending}>
          {notice === 'saved' && !saveFailed && <Check size={17} aria-hidden />} Сохранить профиль
        </button>
        {dirty && <button className="my-link my-discard" type="button" onClick={discard}>Отменить</button>}
        <span className="orbit-meta" role="status">{saveFailed ? 'Не удалось сохранить в браузере.' :
          notice === 'saved' ? 'Профиль обновлён.' : notice === 'discarded' ? 'Изменения отменены.' :
          dirty ? 'Изменения не сохранены' : 'Данные сохраняются в этом браузере.'}</span>
      </div>
    </form>
    <section className="my-plus-test" aria-label="Настройки тарифа Поступишь+">
      <div>
        <h2 className="orbit-subhead">Поступишь+ <span>для тестирования</span></h2>
        <p className="orbit-meta">Сопоставление дипломов с условиями приёма вузов. Переключатель не оформляет подписку.</p>
      </div>
      <label className="my-switch" htmlFor="profile-plus-switch">
        <input id="profile-plus-switch" type="checkbox" role="switch" aria-label="Тестовый доступ Поступишь+"
          aria-checked={isPlus} checked={isPlus} onChange={e => onTogglePlus?.(e.target.checked)} />
        <span aria-hidden="true">{isPlus && <Check size={13} strokeWidth={3} />}</span>
        {isPlus ? 'Включён' : 'Выключен'}
      </label>
    </section>
  </section>
}
