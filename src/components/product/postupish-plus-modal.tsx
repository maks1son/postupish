import * as Dialog from '@radix-ui/react-dialog'
import { Check, Info, ShieldAlert, Sparkles, X } from 'lucide-react'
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
        <Dialog.Content className="plus-dialog" aria-describedby="plus-dialog-desc">
          <header className="plus-header">
            <div className="plus-brand">
              <span className="plus-brand-logo"><BrandLogo /></span>
              <span className="plus-badge">Поступишь+</span>
            </div>
            <Dialog.Close className="plus-close-btn" aria-label="Закрыть окно Поступишь+">
              <X size={20} />
            </Dialog.Close>
          </header>

          <div className="plus-content">
            <div className="plus-hero-section">
              <span className="plus-tag"><Sparkles size={14} aria-hidden="true" /> Персональное сопровождение</span>
              <Dialog.Title className="plus-title">Твой маршрут в вуз с личным трекингом</Dialog.Title>
              <p id="plus-dialog-desc" className="plus-subtitle">
                Больше автоматизации и умных подсказок там, где источники олимпиад подтверждены.
              </p>
            </div>

            {/* Price & Hypothesis Card */}
            <div className="plus-pricing-card">
              <div className="plus-price-row">
                <div className="plus-price-val">
                  <strong>299 ₽</strong>
                  <span>/ месяц</span>
                </div>
                <div className="plus-hypothesis-badge">
                  <span>Предварительная гипотеза тарифа</span>
                </div>
              </div>
              <p className="plus-price-terms">
                <strong>Разовая оплата на 30 дней.</strong> Без автопродления, без скрытых списаний и без «бесплатного триала» с привязкой банковской карты. Окончательная стоимость будет определена по результатам исследования востребованности со школьниками.
              </p>
            </div>

            {/* Comparison of Free vs Plus */}
            <div className="plus-compare-grid">
              <div className="plus-tier plus-tier-free">
                <div className="plus-tier-header">
                  <span className="plus-tier-label">Базовый уровень</span>
                  <h3>Бесплатно навсегда</h3>
                  <p>Фундаментальные инструменты, доступные каждому школьнику</p>
                </div>
                <ul className="plus-features-list">
                  <li><Check size={18} className="feat-icon" /><span>Полный каталог 55+ олимпиад и профилей с официальными источниками</span></li>
                  <li><Check size={18} className="feat-icon" /><span>Прямые ссылки на регламенты организаторов и подтверждённые условия</span></li>
                  <li><Check size={18} className="feat-icon" /><span>Базовый календарь ключевых дедлайнов и этапов</span></li>
                  <li><Check size={18} className="feat-icon" /><span>Локальное портфолио дипломов и документов в браузере</span></li>
                  <li><Check size={18} className="feat-icon" /><span>Личные отметки и ручное планирование своего сезона</span></li>
                </ul>
              </div>

              <div className="plus-tier plus-tier-plus">
                <div className="plus-tier-header">
                  <span className="plus-tier-label plus-tier-label-accent">Расширенный уровень</span>
                  <h3>Поступишь+</h3>
                  <p>Автоматизация рутины и защита от пропущенных дедлайнов</p>
                </div>
                <ul className="plus-features-list plus-features-plus">
                  <li><Sparkles size={18} className="feat-icon plus-icon" /><span><strong>Автоматическое подтверждение статусов</strong> из подключённых источников (Gmail, олимпиадные кабинеты)</span></li>
                  <li><Sparkles size={18} className="feat-icon plus-icon" /><span><strong>Умные персональные уведомления</strong> перед дедлайнами регистрации и сменой туров</span></li>
                  <li><Sparkles size={18} className="feat-icon plus-icon" /><span><strong>Персональная подборка олимпиад</strong> под выбранные целевые вузы и учебные интересы</span></li>
                  <li><Sparkles size={18} className="feat-icon plus-icon" /><span><strong>История и аудит проверок</strong> с верификацией DMARC и официальных писем</span></li>
                  <li><Sparkles size={18} className="feat-icon plus-icon" /><span><strong>Помощь с комплектом документов</strong> и чек-листами к каждому отборочному туру</span></li>
                </ul>
              </div>
            </div>

            {/* Honest Boundaries & Disclaimers */}
            <div className="plus-disclaimers">
              <div className="plus-disclaimer-item">
                <Info size={19} className="disc-icon" />
                <p>
                  <strong>Честные границы возможностей:</strong> мы не обещаем автоматический трекинг всех олимпиад в России (поддерживаются только проверенные провайдеры). Мы не гарантируем победу, поступление или БВИ — олимпиадные результаты зависят исключительно от вашей подготовки, а правила приёма устанавливают университеты.
                </p>
              </div>
              <div className="plus-disclaimer-item">
                <Info size={19} className="disc-icon" />
                <p>
                  <strong>Каталог остаётся бесплатным:</strong> мы никогда не прячем за пейволлом официальные условия участия, правила олимпиад и календарь сроков.
                </p>
              </div>
            </div>

            {/* Payment State & Honest Blocker */}
            <div className="plus-payment-state">
              <div className="plus-state-icon">
                <ShieldAlert size={22} />
              </div>
              <div className="plus-state-text">
                <strong>Приём оплаты пока не подключён</strong>
                <p>
                  Платёжная архитектура спроектирована на базе ЮKassa для разовой оплаты на 30 дней. Серверный приём платежей находится в разработке. Мы не списываем средства и не создаём фиктивных статусов «Оплачено» в прототипе.
                </p>
              </div>
            </div>
          </div>

          <footer className="plus-footer">
            <button
              type="button"
              className="plus-cta-disabled"
              disabled
              aria-disabled="true"
            >
              Оплата пока не подключена
            </button>
            <button
              type="button"
              className="plus-return-btn"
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
