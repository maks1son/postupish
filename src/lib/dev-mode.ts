/**
 * Detect whether the app is running in a local development environment.
 * On public production builds (e.g. GitVerse Pages), this returns false.
 */
export function isLocalDevEnvironment(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  return Boolean(
    import.meta.env.DEV ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  )
}

const DEV_PREMIUM_KEY = 'postupish_dev_premium'

export function readDevPremium(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(DEV_PREMIUM_KEY) === 'true'
  } catch {
    return false
  }
}

export function writeDevPremium(active: boolean): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(DEV_PREMIUM_KEY, String(active))
  } catch {
    /* storage unavailable */
  }
}
