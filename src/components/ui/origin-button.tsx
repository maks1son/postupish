"use client";

import { motion, useReducedMotion } from 'motion/react'
import * as React from 'react'
import { cn } from '@/lib/utils'

export type OriginButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }

// The fill expands from the entry point and covers even the furthest corner.
function getCoverDiameter(width: number, height: number, x: number, y: number) {
  return Math.ceil(2 * Math.max(Math.hypot(x, y), Math.hypot(width - x, y), Math.hypot(x, height - y), Math.hypot(width - x, height - y)))
}

const OriginButton = React.forwardRef<HTMLButtonElement, OriginButtonProps>(
  ({ children, className, loading = false, disabled = false, type = 'button', onPointerEnter, onPointerLeave, onPointerDown, onPointerUp, onPointerCancel, onFocus, onBlur, onKeyDown, onKeyUp, ...props }, ref) => {
    const buttonRef = React.useRef<HTMLButtonElement | null>(null)
    const [hovered, setHovered] = React.useState(false)
    const [focused, setFocused] = React.useState(false)
    const [pressed, setPressed] = React.useState(false)
    const [origin, setOrigin] = React.useState({ x: 0, y: 0 })
    const [diameter, setDiameter] = React.useState(0)
    const reducedMotion = useReducedMotion()
    const isDisabled = disabled || loading
    const showFill = !isDisabled && (hovered || focused || pressed)
    const updateOrigin = (x: number, y: number) => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      setOrigin({ x, y })
      setDiameter(getCoverDiameter(rect.width, rect.height, x, y))
    }
    const fromPointer = (event: React.PointerEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      updateOrigin(event.clientX - rect.left, event.clientY - rect.top)
    }
    const fromCenter = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (rect) updateOrigin(rect.width / 2, rect.height / 2)
    }
    React.useLayoutEffect(() => {
      const node = buttonRef.current
      if (!node || !showFill) return
      const measure = () => {
        const rect = node.getBoundingClientRect()
        setDiameter(getCoverDiameter(rect.width, rect.height, origin.x, origin.y))
      }
      const observer = new ResizeObserver(measure)
      observer.observe(node)
      return () => observer.disconnect()
    }, [showFill, origin])
    return <button {...props} ref={node => {
      buttonRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    }} type={type} disabled={isDisabled} aria-busy={loading || undefined}
      className={cn('origin-button', className)} data-filled={showFill} data-pressed={pressed}
      onPointerEnter={event => { onPointerEnter?.(event); if (event.defaultPrevented || isDisabled) return; fromPointer(event); setHovered(true) }}
      onPointerLeave={event => { onPointerLeave?.(event); setHovered(false); setPressed(false) }}
      onPointerDown={event => { onPointerDown?.(event); if (event.defaultPrevented || isDisabled || event.button !== 0) return; fromPointer(event); setPressed(true) }}
      onPointerUp={event => { onPointerUp?.(event); setPressed(false) }}
      onPointerCancel={event => { onPointerCancel?.(event); setPressed(false); setHovered(false) }}
      onFocus={event => { onFocus?.(event); if (!event.defaultPrevented && event.currentTarget.matches(':focus-visible')) { fromCenter(); setFocused(true) } }}
      onBlur={event => { onBlur?.(event); setFocused(false); setPressed(false); setHovered(false) }}
      onKeyDown={event => { onKeyDown?.(event); if (!event.defaultPrevented && !event.repeat && (event.key === ' ' || event.key === 'Enter')) { fromCenter(); setPressed(true) } }}
      onKeyUp={event => { onKeyUp?.(event); if (event.key === ' ' || event.key === 'Enter') setPressed(false) }}>
      <motion.span aria-hidden className="origin-button-fill" initial={false} animate={{ scale: showFill && diameter > 0 ? 1 : 0 }} style={{ width: diameter, height: diameter, left: origin.x, top: origin.y }} transition={{ duration: reducedMotion ? 0 : .5, ease: [.16, 1, .3, 1] }} />
      <span className="origin-button-label">{children}</span>
    </button>
  }
)
OriginButton.displayName = 'OriginButton'
export { OriginButton }
