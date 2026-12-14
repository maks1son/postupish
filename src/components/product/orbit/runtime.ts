import * as THREE from 'three'
import { setupStudio } from './studio'
import { sceneContext } from './graphics'
import type { Kind, LiveMount, LiveProps, Piece, Signals } from './types'

let pool: { renderer:THREE.WebGLRenderer; scene:THREE.Scene; release:() => void; reclaim?:() => void } | undefined

function lease() {
  if (pool && !pool.renderer.domElement.isConnected && !pool.renderer.getContext().isContextLost()) {
    pool.reclaim?.()
    return pool
  }
  const canvas = document.createElement('canvas')
  const options = { alpha:true, antialias:true, powerPreference:'low-power', preserveDrawingBuffer:false } as const
  const context = sceneContext(canvas, options)
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options })
  renderer.setClearColor(0,0)
  renderer.domElement.className = 'orbit-object-canvas'
  renderer.domElement.setAttribute('aria-hidden', 'true')
  const scene = new THREE.Scene()
  const release = setupStudio(scene, renderer)
  pool = { renderer, scene, release }
  return pool
}
function retire(place:NonNullable<typeof pool>) {
  const close = () => {
    place.reclaim?.()
    place.release()
    place.renderer.dispose()
    if (!place.renderer.getContext().isContextLost()) place.renderer.forceContextLoss()
    if (place===pool) pool=undefined
  }
  if (place!==pool || document.hidden || place.renderer.getContext().isContextLost()) { close(); return }
  // Reuse the studio on a quick page change, but never retain a detached GPU in a hidden tab.
  const timeout = window.setTimeout(close, 2400)
  window.addEventListener('pagehide', close)
  document.addEventListener('visibilitychange', close)
  place.reclaim = () => {
    window.clearTimeout(timeout)
    window.removeEventListener('pagehide', close)
    document.removeEventListener('visibilitychange', close)
    place.reclaim = undefined
  }
}

function releasePiece(piece: Piece) {
  piece.dispose?.()
  const geometry = new Set<THREE.BufferGeometry>()
  const material = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  piece.group.traverse(obj => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) geometry.add(mesh.geometry)
    if (mesh.material) for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.add(mat)
    if ((obj as THREE.InstancedMesh).isInstancedMesh) (obj as THREE.InstancedMesh).dispose()
  })
  for(const mat of material) {
    for(const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture)
    mat.dispose()
  }
  geometry.forEach(g=>g.dispose())
  textures.forEach(t=>t.dispose())
}

/** Changes that have a different still pose, not just an animated cue. */
function faceChanged(last: LiveProps, next: LiveProps) {
  const count = last.count !== next.count
  const value = last.value !== next.value
  const mark = !!last.completed !== !!next.completed
  switch (next.kind) {
    case 'applications': return mark
    case 'calendar':
    case 'welcome': return value
    case 'portfolio': return !!last.count !== !!next.count || mark
    case 'documents': return count || value
    case 'opportunities': return !!last.count !== !!next.count
    default: return count || value || mark
  }
}

async function loadPiece(kind: Kind) {
  if (kind==='opportunities' || kind==='applications' || kind==='calendar') {
    const { makeDesk } = await import('./work')
    return () => makeDesk(kind)
  }
  const { makePersonal } = await import('./personal')
  return () => makePersonal(kind)
}

export async function showObject(
  node: HTMLElement, props: LiveProps, signal: AbortSignal, onFrame: () => void, onError: () => void,
): Promise<LiveMount | undefined> {
  const make = await loadPiece(props.kind)
  // A fast exit during download must not build a sculpture no one will see.
  if (signal.aborted) return
  const place = lease()
  let piece: Piece
  try { piece = make() }
  catch (error) { retire(place); throw error }
  const { renderer, scene } = place
  const camera = new THREE.OrthographicCamera(-2.5, 2.5, 1.55, -1.55, .1, 23)
  camera.position.set(0, 0, 9)
  const canvas = renderer.domElement
  const s: Signals = {
    value:props.value ?? 0, count:props.count ?? 0,
    phase:1, completed:!!props.completed, direction:0, reduced:false, compact:false,
  }
  let alive = true, suspended = false, manualPause = false, inView = true, measured = false, shown = false, pendingStill = false
  let previous = 0, time = piece.openingTime ?? 0, frame = 0, last = props
  let oldWidth = 0, oldHeight = 0
  let timer = 0
  const budgetDevice = (navigator.hardwareConcurrency || 8) <= 4
  function stop() {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = previous = 0
  }
  function schedule() {
    if (alive && (!suspended || pendingStill) && !document.hidden && inView && measured && !frame && !timer) frame=requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    if (!alive || (suspended && !pendingStill) || document.hidden || !inView || !measured) return
    const dt = !suspended && previous ? Math.min((now-previous)/1000, .085) : 0
    const interval = s.phase<1 ? 0 : (budgetDevice ? 48 : 31)
    if (previous && now-previous < interval) { schedule(); return }
    previous=now
    time+=dt
    s.phase=Math.min(1, s.phase + dt/.64)
    try {
      piece.update(time,dt,s)
      renderer.render(scene,camera)
    } catch {
      dispose()
      onError()
      return
    }
    if (!shown) { shown=true; onFrame() }
    pendingStill=false
    if (suspended) { stop(); return }
    // Idle has a lower cadence than an action, without accumulating motion while hidden.
    if (s.phase<1) schedule()
    else timer=window.setTimeout(()=>{timer=0; schedule()}, budgetDevice ? 30 : 14)
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = node
    if (!w || !h) { measured=false; stop(); return }
    if (measured && w===oldWidth && h===oldHeight) return
    oldWidth=w; oldHeight=h
    s.compact = w/h < 1.36
    const halfY=Math.max(1.55, (s.compact ? 1.69 : 2.5)*h/w)
    camera.left = -halfY*w/h
    camera.right = -camera.left
    camera.top = halfY
    camera.bottom = -halfY
    camera.updateProjectionMatrix()
    // A little supersampling keeps the engraved rims and paper edges
    // stable on 1× displays. Don't increase the budget for slower devices.
    const density = Math.max(window.devicePixelRatio || 1, budgetDevice ? 1 : 1.5)
    const dpr = Math.min(density, budgetDevice ? 1.6 : 2, Math.sqrt(560000/(w*h)))
    renderer.setPixelRatio(dpr)
    renderer.setSize(w,h,false)
    measured=true
    // Resizing clears the canvas, including while it is off-screen.
    if (suspended && shown) pendingStill=true
    schedule()
  }
  const onVisibility = () => { if(document.hidden) stop(); else schedule() }
  const onLoss = () => { dispose(); onError() }
  let visibility: IntersectionObserver | undefined
  let topMargin = -1
  function observeViewport() {
    // A small sculpture can be completely behind the mobile header although
    // its rectangle still intersects the viewport. Account for the header on
    // rotation and when switching between compact and wide navigation.
    const next = parseFloat(getComputedStyle(node).getPropertyValue('--orb-head')) || 0
    if (next === topMargin) return
    topMargin = next
    visibility?.disconnect()
    visibility = new IntersectionObserver(entries => {
      inView = (entries.at(-1)?.intersectionRatio ?? 0) >= .01
      if (inView) schedule()
      else stop()
    }, { rootMargin: '-' + topMargin + 'px 0px 0px', threshold: .01 })
    visibility.observe(node)
  }
  const bounds = new ResizeObserver(resize)
  function dispose() {
    if(!alive) return
    alive=false
    stop()
    bounds.disconnect()
    visibility?.disconnect()
    window.removeEventListener('resize', observeViewport)
    signal.removeEventListener('abort',dispose)
    document.removeEventListener('visibilitychange',onVisibility)
    canvas.removeEventListener('webglcontextlost',onLoss)
    scene.remove(piece.group)
    canvas.remove()
    renderer.renderLists.dispose()
    releasePiece(piece)
    retire(place)
  }
  scene.add(piece.group)
  node.appendChild(canvas)
  signal.addEventListener('abort', dispose, {once:true})
  document.addEventListener('visibilitychange',onVisibility)
  canvas.addEventListener('webglcontextlost',onLoss)
  window.addEventListener('resize', observeViewport, { passive: true })
  observeViewport()
  bounds.observe(node)
  resize()
  return {
    update(next) {
      if(!alive) return
      if(last.revision===next.revision && last.count===next.count && last.value===next.value && last.completed===next.completed) return
      const value=next.value ?? 0
      s.direction=Math.sign(value-s.value)
      s.value=value
      s.count=next.count ?? 0
      s.completed=!!next.completed
      // A paused frame must not drift or replay edits on Play. If a change
      // actually alters the object (new month, diploma, page, check mark…),
      // print that single pose at the frozen time. A transient editor hold
      // instead saves its response until the editor closes.
      const newFace = faceChanged(last, next)
      const justFiltering = props.kind==='applications' && last.revision===next.revision
      if (manualPause || (suspended && newFace && justFiltering)) {
        if (newFace) { s.phase=1; pendingStill=true }
      } else s.phase=0
      last=next
      stop()
      schedule()
    },
    suspend(value, manual=value) {
      if (suspended===value && manualPause===manual) return
      suspended=value
      manualPause=manual
      // Freeze the exact last frame, even halfway through a page turn.
      if (suspended && !pendingStill) stop()
      else schedule()
    },
    dispose,
  }
}
