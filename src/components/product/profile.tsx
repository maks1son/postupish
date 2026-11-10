import { useState, type FormEvent } from 'react'
import { Check, Sparkles } from 'lucide-react'
import type { Profile } from './product-app'
import { interestOptions } from './opportunities-data'
import '@/styles/records.css'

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const selected = [...new Set([...interests, ...custom.split(',').map(value => value.trim()).filter(Boolean)])]
    onSave({ name: String(data.get('name') || '').trim(), grade: String(data.get('grade') || ''), region: String(data.get('region') || '').trim(), format: String(data.get('format') || ''), interests: selected })
    setInterests(selected); setCustom(''); setNotice('Профиль обновлён.')
  }
  return <section className="records-page profile-page">
    <header className="records-heading"><div><h1>Мой профиль</h1><p>Твои данные и круг интересов</p></div></header>
    <p className="records-local">Сохраняется в этом браузере.</p>
    <form className="records-form profile-form" onSubmit={submit}>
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
