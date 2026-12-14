import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * The studio collection. Letterforms, curves, punched film, pages and bas-reliefs
 * are local geometry; no font, external texture or other runtime asset is needed.
 * Each group is a kinetic assembly. Bake its static parts into one mesh per finish.
 */
type XYZ = [number, number, number]
type XY = [number, number]
type Mat = THREE.MeshStandardMaterial
type Animate = (t: number, progress: number) => void
const { sin, cos, PI, abs } = Math
const tau = PI * 2
const eye = (): XYZ => [0, 0, 0]
const v3 = (p: XYZ) => new THREE.Vector3(...p)
const coat = (color: number, metalness = .08, roughness = .31) => new THREE.MeshStandardMaterial({ color, metalness, roughness })
function palette() {
  return {
    black: coat(0x0b1021, .31, .26), graphite: coat(0x1f2440, .35, .39), blue: coat(0x0b37c7, .16, .23),
    navy: coat(0x082b52), ink: coat(0x11223a, .12, .32), cream: coat(0xf7cb92, .05, .43),
    paper: coat(0xffe9c5, .02, .42), porcelain: coat(0xfffcf6, .12, .21), bone: coat(0xc69653, .16, .41),
    gold: coat(0xe4a044, .8, .26), gilt: coat(0xffcc66, .8, .21), brass: coat(0x9a5720, .76, .35),
    copper: coat(0xb04822, .62, .29), silver: coat(0xd0d5da, .87, .21), red: coat(0xeb200f, .09, .24),
    plum: coat(0x570b45, .16), velvet: coat(0x8c092e, .13, .52), pink: coat(0xf12a60, .12, .23),
    jade: coat(0x00716d, .17, .24), teal: coat(0x03a799, .14, .26), lilac: coat(0x7647d6, .21, .24),
    yellow: coat(0xffad00, .06, .23), cyan: coat(0x45def7, .21, .15), sky: coat(0x4c9aea, .18, .24),
  }
}
type Palette = ReturnType<typeof palette>
function assembly(parent: THREE.Group, at: XYZ = eye()) {
  const part = new THREE.Group()
  part.position.set(...at)
  parent.add(part)
  return part
}
function form(part: THREE.Group, g: THREE.BufferGeometry, m: Mat, point: XYZ) {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(...point)
  part.add(mesh)
  return mesh
}
function block(part: THREE.Group, material: Mat, point: XYZ, size: XYZ, r = .02) {
  return form(part, r > 0 ? new RoundedBoxGeometry(...size, 2, r) : new THREE.BoxGeometry(...size), material, point)
}
function pearl(part: THREE.Group, material: Mat, point: XYZ, r: number, scale: XYZ = [1, 1, 1], n = 20) {
  const mesh = form(part, new THREE.SphereGeometry(r, n, Math.ceil(n * .72)), material, point)
  mesh.scale.set(...scale)
  return mesh
}
function axis(part: THREE.Group, material: Mat, point: XYZ, radius: number, height: number, top = radius, n = 40) {
  return form(part, new THREE.CylinderGeometry(top, radius, height, n), material, point)
}
function disc(part: THREE.Group, material: Mat, point: XYZ, radius: number, h: number, n = 48) {
  const m = axis(part, material, point, radius, h, radius, n)
  m.rotation.x = PI * .5
  return m
}
function ring(part: THREE.Group, m: Mat, point: XYZ, r: number, width: number, n = 56) {
  return form(part, new THREE.TorusGeometry(r, width, 8, n), m, point)
}
function line(part: THREE.Group, m: Mat, pts: XYZ[], width: number, n = 26) {
  const path = pts.length === 2 ? new THREE.LineCurve3(v3(pts[0]), v3(pts[1])) : new THREE.CatmullRomCurve3(pts.map(v3))
  return form(part, new THREE.TubeGeometry(path, pts.length === 2 ? 1 : n, width, 8, false), m, eye())
}
function lathe(part: THREE.Group, m: Mat, at: XYZ, pts: XY[], segments = 48) {
  return form(part, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), segments), m, at)
}
function polygon(pts: XY[]) {
  const path = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))
  path.closePath()
  return path
}
function stamp(parent: THREE.Group, m: Mat, at: XYZ, path: THREE.Shape, depth: number, round = .022, segments = 10) {
  const geometry = new THREE.ExtrudeGeometry(path, {
    depth, steps: 1, bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelSegments: 3, curveSegments: segments,
  }).translate(0, 0, -depth / 2)
  return form(parent, geometry, m, at)
}
function hole(shape: THREE.Shape, x: number, y: number, r: number) {
  const path = new THREE.Path()
  path.absarc(x, y, r, 0, tau, false)
  shape.holes.push(path)
}
function twinkle(group: THREE.Group, m: Mat, at: XYZ, scale: number) {
  const glint = new THREE.Shape()
  glint.moveTo(0, 1)
  glint.quadraticCurveTo(.12, .13, .78, 0)
  glint.quadraticCurveTo(.12, -.13, 0, -1)
  glint.quadraticCurveTo(-.12, -.13, -.78, 0)
  glint.quadraticCurveTo(-.12, .13, 0, 1)
  const star = stamp(group, m, at, glint, .16, .04, 5)
  star.scale.setScalar(scale)
  return star
}
// Merge only within a rigid assembly; the +Z view remains a real 3D object on scroll.
function bake(group: THREE.Group) {
  const lots = new Map<Mat, THREE.BufferGeometry[]>()
  for (const piece of [...group.children]) {
    if (piece instanceof THREE.Group) { bake(piece); continue }
    if (!(piece instanceof THREE.Mesh)) continue
    const g: THREE.BufferGeometry = piece.geometry
    piece.updateMatrix()
    g.applyMatrix4(piece.matrix)
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    if (g.index && piece.matrix.determinant() < 0) {
      const index = g.index.array
      for (let i = 0; i < index.length; i += 3) [index[i], index[i + 2]] = [index[i + 2], index[i]]
    }
    if (!lots.has(piece.material)) lots.set(piece.material, [])
    lots.get(piece.material)!.push(g)
    group.remove(piece)
  }
  for (const [m, geometries] of lots) {
    const merged = geometries.length > 1 ? mergeGeometries(geometries) : null
    if (merged) { form(group, merged, m, eye()); geometries.forEach(g => g.dispose()) }
    else geometries.forEach(g => form(group, g, m, eye()))
  }
}

/** A sign painter's dimensional Cyrillic Я with a chased quill and a wet ink drop. */
function russian(root: THREE.Group, f: Palette): Animate {
  const letter = assembly(root, [-.23, -.05, -.13])
  letter.rotation.set(.134, -.325, -.115)
  const ya = new THREE.Shape()
  ya.moveTo(-1.07, -1.32)
  ya.lineTo(-.48, -1.32)
  ya.lineTo(.18, -.26)
  ya.lineTo(.48, -.26)
  ya.lineTo(.48, -1.32)
  ya.lineTo(.98, -1.32)
  ya.lineTo(.98, 1.32)
  ya.lineTo(-.06, 1.32)
  ya.bezierCurveTo(-1.22, 1.32, -1.3, .06, -.37, -.2)
  ya.closePath()
  const counter = new THREE.Path()
  counter.moveTo(.48, .18); counter.lineTo(-.008, .18)
  counter.bezierCurveTo(-.62, .18, -.62, .9, -.008, .9)
  counter.lineTo(.48, .9)
  counter.closePath()
  ya.holes.push(counter)
  stamp(letter, f.plum, [0, 0, -.19], ya, .43, .052, 17)
  stamp(letter, f.gilt, [0, 0, .062], ya, .055, .061, 17)
  stamp(letter, f.red, [0, 0, .169], ya, .14, .051, 17)
  for (const y of [-1.12, 1.12]) pearl(letter, f.gilt, [.76, y, .292], .043, [1, 1, .49])
  // One flourish crosses the metal type and ends in a drop of ink.
  const ink = assembly(root, [.23, -.96, .44])
  line(ink, f.jade, [[-1.6, -.38, 0], [-.85, -.2, .14], [.09, -.43, .26], [.48, -.29, .22], [.64, .02, .16]], .033, 40)
  pearl(ink, f.jade, [-1.59, -.38, 0], .074, [1.32, .64, .66])
  const pen = assembly(root, [.87, -.91, .61])
  const feather = new THREE.Shape()
  feather.moveTo(0, .36)
  feather.bezierCurveTo(-.36, .86, -.6, 1.21, -.47, 1.86)
  feather.lineTo(-.32, 1.67); feather.lineTo(-.437, 1.99)
  feather.bezierCurveTo(-.31, 2.45, -.09, 2.69, .21, 2.95)
  feather.bezierCurveTo(.32, 2.38, .36, 2.03, .29, 1.84)
  feather.lineTo(.116, 1.57); feather.lineTo(.27, 1.69)
  feather.bezierCurveTo(.22, 1.07, .16, .85, 0, .36)
  stamp(pen, f.jade, [0, 0, 0], feather, .053, .025, 14)
  line(pen, f.gilt, [[0, .17, .056], [-.054, .94, .064], [-.061, 1.68, .067], [.033, 2.31, .065], [.2, 2.93, .046]], .026)
  for (let i = 0; i < 9; i++) {
    const y = .68 + i * .203
    const w = sin((y - .42) * 1.27)
    const x = -.05 + Math.max(0, y - 1.72) * .112
    const end = y + .235
    line(pen, f.teal, [[x, y, .059], [x - w * .17, y + .085, .064], [x - w * .33, end, .057]], .01, 7)
    line(pen, f.teal, [[x, y, .052], [x + w * .105, y + .092, .058], [x + w * .205, end, .053]], .01, 7)
  }
  stamp(pen, f.gilt, [0, 0, .015], polygon([[0, .018], [-.112, .31], [-.07, .48], [.07, .48], [.112, .31]]), .074, .01)
  line(pen, f.ink, [[0, .03, .064], [0, .236, .064]], .009)
  disc(pen, f.ink, [0, .24, .061], .022, .014)
  twinkle(root, f.gilt, [-1.27, 1.25, .02], .245)
  pearl(root, f.jade, [-1.51, .86, .16], .072)
  return (time, p) => {
    pen.rotation.set(.08, -.28 + sin(time * .62) * .095, -.245 - .08 * sin(time * .78) + .09 * p)
    pen.position.y = -.91 + .066 * sin(time * 1.28) + p * .25
    ink.rotation.y = .024 * sin(time * .63)
  }
}

/** Multilingual conversation, two enamel speech bubbles and a translating orbit. */
function languages(root: THREE.Group, f: Palette): Animate {
  function speech(m: Mat, direction: number) {
    const speech = new THREE.Shape()
    speech.moveTo(-.5, -.8)
    speech.bezierCurveTo(-1.25, -.72, -1.32, .1, -1.03, .58)
    speech.bezierCurveTo(-.77, .98, -.22, 1, .42, .94)
    speech.bezierCurveTo(1.16, .88, 1.34, .18, 1.063, -.403)
    speech.bezierCurveTo(.97, -.618, .81, -.726, .565, -.782)
    speech.lineTo(.731, -1.053)
    speech.quadraticCurveTo(.785, -1.169, .595, -1.109)
    speech.lineTo(-.004, -.845)
    speech.closePath()
    const bubble = assembly(root)
    const rim = stamp(bubble, f.gilt, [0, 0, -.019], speech, .28, .076, 15)
    rim.scale.x = direction
    const cap = stamp(bubble, m, [0, 0, .099], speech, .267, .083, 15)
    cap.scale.x = direction
    return bubble
  }
  const b = speech(f.lilac, -1)
  const a = speech(f.red, 1)
  // The cut-out A and 文 are made from cast strokes, not OS glyphs.
  const latin = polygon([[-.59, -.55], [-.175, .675], [.175, .675], [.59, -.55], [.313, -.55], [.222, -.266], [-.22, -.266], [-.313, -.55]])
  latin.holes.push(polygon([[-.147, -.04], [.14, -.04], [0, .42]]))
  stamp(a, f.paper, [0, .046, .32], latin, .087, .016)
  const han = assembly(b, [.04, .017, .335])
  block(han, f.paper, [0, .53, 0], [.149, .255, .091], .04).rotation.z = .39
  block(han, f.paper, [0, .317, 0], [1.27, .146, .105], .039)
  const rightStroke = new THREE.Shape()
  rightStroke.moveTo(-.412, .2); rightStroke.lineTo(-.243, .2)
  rightStroke.quadraticCurveTo(-.052, -.268, .634, -.486)
  rightStroke.lineTo(.546, -.64)
  rightStroke.quadraticCurveTo(-.168, -.404, -.412, .2)
  stamp(han, f.paper, eye(), rightStroke, .081, .012)
  const leftStroke = new THREE.Shape()
  leftStroke.moveTo(.237, .276); leftStroke.lineTo(.412, .275)
  leftStroke.quadraticCurveTo(.24, -.35, -.531, -.636)
  leftStroke.lineTo(-.636, -.49)
  leftStroke.quadraticCurveTo(.047, -.209, .237, .276)
  stamp(han, f.paper, [0, 0, .01], leftStroke, .079, .013)
  const orbit = assembly(root, [0, -.048, -.781])
  const ellipse = Array.from({ length: 83 }, (_, i): XYZ => [2.19 * cos(i * tau / 82), 1.43 * sin(i * tau / 82), 0])
  line(orbit, f.gilt, ellipse, .028, 92)
  orbit.rotation.set(-.247, -.17, -.289)
  const words = assembly(orbit)
  for (let i = 0; i < 3; i++) {
    const a = 3.63 + i * .14
    pearl(words, f.blue, [2.19 * cos(a), 1.43 * sin(a), .012], .082)
  }
  twinkle(root, f.gilt, [.6, 1.53, -.18], .2)
  const stars = assembly(root, [1.22, 1.26, -.05])
  twinkle(stars, f.red, eye(), .12)
  return (time, p) => {
    a.position.set(-.847 + .015 * p, .843 + .042 * sin(time * 1.15), .235)
    b.position.set(.769 + .15 * p, -.585 - .052 * sin(time * 1.15), -.201)
    a.rotation.set(-.09, -.286 + .071 * sin(time * .6), .16 - .1 * p)
    b.rotation.set(.09, .165, -.102 + .034 * sin(time * .66) + .12 * p)
    words.rotation.z = .083 * sin(time * .82)
    stars.rotation.z = -.14 + sin(time * .84) * .34
  }
}

/** In a bound book, the signature stack bows towards a sewn centre line.
 *  Work in XY along the page; Z is the relief above the underlying cover.
 */
function literature(root: THREE.Group, f: Palette): Animate {
  const book = assembly(root, [0, -.02, 0])
  book.rotation.set(-.31, -.146, .134)
  const spine = assembly(book)
  axis(spine, f.velvet, [0, 0, -.18], .28, 2.45)
  for (const y of [-1.04, -.89, .89, 1.04]) axis(spine, f.gilt, [0, y, -.18], .287, .028)
  for (const sign of [-1, 1]) {
    const cover = assembly(book)
    cover.rotation.y = -sign * .12
    block(cover, f.velvet, [.838 * sign, 0, -.34], [1.71, 2.48, .157], .061)
    block(cover, f.gold, [.839 * sign, 0, -.216], [1.633, 2.375, .062], .027)
    const pageStack = assembly(book)
    const face = (r: number) => -.038 + .197 * Math.sin(2.17 * r) + .108 * r
    for (let i = 0; i < 9; i++) {
      const stackHeight = -.124 + .041 * i
      const step = 1.539 + .019 * (i % 3) - .035 * (i / 9)
      const page = new THREE.Shape()
      page.moveTo(0, face(0) + stackHeight)
      for (let n = 1; n <= 22; n++) page.lineTo(step * n / 22, face(step * n / 22) + stackHeight)
      for (let n = 22; n >= 0; n--) page.lineTo(step * n / 22, face(step * n / 22) + stackHeight - .042)
      page.closePath()
      const shell = stamp(pageStack, i === 8 ? f.paper : i % 2 ? f.cream : f.bone, eye(), page, 2.23 - .01 * (i % 2), 0)
      shell.rotation.x = PI * .5
      shell.scale.x = sign
    }
    const inkLine = (start: number, end: number, y: number, m: Mat, width: number) => {
      const path = Array.from({ length: 10 }, (_, n): XYZ => {
        const distance = start + (end - start) * n / 9
        return [sign * distance, y, face(distance) + .214]
      })
      line(pageStack, m, path, width, 16)
    }
    for (let i = 0; i < 13; i++) {
      if (i === 6) continue
      const y = .603 - i * .11
      const length = i === 5 || i === 12 ? 1.11 : 1.347 - .035 * ((i * 3) % 4)
      if (i === 0 || i === 1) {
        inkLine(.573, length, y, f.ink, .01)
      } else {
        inkLine(.206 + (i % 7 === 0 ? .158 : 0), length, y, f.ink, .01)
      }
    }
    inkLine(.446, 1.126, .848, f.gold, .014)
    twinkle(pageStack, f.red, [.363 * sign, .541, face(.363) + .247], .148)
    const pageNo = .82 * sign
    for (let i = 0; i < (sign === 1 ? 3 : 2); i++) {
      line(pageStack, f.brass, [[pageNo + .039 * i, -.883, face(.82) + .211], [pageNo + .039 * i, -.807, face(.82) + .211]], .01)
    }
  }
  const bookmark = new THREE.Shape()
  bookmark.moveTo(.715, -1.02); bookmark.lineTo(1.005, -1.02)
  bookmark.lineTo(1.005, -1.673); bookmark.lineTo(.855, -1.522)
  bookmark.lineTo(.715, -1.673); bookmark.closePath()
  stamp(book, f.red, [0, 0, .125], bookmark, .031, .012)
  // The turning leaf is independent of the rigid, indexed stack. Curl is the
  // result of the curved cross section rather than scaling a flat plane.
  const hinge = assembly(book, [0, 0, .186])
  const leaf = new THREE.Shape()
  leaf.moveTo(0, 0); leaf.bezierCurveTo(.47, .28, 1.08, .43, 1.63, .28)
  leaf.lineTo(1.63, .244); leaf.bezierCurveTo(1.08, .394, .47, .24, 0, -.036); leaf.closePath()
  stamp(hinge, f.cream, eye(), leaf, 2.185, .008, 20).rotation.x = PI / 2
  const curl = new THREE.CubicBezierCurve3(v3([0, 0, 0]), v3([.47, 0, .28]), v3([1.08, 0, .43]), v3([1.63, 0, .28]))
  for (let i = 0; i < 11; i++) {
    const y = .71 - .137 * i
    if (i === 4) continue
    const textCurve = Array.from({ length: 10 }, (_, j): XYZ => {
      const t = .14 + j / 9 * (i === 10 ? .52 : i === 0 ? .43 : .694)
      const point = curl.getPoint(t)
      return [point.x, y, point.z + .015]
    })
    line(hinge, i === 0 ? f.gold : f.ink, textCurve, .009, 18)
  }
  twinkle(root, f.gilt, [1.23, 1.58, -.05], .22)
  twinkle(root, f.red, [1.68, 1.22, -.035], .123)
  return (time, p) => {
    hinge.rotation.y = -.48 - .47 * p - .23 * sin(time * .82 + .74)
    book.rotation.x = -.35 - .035 * sin(time * .41) + .04 * p
    book.rotation.z = .19 + .025 * sin(time * .44)
  }
}

function art(root: THREE.Group, f: Palette): Animate {
  const board = assembly(root, [-.1, -.032, -.17])
  board.rotation.set(-.23, -.373, .158)
  const contour = new THREE.Shape()
  contour.moveTo(1.05, -.68)
  contour.bezierCurveTo(1.49, -.94, .94, -1.52, -.071, -1.53)
  contour.bezierCurveTo(-1.11, -1.53, -1.79, -.83, -1.63, .176)
  contour.bezierCurveTo(-1.54, 1.18, -.569, 1.73, .424, 1.467)
  contour.bezierCurveTo(1.25, 1.258, 1.797, .536, 1.419, .061)
  contour.bezierCurveTo(1.246, -.153, .931, .011, .774, -.236)
  contour.quadraticCurveTo(.656, -.442, 1.05, -.68)
  const thumb = new THREE.Path()
  thumb.absellipse(.36, -.706, .21, .3, 0, tau, false, -.589)
  contour.holes.push(thumb)
  stamp(board, f.brass, [0, 0, -.071], contour, .199, .053, 22)
  stamp(board, f.cream, [0, 0, .108], contour, .142, .057, 22)
  const paint: [number, number, Mat, number][] = [
    [.893, .59, f.blue, .25], [.243, 1.054, f.lilac, .272], [-.516, 1.016, f.pink, .246],
    [-1.039, .551, f.red, .305], [-1.171, -.126, f.yellow, .276], [-.826, -.806, f.teal, .311],
    [-.285, -1.098, f.jade, .218],
  ]
  for (const [i, [x, y, m, radius]] of paint.entries()) {
    const dollop = assembly(board, [x, y, .222])
    dollop.rotation.z = 1.718 * i + .62
    const cap = lathe(dollop, m, eye(), [[0, 0], [.76, 0], [.93, .12], [1, .248], [.895, .416], [.694, .531], [.55, .719], [.277, .88], [.174, 1.046], [.035, 1.24], [0, 1.24]], 28)
    cap.geometry.rotateX(PI / 2)
    const vs = cap.geometry.attributes.position
    for (let j = 0; j < vs.count; j++) {
      const z = vs.getZ(j)
      vs.setXYZ(j, (vs.getX(j) * 1.03 + z ** 3 * .182) * radius, (vs.getY(j) * .887 + z ** 2 * .078) * radius, z * radius * .9)
    }
    cap.geometry.computeVertexNormals()
    const coil = Array.from({length: 35}, (_, j): XYZ => {
      const a = j * .16
      const r = radius * (.86 - .075 * a)
      return [cos(a) * r * 1.05, sin(a) * r * .88, (.285 + a * .074) * radius]
    })
    line(dollop, m, coil, radius * .122, 33)
  }
  const brush = assembly(root, [.85, -.17, .854])
  lathe(brush, f.blue, eye(), [[0, -1.9], [.066, -1.884], [.109, -1.774], [.127, -1.544], [.118, .096], [.14, .433], [0, .433]])
  axis(brush, f.gold, [0, -.961, 0], .131, .03)
  axis(brush, f.gold, [0, -1.06, 0], .131, .03)
  lathe(brush, f.silver, eye(), [[0, .334], [.16, .334], [.172, .36], [.167, .4], [.139, .443], [.162, .73], [.214, .918], [.197, 1.029], [0, 1.029]])
  for (const y of [.444, .514, .884, .962]) ring(brush, f.gold, [0, y, 0], y > .8 ? .216 : .158, .016).rotation.x = PI / 2
  lathe(brush, f.copper, eye(), [[0, .971], [.185, .971], [.218, 1.063], [.22, 1.204], [.205, 1.28], [.16, 1.419], [.018, 1.72], [0, 1.734]])
  for (let i = 0; i < 15; i++) {
    const a = i * tau / 15
    line(brush, f.brass, [[.184 * cos(a), 1.008, .184 * sin(a)], [.221 * cos(a), 1.174, .221 * sin(a)], [.182 * cos(a), 1.342, .182 * sin(a)]], .007, 6)
  }
  lathe(brush, f.red, eye(), [[0, 1.273], [.214, 1.271], [.186, 1.429], [.117, 1.567], [.049, 1.724], [0, 1.805]])
  const fleck = assembly(root, [1.81, 1.18, .24])
  pearl(fleck, f.red, eye(), .108, [.79, 1.55, .8])
  pearl(fleck, f.red, [.13, .334, -.066], .052)
  return (time, p) => {
    brush.rotation.set(-.101, -.172, -.439 + .073 * sin(.79 * time) - .198 * p)
    brush.position.y = -.106 + .068 * sin(time * 1.16)
    fleck.position.y = 1.328 + .114 * sin(time * 1.16 + .53) + p * .164
    fleck.rotation.z = -.586 + .177 * sin(.61 * time)
  }
}

/** Rotating edit handles frame an oversize split nib touching a cubic ribbon. */
function design(root: THREE.Group, f: Palette): Animate {
  const handles = assembly(root, [0, -.024, -.36])
  handles.rotation.set(.019, -.17, -.156)
  const knots: XYZ[] = [[-1.583, -.678, .02], [-1.593, .813, 0], [-.463, 1.335, .031], [.016, .096, .156], [.453, -1.035, .27], [1.525, -1.605, .096], [1.657, -.139, .04]]
  for (const [j, k] of [[0, 1], [2, 4], [5, 6]]) line(handles, f.ink, [knots[j], knots[k]], .031)
  for (const k of [1, 2, 4, 5]) {
    const [x, y, z] = knots[k]
    disc(handles, f.ink, [x, y, z], .127, .132)
    disc(handles, f.paper, [x, y, z + .076], .079, .032)
  }
  for (const k of [0, 3]) {
    const a = new THREE.CubicBezierCurve3(v3(knots[k]), v3(knots[k + 1]), v3(knots[k + 2]), v3(knots[k + 3]))
    form(handles, new THREE.TubeGeometry(a, 64, .125, 14), f.red, eye())
  }
  for (const k of [0, 3, 6]) {
    const [x, y, z] = knots[k]
    block(handles, f.blue, [x, y, z + .104], [.395, .395, .229], .065)
    block(handles, f.paper, [x, y, z + .26], [.24, .24, .119], .037)
  }
  const pen = assembly(root, [.012, .04, .142])
  const silhouette = polygon([[0, .029], [-.579, .954], [-.337, 1.407], [.337, 1.407], [.579, .954]])
  hole(silhouette, 0, .855, .111)
  stamp(pen, f.gilt, eye(), silhouette, .14, .042, 22)
  line(pen, f.brass, [[0, .047, .107], [0, .775, .107]], .023)
  ring(pen, f.brass, [0, .855, .115], .122, .019)
  for (const sign of [-1, 1]) {
    const detail: XYZ[] = [[sign * .132, .389, .118], [sign * .451, .967, .118], [sign * .283, 1.289, .118]]
    line(pen, f.brass, detail, .014, 4)
    twinkle(pen, f.ink, [sign * .256, .933, .118], .063)
  }
  block(pen, f.blue, [0, 1.549, -.011], [.858, .359, .48], .109)
  block(pen, f.navy, [0, 1.845, -.012], [.67, .324, .421], .095)
  block(pen, f.gilt, [0, 1.724, -.012], [.739, .055, .463], .018)
  for (let i = 0; i < 9; i++) block(pen, f.sky, [i * .079 - .316, 1.551, .229], [.021, .166, .017], .007)
  const guides = assembly(root, [-1.253, 1.637, -.389])
  block(guides, f.lilac, eye(), [1.388, .376, .172], .054)
  for (let i = 0; i <= 16; i++) {
    const even = i % 4 === 0
    block(guides, f.porcelain, [-.599 + .075 * i, even ? -.039 : -.073, .09], [.019, even ? .178 : .11, .018], 0)
  }
  const node = assembly(root, [-1.161, -1.437, .149])
  block(node, f.blue, eye(), [.268, .268, .266], .044)
  ring(root, f.gilt, [.955, .359, -.368], .237, .068)
  return (time, p) => {
    pen.rotation.set(.19, -.358, -.67 + .083 * sin(time * .812) + .158 * p)
    pen.position.y = .056 + .067 * sin(time * .81 + .81) + .1 * p
    node.rotation.set(time * .41, .47 + time * .794, time * .311)
    guides.rotation.z = .197 + .065 * sin(time * .74) - .075 * p
    handles.rotation.y = -.17 + .056 * sin(time * .66) + .169 * p
  }
}

/** Film camera with machined dials, an iris under the lens and a curled contact strip. */
function media(root: THREE.Group, f: Palette): Animate {
  const body = assembly(root, [0, -.157, -.05])
  body.rotation.set(.276, -.335, .054)
  block(body, f.black, [0, -.023, -.042], [3.185, 1.696, .888], .205)
  block(body, f.red, [0, -.046, .066], [3.192, 1.436, .855], .155)
  block(body, f.silver, [0, .738, -.001], [3.213, .347, .968], .103)
  block(body, f.silver, [0, -.791, -.005], [3.222, .166, .949], .064)
  block(body, f.graphite, [-1.242, -.079, .444], [.412, 1.321, .351], .135)
  for (let i = 0; i < 7; i++) block(body, f.black, [-1.242, -.568 + i * .164, .618], [.275, .029, .042], .013)
  const roof = polygon([[-.74, .767], [-.485, 1.197], [.455, 1.197], [.74, .767]])
  stamp(body, f.silver, [0, 0, -.023], roof, .778, .055)
  block(body, f.black, [-.034, 1.029, .438], [.703, .21, .064], .031)
  block(body, f.navy, [-.023, 1.03, .48], [.581, .123, .027], .012)
  block(body, f.cyan, [.113, 1.058, .497], [.137, .042, .018], .006)
  disc(body, f.ink, [1.246, .729, .499], .119, .062)
  disc(body, f.gilt, [1.246, .729, .546], .067, .055)
  const advance = assembly(body, [1.093, .941, .068])
  const rewind = assembly(body, [-1.042, .941, -.038])
  for (const dial of [advance, rewind]) {
    axis(dial, f.black, [0, .044, 0], .273, .151)
    axis(dial, f.silver, [0, .146, 0], .261, .066)
    axis(dial, f.ink, [0, .196, 0], .137, .051)
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24
      const tick = block(dial, f.silver, [.278 * sin(a), .052, .278 * cos(a)], [.016, .125, .015], .004)
      tick.rotation.y = a
    }
    block(dial, f.cream, [0, .199, .213], [.024, .031, .089], .007)
  }
  const lens = assembly(body, [.183, -.091, .4])
  for (const [z, r, depth, finish] of [
    [.117, .737, .156, f.graphite], [.231, .721, .111, f.silver], [.356, .679, .176, f.black],
    [.531, .651, .21, f.graphite], [.661, .661, .079, f.black], [.719, .636, .045, f.silver],
    [.766, .584, .059, f.black], [.795, .443, .045, f.navy],
  ] as const) disc(lens, finish, [0, 0, z], r, depth, 64)
  for (let i = 0; i < 52; i++) {
    const a = tau * i / 52
    block(lens, f.black, [sin(a) * .652, cos(a) * .652, .518], [.03, .056, .189], .008).rotation.z = -a
    if (i % 2 === 0) block(lens, f.cream, [sin(a) * .533, cos(a) * .533, .799], [.015, i % 4 ? .042 : .068, .013], 0).rotation.z = -a
  }
  ring(lens, f.gold, [0, 0, .803], .463, .019)
  const iris = assembly(lens, [0, 0, .827])
  for (let i = 0; i < 7; i++) {
    const blade = polygon([[-.135, .37], [.177, .361], [.261, .244], [.039, .129], [-.158, .124]])
    const leaf = stamp(iris, i % 2 ? f.graphite : f.blue, [0, 0, .003 * i], blade, .005, 0)
    leaf.rotation.z = tau * i / 7
  }
  pearl(lens, f.black, [0, 0, .874], .29, [1, 1, .225], 36)
  ring(lens, f.lilac, [0, 0, .889], .29, .017)
  pearl(lens, f.cyan, [-.13, .119, .927], .064, [1.13, .53, .24]).rotation.z = .76
  pearl(lens, f.porcelain, [-.054, .186, .929], .023, [1, .771, .22])
  disc(body, f.black, [.982, .349, .508], .161, .095)
  disc(body, f.gilt, [.982, .349, .568], .107, .052)
  const strip = assembly(root, [-.186, .841, -.75])
  const pos = (s: number, y: number, z: number): XYZ => {
    const x = s * 3.739 - 1.86
    return [x, y + .685 + .34 * Math.sin(s * 5 + .55), z - .465 * Math.sin(s * 5 + .55)]
  }
  const stripFace = (start: number, end: number, low: number, high: number, z: number, m: Mat, divisions = 8) => {
    const path = new THREE.PlaneGeometry(1, 1, divisions, 1)
    const v = path.attributes.position
    for (let i = 0; i < v.count; i++) v.setXYZ(i, ...pos(start + (end - start) * (v.getX(i) + .5), v.getY(i) > 0 ? high : low, z))
    path.computeVertexNormals()
    form(strip, path, m, eye())
  }
  stripFace(0, 1, -.373, .373, 0, f.ink, 40)
  for (let i = 0; i < 5; i++) stripFace(i / 5 + .012, (i + 1) / 5 - .012, -.224, .224, .018, [f.gold, f.teal, f.red, f.blue, f.pink][i])
  for (let i = 0; i < 25; i++) for (const sign of [-1, 1]) {
    stripFace(i / 25 + .009, (i + 1) / 25 - .009, sign * .291 - .037, sign * .291 + .037, .017, f.cream, 2)
  }
  const flash = assembly(root, [1.716, .926, .754])
  twinkle(flash, f.gilt, eye(), .231)
  return (time, p) => {
    body.rotation.y = -.49 + .081 * sin(time * .646) + .184 * p
    body.rotation.z = .126 + .032 * sin(time * .61)
    advance.rotation.y = .36 * sin(time * .68) + p * 1.8
    rewind.rotation.y = -.41 * sin(time * .68)
    iris.rotation.z = -.193 + .37 * sin(time * .881) + p * 1.6
    strip.rotation.z = .24 + .042 * sin(time * .916) - p * .135
    flash.rotation.z = .28 * sin(time * .87)
    flash.scale.setScalar(.871 + .158 * sin(time * 1.44))
  }
}

/** Petal-edged gramophone: flared horn, articulated soundbox and a spinning LP. */
function music(root: THREE.Group, f: Palette): Animate {
  const box = assembly(root, [-.172, -.982, .06])
  box.rotation.set(.322, -.356, .093)
  block(box, f.brass, [0, -.329, 0], [2.431, .171, 1.903], .101)
  block(box, f.velvet, [0, -.065, 0], [2.314, .519, 1.762], .099)
  block(box, f.plum, [0, .23, 0], [2.443, .16, 1.888], .067)
  block(box, f.gold, [0, .138, 0], [2.389, .027, 1.81], .01)
  for (const sign of [-1, 1]) {
    for (const depth of [-.752, .752]) pearl(box, f.brass, [sign * .969, -.433, depth], .147, [1, .842, 1])
    block(box, f.gold, [sign * .893, -.055, .894], [.098, .359, .035], .016)
    disc(box, f.gilt, [sign * .893, -.067, .943], .073, .027)
  }
  block(box, f.gold, [0, -.055, .903], [.692, .245, .044], .028)
  block(box, f.ink, [0, -.055, .931], [.572, .157, .025], .018)
  for (let i = 0; i < 7; i++) block(box, f.gilt, [-.207 + i * .069, -.054, .947], [.028, .047 + abs(sin(i * 1.121)) * .076, .023], .005)
  const platter = assembly(box, [-.123, .328, .077])
  axis(platter, f.gold, [0, .021, 0], .868, .09, .868, 64)
  axis(platter, f.black, [0, .099, 0], .856, .077, .856, 80)
  for (let i = 0; i < 8; i++) {
    ring(platter, f.graphite, [0, .139, 0], .351 + .061 * i, .009, 68).rotation.x = PI / 2
  }
  axis(platter, f.red, [0, .146, 0], .297, .014)
  axis(platter, f.silver, [0, .183, 0], .045, .12)
  pearl(platter, f.gold, [.136, .157, .063], .056, [1, .157, 1])
  const base = assembly(box, [.792, .37, -.64])
  axis(base, f.brass, eye(), .206, .171)
  axis(base, f.gilt, [0, .141, 0], .152, .195)
  line(base, f.gold, [[0, .15, 0], [-.029, .292, .139], [-.127, .188, .539], [-.452, .226, .824]], .053)
  const needle = disc(base, f.silver, [-.485, .197, .859], .152, .112)
  needle.rotation.set(.298, .303, .098)
  line(base, f.black, [[-.504, .163, .859], [-.561, .103, .921]], .019)
  // Horn bell is a continuous double-sided curved surface. Its twelve gilded
  // ribs and scalloped rim are positioned on that same surface analytically.
  line(root, f.gold, [[.967, -.375, -.134], [1.046, .148, -.263], [.92, .425, -.453], [.572, .522, -.573], [.334, .416, -.586]], .137, 36)
  const horn = assembly(root, [.336, .566, -.604])
  horn.rotation.set(.133, -.581, -.086)
  const hornAt = (t: number, a: number, extra = 0): XYZ => {
    const radius = .131 + .263 * t + .819 * t ** 3 + .064 * t ** 2 * cos(12 * a) + extra
    const z = 1.33 * t + .067 * cos(12 * a) * t ** 2
    return [cos(a) * radius - .296 * t ** 1.4, sin(a) * radius + .44 * t, z]
  }
  const cover = new THREE.PlaneGeometry(1, 1, 120, 25)
  const vertices = cover.attributes.position
  for (let i = 0; i < vertices.count; i++) vertices.setXYZ(i, ...hornAt(vertices.getY(i) + .5, (vertices.getX(i) + .5) * tau))
  cover.computeVertexNormals()
  const lacquer = coat(0xd56718, .673, .287)
  lacquer.side = THREE.DoubleSide
  form(horn, cover, lacquer, eye())
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    line(horn, f.gilt, Array.from({ length: 22 }, (_, j) => hornAt(j / 21, a, -.006)), .016, 31)
  }
  line(horn, f.gilt, Array.from({ length: 145 }, (_, j) => hornAt(1, j * tau / 144)), .039, 151)
  disc(horn, f.black, [0, .021, .04], .135, .061)
  ring(horn, f.gold, [-.006, .052, .141], .159, .025)
  const notes = assembly(root, [1.497, .496, .149])
  for (let i = 0; i < 2; i++) {
    const x = .404 * i, y = .173 * i
    pearl(notes, f.navy, [x, y, 0], .139, [1.3, .846, .821]).rotation.z = .413
    line(notes, f.navy, [[x + .124, y + .031, 0], [x + .124, y + .742, 0]], .041)
  }
  stamp(notes, f.navy, eye(), polygon([[.098, .63], [.545, .802], [.545, .961], [.098, .788]]), .074, .015)
  twinkle(root, f.gold, [1.274, 1.261, -.085], .198)
  return (time, p) => {
    platter.rotation.y = -1.086 * time - 1.654 * p
    horn.rotation.x = .112 - .031 * sin(time * .82) - .176 * p
    horn.rotation.y = -.382 + .071 * sin(time * .693) + .247 * p
    notes.position.y = .269 + .117 * sin(time * 1.146) + .468 * p
    notes.rotation.z = .104 + .087 * sin(time * 1.068)
    box.rotation.x = .343 + .042 * sin(time * .735) + .123 * p
  }
}

/** Theatre diptych, two masks cut from curved shells and edged in rolled gold. */
function theatre(root: THREE.Group, f: Palette): Animate {
  const velvetLining = coat(0x090c20, .04, .84)
  function mask(happy: boolean) {
    const shaped = assembly(root)
    const shell = new THREE.Shape()
    shell.moveTo(0, -1.31)
    shell.bezierCurveTo(-.427, -1.308, -.866, -.805, -1.003, .064)
    shell.quadraticCurveTo(-1.165, .912, -.924, 1.016)
    shell.bezierCurveTo(-.457, 1.225, .457, 1.225, .924, 1.016)
    shell.quadraticCurveTo(1.165, .912, 1.003, .064)
    shell.bezierCurveTo(.866, -.805, .427, -1.308, 0, -1.31)
    const bend = (x: number, y: number) => -.278 * x * x - .115 * y * y
    const holes: THREE.Path[] = []
    for (const side of [-1, 1]) {
      const cut = new THREE.Path()
      const s = happy ? 1 : -1
      cut.moveTo(side * .193, .167)
      cut.quadraticCurveTo(side * .428, .424, side * .791, .213 + .12 * s)
      cut.quadraticCurveTo(side * .594, -.068, side * .193, .167)
      holes.push(cut)
      const brow = new THREE.Shape()
      brow.moveTo(side * .168, .518)
      brow.quadraticCurveTo(side * .473, .661 + .11 * s, side * .815, .531 + .127 * s)
      brow.quadraticCurveTo(side * .435, .802 + .053 * s, side * .163, .662 - .088 * s)
      brow.closePath()
      const raised = stamp(shaped, happy ? f.jade : f.gilt, [0, 0, .087], brow, .045, .011)
      warp(raised.geometry)
    }
    const mouth = new THREE.Path()
    if (happy) {
      mouth.moveTo(-.603, -.407)
      mouth.bezierCurveTo(-.301, -.563, .301, -.563, .603, -.407)
      mouth.bezierCurveTo(.438, -1.088, -.438, -1.088, -.603, -.407)
    } else {
      mouth.moveTo(-.473, -.837)
      mouth.bezierCurveTo(-.267, -.337, .267, -.337, .473, -.837)
      mouth.bezierCurveTo(.186, -.656, -.186, -.656, -.473, -.837)
    }
    holes.push(mouth)
    shell.holes.push(...holes)
    const maskMat = happy ? f.paper : f.velvet
    function warp(geometry: THREE.BufferGeometry) {
      // Transform normals with the inverse transpose of the quadratic bend.
      const pos = geometry.attributes.position, normal = geometry.attributes.normal
      const n = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), nz = normal.getZ(i)
        pos.setZ(i, pos.getZ(i) + bend(x, y))
        n.set(normal.getX(i) + .556 * x * nz, normal.getY(i) + .23 * y * nz, nz).normalize()
        normal.setXYZ(i, n.x, n.y, n.z)
      }
    }
    const cut = stamp(shaped, maskMat, eye(), shell, .098, .035, 19)
    const flat = cut.geometry
    cut.geometry = new TessellateModifier(.291, 5).modify(flat)
    flat.dispose()
    warp(cut.geometry)
    // Interior velvet keeps the eye and mouth apertures dark and readable.
    for (const [i, path] of holes.entries()) {
      const shape = new THREE.Shape(path.getPoints(32))
      const inner = stamp(shaped, velvetLining, [0, 0, -.077], shape, .032, .027)
      warp(inner.geometry)
      const outline = path.getPoints(32).map((v): XYZ => [v.x, v.y, bend(v.x, v.y) + .078])
      line(shaped, f.gilt, outline, i === 2 ? .027 : .021, 49)
    }
    const rim = shell.getPoints(29).map((v): XYZ => [v.x, v.y, bend(v.x, v.y) + .089])
    line(shaped, f.gilt, rim, .038, 119)
    const nose = new THREE.Shape()
    nose.moveTo(0, .393); nose.lineTo(-.128, -.169)
    nose.quadraticCurveTo(-.135, -.254, 0, -.273)
    nose.quadraticCurveTo(.135, -.254, .128, -.169); nose.closePath()
    const sculpt = stamp(shaped, happy ? f.cream : f.red, [0, 0, .068], nose, .184, .024)
    const ns = sculpt.geometry.attributes.position
    for (let i = 0; i < ns.count; i++) ns.setZ(i, ns.getZ(i) - .289 * ns.getY(i))
    sculpt.geometry.computeVertexNormals()
    for (const k of [-1, 1]) {
      const h = Math.abs(.718)
      const cheek = pearl(shaped, happy ? f.pink : f.plum, [k * h, -.193, bend(h, -.193) + .092], .119, [1.18, .73, .21])
      cheek.rotation.y = k * .37
    }
    twinkle(shaped, happy ? f.red : f.gilt, [0, .877, bend(0, .877) + .081], .156)
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = k * (.241 + .145 * i)
      const y = .898 - .137 * x * x
      pearl(shaped, f.gold, [x, y, bend(x, y) + .081], .036, [1, 1, .652], 10)
    }
    return shaped
  }
  const comedy = mask(true), tragedy = mask(false)
  const ribbons = assembly(root, [0, 0, -1.019])
  for (const sign of [-1, 1]) {
    const ribbon = Array.from({ length: 77 }, (_, i): XYZ => {
      const t = i / 76
      return [1.97 * sign * cos(t * 3.65), sign * .703 + sign * .725 * sin(t * 3.65), .334 * sin(t * tau + .65)]
    })
    line(ribbons, f.gilt, ribbon, .043, 80)
  }
  return (time, p) => {
    comedy.position.set(-.822 - p * .051, .443 + .061 * sin(time * .872), .272)
    comedy.rotation.set(-.077, -.266 + sin(time * .622) * .047, .324 - .2 * p)
    tragedy.position.set(.913 + p * .139, -.28 - .07 * sin(time * .872), -.142)
    tragedy.rotation.set(.062, .188 - p * .224, -.19 + .127 * p)
    ribbons.rotation.z = .107 * sin(time * .526) - p * .166
  }
}

const makers: Record<string, (base: THREE.Group, finishes: Palette) => Animate> = {
  russian, languages, literature, art, design, media, music, theatre,
}
export function createWorld(subject: string) {
  const group = new THREE.Group()
  group.name = 'studio:' + subject
  const exhibit = assembly(group)
  const sculpt = assembly(exhibit)
  const move = (makers[subject] ?? makers.art)(sculpt, palette())
  move(0, 0)
  bake(sculpt)
  // An equal visual footprint across disciplines also keeps the mobile view legible.
  const bounds = new THREE.Box3().setFromObject(sculpt, true)
  const centre = bounds.getCenter(new THREE.Vector3())
  const size = bounds.getSize(new THREE.Vector3())
  sculpt.position.copy(centre).multiplyScalar(-1)
  const ratio = Math.min(3.88 / size.x, 3.638 / size.y, 3.63 / size.z)
  exhibit.scale.setScalar(ratio)
  const update = (time: number, progress: number) => {
    const t = time + progress * .66
    exhibit.position.y = .043 * sin(t * .747)
    exhibit.rotation.x = -.019 + .014 * sin(t * .572)
    move(t, progress)
  }
  update(0, 0)
  return { group, update }
}
