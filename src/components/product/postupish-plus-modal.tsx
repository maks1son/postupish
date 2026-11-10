import * as Dialog from '@radix-ui/react-dialog'
import { Check, Sparkles, X, XCircle } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import '@/styles/postupish-plus.css'

interface PostupishPlusModalProps {
  open: boolean
  onClose: () => void
  isPlus?: boolean
}

export function PostupishPlusModal({ open, onClose, isPlus = false }: PostupishPlusModalProps) {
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
              <X size={24} />
            </Dialog.Close>
          </header>

          <div className="plus-content plus-content-fit">
            {/* Minimalist Hero */}
            <div className="plus-hero-compact">
              <Dialog.Title className="plus-title-fit">
                Рутина или автопилот?
              </Dialog.Title>
              <p id="plus-dialog-desc" className="plus-subtitle-fit">
                Выбери свой формат подготовки к олимпиадам и поступлению
              </p>
            </div>

            {/* High-Contrast Comparison Grid — Big Typography, Zero Clutter */}
            <div className="plus-compare-columns">
              {/* Left: Dull Free Mode */}
              <div className="plus-col plus-col-free">
                <div className="plus-col-head">
                  <span className="plus-col-tag plus-tag-muted">Базовый режим</span>
                  <div className="plus-col-price-row">
                    <span className="plus-col-amount">0 ₽</span>
                    <h3 className="plus-col-title">Без подписки</h3>
                  </div>
                </div>

                <ul className="plus-col-list plus-list-bad">
                  <li>
                    <XCircle size={24} className="plus-icon-bad" aria-hidden="true" />
                    <span><strong>Ручной поиск</strong> по десяткам сайтов и почте</span>
                  </li>
                  <li>
                    <XCircle size={24} className="plus-icon-bad" aria-hidden="true" />
                    <span><strong>Риск пропустить</strong> дедлайны туров</span>
                  </li>
                  <li>
                    <XCircle size={24} className="plus-icon-bad" aria-hidden="true" />
                    <span><strong>Хаос в правилах,</strong> льготах и справках</span>
                  </li>
                </ul>

                <div className="plus-col-foot-free">
                  Каталог 55+ олимпиад всегда остаётся бесплатным
                </div>
              </div>

              {/* Right: Vivid, Glowing Plus Mode */}
              <div className="plus-col plus-col-pro">
                <div className="plus-col-head">
                  <span className="plus-col-tag plus-tag-pro">
                    <Sparkles size={14} aria-hidden="true" />
                    Полный автопилот
                  </span>
                  <div className="plus-col-price-row">
                    <span className="plus-col-amount plus-amount-pro">299 ₽</span>
                    <h3 className="plus-col-title plus-title-pro">Поступишь+</h3>
                  </div>
                </div>

                <ul className="plus-col-list plus-list-good">
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={18} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Автоподтверждение</strong> статусов и допуска из писем</span>
                  </li>
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={18} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Умные напоминания</strong> до закрытия туров</span>
                  </li>
                  <li>
                    <span className="plus-check-wrap">
                      <Check size={18} strokeWidth={3} className="plus-icon-good" aria-hidden="true" />
                    </span>
                    <span><strong>Готовый комплект</strong> документов под целевые вузы</span>
                  </li>
                </ul>

                <div className="plus-col-foot-pro">
                  <span className="plus-hypo-pill">30 дней · Без автосписаний</span>
                </div>
              </div>
            </div>

            {/* Bottom Bar: Status + Action */}
            <div className="plus-bottom-bar">
              <div className="plus-status-banner-fit">
                <span className={`plus-status-dot ${isPlus ? 'is-active' : ''}`} aria-hidden="true" />
                <div className="plus-status-info-fit">
                  <strong>{isPlus ? 'Режим Поступишь+ активен' : 'Приём оплаты скоро'}</strong>
                  <span>{isPlus ? 'Включён в профиле для тестирования · Все функции открыты' : 'ЮKassa в подключении · Без фальшивых оплат'}</span>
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
