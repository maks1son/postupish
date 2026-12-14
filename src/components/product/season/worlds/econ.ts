import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Six mechanical miniatures, built without images or fonts. A rotating part owns a
 * group; all its stationary details are baked together by finish before rendering.
 */
type Point = [number, number, number]
type Pair = [number, number]
type Finish = THREE.MeshStandardMaterial
type Movement = (seconds: number, progress: number) => void
const { sin, cos, PI } = Math
const tau = PI * 2

function finish(color: number, roughness: number, metalness = .08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function finishes() {
  return {
    brass: finish(0xe6973a, .26, .8),
    gilt: finish(0xffcd6c, .23, .79),
    bronze: finish(0x81491d, .33, .71),
    ink: finish(0x152744, .29, .17),
    porcelain: finish(0xffefd6, .32),
    paper: finish(0xe0c28e, .53, 0),
    velvet: finish(0x001d2d, .62, .05),
    jade: finish(0x006a61, .26, .23),
    teal: finish(0x003637, .23, .17),
    cinnabar: finish(0xcc140d, .28, .22),
    ochre: finish(0xce500f, .43, .06),
    berry: finish(0x761142, .31, .12),
    plum: finish(0x492567, .27, .14),
  }
}
type Palette = ReturnType<typeof finishes>

function group(parent: THREE.Group, x = 0, y = 0, z = 0) {
  const part = new THREE.Group()
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

function add(parent: THREE.Group, geometry: THREE.BufferGeometry, mat: Finish, at: Point) {
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}

function block(parent: THREE.Group, mat: Finish, at: Point, size: Point, bevel = 0) {
  return add(parent, bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new THREE.BoxGeometry(...size), mat, at)
}

function sphere(parent: THREE.Group, mat: Finish, at: Point, radius: number, segments = 16) {
  return add(parent, new THREE.SphereGeometry(radius, segments, Math.ceil(segments * .7)), mat, at)
}

function cylinder(parent: THREE.Group, mat: Finish, at: Point, radius: number, height: number, top = radius, sides = 48) {
  return add(parent, new THREE.CylinderGeometry(top, radius, height, sides), mat, at)
}

function disc(parent: THREE.Group, mat: Finish, at: Point, radius: number, depth: number, sides = 64) {
  const part = cylinder(parent, mat, at, radius, depth, radius, sides)
  part.rotation.x = PI / 2
  return part
}

/** Profile points (radius, y), from the base to the lip. */
function turn(parent: THREE.Group, mat: Finish, at: Point, profile: Pair[], sides = 64) {
  return add(parent, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), mat, at)
}

function arc(parent: THREE.Group, mat: Finish, at: Point, r: number, wire: number, start = 0, sweep = tau, sides = 64) {
  const part = add(parent, new THREE.TorusGeometry(r, wire, 8, Math.max(Math.ceil(sides * sweep / tau), 6), sweep), mat, at)
  part.rotation.z = start
  return part
}

function collar(parent: THREE.Group, mat: Finish, y: number, r: number, wire: number, sides = 48) {
  const part = arc(parent, mat, [0, y, 0], r, wire, 0, tau, sides)
  part.rotation.x = PI / 2
  return part
}

function line(parent: THREE.Group, mat: Finish, points: Point[], width: number, segments = 24, radial = 8) {
  const path = points.length === 2
    ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1]))
    : new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)))
  return add(parent, new THREE.TubeGeometry(path, points.length === 2 ? 1 : segments, width, radial), mat, [0, 0, 0])
}

function polygon(points: Pair[]) {
  const path = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  path.closePath()
  return path
}

function cast(parent: THREE.Group, mat: Finish, at: Point, shape: THREE.Shape, depth: number, bevel = .025, quality = 10) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
    curveSegments: quality,
  })
  return add(parent, geometry.translate(0, 0, -depth / 2), mat, at)
}

// Individual moving assemblies stay independent. Hundreds of tiny rivets and
// inlays need just one draw call per metal or enamel, without any update loops.
function batch(part: THREE.Group) {
  const byMaterial = new Map<Finish, THREE.BufferGeometry[]>()
  for (const piece of [...part.children]) {
    if (piece instanceof THREE.Group) {
      batch(piece)
      continue
    }
    if (!(piece instanceof THREE.Mesh)) continue
    const geometry: THREE.BufferGeometry = piece.geometry
    piece.updateMatrix()
    geometry.applyMatrix4(piece.matrix)
    if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i))
    if (!byMaterial.has(piece.material)) byMaterial.set(piece.material, [])
    byMaterial.get(piece.material)!.push(geometry)
    part.remove(piece)
  }
  for (const [material, source] of byMaterial) {
    if (source.length === 1) add(part, source[0], material, [0, 0, 0])
    else {
      const merged = mergeGeometries(source)
      if (merged) {
        add(part, merged, material, [0, 0, 0])
        source.forEach(geometry => geometry.dispose())
      } else {
        for (const g of source) add(part, g, material, [0, 0, 0])
      }
    }
  }
}

/** A real bevelled die, not a font: it stays legible at thumbnail resolution. */
function rouble() {
  const face = new THREE.Shape()
  face.moveTo(-.30, -.56)
  face.lineTo(-.30, -.32)
  face.lineTo(-.48, -.32)
  face.lineTo(-.48, -.21)
  face.lineTo(-.30, -.21)
  face.lineTo(-.30, -.09)
  face.lineTo(-.48, -.09)
  face.lineTo(-.48, .035)
  face.lineTo(-.30, .035)
  face.lineTo(-.30, .60)
  face.lineTo(.11, .60)
  face.bezierCurveTo(.65, .60, .65, -.09, .11, -.09)
  face.lineTo(-.10, -.09)
  face.lineTo(-.10, -.21)
  face.lineTo(.30, -.21)
  face.lineTo(.30, -.32)
  face.lineTo(-.10, -.32)
  face.lineTo(-.10, -.56)
  face.closePath()
  const counter = new THREE.Path()
  counter.moveTo(-.10, .035)
  counter.lineTo(.10, .035)
  counter.bezierCurveTo(.42, .035, .42, .45, .10, .45)
  counter.lineTo(-.10, .45)
  counter.closePath()
  face.holes.push(counter)
  return face
}

function coin(parent: THREE.Group, f: Palette, enamel: Finish, small = false) {
  const unit = group(parent)
  const teeth = small ? 40 : 88
  disc(unit, f.bronze, [0, 0, 0], .977, .183)
  for (let i = 0; i < teeth; i++) {
    const a = i * tau / teeth
    block(unit, f.brass, [cos(a) * .984, sin(a) * .984, 0], [.042, 3.8 / teeth, .173]).rotation.z = a
  }
  for (const side of [-1, 1]) {
    disc(unit, f.brass, [0, 0, side * .11], .995, .052)
    arc(unit, f.gilt, [0, 0, side * .134], .959, .035)
  }
  disc(unit, enamel, [0, 0, .13], .925, .045)
  arc(unit, f.brass, [0, 0, .157], .762, .013)
  const n = small ? 20 : 48
  for (let i = 0; i < n; i++) {
    const a = i * tau / n
    const mark = i % (n / 4) === 0
    block(unit, f.gilt, [.845 * cos(a), .845 * sin(a), .158], [mark ? .105 : .05, mark ? .039 : .022, .019]).rotation.z = a
  }
  if (small) {
    for (const sign of [-1, 1]) arc(unit, f.gilt, [sign * .26, -sign * .30, .2], .145, .055, 0, tau, 24)
    block(unit, f.gilt, [0, 0, .20], [.123, 1.15, .12], .045).rotation.z = -.57
  } else {
    cast(unit, f.bronze, [.005, -.014, .181], rouble(), .055, .019)
    cast(unit, f.gilt, [0, 0, .229], rouble(), .052, .017)
  }
  return unit
}

function economics(root: THREE.Group, f: Palette): Movement {
  const hero = coin(root, f, f.teal)
  hero.scale.setScalar(1.145)
  const rate = coin(root, f, f.cinnabar, true)
  rate.scale.setScalar(.412)
  const chart = group(root, 0, -1.21, .29)
  chart.rotation.set(.22, -.105, -.047)
  const towers = [2, 4, 3, 7].map((n, i) => {
    const stack = group(chart, (i - 1.5) * .677)
    const profile: Pair[] = [[0, 0]]
    for (let k = 0; k < n; k++) {
      const h = k * .122
      profile.push([.286, h], [.318, h + .015], [.318, h + .099], [.292, h + .12])
      collar(stack, f.gilt, h + .084, .315, .008, 32)
    }
    profile.push([0, n * .122])
    turn(stack, f.brass, [0, 0, 0], profile, 40)
    collar(stack, f.bronze, n * .122, .237, .013, 32)
    return stack
  })
  // A diagonal sweep in red lacquer is the only line crossing the front plane.
  const ticker = group(root, 0, 0, .77)
  const arrow = new THREE.Shape()
  arrow.moveTo(-1.45, -.85)
  arrow.quadraticCurveTo(-1.12, -.77, -.65, -.50)
  arrow.lineTo(-.13, -.70)
  arrow.lineTo(.73, -.13)
  arrow.lineTo(.91, -.25)
  arrow.lineTo(1.24, .18)
  arrow.lineTo(1.09, .18)
  arrow.lineTo(1.51, .49)
  arrow.lineTo(1.50, -.028)
  arrow.lineTo(1.363, .08)
  arrow.lineTo(.948, -.452)
  arrow.lineTo(.724, -.307)
  arrow.lineTo(-.108, -.857)
  arrow.lineTo(-.648, -.65)
  arrow.quadraticCurveTo(-1.13, -.919, -1.45, -.968)
  arrow.closePath()
  cast(ticker, f.cinnabar, [0, 0, 0], arrow, .11, .027)
  return (time, p) => {
    hero.position.set(-.281, .429 + sin(time * 1.12) * .064 + p * .095, -.123)
    hero.rotation.set(-.16 + .075 * cos(time * .82), -.435 + .186 * sin(time * .9) - .11 * p, .159 + .065 * sin(time * .68))
    rate.position.set(1.197, .995 + sin(time * 1.27 + 1.3) * .073, -.097 + .14 * p)
    rate.rotation.set(.225 + .14 * sin(time * 1.07), .55 - .395 * sin(time * .93 + .25) - .54 * p, -.138)
    ticker.position.y = .032 * sin(time * 1.32 + .57) + .09 * p
    ticker.rotation.y = -.058 + .058 * cos(time * .7) - .13 * p
    towers.forEach((column, i) => {
      column.position.y = .029 * sin(time * 1.48 - i * .8) - .065 * p * i
    })
  }
}

function bubbleShape(halfWidth: number, halfHeight: number, tailSide: number) {
  const x = halfWidth, y = halfHeight, r = .23
  const path = new THREE.Shape()
  path.moveTo(-x + r, y)
  path.lineTo(x - r, y)
  path.quadraticCurveTo(x, y, x, y - r)
  path.lineTo(x, -y + r)
  path.quadraticCurveTo(x, -y, x - r, -y)
  path.lineTo(.126 + tailSide * .24, -y)
  path.quadraticCurveTo(tailSide * .24, -y - .21, tailSide * .37, -y - .261)
  path.quadraticCurveTo(tailSide * .24 - .16, -y - .199, tailSide * .24 - .126, -y)
  path.lineTo(-x + r, -y)
  path.quadraticCurveTo(-x, -y, -x, -y + r)
  path.lineTo(-x, y - r)
  path.quadraticCurveTo(-x, y, -x + r, y)
  return path
}

function society(root: THREE.Group, f: Palette): Movement {
  const forum = group(root, 0, -.015, 0)
  forum.rotation.set(.16, -.09, 0)
  const tier = group(forum)
  tier.scale.z = .69
  turn(tier, f.ink, [0, 0, 0], [[0, -1.29], [1.315, -1.29], [1.397, -1.232], [1.425, -1.18], [1.425, -1.10], [1.38, -1.05], [0, -1.05]])
  collar(tier, f.gilt, -1.186, 1.421, .022, 72)
  cylinder(tier, f.brass, [0, -1.036, 0], 1.29, .094, 1.261, 64)
  cylinder(tier, f.porcelain, [0, -.995, 0], 1.205, .056, 1.193, 64)
  const delegates = [f.jade, f.cinnabar, f.plum].map((mat, i) => {
    const centre = i === 1
    const base = group(forum, (i - 1) * .789, -.961, centre ? -.26 : .136)
    const seated = group(base)
    if (centre) {
      cylinder(base, f.ink, [0, .068, 0], .451, .136, .416)
      collar(base, f.brass, .124, .421, .018)
      seated.position.y = .136
    }
    const figure = group(seated)
    figure.scale.setScalar(centre ? 1.1 : .91)
    figure.rotation.y = (1 - i) * .50
    turn(figure, mat, [0, 0, 0], [
      [0, 0], [.345, 0], [.39, .03], [.393, .086], [.369, .248],
      [.326, .382], [.264, .476], [.209, .522], [.144, .553], [0, .556],
    ], 36)
    collar(figure, f.brass, .046, .39, .014, 40)
    collar(figure, f.gilt, .525, .203, .019, 32)
    cylinder(figure, f.brass, [0, .593, 0], .102, .139, .094, 24)
    sphere(figure, f.brass, [0, .853, .022], .251, 28).scale.y = 1.053
    line(figure, f.gilt, [[-.155, .539, .128], [0, .343, .342], [.156, .54, .126]], .015, 12)
    sphere(figure, f.gilt, [0, .284, .369], .039, 10)
    return figure
  })
  const speech = group(root)
  cast(speech, f.teal, [0, 0, .018], bubbleShape(.821, .405, -1), .161, .066)
  for (const x of [-.38, 0, .38]) sphere(speech, f.porcelain, [x, 0, .173], .118, 20).scale.z = .56
  const reply = group(root)
  cast(reply, f.cinnabar, [0, 0, 0], bubbleShape(.594, .322, 1), .132, .055)
  block(reply, f.porcelain, [0, .099, .134], [.748, .094, .046], .022)
  block(reply, f.porcelain, [-.095, -.088, .134], [.555, .094, .046], .022)
  return (time, p) => {
    speech.position.set(-.542, 1.013 + sin(time * 1.31) * .052, -.095)
    speech.rotation.set(-.074, -.277 + .096 * cos(time * .82) - .11 * p, .116)
    reply.position.set(.785, .721 + sin(time * 1.31 + 1.8) * .059 + p * .134, .31)
    reply.rotation.set(.106, .25 + .127 * sin(time * .91) - .35 * p, -.138)
    delegates.forEach((figure, i) => {
      figure.rotation.z = .039 * sin(time * 1.34 + i * 1.8) + .038 * (1 - i)
    })
  }
}

function scalePan(parent: THREE.Group, f: Palette, side: number) {
  const pan = group(parent, side * 1.077, -.026, 0)
  arc(pan, f.gilt, [0, -.078, 0], .069, .019, 0, tau, 24)
  sphere(pan, f.brass, [0, -.146, 0], .05)
  for (let i = 0; i < 3; i++) {
    const a = i * tau / 3 + .095
    const x = .469 * sin(a), z = .469 * cos(a)
    line(pan, f.bronze, [[0, -.139, 0], [x, -1.206, z]], .020, 1, 8)
    for (const t of [.055, .106, .898, .946, 1]) {
      sphere(pan, f.gilt, [x * t, -.139 - t * 1.067, z * t], .034, 9)
    }
  }
  turn(pan, f.teal, [0, 0, 0], [
    [0, -1.445], [.165, -1.422], [.281, -1.379], [.383, -1.314],
    [.46, -1.247], [.487, -1.181], [.446, -1.193], [.33, -1.295], [0, -1.339],
  ], 48)
  collar(pan, f.gilt, -1.20, .476, .036)
  collar(pan, f.brass, -1.339, .341, .012)
  sphere(pan, f.brass, [0, -1.45, 0], .065)
  cylinder(pan, f.brass, [0, -1.217, 0], .406, .02, .44)
  return pan
}

function law(root: THREE.Group, f: Palette): Movement {
  const stand = group(root, 0, .032, 0)
  stand.rotation.set(.174, -.218, .008)
  turn(stand, f.teal, [0, 0, 0], [
    [0, -1.39], [.668, -1.39], [.722, -1.348], [.724, -1.263], [.675, -1.221],
    [.506, -1.184], [.434, -1.144], [.344, -1.09], [.294, -1.048], [.236, -.966],
    [.175, -.822], [.147, -.657], [.101, .498], [.161, .555], [.187, .666], [0, .72],
  ])
  collar(stand, f.gilt, -1.307, .721, .018)
  collar(stand, f.brass, -1.19, .543, .029)
  collar(stand, f.gilt, -1.057, .294, .035)
  collar(stand, f.brass, -.87, .202, .041)
  collar(stand, f.gilt, -.76, .158, .016)
  collar(stand, f.gilt, .476, .125, .033)
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    line(stand, f.gilt, [[.148 * sin(a), -.67, .148 * cos(a)], [.103 * sin(a), .423, .103 * cos(a)]], .01)
  }

  // The moving needle shares its pivot with the beam; the pans stay vertical.
  const pivot = .694
  const dial = group(stand, 0, pivot, -.13)
  const sector = new THREE.Shape()
  sector.moveTo(0, 0)
  sector.absarc(0, 0, .78, PI * .288, PI * .712, false)
  sector.lineTo(0, 0)
  sector.closePath()
  cast(dial, f.teal, [0, 0, 0], sector, .121, .041)
  arc(dial, f.brass, [0, 0, .067], .774, .042, PI * .292, PI * .416)
  arc(dial, f.gilt, [0, 0, .071], .547, .012, PI * .30, PI * .40)
  for (let i = -8; i <= 8; i++) {
    const theta = i * .071
    block(dial, i === 0 ? f.cinnabar : f.porcelain, [.65 * sin(theta), .65 * cos(theta), .112],
      [i % 4 === 0 ? .032 : .013, i % 4 === 0 ? .154 : .072, .018]).rotation.z = -theta
  }
  const beam = group(stand, 0, pivot, .093)
  const rail = new THREE.Shape()
  rail.moveTo(-1.058, .033)
  rail.bezierCurveTo(-.66, -.003, -.404, .157, 0, .157)
  rail.bezierCurveTo(.404, .157, .66, -.003, 1.058, .033)
  rail.lineTo(1.058, -.045)
  rail.quadraticCurveTo(.344, -.039, 0, -.118)
  rail.quadraticCurveTo(-.344, -.039, -1.058, -.045)
  rail.closePath()
  cast(beam, f.brass, [0, 0, 0], rail, .14, .037)
  for (const side of [-1, 1]) {
    const x = 1.077 * side
    line(beam, f.gilt, [[0, .092, 0], [side * .441, .248, 0], [side * .826, .079, 0], [x, .068, 0]], .028)
    disc(beam, f.gilt, [x, 0, 0], .109, .192, 32)
    disc(beam, f.teal, [x, 0, .093], .065, .04, 24)
    sphere(beam, f.gilt, [x, 0, .124], .026, 10)
  }
  cast(beam, f.cinnabar, [0, 0, .141], polygon([[-.041, .096], [0, .733], [.041, .096]]), .044, .014)
  disc(beam, f.gilt, [0, 0, .126], .202, .138)
  disc(beam, f.teal, [0, 0, .192], .153, .05)
  sphere(beam, f.gilt, [0, 0, .217], .093).scale.z = .68
  const left = scalePan(beam, f, -1), right = scalePan(beam, f, 1)
  return (time, p) => {
    const angle = .042 + .163 * sin(time * .97 + .41) - p * .139
    beam.rotation.z = angle
    left.rotation.z = -angle + .029 * sin(time * 1.25)
    right.rotation.z = -angle - .026 * cos(time * 1.25)
  }
}

function laurel(parent: THREE.Group, f: Palette, side: number) {
  const branch = group(parent, side * .24, -1.32, .316)
  const bow = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, .118), new THREE.Vector3(.655 * side, .241, .027),
    new THREE.Vector3(1.05 * side, .749, -.117), new THREE.Vector3(1.107 * side, 1.395, -.328),
  ])
  add(branch, new THREE.TubeGeometry(bow, 28, .021, 7), f.brass, [0, 0, 0])
  for (let i = 0; i < 12; i++) {
    const t = .112 + i * .078
    const base = bow.getPointAt(t)
    const tangent = bow.getTangentAt(t)
    const angle = Math.atan2(-tangent.x, tangent.y) + (i % 2 ? -.67 : .776) * side
    const length = i === 11 ? .177 : .219 - i * .005
    const x = base.x - length * sin(angle), y = base.y + length * cos(angle)
    const leaf = sphere(branch, i % 4 === 2 ? f.brass : f.jade, [x, y, base.z], 1, 13)
    leaf.scale.set(.078, length, .044)
    leaf.rotation.set(.02, side * .42 + .12 * cos(i), angle)
    line(branch, f.gilt, [[base.x, base.y, base.z + .007], [x, y, base.z + .043],
      [x - length * .53 * sin(angle), y + length * .53 * cos(angle), base.z + .026]], .007, 6, 5)
  }
  return branch
}

function history(root: THREE.Group, f: Palette): Movement {
  const jar = group(root)
  turn(jar, f.ochre, [0, 0, 0], [
    [0, -1.30], [.351, -1.30], [.425, -1.254], [.403, -1.181], [.299, -1.09], [.31, -1.043],
    [.459, -.945], [.561, -.816], [.686, -.602], [.784, -.353], [.851, -.091],
    [.872, .101], [.872, .302], [.86, .461], [.807, .64], [.698, .771],
    [.532, .853], [.37, .912], [.349, .971], [.351, 1.195], [.421, 1.243],
    [.494, 1.274], [.509, 1.344], [.455, 1.368], [.391, 1.325], [.31, 1.184],
    [.296, .956], [.331, .933], [0, .936],
  ], 80)
  turn(jar, f.ink, [0, 0, 0], [
    [.296, .987], [.324, 1.177], [.384, 1.263], [.423, 1.303], [.417, 1.323],
    [.365, 1.265], [.245, 1.073], [0, 1.054],
  ])
  for (const sign of [-1, 1]) {
    const handle: Point[] = [[sign * .358, 1.114, 0], [sign * .602, 1.177, .002],
      [sign * .933, 1.044, 0], [sign * 1.001, .805, 0], [sign * .892, .515, 0],
      [sign * .792, .437, .005]]
    line(jar, f.ink, handle, .084, 36, 12)
    line(jar, f.gilt, handle.map(([x, y, z]) => [x, y, z + .083]), .012, 36, 6)
  }
  collar(jar, f.ink, 1.334, .468, .066)
  collar(jar, f.gilt, 1.297, .5, .015)
  collar(jar, f.brass, .997, .348, .027)
  collar(jar, f.ink, .878, .473, .057)
  collar(jar, f.gilt, .829, .593, .019)
  collar(jar, f.ink, -1.247, .398, .067)
  collar(jar, f.brass, -1.194, .414, .018)
  collar(jar, f.ink, -.945, .454, .054)
  // A continuous Greek key follows the circumference, not a flat decal.
  const frieze = group(jar, 0, .353, 0)
  cylinder(frieze, f.ink, [0, 0, 0], .89, .353, .89, 80)
  for (const sign of [-1, 1]) collar(frieze, f.gilt, sign * .169, .89, .018, 80)
  const key: Pair[] = [[0, -.107], [0, .107], [.78, .107], [.78, -.033], [.38, -.033],
    [.38, .034], [.22, .034], [.22, -.107], [1, -.107]]
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < key.length - 1; j++) {
      const [u, v] = key[j], [w, k] = key[j + 1]
      const theta = (i + (u + w) / 2) * tau / 13
      const length = Math.abs(u - w) * tau * .9 / 13 + .025
      block(frieze, f.brass, [.904 * sin(theta), (v + k) / 2, .904 * cos(theta)],
        [length, Math.abs(v - k) + .025, .022]).rotation.y = theta
    }
  }
  // The ridged lower bowl transitions from raw clay to a dark glazed foot.
  for (let i = 0; i < 32; i++) {
    const a = i * tau / 32
    const rib: Point[] = [[.493, -.916], [.589, -.777], [.678, -.615], [.746, -.441], [.782, -.359]].map(([r, y]) =>
      [r * sin(a), y, r * cos(a)])
    line(jar, f.ink, rib, .025, 8, 6)
  }
  collar(jar, f.gilt, -.359, .794, .029, 80)
  turn(jar, f.ink, [0, 0, 0], [[.806, -.331], [.866, -.078], [.884, .087], [.884, .134]], 80)
  collar(jar, f.gilt, .102, .886, .021, 80)
  // Radial intaglios are fixed on the pot, so all twelve share three draws.
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    const at = (radius: number): Point => [radius * sin(a), -.109, radius * cos(a)]
    disc(jar, f.brass, at(.855), .115, .022, 24).rotation.set(PI / 2, a, 0, 'YXZ')
    arc(jar, f.gilt, at(.873), .121, .016, 0, tau, 24).rotation.y = a
    const boss = sphere(jar, f.ochre, at(.88), .071, 12)
    boss.rotation.y = a
    boss.scale.z = .54
  }
  const left = laurel(root, f, -1)
  const right = laurel(root, f, 1)
  return (time, p) => {
    jar.rotation.set(.20 + .039 * cos(time * .92), -.237 + sin(time * .57) * .17 - p * .15, -.061 + .028 * sin(time * .67))
    jar.position.y = .076 + .043 * sin(time * .93)
    frieze.rotation.y = time * .11 + p * .34
    left.rotation.z = .045 + .026 * sin(time * .95 + .3) + .09 * p
    right.rotation.z = -.021 - .038 * sin(time * .85) - .077 * p
  }
}

function headProfile() {
  const head = new THREE.Shape()
  head.moveTo(-.902, -1.103)
  head.bezierCurveTo(-.58, -.463, -1.143, -.363, -1.188, .376)
  head.bezierCurveTo(-1.233, 1.138, -.756, 1.539, -.097, 1.537)
  head.bezierCurveTo(.61, 1.531, .976, 1.083, .955, .611)
  head.quadraticCurveTo(.942, .487, .921, .397)
  head.quadraticCurveTo(.951, .259, 1.227, -.081)
  head.quadraticCurveTo(1.266, -.165, 1.151, -.19)
  head.lineTo(1.006, -.206)
  head.quadraticCurveTo(.975, -.23, 1.011, -.329)
  head.quadraticCurveTo(1.034, -.384, .876, -.424)
  head.quadraticCurveTo(1.075, -.45, .971, -.533)
  head.bezierCurveTo(.87, -.598, 1.006, -.872, .722, -.862)
  head.lineTo(.38, -.801)
  head.quadraticCurveTo(.221, -.812, .257, -1.103)
  head.closePath()
  return head
}

function psychology(root: THREE.Group, f: Palette): Movement {
  const mind = group(root, .071, 0, 0)
  const layers = [f.berry, f.brass, f.porcelain, f.plum].map((mat, i) => {
    const layer = group(mind)
    cast(layer, mat, [0, 0, 0], headProfile(), i === 1 ? .069 : .145, .034)
    return layer
  })
  const front = layers[3]
  // Rounded upper lid and brow retain the silhouette at card size.
  line(front, f.gilt, [[.577, .447, .112], [.718, .513, .119], [.851, .45, .112]], .032, 18)
  line(front, f.gilt, [[.645, .354, .112], [.73, .316, .112], [.831, .34, .112]], .022, 18)
  const maze = group(front, -.259, .52, .117)
  disc(maze, f.ink, [0, 0, 0], .819, .083, 80)
  arc(maze, f.brass, [0, 0, .037], .819, .038)
  // Breaks, radial walls and a carrier bead make a miniature kinetic labyrinth.
  const rings = [
    [.689, .21, 5.49, 2.90], [.535, 1.65, 5.25, 4.12],
    [.381, 3.18, 5.065, .38], [.227, 4.32, 4.95, 4.90],
  ]
  for (const [r, start, span, barrier] of rings) {
    arc(maze, f.gilt, [0, 0, .056], r, .029, start, span)
    for (const angle of [start, start + span]) {
      sphere(maze, f.gilt, [r * cos(angle), r * sin(angle), .056], .029, 10)
    }
    block(maze, f.gilt, [(r + .076) * cos(barrier), (r + .076) * sin(barrier), .057],
      [.153, .054, .055], .012).rotation.z = barrier
  }
  sphere(maze, f.cinnabar, [0, 0, .065], .138, 24)
  const pearl = group(maze)
  sphere(pearl, f.porcelain, [.61, 0, .092], .072, 20)
  const base = group(root, -.24, 0, 0)
  cylinder(base, f.brass, [0, -1.154, 0], .679, .155, .641, 64)
  cylinder(base, f.ink, [0, -1.298, 0], .786, .183, .789, 64)
  collar(base, f.gilt, -1.318, .783, .018)
  collar(base, f.gilt, -1.386, .759, .023)
  const thought = group(mind, -.24, .38, -.285)
  arc(thought, f.brass, [0, 0, 0], 1.317, .024, -.114, PI * 1.44, 80)
  sphere(thought, f.gilt, [1.317 * cos(-.114), 1.317 * sin(-.114), 0], .091)
  const star = group(thought)
  sphere(star, f.berry, [1.317, 0, 0], .121, 24)
  arc(star, f.gilt, [1.317, 0, 0], .139, .011, 0, tau, 32).rotation.x = 1.07
  return (time, p) => {
    mind.rotation.set(.074, -.296 + sin(time * .74) * .104 - .095 * p, .021)
    layers.forEach((layer, i) => {
      layer.position.z = (i - 1.5) * (.202 + .074 * p + .015 * sin(time * .86))
      layer.position.x = (i - 1.5) * .168
    })
    pearl.rotation.z = 1.919 + .923 * sin(time * .91 + .2)
    thought.rotation.set(-.164, .176, .081 * sin(time * .72))
    star.rotation.z = 2.184 + .716 * sin(time * .67 + .54)
  }
}

function pageProfile(side: number, span: number, lift: number, thickness: number) {
  const page = new THREE.Shape()
  page.moveTo(0, 0)
  page.bezierCurveTo(.293 * side, lift + .098, .762 * side, lift + .18, span * side, lift - .018)
  page.lineTo(span * side, lift - thickness - .018)
  page.bezierCurveTo(.762 * side, lift + .18 - thickness, .293 * side, lift + .098 - thickness, 0, -thickness)
  page.closePath()
  return page
}

function pedagogy(root: THREE.Group, f: Palette): Movement {
  const book = group(root, 0, -.891, .019)
  const leaves = [-1, 1].map(side => {
    cast(book, f.ink, [0, -.193, 0], pageProfile(side, 1.382, .01, .066), 1.553, .028, 18)
    cast(book, f.brass, [0, -.146, 0], pageProfile(side, 1.299, .046, .051), 1.501, .009, 18)
    for (let i = 0; i < 5; i++) {
      const thickness = i === 4 ? .026 : .043
      cast(book, i % 2 ? f.porcelain : f.paper, [0, -.104 + i * .041, 0], pageProfile(side, 1.313 - i * .01, .051 + i * .019, thickness), 1.445, .008, 16)
    }
    const leaf = group(book, 0, .076, 0)
    cast(leaf, f.paper, [0, 0, 0], pageProfile(side, 1.234, .227, .024), 1.44, .009, 18)
    // Use the surface's own Bézier: inlays must not sink into the page at the edges.
    const top = new THREE.CubicBezierCurve(
      new THREE.Vector2(0, 0), new THREE.Vector2(.293 * side, .325),
      new THREE.Vector2(.762 * side, .407), new THREE.Vector2(1.234 * side, .209),
    )
    for (let i = 0; i < 6; i++) {
      const z = i * .176 - .47
      const end = i === 5 || i === 0 ? .663 : .873
      const points: Point[] = Array.from({ length: 10 }, (_, j) => {
        const { x, y } = top.getPoint(.152 + (end - .152) * j / 9)
        return [x, y + .009, z]
      })
      line(leaf, i === 0 ? f.cinnabar : f.bronze, points, i === 0 ? .019 : .011, 14, 6)
    }
    return leaf
  })
  line(book, f.ink, [[0, -.166, -.79], [0, -.167, .785]], .129, 1, 28)
  line(book, f.gilt, [[0, .071, -.682], [0, .077, .789]], .029, 1, 10)
  const bookmark = polygon([[-.095, 0], [.095, 0], [.095, -.394], [0, -.307], [-.095, -.394]])
  cast(book, f.cinnabar, [.672, .073, .789], bookmark, .039, .01)
  block(book, f.cinnabar, [.67, .086, .59], [.211, .036, .419], .014)

  const cap = group(root)
  turn(cap, f.ink, [0, 0, 0], [
    [0, -.42], [.58, -.42], [.664, -.393], [.673, -.33], [.68, -.056],
    [.718, .074], [.74, .124], [0, .124],
  ], 64)
  collar(cap, f.brass, -.376, .662, .022)
  collar(cap, f.jade, -.318, .672, .024)
  const crown = group(cap, 0, .203, 0)
  crown.rotation.y = PI / 4
  block(crown, f.ink, [0, 0, 0], [1.971, .167, 1.971], .053)
  block(crown, f.gilt, [0, -.019, 0], [1.977, .034, 1.977], .014)
  block(crown, f.velvet, [0, .083, 0], [1.896, .032, 1.896], .013)
  for (const sign of [-1, 1]) {
    block(crown, f.brass, [0, .100, .882 * sign], [1.777, .012, .012])
    block(crown, f.brass, [.882 * sign, .100, 0], [.012, .012, 1.777])
  }
  cylinder(cap, f.brass, [0, .321, 0], .095, .071, .096, 32)
  sphere(cap, f.gilt, [0, .353, 0], .094).scale.y = .426
  line(cap, f.gilt, [[0, .33, 0], [.292, .355, .078], [.812, .341, .173],
    [1.143, .326, .18], [1.306, .266, .184], [1.324, .077, .199]], .027, 28)
  const tassel = group(cap, 1.324, .079, .199)
  line(tassel, f.gilt, [[0, .024, 0], [0, -.25, 0]], .026)
  sphere(tassel, f.gilt, [0, -.25, 0], .087).scale.y = 1.14
  turn(tassel, f.cinnabar, [0, 0, 0], [
    [0, -.727], [.125, -.727], [.132, -.697], [.093, -.438], [.058, -.32], [0, -.29],
  ], 32)
  collar(tassel, f.brass, -.36, .068, .025, 28)
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    line(tassel, f.ochre, [[.065 * sin(a), -.364, .065 * cos(a)], [.108 * sin(a), -.536, .108 * cos(a)],
      [.132 * sin(a), -.73, .132 * cos(a)]], .012, 8, 6)
  }
  return (time, p) => {
    cap.position.y = .585 + sin(time * 1.08) * .095 + .073 * p
    cap.rotation.set(.365 + .048 * sin(time * .82), -.105 + .11 * cos(time * .87) - .31 * p, -.155 + .052 * sin(time * .66))
    tassel.rotation.set(-.31 + .104 * cos(time * 1.35), 0, .113 + .161 * sin(time * 1.58))
    book.rotation.set(.394, -.23, .052 + .03 * sin(time * .87))
    leaves[0].rotation.z = -.072 - .066 * sin(time * 1.011 + .225) - .195 * p
    leaves[1].rotation.z = .08 + .066 * sin(time * .97) + .106 * p
  }
}

const makers: Record<string, (root: THREE.Group, palette: Palette) => Movement> = {
  economics, society, law, history, psychology, pedagogy,
}

export function createWorld(subject: string) {
  const root = new THREE.Group()
  const update = (makers[subject] ?? economics)(root, finishes())
  batch(root)
  update(0, 0)
  return { group: root, update }
}
