import { useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowUpRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  GraduationCap,
  Info,
  Lock,
  PlusCircle,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import type { DiplomaFields } from './diploma-fields'
import {
  getDiplomaBenefitsBreakdown,
  type BenefitType,
  type UniversityBenefit,
} from './diploma-benefits'
import '@/styles/achievement-modal.css'
import { ScanPreview } from './records'

export type Achievement = {
  id: string
  title: string
  organizer: string
  date: string
  result: string
  diploma?: DiplomaFields
  scanHidden?: boolean
  pinned?: boolean
}

export type StoredDocument = {
  id: string
  name: string
  file: File
  achievementId: string
}

interface AchievementModalProps {
  achievement: Achievement | null
  files: StoredDocument[]
  isPremium?: boolean
  onClose: () => void
  onOpenPlus?: () => void
  onEdit?: (achievement: Achievement) => void
  onDownloadScan?: (file: StoredDocument) => void
}

const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeZone: 'UTC' })

const BLANK_DIPLOMA: DiplomaFields = {
  kind: '',
  title: '',
  profile: '',
  year: '',
  grade: '',
  degree: '',
  result: '',
}

function pluralVuz(count: number): string {
  const mod100 = count % 100
  const mod10 = count % 10
  if (mod100 >= 11 && mod100 <= 14) return `${count} вузах`
  if (mod10 === 1) return `${count} вузе`
  return `${count} вузах`
}

export function AchievementModal({
  achievement,
  files,
  isPremium = false,
  onClose,
  onOpenPlus,
  onEdit,
  onDownloadScan,
}: AchievementModalProps) {
  const [revealed, setRevealed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<BenefitType | 'all'>('all')
  const [activeFileIndex, setActiveFileIndex] = useState(0)

  useEffect(() => {
    setRevealed(false)
    setSearchQuery('')
    setFilterType('all')
    setActiveFileIndex(0)
  }, [achievement?.id])

  const diploma = useMemo<DiplomaFields>(() => {
    if (!achievement) return BLANK_DIPLOMA
    return {
      kind: achievement.diploma?.kind || '',
      title: achievement.diploma?.title || achievement.title || '',
      profile: achievement.diploma?.profile || '',
      year: achievement.diploma?.year || '',
      grade: achievement.diploma?.grade || '',
      degree: achievement.diploma?.degree || '',
      result: achievement.diploma?.result || achievement.result || '',
    }
  }, [achievement])

  const breakdown = useMemo(() => {
    if (!achievement) return null
    return getDiplomaBenefitsBreakdown(diploma)
  }, [achievement, diploma])

  const filteredUniversities = useMemo(() => {
    if (!breakdown) return []
    const q = searchQuery.toLowerCase().trim()
    return breakdown.universities.filter(item => {
      if (filterType !== 'all' && item.benefitType !== filterType) return false
      if (!q) return true
      return (
        item.university.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.programs.toLowerCase().includes(q)
      )
    })
  }, [breakdown, filterType, searchQuery])

  if (!achievement || !breakdown) return null

  const activeFile = files[activeFileIndex] ?? files[0]
  const filterKindsCount = [
    breakdown.bviCount > 0,
    breakdown.maxScoreCount > 0,
    breakdown.idPointsCount > 0,
    breakdown.tiebreakerCount > 0,
  ].filter(Boolean).length

  return (
    <Dialog.Root open={!!achievement} onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="achievement-modal-overlay" />
        <Dialog.Content className="achievement-modal-content" aria-describedby="achievement-modal-desc">
          <header className="achievement-modal-header">
            <div className="achievement-modal-badge-group">
              <span className="achievement-exclusive-pill">
                <Sparkles size={13} aria-hidden="true" />
                Портфолио
              </span>
              {breakdown.levelLabel && (
                <span className="achievement-level-pill">{breakdown.levelLabel}</span>
              )}
              {breakdown.hasTop100Match && (
                <span className="achievement-top100-badge">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>Топ-100</span>
                </span>
              )}
            </div>
            <div className="achievement-modal-header-actions">
              {onEdit && (
                <button
                  type="button"
                  className="achievement-edit-action-btn"
                  onClick={() => onEdit(achievement)}
                >
                  Изменить
                </button>
              )}
              <Dialog.Close className="achievement-modal-close" aria-label="Закрыть окно достижения">
                <X size={20} />
              </Dialog.Close>
            </div>
          </header>

          <div className="achievement-modal-scroll">
            <section className="achievement-hero-section">
              <div className="achievement-hero-text">
                <Dialog.Title className="achievement-hero-title">
                  {achievement.title}
                </Dialog.Title>
                <p id="achievement-modal-desc" className="achievement-hero-subtitle">
                  {achievement.organizer && (
                    <span className="achievement-meta-organizer">
                      <Building2 size={15} /> {achievement.organizer}
                    </span>
                  )}
                  {achievement.date && (
                    <span className="achievement-meta-date">
                      <Calendar size={15} /> {dateFormat.format(new Date(achievement.date))}
                    </span>
                  )}
                </p>

                <div className="achievement-tags-row">
                  <span className={`achievement-result-tag ${breakdown.isRanked ? 'achievement-tag-gold' : 'achievement-tag-neutral'}`}>
                    <Award size={14} />
                    {[achievement.result, diploma.degree && diploma.degree + ' степень'].filter(Boolean).join(' · ') || 'Достижение'}
                  </span>
                  {diploma.kind && (
                    <span className="achievement-pill-tag">{diploma.kind}</span>
                  )}
                  {diploma.profile && (
                    <span className="achievement-pill-tag">Профиль: {diploma.profile}</span>
                  )}
                  {diploma.grade && (
                    <span className="achievement-pill-tag">{diploma.grade} класс</span>
                  )}
                  {diploma.year && (
                    <span className="achievement-pill-tag">{diploma.year}</span>
                  )}
                </div>
              </div>

              {files.length > 0 && (
                <div className="achievement-files-card">
                  <div className="achievement-files-card-header">
                    <div className="achievement-files-title">
                      <FileText size={16} />
                      <span>Скан ({files.length})</span>
                    </div>
                    {onDownloadScan && activeFile && (
                      <button
                        type="button"
                        className="achievement-download-btn"
                        onClick={() => onDownloadScan(activeFile)}
                        title={`Скачать ${activeFile.name}`}
                      >
                        <Download size={14} /> Скачать
                      </button>
                    )}
                  </div>

                  {files.length > 1 && (
                    <div className="achievement-files-tabs">
                      {files.map((file, idx) => (
                        <button
                          key={file.id}
                          type="button"
                          className={`achievement-file-tab ${idx === activeFileIndex ? 'is-active' : ''}`}
                          onClick={() => setActiveFileIndex(idx)}
                        >
                          Скан {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeFile && (
                    <div className="achievement-modal-scan-preview">
                      <ScanPreview
                        file={activeFile}
                        title={achievement.title}
                        index={activeFileIndex}
                        total={files.length}
                      />
                    </div>
                  )}

                  <div className="achievement-file-name-row">
                    <span className="achievement-file-filename" title={activeFile?.name}>
                      {activeFile?.name}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {!revealed ? (
              <section className="achievement-reveal-cta-card">
                <div className="achievement-reveal-cta-visual">
                  <div className="achievement-reveal-glow-orb" />
                  <Sparkles size={28} className="achievement-reveal-center-icon" />
                </div>
                <div className="achievement-reveal-cta-content">
                  <h3 className="achievement-reveal-cta-title">
                    Куда это даёт преимущества при поступлении
                  </h3>
                  <p className="achievement-reveal-cta-desc">
                    Проверим по официальным правилам приёма 2026 года: где дают БВИ, 100 баллов ЕГЭ или дополнительные баллы в индивидуальные достижения, со ссылками на документы вузов.
                  </p>
                </div>
                <button
                  type="button"
                  className="achievement-reveal-primary-btn"
                  onClick={() => setRevealed(true)}
                >
                  <span>Посмотреть преимущества</span>
                  <ChevronRight size={18} />
                </button>
              </section>
            ) : (
              <section className="achievement-benefits-unveiled">
                {!isPremium ? (
                  <div className="achievement-plus-locked-box">
                    <div className="achievement-locked-header">
                      <div className="achievement-locked-badge">
                        <Lock size={15} />
                        <span>Поступишь+</span>
                      </div>
                      <h3 className="achievement-locked-title">
                        Разбор по проверенным вузам 2026 года
                      </h3>
                      <p className="achievement-locked-desc">
                        В бесплатном режиме доступно хранение сканов и заметок. Подписка <strong>Поступишь+</strong> открывает точный список вузов, где это достижение подтверждено правилами приёма 2026 года, баллы к ЕГЭ, условия по классу и прямые ссылки на документы.
                      </p>
                    </div>

                    {breakdown.totalCount > 0 ? (
                      <div className="achievement-locked-teaser-stats">
                        <div className="achievement-teaser-stat-item">
                          <strong>{breakdown.totalCount}</strong>
                          <span>проверенных вузов</span>
                        </div>
                        {breakdown.bviCount > 0 && (
                          <div className="achievement-teaser-stat-item">
                            <strong>{breakdown.bviCount}</strong>
                            <span>с БВИ</span>
                          </div>
                        )}
                        {breakdown.maxScoreCount > 0 && (
                          <div className="achievement-teaser-stat-item">
                            <strong>{breakdown.maxScoreCount}</strong>
                            <span>со 100 б.</span>
                          </div>
                        )}
                        {breakdown.idPointsCount > 0 && (
                          <div className="achievement-teaser-stat-item">
                            <strong>{breakdown.idPointsCount}</strong>
                            <span>с баллами ИД</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="achievement-verification-note">
                        <Info size={16} aria-hidden="true" />
                        <span>{breakdown.statusMessage}</span>
                      </div>
                    )}

                    <div className="achievement-locked-actions">
                      <button
                        type="button"
                        className="achievement-open-plus-btn"
                        onClick={onOpenPlus}
                      >
                        <Sparkles size={16} />
                        <span>Открыть Поступишь+</span>
                      </button>
                      <p className="achievement-locked-test-hint">
                        Для тестирования переключите режим «Поступишь+» в настройках профиля.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="achievement-unlocked-container">
                    <div className="achievement-unlocked-hero-bar">
                      <div>
                        <span className="achievement-unlocked-badge">
                          <Sparkles size={14} /> Поступишь+ · Проверено по правилам 2026
                        </span>
                        <h3 className="achievement-unlocked-heading">
                          {breakdown.totalCount > 0
                            ? `Преимущества подтверждены в ${pluralVuz(breakdown.totalCount)}`
                            : 'Прямые льготы в проверенных правилах не найдены'}
                        </h3>
                        <p className="achievement-unlocked-subtext">
                          {breakdown.statusMessage}
                        </p>
                      </div>
                    </div>

                    {breakdown.totalCount > 0 && (
                      <div className="achievement-stats-bar">
                        {breakdown.hasTop100Match && (
                          <div className="achievement-stat-pill achievement-stat-pill-top100">
                            <CheckCircle2 size={16} />
                            <strong>Топ-100</strong>
                            <span>рейтинга RAEX</span>
                          </div>
                        )}
                        {breakdown.bviCount > 0 && (
                          <div className="achievement-stat-pill achievement-stat-pill-bvi">
                            <GraduationCap size={16} />
                            <strong>{breakdown.bviCount}</strong>
                            <span>с БВИ / льготой</span>
                          </div>
                        )}
                        {breakdown.maxScoreCount > 0 && (
                          <div className="achievement-stat-pill achievement-stat-pill-score">
                            <CheckCircle2 size={16} />
                            <strong>{breakdown.maxScoreCount}</strong>
                            <span>со 100 баллами</span>
                          </div>
                        )}
                        {breakdown.idPointsCount > 0 && (
                          <div className="achievement-stat-pill achievement-stat-pill-id">
                            <PlusCircle size={16} />
                            <strong>{breakdown.idPointsCount}</strong>
                            <span>с баллами ИД</span>
                          </div>
                        )}
                      </div>
                    )}

                    {breakdown.verificationNote && (
                      <div className="achievement-verification-note">
                        <Info size={16} aria-hidden="true" />
                        <span>{breakdown.verificationNote}</span>
                      </div>
                    )}

                    {breakdown.universities.length > 3 && (
                      <div className="achievement-controls-row">
                        {filterKindsCount > 1 && (
                          <div className="achievement-filter-pills" role="tablist" aria-label="Фильтр типов льгот">
                            <button
                              type="button"
                              className={`achievement-filter-pill ${filterType === 'all' ? 'is-active' : ''}`}
                              onClick={() => setFilterType('all')}
                            >
                              Все ({breakdown.totalCount})
                            </button>
                            {breakdown.bviCount > 0 && (
                              <button
                                type="button"
                                className={`achievement-filter-pill ${filterType === 'bvi' ? 'is-active' : ''}`}
                                onClick={() => setFilterType('bvi')}
                              >
                                БВИ ({breakdown.bviCount})
                              </button>
                            )}
                            {breakdown.maxScoreCount > 0 && (
                              <button
                                type="button"
                                className={`achievement-filter-pill ${filterType === 'max_score' ? 'is-active' : ''}`}
                                onClick={() => setFilterType('max_score')}
                              >
                                100 баллов ({breakdown.maxScoreCount})
                              </button>
                            )}
                            {breakdown.idPointsCount > 0 && (
                              <button
                                type="button"
                                className={`achievement-filter-pill ${filterType === 'id_points' ? 'is-active' : ''}`}
                                onClick={() => setFilterType('id_points')}
                              >
                                Баллы ИД ({breakdown.idPointsCount})
                              </button>
                            )}
                          </div>
                        )}

                        <div className="achievement-search-wrapper">
                          <Search size={16} className="achievement-search-icon" aria-hidden="true" />
                          <input
                            type="search"
                            className="achievement-search-input"
                            placeholder="Поиск по названию вуза, городу или направлению..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              className="achievement-search-clear"
                              onClick={() => setSearchQuery('')}
                              aria-label="Очистить поиск"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {breakdown.universities.length === 0 ? (
                      <div className="achievement-empty-verified">
                        <p>
                          Если олимпиада или конкурс организован конкретным вузом, проверьте таблицу индивидуальных достижений или список партнёрских олимпиад на сайте приёмной комиссии этого вуза.
                        </p>
                        <div className="achievement-empty-links">
                          <a href="https://rsr-olymp.ru/" target="_blank" rel="noreferrer">
                            Перечень олимпиад РСОШ <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                          <a href="https://xn--80aayamnhpkade1j.xn--p1ai/" target="_blank" rel="noreferrer">
                            ГИР «Таланты России» <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    ) : filteredUniversities.length === 0 ? (
                      <div className="achievement-no-results">
                        <SlidersHorizontal size={24} />
                        <p>По запросу «{searchQuery}» ничего не найдено.</p>
                        <button
                          type="button"
                          className="achievement-reset-btn"
                          onClick={() => { setSearchQuery(''); setFilterType('all') }}
                        >
                          Сбросить фильтры
                        </button>
                      </div>
                    ) : (
                      <div className="achievement-universities-grid">
                        {filteredUniversities.map((item: UniversityBenefit) => (
                          <article
                            key={item.university}
                            className={`achievement-uni-card ${item.highlight ? 'achievement-uni-card-highlight' : ''}`}
                          >
                            <div className="achievement-uni-card-head">
                              {item.isTop100 ? (
                                <span className="achievement-top100-badge">
                                  <CheckCircle2 size={12} aria-hidden="true" />
                                  <span>Топ-100</span>
                                </span>
                              ) : (
                                <span className="achievement-uni-rank-badge">Правила 2026</span>
                              )}
                              <span className="achievement-uni-city">{item.city}</span>
                            </div>

                            <div className="achievement-uni-titles">
                              <h4 className="achievement-uni-shortname">{item.shortName}</h4>
                              <p className="achievement-uni-fullname">{item.university}</p>
                            </div>

                            <div className="achievement-uni-benefit-badge-row">
                              <span className={`achievement-benefit-badge achievement-benefit-badge-${item.benefitType}`}>
                                {item.benefitType === 'bvi' && <GraduationCap size={14} />}
                                {item.benefitType === 'max_score' && <CheckCircle2 size={14} />}
                                {item.benefitType === 'id_points' && <PlusCircle size={14} />}
                                {item.benefitType === 'tiebreaker' && <Scale size={14} />}
                                <span>{item.benefitBadge}</span>
                              </span>
                            </div>

                            <div className="achievement-uni-programs-box">
                              <strong>Направления:</strong>
                              <p>{item.programs}</p>
                            </div>

                            <div className="achievement-uni-condition-box">
                              <strong>Условие:</strong> {item.condition}
                            </div>

                            {item.details && item.details.length > 0 && (
                              <ul className="achievement-uni-details-list">
                                {item.details.map((detail, dIdx) => (
                                  <li key={dIdx}>{detail}</li>
                                ))}
                              </ul>
                            )}

                            <div className="achievement-uni-footer">
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="achievement-uni-source-link"
                              >
                                <span>{item.sourceName}</span>
                                <ArrowUpRight size={13} aria-hidden="true" />
                              </a>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}

                    <footer className="achievement-benefits-disclaimer">
                      <small>
                        Данные взяты из официальных правил приёма указанных вузов на 2026/27 учебный год и Перечня Минобрнауки РФ. Перед подачей документов сверьте профильность и баллы ЕГЭ по вашему направлению на сайте приёмной комиссии.
                      </small>
                    </footer>
                  </div>
                )}
              </section>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
