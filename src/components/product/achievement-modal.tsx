import { useState, useMemo } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  Sparkles,
  X,
  ChevronRight,
  Award,
  Search,
  GraduationCap,
  CheckCircle2,
  PlusCircle,
  FileText,
  Download,
  Calendar,
  Building2,
  Lock,
  ArrowUpRight,
  SlidersHorizontal,
} from 'lucide-react'
import type { DiplomaFields } from './diploma-fields'
import {
  getDiplomaBenefitsBreakdown,
  type UniversityBenefit,
  type BenefitType,
} from './diploma-benefits'
import '@/styles/achievement-modal.css'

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

  // Compute benefits breakdown for this achievement
  const diploma = useMemo<DiplomaFields>(() => {
    return {
      kind: achievement?.diploma?.kind || '',
      title: achievement?.diploma?.title || achievement?.title || '',
      profile: achievement?.diploma?.profile || '',
      year: achievement?.diploma?.year || '',
      grade: achievement?.diploma?.grade || '',
      degree: achievement?.diploma?.degree || '',
      result: achievement?.diploma?.result || achievement?.result || '',
    }
  }, [achievement])

  const breakdown = useMemo(() => {
    return getDiplomaBenefitsBreakdown(diploma)
  }, [diploma])

  // Filtered universities
  const filteredUniversities = useMemo(() => {
    return breakdown.universities.filter(item => {
      if (filterType !== 'all' && item.benefitType !== filterType) return false
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase().trim()
      return (
        item.university.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.programs.toLowerCase().includes(q) ||
        String(item.rank) === q
      )
    })
  }, [breakdown.universities, filterType, searchQuery])

  if (!achievement) return null

  const activeFile = files[activeFileIndex] ?? files[0]

  return (
    <Dialog.Root open={!!achievement} onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="achievement-modal-overlay" />
        <Dialog.Content className="achievement-modal-content" aria-describedby="achievement-modal-desc">
          {/* Top Bar */}
          <header className="achievement-modal-header">
            <div className="achievement-modal-badge-group">
              <span className="achievement-exclusive-pill">
                <Sparkles size={13} aria-hidden="true" />
                Личное портфолио
              </span>
              {breakdown.levelLabel && (
                <span className="achievement-level-pill">
                  {breakdown.levelLabel}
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
                  Редактировать
                </button>
              )}
              <Dialog.Close className="achievement-modal-close" aria-label="Закрыть окно достижения">
                <X size={20} />
              </Dialog.Close>
            </div>
          </header>

          <div className="achievement-modal-scroll">
            {/* Achievement Hero Section */}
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

                {/* Tags row */}
                <div className="achievement-tags-row">
                  <span className={`achievement-result-tag ${breakdown.isRanked ? 'achievement-tag-gold' : 'achievement-tag-neutral'}`}>
                    <Award size={14} />
                    {[achievement.result, diploma.degree && diploma.degree + ' степень'].filter(Boolean).join(' · ')}
                  </span>
                  {diploma.profile && (
                    <span className="achievement-pill-tag">
                      Профиль: {diploma.profile}
                    </span>
                  )}
                  {diploma.grade && (
                    <span className="achievement-pill-tag">
                      {diploma.grade} класс
                    </span>
                  )}
                  {diploma.year && (
                    <span className="achievement-pill-tag">
                      {diploma.year}
                    </span>
                  )}
                </div>
              </div>

              {/* Scans preview / download box if file attached */}
              {files.length > 0 && (
                <div className="achievement-files-card">
                  <div className="achievement-files-card-header">
                    <div className="achievement-files-title">
                      <FileText size={16} />
                      <span>Прикреплённый скан ({files.length})</span>
                    </div>
                    {onDownloadScan && activeFile && (
                      <button
                        type="button"
                        className="achievement-download-btn"
                        onClick={() => onDownloadScan(activeFile)}
                        title={`Скачать ${activeFile.name}`}
                      >
                        <Download size={14} /> Скачать оригинал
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

                  <div className="achievement-file-name-row">
                    <span className="achievement-file-filename" title={activeFile?.name}>
                      {activeFile?.name}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* THE REVEAL CTA SECTION */}
            {!revealed ? (
              <section className="achievement-reveal-cta-card">
                <div className="achievement-reveal-cta-visual">
                  <div className="achievement-reveal-glow-orb" />
                  <Sparkles size={32} className="achievement-reveal-center-icon" />
                </div>
                <div className="achievement-reveal-cta-content">
                  <h3 className="achievement-reveal-cta-title">
                    Узнать, какие преимущества это даёт при поступлении
                  </h3>
                  <p className="achievement-reveal-cta-desc">
                    Мгновенно рассчитаем и покажем подтверждённые льготы по 100 ведущим вузам России (УрФУ, СамГТУ, Самарский университет, ВШЭ, Бауманка, ИТМО, МГУ и др.): БВИ, 100 баллов ЕГЭ и до +10 баллов за личные достижения.
                  </p>
                </div>
                <button
                  type="button"
                  className="achievement-reveal-primary-btn"
                  onClick={() => setRevealed(true)}
                >
                  <span>Показать вузы и льготы</span>
                  <ChevronRight size={18} />
                </button>
              </section>
            ) : (
              /* REVEALED BENEFITS SECTION */
              <section className="achievement-benefits-unveiled">
                {!isPremium ? (
                  /* FREE MODE TEASER (Tumbler is OFF) */
                  <div className="achievement-plus-locked-box">
                    <div className="achievement-locked-header">
                      <div className="achievement-locked-badge">
                        <Lock size={15} />
                        <span>Режим Поступишь+</span>
                      </div>
                      <h3 className="achievement-locked-title">
                        Полный расчёт льгот по 100 вузам России
                      </h3>
                      <p className="achievement-locked-desc">
                        В бесплатном режиме доступно только хранение сканов. С подпиской <strong>Поступишь+</strong> тебе открывается точный разбор по каждому вузу из Топ-100: куда дают БВИ без вступительных испытаний, где начисляют 100 баллов по предмету и точные баллы за индивидуальные достижения (+3...+10 баллов) с ссылками на правила 2026 года.
                      </p>
                    </div>

                    {/* Teaser stats counters */}
                    <div className="achievement-locked-teaser-stats">
                      <div className="achievement-teaser-stat-item">
                        <strong>100</strong>
                        <span>вузов в каталоге</span>
                      </div>
                      <div className="achievement-teaser-stat-item">
                        <strong>{breakdown.bviCount}</strong>
                        <span>вузов с БВИ</span>
                      </div>
                      <div className="achievement-teaser-stat-item">
                        <strong>{breakdown.maxScoreCount}</strong>
                        <span>вузов со 100 б.</span>
                      </div>
                      <div className="achievement-teaser-stat-item">
                        <strong>{breakdown.idPointsCount}</strong>
                        <span>вузов с доп. баллами</span>
                      </div>
                    </div>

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
                        💡 <em>Для тестирования: включи тумблер «Поступишь+» в настройках профиля, чтобы мгновенно открыть все льготы.</em>
                      </p>
                    </div>
                  </div>
                ) : (
                  /* PREMIUM MODE UNLOCKED (Tumbler is ON) */
                  <div className="achievement-unlocked-container">
                    <div className="achievement-unlocked-hero-bar">
                      <div>
                        <span className="achievement-unlocked-badge">
                          <Sparkles size={14} /> Поступишь+ · Проверено
                        </span>
                        <h3 className="achievement-unlocked-heading">
                          Льготы при поступлении в 100 вузов России
                        </h3>
                        <p className="achievement-unlocked-subtext">
                          {breakdown.statusMessage}
                        </p>
                      </div>
                    </div>

                    {/* Stats Summary Bar */}
                    <div className="achievement-stats-bar">
                      <div className="achievement-stat-pill achievement-stat-pill-total">
                        <strong>100</strong>
                        <span>вузов в Топ-100</span>
                      </div>
                      <div className="achievement-stat-pill achievement-stat-pill-bvi">
                        <GraduationCap size={16} />
                        <strong>{breakdown.bviCount}</strong>
                        <span>с БВИ</span>
                      </div>
                      <div className="achievement-stat-pill achievement-stat-pill-score">
                        <CheckCircle2 size={16} />
                        <strong>{breakdown.maxScoreCount}</strong>
                        <span>со 100 баллами</span>
                      </div>
                      <div className="achievement-stat-pill achievement-stat-pill-id">
                        <PlusCircle size={16} />
                        <strong>{breakdown.idPointsCount}</strong>
                        <span>с баллами ИД</span>
                      </div>
                    </div>

                    {/* Controls: Filter Pills & Search */}
                    <div className="achievement-controls-row">
                      <div className="achievement-filter-pills" role="tablist" aria-label="Фильтр типов льгот">
                        <button
                          type="button"
                          className={`achievement-filter-pill ${filterType === 'all' ? 'is-active' : ''}`}
                          onClick={() => setFilterType('all')}
                        >
                          Все вузы ({breakdown.totalCount})
                        </button>
                        {breakdown.bviCount > 0 && (
                          <button
                            type="button"
                            className={`achievement-filter-pill ${filterType === 'bvi' ? 'is-active' : ''}`}
                            onClick={() => setFilterType('bvi')}
                          >
                            🎓 БВИ ({breakdown.bviCount})
                          </button>
                        )}
                        {breakdown.maxScoreCount > 0 && (
                          <button
                            type="button"
                            className={`achievement-filter-pill ${filterType === 'max_score' ? 'is-active' : ''}`}
                            onClick={() => setFilterType('max_score')}
                          >
                            💯 100 баллов ({breakdown.maxScoreCount})
                          </button>
                        )}
                        {breakdown.idPointsCount > 0 && (
                          <button
                            type="button"
                            className={`achievement-filter-pill ${filterType === 'id_points' ? 'is-active' : ''}`}
                            onClick={() => setFilterType('id_points')}
                          >
                            ➕ Баллы к ЕГЭ ({breakdown.idPointsCount})
                          </button>
                        )}
                      </div>

                      <div className="achievement-search-wrapper">
                        <Search size={16} className="achievement-search-icon" aria-hidden="true" />
                        <input
                          type="search"
                          className="achievement-search-input"
                          placeholder="Поиск по 100 вузам (УрФУ, СамГТУ, Самарский, ИТМО, ВШЭ, МГУ...)"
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

                    {/* Universities Benefit Cards Grid */}
                    <div className="achievement-universities-grid">
                      {filteredUniversities.length === 0 ? (
                        <div className="achievement-no-results">
                          <SlidersHorizontal size={24} />
                          <p>По вашему запросу «{searchQuery}» вузов не найдено.</p>
                          <button
                            type="button"
                            className="achievement-reset-btn"
                            onClick={() => { setSearchQuery(''); setFilterType('all') }}
                          >
                            Сбросить фильтры
                          </button>
                        </div>
                      ) : (
                        filteredUniversities.map((item: UniversityBenefit) => (
                          <article
                            key={item.university + item.rank}
                            className={`achievement-uni-card ${item.exclusive ? 'achievement-uni-card-highlight' : ''}`}
                          >
                            <div className="achievement-uni-card-head">
                              <div className="achievement-uni-rank-badge">
                                #{item.rank} в Топ-100
                              </div>
                              <span className="achievement-uni-city">
                                {item.city}
                              </span>
                            </div>

                            <div className="achievement-uni-titles">
                              <h4 className="achievement-uni-shortname">
                                {item.shortName}
                              </h4>
                              <p className="achievement-uni-fullname">
                                {item.university}
                              </p>
                            </div>

                            <div className="achievement-uni-benefit-badge-row">
                              <span className={`achievement-benefit-badge achievement-benefit-badge-${item.benefitType}`}>
                                {item.benefitType === 'bvi' && <GraduationCap size={14} />}
                                {item.benefitType === 'max_score' && <CheckCircle2 size={14} />}
                                {item.benefitType === 'id_points' && <PlusCircle size={14} />}
                                <span>{item.benefitBadge}</span>
                              </span>
                            </div>

                            <div className="achievement-uni-programs-box">
                              <strong>Специальности и факультеты:</strong>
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
                        ))
                      )}
                    </div>

                    {/* Disclaimer footer */}
                    <footer className="achievement-benefits-disclaimer">
                      <small>
                        Льготы рассчитаны по официальным правилам приёма вузов на 2026 год, утверждённым перечням РСОШ, Минпросвещения РФ и статье 71 273-ФЗ. Окончательное право на зачисление подтверждает приёмная комиссия выбранного вуза.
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
