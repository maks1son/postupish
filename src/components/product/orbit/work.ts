import * as THREE from 'three'
import type { DeskKind, Piece } from './types'
import { enamel, alloy, paper, shadow } from './studio'

type XYZ = [number, number, number]
type XY = [number, number]
type Dye = THREE.Material
const { sin, cos, PI } = Math
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

function node(parent: THREE.Group, x = 0, y = 0, z = 0) {
  const part = new THREE.Group()
  part.position.set(x, y, z)
  parent.add(part)
  return part
}
function put(parent: THREE.Group, geometry: THREE.BufferGeometry, dye: Dye, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, dye)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

// Fuse only the fixed pieces sharing a finish. Hinges stay independent.
function join(parent: THREE.Group) {
  const byFinish = new Map<Dye, THREE.Mesh[]>()
  for (const part of parent.children) {
    if (!(part instanceof THREE.Mesh) || Array.isArray(part.material)) continue
    const list = byFinish.get(part.material) ?? []
    list.push(part)
    byFinish.set(part.material, list)
  }
  byFinish.forEach((list, dye) => {
    if (list.length < 2) return
    const lengths = list.map(({ geometry: g }) => g.index?.count ?? g.getAttribute('position').count)
    const n = lengths.reduce((a, b) => a + b, 0)
    const p = new Float32Array(3 * n), normal = new Float32Array(3 * n), uv = new Float32Array(2 * n)
    let offset = 0
    for (const mesh of list) {
      mesh.updateMatrix()
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
      g.applyMatrix4(mesh.matrix)
      const points = g.getAttribute('position')
      p.set(points.array, offset * 3)
      normal.set(g.getAttribute('normal').array, offset * 3)
      if (g.hasAttribute('uv')) uv.set(g.getAttribute('uv').array, offset * 2)
      offset += points.count
      parent.remove(mesh)
      if (g !== mesh.geometry) g.dispose()
      mesh.geometry.dispose()
    }
    const result = new THREE.BufferGeometry()
    result.setAttribute('position', new THREE.BufferAttribute(p, 3))
    result.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    result.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    put(parent, result, dye)
  })
}

function plaque(parent: THREE.Group, dye: Dye, size: XYZ, at: XYZ, radius = .02, bevel = .008) {
  const [width, height, depth] = size
  const b = Math.min(bevel, width / 4, height / 4, depth / 3)
  const w = width / 2 - b, h = height / 2 - b, r = Math.min(radius, w, h)
  const shape = new THREE.Shape()
  shape.moveTo(-w + r, -h)
  shape.lineTo(w - r, -h)
  shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h)
  shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r)
  shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * b, curveSegments: 3, bevelSegments: 2, bevelSize: b, bevelThickness: b,
  })
  g.translate(0, 0, b - depth / 2)
  return put(parent, g, dye, ...at)
}

function spin(parent: THREE.Group, dye: Dye, profile: XY[], at: XYZ, axis: 'x' | 'y' | 'z', segments = 48) {
  const obj = put(parent, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments), dye, ...at)
  if (axis === 'x') obj.rotation.z = -PI / 2
  if (axis === 'z') obj.rotation.x = PI / 2
  return obj
}
function disc(parent: THREE.Group, dye: Dye, radius: number, depth: number, at: XYZ, axis: 'x' | 'y' | 'z' = 'z') {
  const d = depth / 2, b = Math.min(.022, depth / 4, radius * .25)
  return spin(parent, dye, [[0, -d], [radius - b, -d], [radius, b - d], [radius, d - b], [radius - b, d], [0, d]], at, axis, radius < .12 ? 16 : 40)
}
function rim(parent: THREE.Group, dye: Dye, radius: number, wire: number, at: XYZ, arc = PI * 2) {
  return put(parent, new THREE.TorusGeometry(radius, wire, 10, radius < .2 ? 28 : 64, arc), dye, ...at)
}
function ball(parent: THREE.Group, dye: Dye, radius: number, at: XYZ) {
  return put(parent, new THREE.SphereGeometry(radius, 18, 12), dye, ...at)
}
function cord(parent: THREE.Group, dye: Dye, curve: THREE.Curve<THREE.Vector3>, radius: number, count = 36) {
  return put(parent, new THREE.TubeGeometry(curve, count, radius, 8), dye)
}
function under(parent: THREE.Group, w: number, h: number, x: number, y: number, opacity: number) {
  const ellipse = shadow(w, h, opacity)
  ellipse.position.set(x, y, -2.6)
  parent.add(ellipse)
  return ellipse
}

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const brush = canvas.getContext('2d')!
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { brush, map }
}
function print(width: number, height: number) {
  const { brush, map } = surface(width, height)
  const finish = paper(0xffffff)
  finish.map = map
  return { brush, map, finish }
}

// The map is accordion-folded, not a screen-facing decal. The courtyard and
// its pediment stay in relief even while the finder is refocusing.
function survey(parent: THREE.Group) {
  const { brush: c, finish } = print(768, 384)
  c.fillStyle = '#ede2c9'
  c.fillRect(0, 0, 768, 384)
  c.save()
  c.translate(348, 168)
  c.rotate(-.27)
  for (let i = -6; i <= 6; i++) {
    for (let j = -4; j <= 4; j++) {
      const x = i * 95, y = j * 74
      c.fillStyle = (i + j * 2) % 4 === 1 ? '#c1cdb3' : '#dbd1b9'
      c.fillRect(x, y, 81, 61)
      c.strokeStyle = '#b7ac97'
      c.lineWidth = 2
      c.strokeRect(x + 10, y + 9, 61, 43)
    }
  }
  c.restore()
  c.lineWidth = 46
  c.strokeStyle = '#72a9a7'
  c.beginPath()
  c.moveTo(-20, 286)
  c.bezierCurveTo(124, 114, 364, 493, 535, 261)
  c.bezierCurveTo(590, 185, 678, 227, 784, 91)
  c.stroke()
  c.strokeStyle = '#fffae9'
  c.lineWidth = 18
  c.beginPath()
  c.moveTo(117, -20)
  c.lineTo(201, 404)
  c.moveTo(617, -24)
  c.lineTo(548, 408)
  c.stroke()
  const map = node(parent, 0, -.85, -.16)
  const pos: number[] = [], uv: number[] = []
  for (let i = 0; i < 4; i++) {
    for (const [k, j] of [[i, 0], [i + 1, 0], [i, 1], [i, 1], [i + 1, 0], [i + 1, 1]] as XY[]) {
      pos.push((k - 2) * .99 + j * .13, (j - .5) * .75 + (k % 2) * .14, (.5 - j) * 1.54)
      uv.push(k / 4, j)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  put(map, geo, finish)
  map.rotation.z = .04
  return map
}

function finder(): Piece {
  const group = new THREE.Group()
  const brass = alloy('#cf9957', .29), jade = enamel('#006f69', .23), graphite = enamel('#172d38')
  const chalk = paper('#fff1d2'), coral = enamel('#ed4923', .26), light = paper('#fff8e6')
  const floor = under(group, 4.65, .71, .02, -1.17, .27)
  const map = survey(group)
  const contact = shadow(1.832, .487, .285)
  const spill = shadow(1.633, .374, .237)
  group.add(contact, spill)
  const campus = node(group, -.44, -.53, -.08)
  // Recessed doors, a column order and a brass medallion on the tympanum.
  plaque(campus, graphite, [1.01, .7, .43], [0, .446, -.1])
  plaque(campus, jade, [.54, .58, .048], [0, .38, .13])
  plaque(campus, brass, [.27, .49, .05], [0, .329, .157])
  plaque(campus, graphite, [.025, .49, .019], [0, .329, .191])
  plaque(campus, chalk, [1.55, .096, .82], [0, -.045, .045])
  plaque(campus, chalk, [1.4, .105, .73], [0, .053, .038])
  plaque(campus, chalk, [1.36, .116, .67], [0, .797, .023])
  plaque(campus, brass, [1.51, .05, .72], [0, .868, .026])
  for (const x of [-.54, -.211, .211, .54]) {
    spin(campus, light, [[.093, .1], [.093, .15], [.076, .17], [.064, .67], [.099, .70], [.099, .74]], [x, 0, .248], 'y', 16)
    disc(campus, brass, .082, .026, [x, .666, .248], 'y')
  }
  const crown = new THREE.Shape()
  crown.moveTo(-.747, .907)
  crown.lineTo(.747, .907)
  crown.lineTo(0, 1.242)
  crown.closePath()
  const fronton = new THREE.ExtrudeGeometry(crown, { depth: .64, bevelSize: .018, bevelThickness: .018, bevelSegments: 2 })
  put(campus, fronton, jade, 0, 0, -.29)
  disc(campus, brass, .111, .046, [0, 1.04, .382])
  disc(campus, coral, .068, .024, [0, 1.04, .411])
  disc(campus, brass, .017, .375, [0, 1.369, .007], 'y')
  ball(campus, brass, .038, [0, 1.57, .007])
  join(campus)
  const pennant = node(campus, 0, 1.464, .008)
  const pennantShape = new THREE.Shape()
  pennantShape.moveTo(0, -.094)
  pennantShape.quadraticCurveTo(.152, -.019, .324, -.118)
  pennantShape.lineTo(.26, -.016)
  pennantShape.lineTo(.324, .077)
  pennantShape.quadraticCurveTo(.139, .154, 0, .085)
  pennantShape.closePath()
  put(pennant, new THREE.ExtrudeGeometry(pennantShape, { depth: .023, bevelEnabled: false }), coral)

  const lens = node(group)
  // Bevels on both edges keep the enamel readable at a steep angle.
  spin(lens, jade, [[.935, -.157], [1.059, -.157], [1.091, -.132], [1.102, -.084],
    [1.102, .084], [1.087, .13], [1.054, .15], [.957, .15], [.918, .13], [.905, .11],
    [.905, -.126], [.935, -.157]], [0, 0, 0], 'z', 80)
  rim(lens, brass, .929, .028, [0, 0, .143])
  rim(lens, brass, 1.085, .016, [0, 0, -.1])
  const { brush: glass, map: reflectionMap } = surface(256, 256)
  const refraction = glass.createRadialGradient(123, 108, 18, 128, 128, 129)
  refraction.addColorStop(0, '#a3c6b907')
  refraction.addColorStop(.7, '#63ab9c1a')
  refraction.addColorStop(.87, '#408a7e2b')
  refraction.addColorStop(1, '#185b516d')
  glass.fillStyle = refraction
  glass.fillRect(0, 0, 256, 256)
  const glaze = new THREE.MeshBasicMaterial({ map: reflectionMap, transparent: true, depthWrite: false, toneMapped: false })
  put(lens, new THREE.CircleGeometry(.923, 64), glaze, 0, 0, .075)
  const reflection = rim(lens, light, .839, .016, [0, 0, .108], .566)
  reflection.rotation.z = 2.391
  const glint = rim(lens, light, .837, .015, [0, 0, .11], .096)
  glint.rotation.z = 3.038
  spin(lens, brass, [[.097, 1.06], [.153, 1.106], [.156, 1.174], [.115, 1.206],
    [.115, 1.328], [.174, 1.37], [.177, 1.44], [.161, 1.458]], [0, 0, 0], 'x')
  disc(lens, graphite, .126, .038, [1.27, 0, 0], 'x')
  join(lens)
  const grip = node(lens, 1.432)
  spin(grip, coral, [[.151, 0], [.154, .22], [.178, .736], [.203, 1.35], [.2, 1.446],
    [.19, 1.495], [.17, 1.53], [.10, 1.552], [0, 1.56]], [0, 0, 0], 'x')
  disc(grip, brass, .205, .071, [1.365, 0, 0], 'x')
  for (const x of [.083, .136, .189]) disc(grip, graphite, .16, .014, [x, 0, 0], 'x')
  join(grip)

  return { group, update(t, _dt, s) {
    const a = s.reduced ? 0 : t
    const action = s.reduced ? 0 : sin(PI * s.phase)
    const side = s.direction || 1
    // The lens slows over the crest, then changes direction. The pennant
    // keeps its own faster rhythm; the whole map never pans under the list.
    const sweep = sin(a + .134 * sin(2 * a))
    const cx = s.compact ? -.341 : -.447
    map.scale.x = s.compact ? .755 : 1
    floor.scale.x = s.compact ? .78 : 1
    grip.scale.x = s.compact ? .418 : .914
    const displacement = (s.compact ? .159 : .266) * Math.tanh(1.25 * sweep - 1.64 * action * side)
    const y = .217 + .083 * sin(1.47 * a) + .033 * action
    lens.position.set(cx + displacement, y, 1.298)
    lens.rotation.set(.094 + .098 * sin(1.15 * a), -.272 + .158 * sweep + .093 * side * action,
      (s.compact ? -.626 : -.474) + .062 * sin(a + .1) - .027 * action, 'YXZ')
    campus.position.set(cx + .77 * displacement, y - .682, -.08)
    campus.rotation.y = .193 - .137 * sweep + .113 * action * side
    campus.scale.set(.903, (s.count ? .885 : .834) - .103 * action + .012 * sin(.95 * a), .8)
    contact.position.set(lens.position.x + .028, -.858 + .027 * sweep, .686)
    spill.position.set(s.compact ? .883 : 1.51, -1.006, .679)
    spill.scale.x = s.compact ? .69 : .91
    spill.rotation.z = s.compact ? -.33 : -.225
    pennant.rotation.y = -.29 + .32 * sin(2.42 * a) + .077 * sin(4.43 * a)
  } }
}

// Cupped paper. The transverse UV follows each crease all the way to
// the nose, so the colour and the pressure mark taper with the sheet.
function airfoil(wing: THREE.Group, shoulder: XYZ, edge: XYZ, side: number) {
  const { brush: c, finish } = print(384, 192)
  const tint = c.createLinearGradient(0, 0, 0, 192)
  const near = side > 0
  tint.addColorStop(0, near ? '#ff6738' : '#fd7546')
  tint.addColorStop(.023, near ? '#ad1709' : '#b71c0f')
  tint.addColorStop(.227, near ? '#d32c14' : '#e93715')
  tint.addColorStop(.704, near ? '#ed3514' : '#df260f')
  tint.addColorStop(.936, near ? '#a61907' : '#cb2109')
  tint.addColorStop(1, near ? '#731e12' : '#a9280f')
  c.fillStyle = tint
  c.fillRect(0, 0, 384, 192)
  const light = c.createLinearGradient(0, 130, 170, 0)
  light.addColorStop(0, '#ffbe6b11')
  light.addColorStop(.35, '#ffa06036')
  light.addColorStop(.824, '#ffde9100')
  light.addColorStop(1, '#e028120f')
  c.fillStyle = light
  c.fillRect(0, 0, 384, 192)
  c.fillStyle = '#ffdda5'
  c.fillRect(0, 0, 384, 3)
  c.fillRect(0, 0, 2, 192)
  if (!near) {
    c.save()
    c.rotate(.146)
    c.fillStyle = '#fff5cbec'
    c.fillRect(37, -20, 13, 223)
    c.fillRect(57, -20, 5, 223)
    c.restore()
  }
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  const nx = 10, ny = 12
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny
    const camber = (.058 + .024 * u) * sin(PI * v)
    pos.push(
      (1 - u) * (shoulder[0] + v * (edge[0] - shoulder[0])),
      (1 - u) * (shoulder[1] + v * (edge[1] - shoulder[1]) + camber),
      (1 - u) * (shoulder[2] + v * (edge[2] - shoulder[2])),
    )
    uv.push(u, v)
    if (i === nx || j === ny) continue
    const a = i + (nx + 1) * j, b = a + nx + 1
    if (near) index.push(a, b, a + 1, b, b + 1, a + 1)
    else index.push(a, a + 1, b, b, a + 1, b + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  finish.roughness = .653
  put(wing, geo, finish)
}

// The dart folds about the actual creases from the nose, not the centre of
// the bounding box. The two outer panels can bank without splitting the nose.
function dispatch(): Piece {
  const group = new THREE.Group()
  const brass = alloy('#cc9452', .27), jade = enamel('#006a67', .24)
  const ivory = paper('#ffefd3')
  const floor = under(group, 3.42, .61, -.25, -1.14, .21)
  const pad = under(group, 1.24, .38, 1.18, -1.11, .33)
  const machine = node(group)
  const gate = node(machine, .962, .219, .246)
  gate.rotation.set(.03, -1.012, .244, 'ZXY')
  rim(gate, jade, .922, .088, [0, 0, 0])
  rim(gate, brass, .879, .023, [0, 0, .074])
  rim(gate, brass, .963, .026, [0, 0, -.076])
  for (const a of [1.2, 1.52, 1.84, 2.16]) {
    const tooth = plaque(gate, brass, [.046, .11, .027], [.922 * cos(a), .922 * sin(a), .089], .007)
    tooth.rotation.z = a - PI / 2
  }
  join(gate)

  const track = (dy: number, dz: number) => new THREE.CubicBezierCurve3(
    new THREE.Vector3(-2.086, -.476 + dy, -.501 + dz),
    new THREE.Vector3(-1.697, -1.197 + dy, -1.093 + dz),
    new THREE.Vector3(-.06, -1.225 + dy, -.238 + dz),
    new THREE.Vector3(1.272, -.708 + dy, .492 + dz),
  )
  const guide = track(0, 0)
  cord(machine, brass, guide, .041)
  cord(machine, jade, track(.158, -.057), .035)
  ball(machine, brass, .074, [-2.086, -.476, -.501])
  ball(machine, jade, .062, [-2.086, -.318, -.558])
  join(machine)
  const shuttle = ball(machine, jade, .093, [0, 0, 0])

  const jet = node(machine)
  const paperWing = (color: string) => {
    const side = paper(color)
    side.side = THREE.DoubleSide
    return side
  }
  const main = paperWing('#f44b23'), upper = paperWing('#fa6631'), fold = paperWing('#9e1d0f')
  const lip = paperWing('#ffaf67'), seam = paperWing('#fff0cb')
  const wedge = (parent: THREE.Group, dye: Dye, side: number, p: XYZ, q: XYZ, r: XYZ) => {
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute(side > 0 ? [...p, ...q, ...r] : [...p, ...r, ...q], 3))
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([1, .5, 0, 0, 0, 1], 2))
    tri.computeVertexNormals()
    put(parent, tri, dye)
  }
  const nose: XYZ = [0, 0, 0]
  const wings = [-1, 1].map(side => {
    const wing = node(jet)
    const shoulder: XYZ = [-2.663, .022, .172 * side]
    const edge: XYZ = [-3.066, .085, 1.134 * side]
    const tip: XYZ = [-3.264, .183, 1.337 * side]
    const keel: XYZ = [-2.54, -.604, 0]
    wedge(jet, side > 0 ? fold : main, side, nose, keel, shoulder)
    airfoil(wing, shoulder, edge, side)
    wedge(wing, side > 0 ? upper : lip, side, nose, edge, tip)
    // The thin return fold is also visible from below.
    wedge(wing, seam, side, nose, tip, [-3.278, .161, 1.365 * side])
    return { wing, side, crease: new THREE.Vector3(...shoulder).normalize() }
  })
  // Nose is the local pivot of both panels.
  const flyer = node(machine)
  flyer.add(jet)
  jet.position.x = 1.881

  const lock = node(machine, 1.302, -.708, .688)
  const face = enamel('#fff6de', .426)
  disc(lock, brass, .394, .329, [0, 0, -.033])
  disc(lock, face, .335, .054, [0, 0, .144])
  rim(lock, jade, .333, .016, [0, 0, .157])
  rim(lock, brass, .358, .019, [0, 0, .152])
  join(lock)
  const ready = node(lock)
  const tick = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.162, -.006, .184), new THREE.Vector3(-.051, -.107, .184), new THREE.Vector3(.169, .129, .184),
  ], false, 'catmullrom', .078)
  cord(ready, ivory, tick, .039, 10)
  ball(ready, ivory, .039, [-.162, -.006, .184])
  ball(ready, ivory, .039, [.169, .129, .184])
  join(ready)
  // A watch built into the guide rail, not a floating control. At phone
  // scale the broad hour and minute hands still span five and seven pixels.
  const waiting = node(lock)
  const graphite = enamel('#0e2634', .49)
  const vermilion = enamel('#d3270b', .312)
  for (let k = 0; k < 12; k++) {
    const angle = k * PI / 6
    const major = k % 3 === 0
    const r = major ? .272 : .288
    const index = put(waiting, new THREE.BoxGeometry(major ? .034 : .017, major ? .076 : .037, .013),
      major ? graphite : brass, r * sin(angle), r * cos(angle), .179)
    index.rotation.z = -angle
  }
  const hand = (angle: number, length: number, width: number, z: number) => {
    const half = length / 2
    const pointer = plaque(waiting, graphite, [width, length, .02],
      [half * sin(angle), half * cos(angle), z], width / 2, .004)
    pointer.rotation.z = -angle
  }
  hand(-.894, .178, .062, .193)
  hand(1.039, .236, .048, .204)
  disc(waiting, graphite, .051, .022, [0, 0, .202])
  const crown = node(waiting)
  crown.rotation.z = -1.061
  spin(crown, brass, [[.043, .359], [.05, .407], [.083, .422], [.081, .472],
    [.067, .49], [0, .49]], [0, 0, 0], 'y', 20)
  disc(crown, jade, .084, .019, [0, .451, 0], 'y')
  join(waiting)
  const sweep = node(waiting)
  plaque(sweep, vermilion, [.027, .329, .014], [0, .115, .221], .009, .004)
  disc(sweep, vermilion, .038, .017, [0, 0, .225])
  join(sweep)
  return { group, update(t, _dt, s) {
    const a = s.reduced ? 0 : t
    const action = s.reduced ? 0 : sin(PI * s.phase)
    const swing = s.reduced ? 0 : sin(2 * PI * s.phase)
    const fly = s.direction < 0 && !s.completed ? -1 : 1
    const small = s.compact
    machine.scale.setScalar(small ? .78 : 1)
    machine.position.x = small ? .111 : .061
    floor.scale.x = (small ? .82 : 1) * (1 - .049 * sin(1.51 * a))
    floor.position.x = -.25 + .125 * sin(1.07 * a)
    pad.position.set(small ? 1.16 : 1.32, small ? -.964 : -1.116, -2.6)
    floor.position.y = small ? -.953 : -1.14
    flyer.position.set(-.217 + .156 * sin(1.07 * a) + fly * (.365 * action - .167 * swing) * (small ? (fly < 0 ? .46 : .34) : .93),
      .198 + .092 * sin(1.51 * a) + .1 * action, .206 + .074 * sin(1.2 * a))
    flyer.rotation.set(.851 + .118 * sin(1.271 * a) + .181 * swing,
      -.232 + .059 * sin(.94 * a), .203 + .046 * sin(1.56 * a) + .085 * action, 'ZYX')
    for (const { wing, side, crease } of wings) {
      const wind = .058 * sin(2.46 * a + side * .23) + .019 * sin(3.96 * a) + .152 * action
      wing.quaternion.setFromAxisAngle(crease, side * wind)
    }
    // The brass shuttle briefly dwells by the seal, then chases a filter
    // change in the same direction as the paper plane.
    const position = .497 + .44 * sin(.825 * a + .46 * action * fly)
    guide.getPoint(position, shuttle.position)
    gate.rotation.y = -1.012 + .051 * sin(1.07 * a) + .156 * action
    gate.scale.setScalar(1 + .058 * action)
    ready.visible = s.completed
    waiting.visible = !s.completed
    face.color.setHex(s.completed ? 0x087158 : 0xfff6de)
    lock.rotation.set(-.116, -.211 + .07 * sin(a) + .318 * swing, -.031 + .062 * action)
    lock.position.z = .688 + .218 * action
    lock.scale.setScalar((small ? 1.078 : 1) + .039 * action)
    // Spring detent: one tiny step per second, plus a restrained flick
    // when an entry is saved. This is a dial, not a deadline countdown.
    const seconds = Math.floor(a)
    const advance = clamp((a - seconds) * 6)
    const tooth = smooth(advance) + .196 * sin(PI * advance)
    sweep.rotation.z = -(24 + seconds + tooth) * PI / 30 - .736 * action
  } }
}

// A small perpetual calendar. The registration of the dots follows the real
// weekday and length of the displayed month. It does not invent event dates.
const months = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК']
function leafPrint() {
  const { brush: c, map, finish } = print(768, 496)
  let printed = -1, plain = false
  const paint = (index: number, simplified: boolean) => {
    if (printed === index && plain === simplified) return
    printed = index
    plain = simplified
    const year = Math.floor(index / 12), month = index - year * 12
    const day = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7
    const total = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    const shade = c.createLinearGradient(0, 0, 0, 496)
    shade.addColorStop(0, '#d7c6ae')
    shade.addColorStop(.095, '#fff5e3')
    shade.addColorStop(1, '#f4e9d1')
    c.fillStyle = shade
    c.fillRect(0, 0, 768, 496)
    c.fillStyle = '#152c37'
    c.textAlign = 'center'
    c.font = '900 231px Arial, sans-serif'
    c.fillText(months[month]!, 384, 218, 622)
    if (plain) {
      // Keep the month in register when the renderer takes over. Seven
      // engraved weekday marks are valid in every year; a frozen grid isn't.
      for (let col = 0; col < 7; col++) {
        c.fillStyle = col >= 5 ? '#d33b20' : '#294551'
        c.beginPath()
        c.arc(143 + col * 80, 342, 16, 0, PI * 2)
        c.fill()
      }
      map.needsUpdate = true
      return
    }
    const rows = Math.ceil((day + total) / 7)
    for (let i = 0; i < total; i++) {
      const col = (day + i) % 7, row = Math.floor((day + i) / 7)
      c.fillStyle = col >= 5 ? '#d33b20' : '#294551'
      c.beginPath()
      c.arc(143 + col * 80, 276 + row * (163 / (rows - 1)), 12, 0, PI * 2)
      c.fill()
    }
    map.needsUpdate = true
  }
  return { finish, paint }
}
function almanac(): Piece {
  const group = new THREE.Group()
  const brass = alloy('#cf9b52', .24), copper = alloy('#b76b3d', .28)
  const jade = enamel('#006a65', .21), ink = enamel('#192f3b'), coral = enamel('#e84921', .27)
  const stack = paper('#ecdfbf'), groove = paper('#bdae93')
  const floor = under(group, 3.63, .614, -.407, -1.16, .28)
  const smallShadow = under(group, 1.41, .383, 1.45, -1.104, .22)
  const bobShade = smallShadow.material as THREE.MeshBasicMaterial
  const book = node(group)
  const yaw = -.286, lean = -.137
  book.rotation.set(lean, yaw, .072, 'ZXY')
  plaque(book, jade, [2.632, 2.082, .491], [0, -.031, -.134], .149, .048)
  plaque(book, ink, [2.54, 2.014, .048], [0, -.04, .117], .086)
  for (let i = 0; i < 5; i++) {
    plaque(book, i % 2 === 0 ? stack : groove, [2.468 - i * .013, 1.955 - i * .009, .044], [0, -.046 + i * .003, .161 + i * .044], .059)
  }
  plaque(book, coral, [2.493, .467, .171], [0, .788, .39], .052, .024)
  for (const x of [-.786, .786]) {
    disc(book, brass, .113, .037, [x, .787, .483])
    disc(book, ink, .082, .035, [x, .787, .502])
    const ring = rim(book, brass, .366, .051, [x, 1.014, .199])
    ring.rotation.y = PI / 2
  }
  // The cantilever has a visible pivot; the bob swings beside the leaf.
  plaque(book, jade, [1.029, .21, .238], [1.636, .609, -.115], .076, .023)
  plaque(book, brass, [.626, .052, .033], [1.61, .61, .012], .021)
  disc(book, ink, .218, .397, [2.075, .609, -.025])
  disc(book, brass, .174, .058, [2.075, .609, .166])
  join(book)
  const pendulum = node(book, 2.075, .609, .213)
  plaque(pendulum, brass, [.095, 1.435, .076], [0, -.691, .011], .023, .017)
  disc(pendulum, brass, .304, .19, [0, -1.352, .03])
  disc(pendulum, jade, .244, .082, [0, -1.352, .117])
  rim(pendulum, copper, .227, .012, [0, -1.352, .161])
  disc(pendulum, brass, .091, .065, [0, -1.352, .166])
  disc(pendulum, coral, .115, .072, [0, 0, .054])
  disc(pendulum, brass, .048, .025, [0, 0, .096])
  join(pendulum)
  const width = 2.388, height = 1.543
  const still = leafPrint(), turning = leafPrint()
  // Keep the bend inside the unprinted margin, even on a month ending on
  // Sunday. The sheet underneath takes the same shape so there is no snap
  // when the moving page settles and becomes the visible one.
  const margin = .384, diagonal = Math.SQRT1_2
  const page = new THREE.PlaneGeometry(width, height, 29, 23)
  const resting = page.clone()
  const pos = page.getAttribute('position') as THREE.BufferAttribute, uv = page.getAttribute('uv')
  const underPos = resting.getAttribute('position') as THREE.BufferAttribute
  pos.setUsage(THREE.DynamicDrawUsage)
  underPos.setUsage(THREE.DynamicDrawUsage)
  const tone = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)
  tone.setUsage(THREE.DynamicDrawUsage)
  page.setAttribute('color', tone)
  resting.setAttribute('color', tone)
  still.finish.vertexColors = turning.finish.vertexColors = true
  const lower = put(book, resting, still.finish, 0, .577, .372)
  const leaf = put(book, page, turning.finish, 0, .577, .38)
  leaf.frustumCulled = false

  // Soft contact shadow on the stack, only revealed by the free corner.
  const size = .604
  const lining = new THREE.PlaneGeometry(size, size, 10, 10)
  const coords = lining.getAttribute('uv')
  const falloff = new THREE.BufferAttribute(new Float32Array(3 * coords.count), 3)
  for (let j = 0; j < coords.count; j++) {
    const dist = diagonal * size * (1 - coords.getX(j) + coords.getY(j))
    const value = .076 + .804 * smooth(clamp(1 - dist / .288))
    falloff.setXYZ(j, value, .802 * value, .548 * value)
  }
  lining.setAttribute('color', falloff)
  const underleaf = paper(0xffffff)
  underleaf.vertexColors = true
  const inset = size / 2 + .006
  put(book, lining, underleaf, width / 2 - inset, .577 - height + inset, .364)
  let month = -1, previous = -1, backwards = false
  // At the end of the flip the page is seen edge-on along the binding.
  const limit = Math.atan2(cos(yaw), -Math.tan(lean))
  const correct = -Math.tan(yaw)
  const fallback = new Date()
  const today = fallback.getFullYear() * 12 + fallback.getMonth()
  return { group, update(t, _dt, s) {
    const a = s.reduced ? 0 : t
    const raw = Number.isFinite(s.value) ? Math.floor(s.value) : today
    const yearless = raw >= 0 && raw < 12
    const value = yearless ? today - today % 12 + raw : raw >= 1200 ? raw : today
    const plain = s.reduced || yearless
    if (month !== value) {
      previous = month < 0 ? value : month
      month = value
      backwards = s.direction ? s.direction < 0 : month < previous
    }
    const phase = s.reduced ? 1 : clamp(s.phase)
    if (phase === 1) previous = month
    const changing = month !== previous
    const turn = changing ? smooth(backwards ? 1 - phase : phase) : 0
    const impulse = s.reduced ? 0 : sin(PI * phase)
    const angle = limit * turn
    const bow = sin(turn * PI)
    // The brass bob passes the paper, then its wake catches the corner.
    const beat = 2.503 * a
    const wake = .5 - .5 * sin(beat - .48)
    const pressure = wake * wake * (.906 + .094 * sin(1.29 * a - 1))
    const radius = margin / (.343 + 2.61 * pressure)
    // The bob also tugs the unbound lower edge, a beat after the corner.
    // No motion at the pins; every pose still fits inside the paper margin.
    const flutter = .077 * (.5 - .5 * cos(beat)) * (.72 + .28 * sin(beat - .78))
    const correction = correct * turn * turn
    if (changing) still.paint(backwards ? previous : month, plain)
    turning.paint(backwards || !changing ? month : previous, plain)
    lower.visible = changing
    if (changing) still.finish.color.setScalar(.637 + turn * .363)
    for (let j = 0; j < pos.count; j++) {
      const u = uv.getX(j), v = uv.getY(j)
      const d = (1 - v) * height
      const base = (u - .5) * width
      const dist = diagonal * (width * (1 - u) + height * v)
      // Warm reflected light at the ridge, softer shade travelling inward.
      const shade = pressure * smooth(clamp(1.21 - Math.abs(dist - .625 - .31 * pressure) / .742))
      const rim = pressure * smooth(clamp(1.14 - Math.abs(dist - .366) / .24))
      tone.setXYZ(j, 1 + .68 * rim - .432 * shade, 1 + .53 * rim - .393 * shade, 1 + .42 * rim - .304 * shade)

      // Roll along a cylinder, preserving the length of the paper.
      const free = Math.max(0, margin - dist)
      const curl = free / radius
      const lift = radius * (1 - cos(curl)) + flutter * (1 - v) ** 4 * (.18 + .82 * u)
      const fold = diagonal * (free - radius * sin(curl))
      if (changing) underPos.setXYZ(j, base - fold, -d + fold, lift)
      const theta = angle + (.185 * (u - .5) - .286 * v) * bow
      const z = d * sin(theta) + lift * (1 - turn)
      const pull = fold * (1 - turn)
      pos.setXYZ(j, base + z * correction - pull, -d * cos(theta) + pull, z)
    }
    pos.needsUpdate = tone.needsUpdate = true
    page.computeVertexNormals()
    if (changing) {
      underPos.needsUpdate = true
      resting.computeVertexNormals()
    }
    const swing = .229 * sin(beat) + .068 * impulse * (backwards ? -1 : 1)
    pendulum.rotation.z = swing
    book.scale.setScalar(s.compact ? .763 : 1)
    book.position.set(s.compact ? -.338 : -.394, s.compact ? -.044 : -.058, 0)
    floor.scale.x = s.compact ? .76 : 1
    floor.position.y = s.compact ? -.963 : -1.163
    smallShadow.scale.x = (s.compact ? .633 : .936) * (1 + swing * swing)
    bobShade.opacity = .253 - 1.15 * swing * swing
    smallShadow.position.set(s.compact ? 1.102 + .922 * swing : 1.532 + 1.23 * swing, s.compact ? -.889 : -1.105, -2.6)
  } }
}

export function makeDesk(kind: DeskKind): Piece {
  switch (kind) {
    case 'opportunities': return finder()
    case 'applications': return dispatch()
    case 'calendar': return almanac()
  }
}
