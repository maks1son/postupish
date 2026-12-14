import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { artFor } from './art'

type World = { group: THREE.Group; update?(timeSec: number, progress: number): void; dispose?(): void }
const files = import.meta.glob<{ createWorld(subject: string): World }>('./worlds/*.ts')
async function loadWorld(subject: string) {
  const [, , , , , , worldType] = artFor(subject)
  const load = files[`./worlds/${worldType}.ts`]
  if (!load) throw new Error('Сцена не найдена')
  return (await load()).createWorld(subject)
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))
function disposeTree(node: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  node.traverse(child => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry) geometries.add(mesh.geometry)
    if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => materials.add(m))
  })
  geometries.forEach(g => g.dispose())
  materials.forEach(m => m.dispose())
}

/**
 * A subject change remounts the hero, not the whole studio. Reusing the same
 * canvas and prefiltered reflection map keeps the second and later swaps cheap.
 * Hold at most one detached context, and only across a short remount gap.
 */
type Studio = { renderer: THREE.WebGLRenderer; env: THREE.WebGLRenderTarget }
let idleStudio: Studio | undefined
let releaseTimer: number | undefined
function disposeStudio({ env, renderer }: Studio) {
  env.dispose()
  renderer.dispose()
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
}
function flushIdleStudio() {
  window.clearTimeout(releaseTimer)
  if (idleStudio) disposeStudio(idleStudio)
  idleStudio = undefined
}
function releaseStudio(studio: Studio) {
  flushIdleStudio()
  studio.renderer.domElement.remove()
  studio.renderer.renderLists.dispose()
  if (document.hidden || studio.renderer.getContext().isContextLost()) {
    disposeStudio(studio)
    return
  }
  idleStudio = studio
  releaseTimer = window.setTimeout(flushIdleStudio, 1800)
}
function getStudio(): Studio {
  if (idleStudio && !idleStudio.renderer.getContext().isContextLost()) {
    const studio = idleStudio
    idleStudio = undefined
    window.clearTimeout(releaseTimer)
    return studio
  }
  flushIdleStudio()
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.domElement.className = 'season-world-canvas'
  const room = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  try {
    return { renderer, env: pmrem.fromScene(room, .045) }
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  } finally { room.dispose(); pmrem.dispose() }
}

export function mountWorld(
  host: HTMLElement, subject: string, isPaused: () => boolean, onPaint: () => void, onFail: () => void,
) {
  let world: World | undefined
  let studio: Studio | undefined
  let frame = 0, last = 0, time = .9, progress = 0, paintReported = false, force = true
  let stopped = false, visible = false
  let pointerX = 0, pointerY = 0, leanX = 0, leanY = 0
  let targetScroll = 0, pendingScroll = true
  let touchId = -1, touchStart = 0, touchDistance = 1
  const hero = host.closest<HTMLElement>('.season-hero') ?? host
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover: hover) and (pointer: fine)')
  const scene = new THREE.Scene()
  const origin = new THREE.Group()
  scene.add(origin)
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 50)
  function light(color: number, power: number, x: number, y: number, z: number) {
    const l = new THREE.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(0xfff2e7, 2.45, -3, 5, 6)
  light(0xecf6ff, 1.65, 5, 2, 1)
  light(0xffffff, 2.8, 1, 3, -5)
  scene.add(new THREE.HemisphereLight(0xfff9f0, 0x7d8ba6, 1.15))

  function aim(event: PointerEvent) {
    if (!visible || motion.matches || isPaused()) return
    if (touchId !== -1) {
      if (event.pointerId === touchId) pointerX = THREE.MathUtils.clamp((event.clientX - touchStart) / touchDistance, -1.7, 1.7)
      return
    }
    if (event.pointerType === 'touch' || !hover.matches) return
    const box = hero.getBoundingClientRect()
    pointerX = clamp((event.clientX - box.left) / Math.max(1, box.width)) * 2 - 1
    pointerY = clamp((event.clientY - box.top) / Math.max(1, box.height)) * 2 - 1
  }
  function touch(event: PointerEvent) {
    if (event.pointerType !== 'touch' || !event.isPrimary || isPaused() || motion.matches) return
    touchId = event.pointerId
    touchStart = event.clientX
    touchDistance = Math.max(host.clientWidth * .28, 1)
    // Touch implicitly captures the pointer. The browser remains in charge of
    // vertical scroll and zoom; pointercancel returns the piece to its cradle.
  }
  function neutral() { touchId = -1; pointerX = 0; pointerY = 0 }
  function scroll() { pendingScroll = true }
  function readScroll() {
    pendingScroll = false
    const bounds = hero.getBoundingClientRect()
    // Begin with the first small scroll, before the subject leaves the shot.
    const lastVisible = Math.min(bounds.height, host.clientHeight)
    const headroom = Math.min(130, Math.max(0, bounds.top + window.scrollY))
    targetScroll = clamp((headroom - bounds.top) / Math.max(1, lastVisible * .73 + headroom))
  }
  function resize() {
    if (!studio || stopped) return
    const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1)
    camera.aspect = width / height
    camera.position.set(0, .18, Math.max(7.7, 7.7 / camera.aspect))
    camera.lookAt(0, .06, 0)
    camera.updateProjectionMatrix()
    // Keep fine engravings crisp on high-DPI phones without allocating a
    // native 3x buffer. Also bound work on unusually wide external displays.
    const ratio = Math.min(window.devicePixelRatio || 1, width < 600 ? 1.5 : 1.65, Math.sqrt(1100000 / (width * height)))
    const renderer = studio.renderer
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    pendingScroll = true
    force = true
    schedule()
  }
  function schedule() {
    if (!stopped && !document.hidden && visible && studio && world && !frame) frame = requestAnimationFrame(draw)
  }
  function visibility() {
    last = 0
    pendingScroll = true
    if (!document.hidden && visible) schedule()
    else if (frame) { cancelAnimationFrame(frame); frame = 0 }
  }
  function draw(clock: number) {
    frame = 0
    if (!visible || document.hidden || stopped || !studio || !world) return
    const paused = isPaused() || motion.matches || hero.hasAttribute('data-paused')
    if (paused && paintReported && !force) return
    if (pendingScroll) readScroll()
    const delta = last ? Math.min((clock - last) / 1000, .075) : 0
    last = clock
    if (!paused) {
      time += delta
      const ease = 1 - Math.exp(-9 * delta)
      // Scroll progression is reversible and does not displace any controls.
      progress = THREE.MathUtils.lerp(progress, targetScroll, delta ? 1 - Math.exp(-17 * delta) : 1)
      leanX = THREE.MathUtils.lerp(leanX, pointerX, ease)
      leanY = THREE.MathUtils.lerp(leanY, pointerY, ease)
    }
    const turn = progress * progress * (3 - 2 * progress)
    const crest = Math.sin(progress * Math.PI)
    origin.rotation.y = Math.sin((time - .9) * .37) * .095 + turn * .65 + leanX * .16
    origin.rotation.x = turn * -.13 + leanY * .12
    origin.rotation.z = .045 * crest
    origin.position.y = -.13 * crest - .2 * turn
    origin.scale.setScalar(1 + .025 * crest - .15 * turn)
    world.update?.(time, turn)
    studio.renderer.render(scene, camera)
    if (!paintReported) {
      paintReported = true
      onPaint()
    }
    force = false
    if (!paused) schedule()
  }

  const sizeObserver = new ResizeObserver(resize)
  const viewport = new IntersectionObserver(records => {
    visible = records.at(-1)?.isIntersecting ?? false
    visibility()
  })
  // Pause is a real stop, not an idle animation-frame poll. Wait for the next
  // explicit change to the control before requesting another frame.
  const pauseObserver = new MutationObserver(visibility)
  function failed(event: Event) { event.preventDefault(); stop(); onFail() }
  function stop() {
    if (stopped) return
    stopped = true
    if (frame) cancelAnimationFrame(frame)
    sizeObserver.disconnect()
    viewport.disconnect()
    pauseObserver.disconnect()
    motion.removeEventListener('change', visibility)
    document.removeEventListener('visibilitychange', visibility)
    hero.removeEventListener('pointermove', aim)
    hero.removeEventListener('pointerleave', neutral)
    host.removeEventListener('pointerdown', touch)
    host.removeEventListener('pointerup', neutral)
    host.removeEventListener('pointercancel', neutral)
    window.removeEventListener('scroll', scroll)
    if (world) { world.dispose?.(); disposeTree(world.group) }
    if (studio) {
      studio.renderer.domElement.removeEventListener('webglcontextlost', failed)
      releaseStudio(studio)
    }
  }

  void loadWorld(subject).then(loaded => {
    if (stopped) { loaded.dispose?.(); disposeTree(loaded.group); return }
    world = loaded
    studio = getStudio()
    studio.renderer.domElement.addEventListener('webglcontextlost', failed, { once: true })
    scene.environment = studio.env.texture
    scene.environmentIntensity = .85
    origin.add(world.group)
    host.append(studio.renderer.domElement)
    sizeObserver.observe(host)
    viewport.observe(host)
    pauseObserver.observe(hero, { attributes: true, attributeFilter: ['data-paused'] })
    motion.addEventListener('change', visibility)
    document.addEventListener('visibilitychange', visibility)
    hero.addEventListener('pointermove', aim, { passive: true })
    hero.addEventListener('pointerleave', neutral)
    host.addEventListener('pointerdown', touch, { passive: true })
    host.addEventListener('pointerup', neutral)
    host.addEventListener('pointercancel', neutral)
    window.addEventListener('scroll', scroll, { passive: true })
    resize()
  }).catch(() => { if (!stopped) { stop(); onFail() } })
  return stop
}

/** Used by the local gallery build to render from the same world data as the app. */
export async function renderWorldPoster(subject: string) {
  const world = await loadWorld(subject)
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  const scene = new THREE.Scene()
  const room = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(room, .045)
  try {
    renderer.setSize(640, 548, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    scene.environment = env.texture
    scene.environmentIntensity = .85
    scene.add(new THREE.HemisphereLight(0xfff9f0, 0x7d8ba6, 1.15))
    for (const [color, power, x, y, z] of [[0xfff2e7, 2.45, -3, 5, 6], [0xecf6ff, 1.65, 5, 2, 1], [0xffffff, 2.8, 1, 3, -5]]) {
      const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l)
    }
    const camera = new THREE.PerspectiveCamera(36, 640 / 548, .1, 50)
    camera.position.set(0, .18, 7.7)
    camera.lookAt(0, .06, 0)
    world.update?.(.9, .06)
    scene.add(world.group)
    renderer.render(scene, camera)
    return renderer.domElement.toDataURL('image/webp', .88)
  } finally { world.dispose?.(); disposeTree(world.group); env.dispose(); room.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss() }
}
