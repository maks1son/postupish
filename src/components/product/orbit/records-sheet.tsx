import { useRef, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'

interface RecordsSheetProps {
  title: string
  eyebrow?: string
  className?: string
  busy?: boolean
  dismissOutside?: boolean
  onClose: () => void
  returnTo: HTMLElement | null
  children: ReactNode
}

/** One quiet, keyboard-trapped sheet for editing, checking and confirming. */
export function RecordsSheet({
  title, eyebrow, className = '', busy, dismissOutside = true, onClose, returnTo, children,
}: RecordsSheetProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="records-shade" />
        <Dialog.Content className={'orbit-root records-sheet ' + className}
          aria-describedby={undefined}
          onOpenAutoFocus={event => {
            event.preventDefault()
            heading.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={event => {
            event.preventDefault()
            // Restore within a parent editor after "Continue". Never focus
            // the list beneath another open sheet (preview → editor).
            const target = returnTo?.isConnected ? returnTo : document.querySelector<HTMLElement>('.records-heading .records-primary')
            const remaining = document.querySelector('[role="dialog"]:not([aria-hidden="true"])')
            if (remaining && !remaining.contains(target)) return
            target?.focus({ preventScroll: !!returnTo?.isConnected })
          }}
          onPointerDownOutside={event => { if (busy || !dismissOutside) event.preventDefault() }}>
          <header className="records-sheet-head">
            <div>
              {eyebrow && <p className="orbit-kicker">{eyebrow}</p>}
              <Dialog.Title className="orbit-heading" tabIndex={-1} ref={heading}>{title}</Dialog.Title>
            </div>
            <Dialog.Close className="orbit-icon" disabled={busy} aria-label="Закрыть">
              <X size={21} aria-hidden />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
