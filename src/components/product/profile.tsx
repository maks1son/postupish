import { useState, type FormEvent } from 'react'
import { Check, Code2 } from 'lucide-react'
import type { Profile } from './product-app'
import { interestOptions } from './opportunities-data'
import { isLocalDevEnvironment } from '@/lib/dev-mode'
import '@/styles/records.css'

export default function ProfilePage({
  profile,
  onSave,
  devPremium = false,
  onToggleDevPremium,
}: {
  profile: Profile
  onSave: (changes: Partial<Profile>) => void
  devPremium?: boolean
  onToggleDevPremium?: (active: boolean) => void
}) {
  const [interests, setInterests] = useState(profile.interests)
  const [custom, setCustom] = useState('')
  const [notice, setNotice] = useState('')
  const isDev = isLocalDevEnvironment()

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

    {isDev && (
      <aside className="dev-settings-box" aria-label="Настройки разработчика">
        <div className="dev-settings-header">
          <div className="dev-settings-tag">
            <Code2 size={14} aria-hidden="true" />
            <span>Режим разработчика</span>
          </div>
          <span className="dev-settings-env">Только локально (localhost)</span>
        </div>
        <p className="dev-settings-desc">
          Переключатель для локального тестирования и демонстрации платных возможностей «Поступишь+».
          Не является реальной оплатой или серверной подпиской. В публичной версии (на GitVerse) этот блок скрыт.
        </p>
        <label className="dev-settings-toggle">
          <input
            type="checkbox"
            checked={devPremium}
            onChange={e => onToggleDevPremium?.(e.target.checked)}
          />
          <span className="dev-settings-toggle-label">
            <strong>Премиум (Поступишь+): {devPremium ? 'Включён' : 'Выключен'}</strong>
            <small>
              {devPremium
                ? 'В портфолио разблокированы подтверждённые правила приёма вузов и льготы БВИ/100 баллов'
                : 'В портфолио отображается карточка-тизер «Что даёт это достижение» с кнопкой «Открыть Поступишь+»'}
            </small>
          </span>
        </label>
      </aside>
    )}
  </section>
}
