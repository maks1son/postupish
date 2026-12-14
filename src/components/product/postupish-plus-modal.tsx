import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { LiveObject } from './orbit/live-object'
import { useIllustrationPause } from './orbit/motion-preference'

interface PostupishPlusModalProps {
  open: boolean
  onClose: () => void
  isPlus?: boolean
}

export function PostupishPlusModal({ open, onClose, isPlus = false }: PostupishPlusModalProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [progress, setProgress] = useState(0)
  const [paused] = useIllustrationPause()
  return <Dialog.Root open={open} onOpenChange={visible => { if (!visible) onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="orbit-plan-shade" />
      <Dialog.Content className="orbit-root orbit-plan plus-show" data-still={paused || undefined}
        onOpenAutoFocus={event => {
          event.preventDefault()
          setProgress(0)
          titleRef.current?.focus({ preventScroll: true })
        }}>
        <Dialog.Close className="orbit-icon plus-close" aria-label="Закрыть окно Поступишь+"><X size={21} /></Dialog.Close>
        <div className="plus-scroll" onScroll={e=>{
          const el=e.currentTarget
          setProgress(Math.max(0, Math.min(1,el.scrollTop / Math.max(1, el.scrollHeight-el.clientHeight))))
        }}>
          <div className="plus-art">
            <Dialog.Title ref={titleRef} tabIndex={-1}>Поступишь<span>+</span></Dialog.Title>
            <LiveObject kind="plus" value={progress}/>
          </div>
          <div className="plus-pitch">
            <Dialog.Description>Что даст твой<br/>диплом?</Dialog.Description>
            <p>Посмотри, какие вузы учитывают твою олимпиаду и на каких условиях.</p>
            <div className="plus-cost">497 ₽ <span>за 30 дней</span></div>
            <small>{isPlus ? 'Тестовый доступ включён' : 'Предварительная цена · Без автосписаний'}</small>
            <button type="button" className="orbit-action" onClick={e=>e.currentTarget.closest('.plus-scroll')?.scrollTo({top:2000})}>Что входит в Плюс ↓</button>
          </div>
          <div className="plus-info">
            <h3>Разбор по правилам приёма 2026 года</h3>
            <p>Где возможны поступление без экзаменов, 100 баллов за предмет или баллы за индивидуальные достижения.</p>
            <h3>Бесплатно</h3>
            <p>Каталог, заявки, календарь и хранение дипломов в портфолио.</p>
            <small>{isPlus ? 'Тестовый доступ включён' : 'Оплата пока недоступна.'}</small>
            <Dialog.Close className="orbit-action">Вернуться в приложение</Dialog.Close>
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
