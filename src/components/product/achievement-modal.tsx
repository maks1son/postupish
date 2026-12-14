import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Download, FileText, Pencil, Search } from 'lucide-react'
import type { DiplomaFields } from './diploma-fields'
import { getDiplomaBenefitsBreakdown, type BenefitType, type UniversityBenefit } from './diploma-benefits'
import { RecordsSheet } from './orbit/records-sheet'
import { ScanPreview } from './records'

import type { Achievement, StoredDocument } from './orbit/records-model'
export type { Achievement, StoredDocument } from './orbit/records-model'

interface AchievementModalProps {
  achievement: Achievement
  files: StoredDocument[]
  initialFileId?: string
  returnTo: HTMLElement | null
  isPremium?: boolean
  onClose: () => void
  onOpenPlus?: () => void
  onEdit: (achievement: Achievement, fileId?: string) => void
  onDownloadScan: (file: StoredDocument) => void
}

const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeZone: 'UTC' })
const types: Record<BenefitType, string> = {
  bvi: 'Без вступительных испытаний',
  max_score: '100 баллов',
  id_points: 'Индивидуальные достижения',
  tiebreaker: 'При равных баллах',
  unconfirmed: 'Без подтверждения',
}

function UniversityRow({ item, expanded }: { item: UniversityBenefit; expanded: boolean }) {
  return <details className="achievement-uni" open={expanded}>
    <summary>
      <span>
        <strong className="orbit-subhead">{item.shortName}</strong>
        <span className="orbit-meta">{item.city}{item.isTop100 && ' · Топ-100 RAEX'}</span>
      </span>
      <span className="achievement-uni-benefit">{item.benefitBadge}</span>
      <ChevronDown size={18} aria-hidden />
    </summary>
    <div>
      {item.university !== item.shortName && <p className="orbit-meta">{item.university}</p>}
      <p><strong>Направления. </strong>{item.programs}</p>
      <p><strong>Условие. </strong>{item.condition}</p>
      {!!item.details?.length && <ul>{item.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>}
      <a className="orbit-link" href={item.sourceUrl} target="_blank" rel="noreferrer">
        {item.sourceName} <ArrowUpRight size={16} aria-hidden />
      </a>
    </div>
  </details>
}

export function AchievementModal({
  achievement, files, initialFileId, returnTo, isPremium = false, onClose, onOpenPlus, onEdit, onDownloadScan,
}: AchievementModalProps) {
  const [revealed, setRevealed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<BenefitType | 'all'>('all')
  const [activeFileIndex, setActiveFileIndex] = useState(() => Math.max(0, files.findIndex(file => file.id === initialFileId)))
  const body = useRef<HTMLDivElement>(null)
  const diploma = useMemo<DiplomaFields>(() => ({
    kind: achievement.diploma?.kind || '',
    title: achievement.diploma?.title || achievement.title || '',
    profile: achievement.diploma?.profile || '',
    year: achievement.diploma?.year || '',
    grade: achievement.diploma?.grade || '',
    degree: achievement.diploma?.degree || '',
    result: achievement.diploma?.result || achievement.result || '',
  }), [achievement])
  const breakdown = useMemo(() => getDiplomaBenefitsBreakdown(diploma), [diploma])
  const activeFile = files[activeFileIndex] ?? files[0]
  const criteria = (Object.keys(types) as BenefitType[]).filter(type => breakdown.universities.some(item => item.benefitType === type))
  const term = searchQuery.toLocaleLowerCase('ru').trim()
  const matches = isPremium ? breakdown.universities.filter(item =>
    (filterType === 'all' || filterType === item.benefitType) &&
    (!term || [item.university, item.shortName, item.city, item.programs].join(' ').toLocaleLowerCase('ru').includes(term))) : []
  const result = [achievement.result, diploma.degree && diploma.degree + ' степень'].filter(Boolean).join(' · ')
  const rows = [
    ['Документ', diploma.kind],
    ['Профиль', diploma.profile],
    ['Класс', diploma.grade],
    ['Год', diploma.year],
    ['Организатор', achievement.organizer],
    ['Выдан', achievement.date && dateFormat.format(new Date(achievement.date))],
  ].filter(([, value]) => value)

  const spreadScroll = useRef(0)
  function switchPage(toRules: boolean) {
    setRevealed(toRules)
    if (body.current) {
      if (toRules) spreadScroll.current = body.current.scrollTop
      body.current.focus({ preventScroll: true })
      requestAnimationFrame(() => { if (body.current) body.current.scrollTop = toRules ? 0 : spreadScroll.current })
    }
  }

  return <RecordsSheet title={achievement.title} eyebrow={revealed ? 'Льготы · приём 2026' : 'Портфолио'}
    className={revealed && !isPremium ? 'achievement-modal-content achievement-modal-locked' : 'achievement-modal-content'} onClose={onClose} returnTo={returnTo}>
    <div className="records-sheet-body achievement-modal-scroll" ref={body} tabIndex={-1}>
      {!revealed ? <div className="achievement-spread">
        <div className="achievement-facsimile">
          {activeFile ? <>
            <ScanPreview key={activeFile.id} file={activeFile.file} alt={activeFile.name} openOriginal label />
            <div className="achievement-tools">
              {files.length > 1 ? <select aria-label="Скан достижения" value={activeFileIndex}
                onChange={event => setActiveFileIndex(Number(event.currentTarget.value))}>
                {files.map((file, index) => <option key={file.id} value={index}>{index + 1}. {file.name}</option>)}
              </select> : <span className="orbit-meta">{activeFile.name}</span>}
              <button type="button" className="orbit-icon" onClick={() => onDownloadScan(activeFile)}
                title={'Скачать ' + activeFile.name} aria-label={'Скачать ' + activeFile.name}><Download size={18} aria-hidden /></button>
            </div>
          </> : <div className="records-preview-status">
            <FileText size={28} aria-hidden />
            <p>Скан не прикреплён</p>
            <button type="button" className="orbit-quiet" onClick={() => onEdit(achievement)}>Добавить скан</button>
          </div>}
        </div>
        <div className="achievement-caption">
          <h3 className="orbit-heading">{result || 'Достижение'}</h3>
          <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          <div className="achievement-university-note">
            <div className="orbit-rule orbit-rule--key" aria-hidden />
            <p className="orbit-kicker">Приём 2026</p>
            <p>{breakdown.levelLabel || 'Условия поступления'}</p>
          </div>
        </div>
      </div> : <section className="achievement-rules">
        <button type="button" className="records-reset" onClick={() => switchPage(false)}>
          <ArrowLeft size={17} aria-hidden />К достижению
        </button>
        {!isPremium ? <div className="achievement-locked">
          <h3 className="orbit-heading">Где пригодится достижение</h3>
          {breakdown.totalCount > 0 ? <dl>
            <div><dt>Вузы с преимуществами</dt><dd className="orbit-number">{breakdown.totalCount}</dd></div>
            {breakdown.bviCount > 0 && <div><dt>Без вступительных испытаний</dt><dd className="orbit-number">{breakdown.bviCount}</dd></div>}
            {breakdown.maxScoreCount > 0 && <div><dt>100 баллов</dt><dd className="orbit-number">{breakdown.maxScoreCount}</dd></div>}
            {breakdown.idPointsCount > 0 && <div><dt>Индивидуальные достижения</dt><dd className="orbit-number">{breakdown.idPointsCount}</dd></div>}
          </dl> : <p>{breakdown.statusMessage}</p>}
          <p>Список вузов, требования к профилю и классу, баллы и ссылки на правила приёма доступны с «Поступишь+».</p>
          <p className="orbit-meta">Тестовый доступ можно включить в разделе «Мой профиль».</p>
        </div> : <>
          <p className="achievement-rule-summary">{breakdown.statusMessage}</p>
          {breakdown.verificationNote && <p className="orbit-meta">{breakdown.verificationNote}</p>}
          {breakdown.totalCount > 0 ? <>
            <div className="achievement-filters">
              <label className="records-search">
                <Search size={17} aria-hidden />
                <input type="search" aria-label="Поиск по вузам" placeholder="Вуз, город или направление"
                  value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
              </label>
              {criteria.length > 1 && <select aria-label="Тип льготы" value={filterType}
                onChange={event => setFilterType(event.currentTarget.value as BenefitType | 'all')}>
                <option value="all">Все льготы</option>
                {criteria.map(type => <option key={type} value={type}>{types[type]} · {breakdown.universities.filter(item => item.benefitType === type).length}</option>)}
              </select>}
            </div>
            <div className="achievement-result-count">
              <p className="orbit-meta" role="status">{matches.length ? 'Показано: ' + matches.length + ' из ' + breakdown.totalCount : 'Ничего не найдено'}</p>
              {(filterType !== 'all' || searchQuery) && <button className="records-reset" type="button"
                onClick={() => { setSearchQuery(''); setFilterType('all') }}>Сбросить фильтры</button>}
            </div>
            {matches.map((item, index) => <UniversityRow key={item.university + item.benefitType} item={item} expanded={index === 0} />)}
          </> : <div className="achievement-sources">
            <a className="orbit-link" href="https://rsr-olymp.ru/" target="_blank" rel="noreferrer">
              Перечень олимпиад РСОШ <ArrowUpRight size={15} aria-hidden />
            </a>
            <a className="orbit-link" href="https://xn--80aayamnhpkade1j.xn--p1ai/" target="_blank" rel="noreferrer">
              ГИР «Таланты России» <ArrowUpRight size={15} aria-hidden />
            </a>
          </div>}
          <p className="orbit-meta achievement-reminder">
            Указаны правила приёма 2026 года. Перед подачей сверь профиль олимпиады и требования к ЕГЭ с правилами вуза на год поступления.
          </p>
        </>}
      </section>}
    </div>
    {!revealed ? <div className="records-sheet-foot">
      <button type="button" className="orbit-quiet" onClick={() => onEdit(achievement, activeFile?.id)}>
        <Pencil size={16} aria-hidden /> Изменить
      </button>
      <button type="button" className="orbit-action achievement-reveal-primary-btn" onClick={() => switchPage(true)}>
        <span className="achievement-reveal-label">Посмотреть преимущества</span><span className="achievement-reveal-short">Льготы 2026</span> <ArrowRight size={17} aria-hidden />
      </button>
    </div> : !isPremium && onOpenPlus && <div className="records-sheet-foot">
      <button type="button" className="orbit-action" onClick={onOpenPlus}>
        Открыть Поступишь+ <ArrowRight size={17} aria-hidden />
      </button>
    </div>}
  </RecordsSheet>
}
