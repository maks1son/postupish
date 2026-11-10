import * as Dialog from '@radix-ui/react-dialog'
import { Check, Sparkles, X, XCircle } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import '@/styles/postupish-plus.css'

interface PostupishPlusModalProps {
  open: boolean
  onClose: () => void
}

export function PostupishPlusModal({ open, onClose }: PostupishPlusModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={isOpen => { if (!isOpen) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="plus-overlay" />
        <Dialog.Content className="plus-dialog plus-dialog-fit" aria-describedby="plus-dialog-desc">
          <header className="plus-header">
            <div className="plus-brand">
              <span className="plus-brand-logo"><BrandLogo /></span>
              <span className="plus-badge">Поступишь+</span>
            </div>
            <Dialog.Close className="plus-close-btn" aria-label="Закрыть окно Поступишь+">
              <X size={22} />
            </Dialog.Close>
          </header>

          <div className="plus-content plus-content-fit">
            {/* Title / Hero */}
            <div className="plus-hero-compact">
              <span className="plus-tag">
                <Sparkles size={16} aria-hidden="true" />
                Сравнение режимов
              </span>
              <Dialog.Title className="plus-title-fit">
                Твой сезон олимпиад: рутина или автопилот?
              </Dialog.Title>
              <p id="plus-dialog-desc" className="plus-subtitle-fit">
                Сравни базовый бесплатный режим и персональное сопровождение Поступишь+
              </p>
            </div>

            {/* Visual High-Contrast Comparison Grid */}
            <div className="plus-compare-columns">
              {/* Left Column: Dull Free Mode */}
              <div className="plus-col plus-col-free">
                <div className="plus-col-head">
                  <div className="plus-col-badge plus-badge-muted">Базовый режим</div>
                  <h3 className="plus-col-title">Без подписки</h3>
                  <div className="plus-col-price">
                    <span className="plus-col-amount">0 ₽</span>
                    <span className="plus-col-sub">/ всегда бесплатно</span>
                  </div>
                </div>

                <ul className="plus-col-list plus-list-bad">
                  <li>
                    <XCircle size={20} className="plus-icon-bad" aria-hidden="true" />
                    <span>Вручную мониторить десятки сайтов и почту каждый день</span>
                  </li>
                  <li>
                    <XCircle size={20} className="plus-icon-bad" aria-hidden="true" />
                    <span>Риск пропустить дедлайн регистрации и дату финала</span>
                  </li>
                  <li>
                    <XCircle size={20} className="plus-icon-bad" aria-hidden="true" />
                    <span>Хаос в регламентах, льготах и дипломах под разные вузы</span>
                  </li>
                  <li>
                    <XCircle size={20} className="plus-icon-bad" aria-hidden="true" />
                    <span>Постоянная тревога и ручная сверка статусов допуска</span>
                  </li>
                </ul>

                <div className="plus-col-foot-free">
                  Каталог 55+ олимпиад, условия и базовый календарь всегда бесплатны
                </div>
              </div>

              {/* Right Column: Vivid, High-Impact Plus Mode */}
              <div className="plus-col plus-col-pro">
                <div className="plus-col-head">
                  <div className="plus-col-badge plus-badge-pro">
                    <Sparkles size={14} aria-hidden="true" />
                    Полный автопилот
                  </div>
                  <h3 className="plus-col-title plus-title-pro">Поступишь+</h3>
                  <div className="plus-col-price">
                    <span className="plus-col-amount plus-amount-pro">299 ₽</span>
                    <span className="plus-col-sub plus-sub-pro">/ месяц · разовый платёж</span>
                  </div>
                </div>

                <ul className="plus-col-list plus-list-good">
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={16} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Автоподтверждение:</strong> статусы и допуск сразу из писем</span>
                  </li>
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={16} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Умные дедлайны:</strong> точные пуши до закрытия туров</span>
                  </li>
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={16} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Комплект в вуз:</strong> готовые правила и справки под твои вузы</span>
                  </li>
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={16} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Спокойствие:</strong> личный трекинг сезона без стресса и паники</span>
                  </li>
                </ul>

                <div className="plus-col-foot-pro">
                  <span className="plus-hypo-pill">Гипотеза тарифа на 30 дней · Без автосписаний</span>
                </div>
              </div>
            </div>

            {/* Bottom Bar: Status + Return Button in One Line */}
            <div className="plus-bottom-bar">
              <div className="plus-status-banner-fit">
                <span className="plus-status-dot" aria-hidden="true" />
                <div className="plus-status-info-fit">
                  <strong>Приём оплаты скоро</strong>
                  <span>Шлюз ЮKassa в процессе подключения · Без фальшивых оплат</span>
                </div>
              </div>

              <button
                type="button"
                className="plus-return-btn-fit"
                onClick={onClose}
              >
                Вернуться в продукт
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
