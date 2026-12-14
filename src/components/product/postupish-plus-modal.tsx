import { useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, X } from 'lucide-react'

interface PostupishPlusModalProps {
  open: boolean
  onClose: () => void
  isPlus?: boolean
}

export function PostupishPlusModal({ open, onClose, isPlus = false }: PostupishPlusModalProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  return <Dialog.Root open={open} onOpenChange={isOpen => { if (!isOpen) onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="orbit-plan-shade" />
      <Dialog.Content className="orbit-root orbit-plan" onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }) }}>
        <header>
          <Dialog.Title className="orbit-title" ref={titleRef} tabIndex={-1}>Поступишь<span>+</span></Dialog.Title>
          <Dialog.Close className="orbit-icon" aria-label="Закрыть окно Поступишь+"><X size={22} /></Dialog.Close>
        </header>
        <Dialog.Description className="orbit-deck">Узнай, где твой диплом даёт льготы при поступлении.</Dialog.Description>
        <hr className="orbit-rule orbit-rule--key" />
        <section>
          <h3 className="orbit-subhead">С Поступишь+</h3>
          <div className="my-price"><strong className="orbit-number">497 ₽</strong> за 30 дней</div>
          <p>Разбор по правилам приёма 2026 года: где возможны поступление без экзаменов, 100 баллов за предмет или баллы за индивидуальные достижения.</p>
          <p className="orbit-meta">Предварительная цена. Без автосписаний.</p>
        </section>
        <section>
          <h3 className="orbit-subhead">Без подписки</h3>
          <div className="my-price"><strong className="orbit-number">0 ₽</strong></div>
          <p>Каталог, заявки, календарь и хранение дипломов в портфолио остаются бесплатными.</p>
        </section>
        <footer>
          <p className="orbit-meta" data-active={isPlus}>
            {isPlus ? <><Check size={18} /> Тестовый доступ включён</> : 'Оплата пока недоступна.'}
          </p>
          <Dialog.Close className="orbit-action">Вернуться в приложение</Dialog.Close>
        </footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
