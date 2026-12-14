// An unsupported or disabled GPU needs one real attempt, not a new
// context and a 3D download on every page. This is intentionally in memory:
// a reload can recover, and a lost live context is not a permanent denial.
let unavailable = false

export function stillsOnly() {
  return unavailable || typeof WebGL2RenderingContext === 'undefined' ||
    typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined'
}

export function sceneContext(canvas: HTMLCanvasElement, options: WebGLContextAttributes) {
  try {
    const context = canvas.getContext('webgl2', options)
    if (context) return context
  } catch { /* Graphics may also be disabled by the browser. */ }
  unavailable = true
  throw new Error('Графика недоступна')
}
