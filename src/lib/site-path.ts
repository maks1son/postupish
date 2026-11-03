/** Keep public assets and navigation inside the configured hosting directory. */
export function sitePath(path = '') {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
