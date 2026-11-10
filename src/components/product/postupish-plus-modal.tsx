import * as Dialog from '@radix-ui/react-dialog'
import { Bell, CheckCircle2, FileText, Sparkles, X } from 'lucide-react'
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
        <Dialog.Content className="plus-dialog plus-dialog-large" aria-describedby="plus-dialog-desc">
          <header className="plus-header">
            <div className="plus-brand">
              <span className="plus-brand-logo"><BrandLogo /></span>
              <span className="plus-badge">Поступишь+</span>
            </div>
            <Dialog.Close className="plus-close-btn" aria-label="Закрыть окно Поступишь+">
              <X size={26} />
            </Dialog.Close>
          </header>

          <div className="plus-content plus-content-spacious">
            {/* Grand Minimalist Headline */}
            <div className="plus-hero-section">
              <span className="plus-tag">
                <Sparkles size={20} aria-hidden="true" />
                Персональное сопровождение
              </span>
              <Dialog.Title className="plus-title-grand">
                Твой сезон олимпиад на автопилоте.
              </Dialog.Title>
              <p id="plus-dialog-desc" className="plus-subtitle-large">
                Автоподтверждение статусов, умные дедлайны и готовый комплект документов в целевые вузы.
              </p>
            </div>

            {/* 3 Large Minimalist Value Pillars */}
            <div className="plus-pillars-grid">
              <div className="plus-pillar-card">
                <div className="plus-pillar-icon">
                  <CheckCircle2 size={36} />
                </div>
                <h3>Автоподтверждение</h3>
                <p>Статусы и допуск сразу из писем организаторов.</p>
              </div>

              <div className="plus-pillar-card">
                <div className="plus-pillar-icon">
                  <Bell size={36} />
                </div>
                <h3>Умные дедлайны</h3>
                <p>Точные напоминания до закрытия туров и регистрации.</p>
              </div>

              <div className="plus-pillar-card">
                <div className="plus-pillar-icon">
                  <FileText size={36} />
                </div>
                <h3>Комплект в вуз</h3>
                <p>Сбор правил, льгот и справок под твои университеты.</p>
              </div>
            </div>

            {/* Big Price & Hypothesis Banner */}
            <div className="plus-price-grand-card">
              <div className="plus-price-left">
                <div className="plus-price-number-row">
                  <span className="plus-price-huge">299 ₽</span>
                  <span className="plus-price-period">/ месяц</span>
                </div>
                <span className="plus-hypothesis-pill">Предварительная гипотеза</span>
              </div>
              <div className="plus-price-right">
                <p className="plus-price-statement">
                  Разовый платёж на 30 дней без автосписаний.
                </p>
                <p className="plus-free-reassurance">
                  Каталог олимпиад и условий участия всегда бесплатен.
                </p>
              </div>
            </div>

            {/* Honest Status */}
            <div className="plus-status-banner">
              <span className="plus-status-dot" aria-hidden="true" />
              <div className="plus-status-info">
                <strong>Приём оплаты скоро</strong>
                <span>Шлюз ЮKassa в процессе подключения · Никаких фальшивых оплат в прототипе</span>
              </div>
            </div>
          </div>

          <footer className="plus-footer plus-footer-large">
            <button
              type="button"
              className="plus-return-btn-large"
              onClick={onClose}
            >
              Вернуться в продукт
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
