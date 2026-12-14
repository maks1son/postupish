import { useEffect, useState, type ComponentType, type ReactNode } from 'react'

/**
 * Route chunks stay out of the landing and the critical path. A loaded page
 * replaces the status sheet immediately, without a minimum splash duration.
 * The existing screen boundaries handle failures and keep the rail usable.
 */
export function screen<Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>, pending: ReactNode,
) {
  type Result = { Page: ComponentType<Props> } | { error: unknown }
  let ready: Result | undefined
  return function Screen(props: Props) {
    const [result, setResult] = useState<Result | undefined>(ready)
    useEffect(() => {
      if (result) return
      let active = true
      void load().then(module => {
        ready = { Page: module.default }
        if (active) setResult(ready)
      }, error => { if (active) setResult({ error }) })
      return () => { active = false }
    }, [result])
    if (!result) return pending
    if ('error' in result) throw result.error
    return <result.Page {...props} />
  }
}
