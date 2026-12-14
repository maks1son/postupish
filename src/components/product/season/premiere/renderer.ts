import * as THREE from 'three'
import { setupStudio } from '../../orbit/studio'
import { tableLens } from './tabletop'
import { premiereChunk } from './cast'
import { apertureSize, coverSize, actPositions, observeAperture, type Aperture } from './aperture'
import { observeReading } from '../../orbit/reading'
import { sceneContext } from '../../orbit/graphics'

type World = { group: THREE.Group; update?(timeSec: number, progress: number): void; dispose?(): void }
const files = import.meta.glob<{ createWorld(subject: string): World }>('./worlds/*.ts')
const bound = (x: number) => Math.min(1, Math.max(0, x))
async function load(subject: string) {
  const part = premiereChunk(subject)
  const promise = files['./worlds/' + part + '.ts']
  if (!promise) throw new Error('В этой сцене пока нет 3D')
  return (await promise()).createWorld
}

type Studio = {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  release: () => void
}
function studio(still = false): Studio {
  const canvas = document.createElement('canvas')
  const options = { alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: still } as const
  const context = sceneContext(canvas, options)
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options })
  // The desk and the 27 worlds are lit through the very same studio windows.
  // This also avoids fetching an extra environment on the first subject.
  const scene = new THREE.Scene()
  const release = setupStudio(scene, renderer)
  return { renderer, scene, release }
}

// A cut releases the old objects immediately, not the GL context and lights.
// A real exit tears down the single detached studio after the remount gap.
let idle: Studio | undefined, releaseTimer: number | undefined
function destroy(place: Studio) {
  const { renderer } = place
  place.release()
  renderer.dispose()
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
}
function takeIdle() {
  const place = idle
  idle = undefined
  window.clearTimeout(releaseTimer)
  window.removeEventListener('pagehide', flush)
  document.removeEventListener('visibilitychange', flush)
  return place
}
function flush() {
  const place = takeIdle()
  if (place) destroy(place)
}
function acquire() {
  const place = takeIdle()
  if (place && !place.renderer.getContext().isContextLost()) return place
  if (place) destroy(place)
  return studio()
}
function detach(place: Studio) {
  flush()
  place.renderer.domElement.remove()
  place.renderer.renderLists.dispose()
  if (document.hidden || place.renderer.getContext().isContextLost()) { destroy(place); return }
  idle = place
  releaseTimer = window.setTimeout(flush, 1800)
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', flush)
}

function release(world: World, renderer?: THREE.WebGLRenderer) {
  // Three flags a shader for deletion on its first draw. A rapid turn, or
  // a hidden later act, can retire a fully linked program without any draw.
  // Flag both while still attached; deletion is idempotent and needs no
  // synchronous status query. Material disposal then releases the programs.
  if (renderer) {
    const gl = renderer.getContext()
    if (!gl.isContextLost()) for (const program of renderer.info.programs ?? []) {
      gl.deleteShader(program.vertexShader)
      gl.deleteShader(program.fragmentShader)
    }
  }
  world.group.parent?.removeFromParent()
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  world.group.traverse(node => {
    const mesh = node as THREE.Mesh
    if (mesh.geometry) geometries.add(mesh.geometry)
    if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => materials.add(m))
  })
  world.dispose?.()
  geometries.forEach(g => g.dispose())
  materials.forEach(m => m.dispose())
}
// A scene often has both instanced and regular passes of the same finish.
// Check the actual linked programs, not just the material's last variant.
// Poll once per visible frame on the same cancellable clock as the picture;
// a closed or hidden book never leaves a compilation timer behind.
function warming(place: Studio, camera: THREE.Camera) {
  const { renderer, scene } = place
  const gl = renderer.getContext()
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  if (!parallel) return
  renderer.compile(scene, camera)
  const pending = renderer.info.programs?.map(item => item.program as WebGLProgram).filter(Boolean)
  if (!pending?.length) return
  gl.flush()
  return () => {
    if (gl.isContextLost()) throw new Error('Графика недоступна')
    while (pending.length) {
      if (!gl.getProgramParameter(pending[pending.length - 1], parallel.COMPLETION_STATUS_KHR)) return true
      pending.pop()
    }
    return false
  }
}

function setup(subject: string, place: Studio, group: THREE.Group) {
  const shot = new THREE.Group()
  shot.add(group)
  place.scene.add(shot)
  const camera = new THREE.PerspectiveCamera(42, 1, .05, 105)
  return { scene: place.scene, shot, camera, compose: tableLens(subject, group) }
}
function frame(
  lens: ReturnType<typeof setup>, world: World, time: number,
  progress: number, width: number, height: number, steer: number,
) {
  const p = bound(progress)
  lens.compose(lens.camera, p, width, height, steer)
  world.update?.(time, p)
}
export function mountPremiere(
  host: HTMLElement, subject: string, readProgress: () => number,
  isPaused: () => boolean, onPaint: () => void, onFail: () => void,
) {
  const stage = host.closest('.season-premiere-stage') ?? host
  const wrap = stage.closest('.season-premiere') ?? stage
  let world: World | undefined, place: Studio | undefined, lens: ReturnType<typeof setup> | undefined
  let stopped = false, started = false, inView = false, painted = false, dirty = true
  let reading = false
  let linking: ReturnType<typeof warming>
  let pointer = 0, steer = 0, elapsed = 0, last = 0, raf = 0, progress = 0
  // The live first shot needs fewer GPU passes than a scrubbed gesture. Keep
  // sampling the playhead at the display cadence so the first wheel/touch
  // update is never held behind a timer; inactive and paused shots stop fully.
  let interactiveUntil = 0
  const restInterval = (navigator.hardwareConcurrency || 8) <= 4 ? 47 : 31
  let width = 0, height = 0, ratio = 0, left = 0, span = 1
  const size = new THREE.Vector2()
  const visible = () => !stopped && inView && !document.hidden && width > 0 && height > 0
  const paused = () => reading || isPaused() || wrap.hasAttribute('data-paused')
  const onPointer = (ev: Event) => {
    const e = ev as PointerEvent
    if (e.pointerType === 'touch' || paused()) return
    pointer = bound((e.clientX - left) / span) * 2 - 1
  }
  function neutral() { pointer = 0 }
  function fail(event?: Event) {
    event?.preventDefault()
    if (stopped) return
    stop()
    onFail()
  }
  function stop() {
    if (stopped) return
    stopped = true
    if (raf) cancelAnimationFrame(raf)
    resize.disconnect(); releaseViewport(); pause.disconnect()
    releaseReading()
    window.removeEventListener('resize', dimensions)
    document.removeEventListener('visibilitychange', sync)
    stage.removeEventListener('pointermove', onPointer)
    stage.removeEventListener('pointerleave', neutral)
    if (world) release(world, place?.renderer)
    if (place) {
      place.renderer.domElement.removeEventListener('webglcontextlost', fail)
      detach(place)
    }
  }
  function draw(timestamp: number) {
    raf = 0
    if (!visible() || !place || !lens || !world) return
    const frozen = paused()
    if (frozen && (!dirty || !painted)) return
    const nextProgress = bound(readProgress())
    if (dirty || Math.abs(nextProgress - progress) > .0001 || Math.abs(pointer - steer) > .002) {
      interactiveUntil = timestamp + 200
    }
    if (!frozen && painted && timestamp > interactiveUntil && last && timestamp - last < restInterval) {
      raf = requestAnimationFrame(draw)
      return
    }
    const { renderer } = place
    try {
      if (linking?.()) {
        raf = requestAnimationFrame(draw)
        return
      }
      linking = undefined
      if (dirty) {
        renderer.getSize(size)
        if (width !== size.x || height !== size.y || ratio !== renderer.getPixelRatio()) {
          renderer.setDrawingBufferSize(width, height, ratio)
        }
        dirty = false
      }
      const dt = last ? Math.min((timestamp - last) / 1000, .065) : .016
      last = timestamp
      if (!frozen) {
        elapsed += dt
        steer = THREE.MathUtils.lerp(steer, pointer, 1 - Math.exp(-7 * dt))
      }
      if (!frozen || !painted) progress = nextProgress
      frame(lens, world, elapsed, progress, width, height, steer)
      if (!painted) host.append(renderer.domElement)
      renderer.render(lens.scene, lens.camera)
      if (!painted) { painted = true; onPaint() }
      if (!frozen) raf = requestAnimationFrame(draw)
    } catch { fail() }
  }
  async function start() {
    const create = await load(subject)
    if (!visible()) { started = false; return }
    // A rapid series of clicks should only build the world still on screen.
    place = acquire()
    const { renderer } = place
    renderer.domElement.className = 'season-premiere-canvas'
    renderer.domElement.addEventListener('webglcontextlost', fail, { once: true })
    world = create(subject)
    if (stopped) return
    lens = setup(subject, place, world.group)
    linking = warming(place, lens.camera)
    stage.addEventListener('pointermove', onPointer, { passive: true })
    stage.addEventListener('pointerleave', neutral)
    sync()
  }
  function sync() {
    last = 0
    // Do not poll RAF while paused. A real resize repaints one frozen frame.
    if (!visible() || (paused() && (!dirty || !painted))) {
      if (raf) { cancelAnimationFrame(raf); raf = 0 }
      return
    }
    if (!started) { started = true; void start().catch(() => fail()); return }
    if (lens && !raf) raf = requestAnimationFrame(draw)
  }
  function dimensions() {
    const box = stage.getBoundingClientRect()
    left = box.left
    span = Math.max(box.width, 1)
    const w = host.clientWidth, h = host.clientHeight
    const economical = (navigator.hardwareConcurrency || 8) <= 4
    const density = Math.max(window.devicePixelRatio || 1, economical ? 1 : 1.5)
    const dpr = Math.min(density, economical ? 1.5 : 2, Math.sqrt(1050000 / Math.max(w * h, 1)))
    if (w === width && h === height && dpr === ratio) return
    width = w; height = h; ratio = dpr
    dirty = true
    sync()
  }
  const resize = new ResizeObserver(dimensions)
  const releaseViewport = observeAperture(host, visible => { inView = visible; sync() })
  const pause = new MutationObserver(sync)
  pause.observe(wrap, { attributes: true, attributeFilter: ['data-paused'] })
  const releaseReading = observeReading(held => { reading = held; sync() })
  resize.observe(host)
  window.addEventListener('resize', dimensions, { passive: true })
  document.addEventListener('visibilitychange', sync)
  dimensions()
  return stop
}

/** Local art build only. A gallery picture uses the most legible beat. An
 * opening, by contrast, must be the actual lens and first tick of the film. */
export async function renderPremierePoster(subject: string, progress = .57, opening?: Aperture) {
  const create = await load(subject)
  const place = studio(true)
  let take: World | undefined
  try {
    take = create(subject)
    const lens = setup(subject, place, take.group)
    const { renderer } = place
    const [width, height] = opening ? apertureSize : coverSize
    renderer.setSize(width, height, false)
    frame(lens, take, .016, opening ? actPositions[opening] : progress, width, height, 0)
    renderer.render(lens.scene, lens.camera)
    return renderer.domElement.toDataURL('image/webp', opening ? .894 : .915)
  } finally { if (take) release(take); destroy(place) }
}
