import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, Check, Sparkles, Trash2, UserRound } from 'lucide-react'
import type { Profile } from './product-app'
import { interestOptions } from './opportunities-data'
import '@/styles/records.css'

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
  isPlus = false,
  onTogglePlus,
}: {
  profile: Profile
  onSave: (changes: Partial<Profile>) => void
  isPlus?: boolean
  onTogglePlus?: (active: boolean) => void
}) {
  const [interests, setInterests] = useState(profile.interests)
  const [custom, setCustom] = useState('')
  const [notice, setNotice] = useState('')
  const [avatarError, setAvatarError] = useState('')
  const avatarInputRef = useRef<HTMLInputElement>(null)

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setAvatarError('')
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
      setAvatarError('Выбери PNG, JPG или WebP.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setAvatarError('Файл больше 10 МБ.')
      return
    }
    try {
      const dataUrl = await resizeAvatar(file)
      onSave({ avatar: dataUrl })
      setNotice('Аватарка обновлена.')
    } catch {
      setAvatarError('Не удалось обработать изображение.')
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const selected = [...new Set([...interests, ...custom.split(',').map(value => value.trim()).filter(Boolean)])]
    onSave({ name: String(data.get('name') || '').trim(), grade: String(data.get('grade') || ''), region: String(data.get('region') || '').trim(), format: String(data.get('format') || ''), interests: selected })
    setInterests(selected); setCustom(''); setNotice('Профиль обновлён.')
  }
  const initial = profile.name.trim().charAt(0).toUpperCase()
  return <section className="records-page profile-page">
    <header className="records-heading"><div><h1>Мой профиль</h1><p>Твои данные и круг интересов</p></div></header>
    <p className="records-local">Сохраняется в этом браузере.</p>
    <form className="records-form profile-form" onSubmit={submit}>
      <div className="profile-avatar-row">
        <button
          type="button"
          className="profile-avatar-circle"
          onClick={() => avatarInputRef.current?.click()}
          aria-label="Загрузить аватарку"
        >
          {profile.avatar ? (
            <img src={profile.avatar} alt={profile.name ? `Аватар ${profile.name}` : 'Аватар профиля'} />
          ) : initial ? (
            <span className="profile-avatar-initial">{initial}</span>
          ) : (
            <UserRound size={32} strokeWidth={1.6} />
          )}
          <span className="profile-avatar-overlay" aria-hidden="true"><Camera size={16} /></span>
        </button>
        <div className="profile-avatar-info">
          <strong>Фото профиля</strong>
          <span>PNG, JPG или WebP · сохраняется локально</span>
          <div className="profile-avatar-actions">
            <button type="button" className="profile-avatar-btn" onClick={() => avatarInputRef.current?.click()}>
              <Camera size={14} /> {profile.avatar ? 'Сменить фото' : 'Загрузить фото'}
            </button>
            {profile.avatar && (
              <button
                type="button"
                className="profile-avatar-remove"
                onClick={() => { onSave({ avatar: '' }); setNotice('Аватарка удалена.') }}
              >
                <Trash2 size={14} /> Удалить
              </button>
            )}
          </div>
          {avatarError && <small className="profile-avatar-error">{avatarError}</small>}
        </div>
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={e => void handleAvatarChange(e)}
        />
      </div>
      <label>Имя<input name="name" autoComplete="given-name" maxLength={50} defaultValue={profile.name} /></label>
      <label>Класс<select name="grade" defaultValue={profile.grade}><option value="">Не указан</option>{['9','10','11'].map(grade => <option key={grade} value={grade}>{grade} класс</option>)}</select></label>
      <label>Город или область<input name="region" maxLength={80} defaultValue={profile.region} /></label>
      <label>Формат<select name="format" defaultValue={profile.format}><option value="">Любой формат</option><option>Онлайн</option><option>Очно</option><option>Любой формат</option></select></label>
      <fieldset className="profile-interests"><legend>Что тебе интересно</legend><p>Выбирай любые направления вместе.</p><div>{[...new Set([...interestOptions, ...interests])].map(interest => <button type="button" key={interest} aria-pressed={interests.includes(interest)} onClick={() => { setInterests(values => values.includes(interest) ? values.filter(value => value !== interest) : [...values, interest]); setNotice('') }}>{interests.includes(interest) && <Check size={15} />}{interest}</button>)}</div></fieldset>
      <label className="profile-custom">Свой интерес<input maxLength={120} placeholder="Можно несколько, через запятую" value={custom} onChange={event => setCustom(event.target.value)} /></label>
      <div className="records-actions"><button className="records-primary">Сохранить профиль</button><span role="status">{notice}</span></div>
    </form>

    <section className={`profile-plus-section ${isPlus ? 'is-active' : ''}`} aria-label="Настройки тарифа Поступишь+">
      <div className="profile-plus-card">
        <div className="profile-plus-card-body">
          <div className="profile-plus-meta-row">
            <span className={`profile-plus-pill ${isPlus ? 'is-active' : ''}`}>
              <Sparkles size={13} aria-hidden="true" />
              <span>{isPlus ? 'Режим Поступишь+' : 'Обычный аккаунт'}</span>
            </span>
            <span className="profile-plus-test-badge">Для тестирования</span>
          </div>

          <h2 className="profile-plus-heading">
            {isPlus ? 'Включён режим «Поступишь+»' : 'Обычный аккаунт (только бесплатные функции)'}
          </h2>

          <p className="profile-plus-desc">
            {isPlus
              ? 'Включение открывает все платные функции для тестирования: подробное сопоставление наград с правилами приёма вузов (БВИ, 100 баллов, ИД), регламенты приёмных комиссий и персональные подсказки.'
              : 'Выключение возвращает стандартный аккаунт: доступны только бесплатные функции (каталог 55+ олимпиад, календарь, базовое портфолио), а в карточках отображаются тизеры Поступишь+.'}
          </p>
        </div>

        <div className="profile-plus-tumbler-wrap">
          <label className="profile-tumbler" htmlFor="profile-plus-switch">
            <input
              id="profile-plus-switch"
              type="checkbox"
              role="switch"
              aria-checked={isPlus}
              checked={isPlus}
              onChange={e => onTogglePlus?.(e.target.checked)}
              className="profile-tumbler-input"
            />
            <span className="profile-tumbler-track" aria-hidden="true">
              <span className="profile-tumbler-thumb">
                {isPlus ? <Check size={13} strokeWidth={3} /> : null}
              </span>
            </span>
            <span className="profile-tumbler-label">
              <strong>{isPlus ? 'Включён' : 'Выключен'}</strong>
              <small>{isPlus ? 'Поступишь+' : 'Бесплатный'}</small>
            </span>
          </label>
        </div>
      </div>
    </section>
  </section>
}
