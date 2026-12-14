import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Three ways of reading: two points of ink change a word; a greeting travels
 * inside a pop-up letter; the paper of a poem becomes its own landscape.
 * The typography is part of the objects, not a HUD or a second animation clock.
 */
type XYZ = [number, number, number]
type Paint = (ctx: CanvasRenderingContext2D, width: number, height: number) => void
type Act = (seconds: number, progress: number) => void
const { sin, cos, PI, abs } = Math
const turn = PI * 2
const { smoothstep } = THREE.MathUtils
const step = (a: number, b: number, t: number) => smoothstep(t, a, b)
const sample = (n: number) => { const x = sin(n * 345.17 + 1.94) * 991.32; return x - Math.floor(x) }

function part(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function object(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
function finish(color: number, metalness = .12, roughness = .42, map?: THREE.Texture) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, map: map ?? null })
}
function join(shapes: THREE.BufferGeometry[]) {
  const geo = mergeGeometries(shapes)
  shapes.forEach(g => g.dispose())
  return geo
}
function relief(shape: THREE.Shape, depth: number, edge: number, resolution = 10) {
  return new THREE.ExtrudeGeometry(shape, {
    steps: 1, depth, bevelEnabled: edge > 0, bevelSize: edge, bevelThickness: edge,
    bevelSegments: 3, curveSegments: resolution,
  })
}
function tube(points: XYZ[], radius: number, steps = 32, sides = 6) {
  const path = new THREE.CatmullRomCurve3(points.map(xyz => new THREE.Vector3(...xyz)))
  return new THREE.TubeGeometry(path, steps, radius, sides)
}

// Everything needed for a subject lives and dies with it. There are no timers,
// image downloads or per-frame canvas redraws, including on the poster path.
class SetDesign {
  group = new THREE.Group()
  private textures: THREE.Texture[] = []
  private instanced: THREE.InstancedMesh[] = []
  private actions: Act[] = []

  paper(w: number, h: number, paint: Paint) {
    if (typeof document === 'undefined') return undefined
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    paint(ctx, w, h)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    this.textures.push(map)
    return map
  }

  copies(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geo, mat, count)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    this.instanced.push(mesh)
    parent.add(mesh)
    return mesh
  }

  animate(act: Act) { this.actions.push(act) }
  update(time: number, progress: number) { for (const act of this.actions) act(time, progress) }
  dispose() {
    this.textures.forEach(t => t.dispose())
    this.instanced.forEach(m => m.dispose())
  }
}

function grain(c: CanvasRenderingContext2D, w: number, h: number, intensity: number) {
  // Fibres and small dry flecks in the printing stock.
  c.save()
  c.globalAlpha = intensity
  for (let i = 0; i < w * h / 60; i++) {
    c.fillStyle = i % 2 ? '#280d10' : '#fff3cc'
    c.fillRect(sample(i) * w, sample(i + 18001) * h, 1 + sample(55 + i) * 4, .45 + sample(i + 5))
  }
  c.restore()
}

function halo(set: SetDesign, parent: THREE.Object3D, color: number, size: number, x: number, y: number, z: number) {
  const alphaMap = set.paper(128, 128, c => {
    const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, 'white')
    glow.addColorStop(.24, '#afafaf')
    glow.addColorStop(.6, '#494949')
    glow.addColorStop(1, 'black')
    c.fillStyle = glow
    c.fillRect(0, 0, 128, 128)
  })
  const mat = new THREE.MeshBasicMaterial({
    color, alphaMap: alphaMap ?? null, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  })
  const mesh = object(parent, new THREE.PlaneGeometry(size, size), mat, x, y, z)
  return { mesh, mat }
}

export function createWorld(subject: string) {
  const set = new SetDesign()
  if (subject === 'russian') letterpress(set)
  if (subject === 'languages') conversation(set)
  if (subject === 'literature') poem(set)
  set.update(0, 0)
  return set
}

// --- Русский язык · одна литера, два чтения ----------------------------------

/** A small original Cyrillic display cut, including the two unprinted counters. */
function printType() {
  const b = new THREE.Shape()
  b.moveTo(-.61, -.79)
  b.lineTo(-.61, -.74)
  b.bezierCurveTo(-.46, -.74, -.425, -.71, -.425, -.60)
  b.lineTo(-.425, .60)
  b.bezierCurveTo(-.425, .71, -.47, .74, -.61, .74)
  b.lineTo(-.61, .79)
  b.lineTo(.015, .79)
  b.bezierCurveTo(.375, .79, .53, .64, .53, .415)
  b.bezierCurveTo(.53, .223, .415, .095, .167, .045)
  b.bezierCurveTo(.428, .02, .601, -.122, .601, -.346)
  b.bezierCurveTo(.601, -.628, .393, -.79, .025, -.79)
  b.closePath()
  const top = new THREE.Path()
  top.moveTo(-.091, .069)
  top.bezierCurveTo(.105, .069, .19, .145, .19, .40)
  top.bezierCurveTo(.19, .657, .088, .733, -.091, .721)
  top.closePath()
  const bottom = new THREE.Path()
  bottom.moveTo(-.091, -.71)
  bottom.bezierCurveTo(.173, -.749, .241, -.605, .241, -.34)
  bottom.bezierCurveTo(.241, -.112, .172, .003, -.091, .003)
  bottom.closePath()
  b.holes.push(top, bottom)

  const s = new THREE.Shape()
  s.moveTo(.552, .795)
  s.lineTo(.552, .205)
  s.lineTo(.5, .205)
  s.bezierCurveTo(.43, .549, .283, .747, .04, .747)
  s.bezierCurveTo(-.168, .747, -.272, .51, -.272, .015)
  s.bezierCurveTo(-.272, -.481, -.153, -.71, .109, -.71)
  s.bezierCurveTo(.346, -.71, .487, -.566, .55, -.33)
  s.lineTo(.617, -.343)
  s.bezierCurveTo(.545, -.653, .345, -.82, .026, -.82)
  s.bezierCurveTo(-.397, -.82, -.645, -.475, -.645, -.019)
  s.bezierCurveTo(-.645, .428, -.389, .82, .041, .82)
  s.bezierCurveTo(.264, .82, .329, .714, .409, .714)
  s.quadraticCurveTo(.478, .714, .494, .795)
  s.closePath()

  const e = new THREE.Shape()
  e.moveTo(-.603, -.79)
  e.lineTo(-.603, -.739)
  e.quadraticCurveTo(-.432, -.734, -.432, -.617)
  e.lineTo(-.432, .617)
  e.quadraticCurveTo(-.432, .734, -.603, .739)
  e.lineTo(-.603, .79)
  e.lineTo(.516, .79)
  e.lineTo(.529, .326)
  e.lineTo(.48, .326)
  e.bezierCurveTo(.42, .62, .314, .715, .052, .715)
  e.lineTo(-.097, .715)
  e.lineTo(-.097, .058)
  e.bezierCurveTo(.149, .058, .202, .135, .23, .373)
  e.lineTo(.278, .373)
  e.lineTo(.278, -.32)
  e.lineTo(.23, -.32)
  e.bezierCurveTo(.2, -.09, .152, -.019, -.097, -.019)
  e.lineTo(-.097, -.714)
  e.lineTo(.057, -.714)
  e.bezierCurveTo(.337, -.714, .479, -.589, .55, -.242)
  e.lineTo(.6, -.242)
  e.lineTo(.565, -.79)
  e.closePath()
  return [b, s, e]
}

function engravedPlate(c: CanvasRenderingContext2D, w: number, h: number, shape: THREE.Shape) {
  const grad = c.createLinearGradient(0, 0, w * .55, h)
  grad.addColorStop(0, '#9e2933')
  grad.addColorStop(.46, '#57101f')
  grad.addColorStop(1, '#1a0a13')
  c.fillStyle = grad
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#d4945f'
  c.lineWidth = 2
  c.strokeRect(6, 6, w - 12, h - 12)
  c.strokeRect(10, 10, w - 20, h - 20)
  for (const x of [30, w - 30]) for (const y of [30, h - 30]) {
    c.fillStyle = '#dba06d'
    c.beginPath()
    c.arc(x, y, 10, 0, turn)
    c.fill()
    c.fillStyle = '#421920'
    c.save()
    c.translate(x, y)
    c.rotate(x + y)
    c.fillRect(-10, -1.65, 20, 3.3)
    c.restore()
  }
  c.save()
  c.shadowColor = '#100109c8'
  c.shadowBlur = 22
  c.shadowOffsetX = 12
  c.shadowOffsetY = 31
  c.fillStyle = '#220515c1'
  c.beginPath()
  for (const path of [shape, ...shape.holes]) {
    const points = path.getPoints(12)
    points.forEach((v, i) => {
      const x = w * (.5 + v.x / 1.302)
      const y = h * (.5 - (v.y - .195) / 2.392)
      if (!i) c.moveTo(x, y)
      else c.lineTo(x, y)
    })
    c.closePath()
  }
  c.fill('evenodd')
  c.restore()
  grain(c, w, h, .16)
}

function proofSheet(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#f9dba3'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#68251c'
  c.lineWidth = 2
  c.strokeRect(36, 34, w - 72, h - 68)
  c.strokeRect(42, 40, w - 84, h - 80)
  c.fillStyle = '#792b23'
  c.textAlign = 'center'
  c.font = 'italic 55px Georgia, serif'
  c.fillText('Сначала пришли все.', w / 2, 120)
  c.fillText('А потом всё изменилось.', w / 2, h - 83)
  for (const y of [151, h - 161]) c.fillRect(108, y, w - 216, 1.7)
  for (const x of [100, w - 100]) for (let i = 0; i < 61; i++) {
    const length = i % 10 ? i % 5 ? 7 : 12 : 22
    c.fillRect(x - length / 2, 202 + 10 * i, length, 1.4)
  }
  grain(c, w, h, .13)
}

function letterpress(set: SetDesign) {
  const stage = part(set.group)
  const brass = finish(0xd38c46, .83, .29)
  const ink = finish(0x390e21, .5, .32)
  const red = finish(0xf92222, .45, .19)
  const gold = finish(0xf3b568, .73, .22)
  const ivory = finish(0xffefd0, .34, .27)
  const scarlet = finish(0xff3424, .21, .23)
  scarlet.emissive.set(0xa71b0d)
  scarlet.emissiveIntensity = .28
  const typeCase = finish(0x702d22, .72, .29)
  const dryInk = new THREE.Color(0x4e1021)

  // Curved type specimens sit on two independent rollers at different depths.
  const alphabet = set.paper(2048, 512, (c, w, h) => {
    c.fillStyle = '#ebb779'
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 93px Georgia, "Times New Roman", serif'
    const letters = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 16; i++) {
        const letter = letters[(i + 16 * row) % letters.length]
        c.fillStyle = 'АЕЁИОУЫЭЮЯ'.includes(letter) ? '#ad1927' : '#2c1017'
        c.fillText(letter, 64 + i * 128, 71 + row * 128)
        c.fillStyle = '#aa473a'
        c.fillRect(i * 128, row * 128 + 9, 1.7, 110)
        c.fillRect(i * 128, row * 128, 128, 2)
      }
    }
    grain(c, w, h, .16)
  })
  const strip = finish(0xffffff, .21, .49, alphabet)
  const drum = new THREE.CylinderGeometry(.518, .518, 6.222, 72, 1, true).rotateZ(-PI / 2)
  const coords = drum.getAttribute('uv')
  for (let i = 0; i < coords.count; i++) coords.setXY(i, .094 + .812 * coords.getY(i), 1 - coords.getX(i))
  const rollers = [-1, 1].map(side => {
    const g = part(stage, 0, side * 2.45, -1.73)
    object(g, drum, strip)
    const metal = [-1, 1].flatMap(sign => [
      new THREE.CylinderGeometry(.554, .554, .102, 48).rotateZ(PI / 2).translate(3.094 * sign, 0, 0),
      new THREE.CylinderGeometry(.526, .526, .051, 48).rotateZ(PI / 2).translate(2.965 * sign, 0, 0),
      new THREE.CylinderGeometry(.256, .256, .086, 32).rotateZ(PI / 2).translate(3.34 * sign, 0, 0),
      new THREE.TorusGeometry(.396, .024, 8, 41).rotateY(PI / 2).translate(3.274 * sign, 0, 0),
    ])
    const endgrain = [-1, 1].flatMap(sign => [
      new THREE.CylinderGeometry(.487, .487, .129, 40).rotateZ(PI / 2).translate(3.208 * sign, 0, 0),
      new THREE.CylinderGeometry(.147, .147, .131, 9).rotateZ(PI / 2).translate(3.436 * sign, 0, 0),
    ])
    object(g, join(metal), gold)
    object(g, join(endgrain), ink)
    return g
  })
  const paper = finish(0xffffff, .02, .86, set.paper(1536, 1024, proofSheet))
  const proof = object(stage, new THREE.PlaneGeometry(5.96, 3.95), paper)
  const blocks = new THREE.Group()
  stage.add(blocks)
  const box = new RoundedBoxGeometry(1.383, 2.48, 1.38, 1, .055)
  const mount = new RoundedBoxGeometry(1.35, 2.442, .13, 1, .034)
  const rib = join([-.14, -.235, -.92, -1.17].map(z => new RoundedBoxGeometry(1.403, 2.512, .044, 1, .018).translate(0, 0, z)))
  const frame = new THREE.PlaneGeometry(1.302, 2.392)
  const letters = printType().map((shape, i) => {
    const die = part(blocks)
    const base = part(die)
    object(base, box, typeCase, 0, 0, -.78)
    object(base, rib, brass)
    object(base, mount, ink, 0, 0, -.036)
    const plaque = finish(0xffffff, .34, .46, set.paper(384, 672, (c, w, h) => engravedPlate(c, w, h, shape)))
    object(base, frame, plaque, 0, 0, .031)
    const mark = object(die, relief(shape, .28, .024), [i === 2 ? scarlet : ivory, gold], 0, -.195, .048)
    return { die, base, mark }
  })
  const caps = [-1, 1].map(sign => {
    const g = part(letters[2].die)
    object(g, new THREE.CylinderGeometry(.141, .153, .31, 32).rotateX(PI / 2), gold)
    object(g, new THREE.SphereGeometry(.144, 32, 12).scale(1, 1, .43), scarlet, 0, 0, .149)
    object(g, new THREE.TorusGeometry(.144, .012, 6, 30), red, 0, 0, .107)
    const flash = halo(set, stage, 0xff4c21, 2.4, 1.42 + sign * .235, .94, .46)
    return { g, sign, flash }
  })
  const particles = set.copies(stage, new THREE.OctahedronGeometry(1), gold, 92)
  const pose = new THREE.Object3D()
  set.animate((t, p) => {
    const align = step(0, .365, p)
    // Once the sheet has crossed the middle of the block, the two pale
    // metal letters carry ink. They must never turn ivory against ivory.
    const pull = step(.575, .834, p)
    const flatten = step(.642, .905, p)
    const print = step(.635, .751, p)
    const press = step(.49, .532, p) - step(.532, .635, p)
    stage.rotation.set(.132 - .241 * align + .189 * pull + .038 * sin(.55 * t), -.361 + .554 * align - .356 * pull, -.141 + .241 * align - .16 * pull)
    stage.position.set(-.093 + .071 * align, .029 + .048 * sin(.7 * t), .41 - .541 * align + .291 * pull - .188 * press)
    stage.scale.setScalar(.944 + .092 * align + .035 * pull)
    for (let i = 0; i < letters.length; i++) {
      const { die, mark, base } = letters[i]
      const a = step(i === 2 ? .05 : i * .03, .32 + .035 * (1 - i), p)
      const open = 1 - a
      die.position.set((i - 1) * (1.427 + open * .101), open * (i === 0 ? .426 : i === 1 ? -.368 : .149),
        open * (i === 0 ? -.646 : i === 1 ? .17 : -.312) - .055 * press * i)
      die.rotation.set(open * (i === 1 ? -.385 : .29), open * (.42 - .26 * i), open * (.21 * i - .19))
      base.position.z = -3.21 * step(.60, .885, p)
      base.visible = p < .925
      mark.scale.z = 1 - .975 * flatten
      mark.position.z = .048 - flatten * .028
    }
    ivory.color.set(0xffefd0).lerp(dryInk, print)
    gold.metalness = .73 - .5 * flatten
    scarlet.emissiveIntensity = .29 + .65 * press - .27 * flatten
    for (const { g, sign, flash } of caps) {
      const k = step(.265 + sign * .029, .519 + sign * .013, p)
      const flight = 1 - k
      g.position.set(sign * .242 + flight * (sign * .657 - .942), .92 + flight * (.405 + sign * .139) + .342 * sin(k * PI),
        .199 + 1.173 * flight - .175 * flatten)
      g.rotation.set(flight * .36, flight * sign * .93, 0)
      const size = 1 + .58 * flight
      g.scale.set(size, size, size * (1 - .98 * flatten))
      flash.mat.opacity = .39 * (step(.45, .53, p) - step(.53, .67, p))
    }
    // Feed the paper through the lower cylinder. The leading edge cannot
    // jump across a crop while the sheet is only just entering.
    proof.position.set(0, -1.97 * (1 - pull), -.188 + .188 * pull)
    proof.scale.y = .001 + .999 * pull
    proof.visible = p > .575
    for (const [i, roller] of rollers.entries()) {
      const sign = i * 2 - 1
      roller.rotation.x = i + sign * (p * 5.1 + .045 * sin(t))
      roller.position.y = sign * (2.142 + .307 * pull)
      roller.position.z = -1.243 + 1.172 * pull
    }
    const burst = step(.51, .79, p)
    for (let i = 0; i < particles.count; i++) {
      const a = sample(i) * turn
      const r = .22 + (1.037 + sample(i + 68) * 1.416) * Math.pow(burst, .6)
      const s = (.009 + sample(i + 12) * .028) * sin(PI * burst)
      pose.position.set(1.42 + cos(a) * r, .9 + sin(a) * r - burst * burst, .5 + burst * sample(i + 4))
      pose.rotation.set(3 * burst + a, i, 5 * burst + i)
      pose.scale.set(s, s * 2.16, s)
      pose.updateMatrix()
      particles.setMatrixAt(i, pose.matrix)
    }
    particles.visible = burst > 0 && burst < 1
    particles.instanceMatrix.needsUpdate = particles.visible
  })
}

// --- Иностранные языки · три письма, один смысл -----------------------------

// Keep the entire engraved miniature in a handful of draw calls. Each rigid
// piece (including the moving bus, clock and mill) owns one batch per finish.
function inlay(root: THREE.Group) {
  const byFinish = new Map<THREE.Material, THREE.BufferGeometry[]>()
  function place(m: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number) {
    const corners = g.index ? g.toNonIndexed() : g
    if (corners !== g) g.dispose()
    corners.translate(x, y, z)
    if (!byFinish.has(m)) byFinish.set(m, [])
    byFinish.get(m)!.push(corners)
  }
  function block(m: THREE.Material, at: XYZ, size: XYZ, edge = 0, angle = 0) {
    const g = edge ? new RoundedBoxGeometry(...size, 1, edge) : new THREE.BoxGeometry(...size)
    place(m, g.rotateZ(angle), ...at)
  }
  function disk(m: THREE.Material, at: XYZ, r: number, depth: number, count = 24) {
    place(m, new THREE.CylinderGeometry(r,r,depth,count).rotateX(PI/2), ...at)
  }
  function close() {
    byFinish.forEach((parts, m) => object(root, join(parts), m))
    byFinish.clear()
  }
  return { place, block, disk, close }
}

const post = () => ({
  brass: finish(0xf6b655,.649,.228), ink: finish(0x0b283c,.341,.238),
  sky: finish(0x359d9a,.232,.263), shade: finish(0x0c695f,.218,.29),
  cream: finish(0xffeac8,.057,.412), sand: finish(0xdb8752,.089,.417),
  red: finish(0xc73320,.15,.304), tile: finish(0x8b281d,.147,.293),
})
type Colours = ReturnType<typeof post>
type Postcard = (t: number, p: number, open: number) => void

function london(scene: THREE.Group, m: Colours): Postcard {
  const a = inlay(scene)
  const x = -1.707
  a.block(m.sand,[x,1.18,0],[.892,2.66,.753],.033)
  for (const side of [-1,1]) {
    a.block(m.brass,[x+.442*side,1.421,.344],[.051,2.87,.082])
    a.place(m.ink,new THREE.ConeGeometry(.093,.447,4),x+.431*side,2.792,.331)
  }
  for (let j=-2;j<=2;j++) {
    a.block(m.ink,[x+.157*j,.648,.383],[.068,1.18,.036])
    a.block(m.cream,[x+.157*j,.653,.407],[.025,1.139,.009])
  }
  for (const y of [.069,1.247,1.361,2.419,2.563])
    a.block(m.brass,[x,y,0],[1.031,.066,.827],.016)
  a.block(m.shade,[x,1.883,.367],[.891,.968,.127],.026)
  a.disk(m.brass,[x,1.887,.461],.445,.074,48)
  a.disk(m.cream,[x,1.887,.506],.397,.031,48)
  for (let j=0;j<12;j++) {
    const r = j*PI/6
    a.block(m.ink,[x+.334*sin(r),1.887+.334*cos(r),.533],[.028,j%3 ? .058 : .098,.021],0,-r)
  }
  for (const [y, r, top, h] of [[2.767,.677,.312,.448],[3.077,.312,.275,.173],[3.369,.346,0,.51]])
    a.place(m.shade,new THREE.CylinderGeometry(top,r,h,4).rotateY(PI/4),x,y,0)
  a.place(m.brass,new THREE.CylinderGeometry(.018,.039,.324,10),x,3.603,0)
  const hands = part(scene,x,1.887,.553)
  object(hands,new THREE.BoxGeometry(.039,.274,.031),m.ink,0,.106)
  a.block(m.ink,[x-.081,1.954,.555],[.051,.21,.031],0,.879)
  a.disk(m.red,[x,1.887,.581],.051,.038)
  // Parliament's repeated piers are interrupted by the moving double-decker.
  a.block(m.sand,[.68,.6,-.47],[3.433,1.351,.627],.041)
  for (let j=0;j<10;j++) {
    const u = -.843+.34*j
    a.block(m.shade,[u,.722,-.143],[.187,.952,.041],.012)
    a.block(m.brass,[u+.167,.764,-.116],[.056,1.489,.063])
    a.place(m.brass,new THREE.ConeGeometry(.073,.266,4),u+.167,1.557,-.115)
  }
  for (const y of [.699,1.223]) a.block(m.cream,[.658,y,-.096],[3.443,.044,.089])
  a.close()
  const bus = part(scene,.73,.193,.457)
  const b = inlay(bus)
  b.block(m.red,[0,.458,0],[2.073,1.052,.52],.114)
  b.block(m.cream,[0,.518,.26],[2.021,.056,.018])
  for(let j=0;j<6;j++) for(const y of [.306,.756])
    b.block(m.ink,[-.817+.329*j,y,.265],[.248,.296,.034],.021)
  for (const side of [-1,1]) {
    b.disk(m.ink,[side*.649,.023,.173],.189,.241)
    b.disk(m.brass,[side*.649,.023,.305],.089,.022)
  }
  b.close()
  return (t,p,open) => {
    hands.rotation.z = -.628-.26*sin(t*.829)-p*11.7
    bus.position.x = .861+.624*sin(.711*t-.762)+.816*(1-open)
  }
}

function towers(scene: THREE.Group, m: Colours): Postcard {
  const a = inlay(scene)
  // Turned finials and spiral enamel ribs catch the light as the fold rises.
  const bulb = [[.281,0],[.443,.071],[.545,.273],[.533,.432],[.427,.613],[.186,.769],[.063,.923],[.024,1.052],[0,1.073]]
  for (const [x,h,size,tone] of [[-1.437,1.294,.879,0],[1.446,1.424,.973,1],[0,1.931,1.321,2]]) {
    const z = tone===2 ? -.201 : .081
    const wall = tone===2 ? m.cream : m.red
    const colour = [m.shade,m.red,m.brass][tone]
    a.place(wall,new THREE.CylinderGeometry(.517*size,.596*size,h,8),x,h/2,z)
    for (let j=-1;j<=1;j++) {
      const angle=j*PI/4
      a.place(m.ink,new RoundedBoxGeometry(.164*size,.533,.086,1,.029).rotateY(angle),x+.511*size*sin(angle),h-.378,z+.495*size*cos(angle))
    }
    for (const f of [.39,.946,1.017]) a.place(m.brass,new THREE.CylinderGeometry(.584*size,.597*size,.073,8),x,h*f,z)
    const points = bulb.map(([r,y])=>new THREE.Vector2(r*size,y*size))
    a.place(colour,new THREE.LatheGeometry(points,32),x,h,z)
    for (let k=0;k<10;k++) {
      const edge = bulb.slice(0,-1).map(([r,y]) => {
        const angle=turn*k/10+1.297*y
        return [r*size*sin(angle),y*size,r*size*cos(angle)] as XYZ
      })
      a.place(tone===1 ? m.cream : tone===2 ? m.sand : m.brass,tube(edge,(tone===1 ? .048 : .026)*size,18,5),x,h,z)
    }
    a.place(m.brass,new THREE.SphereGeometry(.07,12,8),x,h+1.076*size,z)
    a.place(m.brass,new THREE.ConeGeometry(.051,.339,8),x,h+1.254*size,z)
  }
  a.block(m.red,[0,.318,.732],[5.283,.977,.277],.039)
  for (let j=-9;j<=9;j++) a.block(m.red,[j*.276,.898,.732],[.181,.301,.269],.019)
  a.block(m.brass,[0,.667,.883],[5.212,.063,.062])
  a.block(m.cream,[0,.329,.948],[.946,.957,.149],.044)
  a.block(m.ink,[0,.186,1.042],[.55,.641,.112])
  a.disk(m.ink,[0,.486,1.042],.274,.112)
  a.close()
  const star = part(scene,0,3.766,-.204)
  const outline = new THREE.Shape()
  for(let j=0;j<10;j++) {
    const radius = j%2 === 0 ? .183 : .081
    outline[j===0?'moveTo':'lineTo'](radius*sin(j*PI/5),radius*cos(j*PI/5))
  }
  outline.closePath()
  object(star,relief(outline,.041,.012),m.brass)
  return (t,p) => { star.rotation.y = .864*sin(t*1.13)+p*turn }
}

function molino(scene: THREE.Group, m: Colours): Postcard {
  const a = inlay(scene)
  const x = -1.271
  a.place(m.cream,new THREE.CylinderGeometry(.576,.851,2.058,32),x,.974,0)
  a.place(m.tile,new THREE.ConeGeometry(.779,.752,28),x,2.291,0)
  a.place(m.red,new THREE.CylinderGeometry(.757,.757,.117,28),x,1.953,0)
  for (const side of [-1,1]) {
    a.block(m.shade,[x+.437*side,.757,.541],[.187,.36,.079],.027)
    a.block(m.brass,[x+.437*side,1.409,.504],[.132,.181,.091])
  }
  a.block(m.ink,[x,.392,.816],[.461,.88,.141],.044)
  // Low courtyard and cypresses, seen through a row of arched openings.
  a.block(m.sand,[1.181,.545,-.298],[3.179,1.346,.41],.031)
  for (let i=0;i<4;i++) {
    const center = .131 + i*.68
    a.block(m.tile,[center,.349,-.079],[.51,.883,.092])
    a.disk(m.tile,[center,.779,-.079],.254,.092)
    a.block(m.cream,[center+.331,.519,.051],[.12,1.152,.139])
  }
  a.block(m.red,[1.191,1.193,-.157],[3.327,.206,.542],.071)
  a.block(m.brass,[1.191,1.039,.107],[3.198,.065,.029])
  for(const [at,h] of [[1.782,2.16],[2.267,1.785]]) {
    a.place(m.shade,new THREE.SphereGeometry(1,18,12).scale(.254,h*.44,.299),at,h*.57,-.629)
  }
  a.disk(m.brass,[.614,1.819,-.993],.74,.08,44)
  a.close()
  const rotor = part(scene,x,1.839,.834)
  const vanes = inlay(rotor)
  for (let j=0;j<4;j++) {
    const angle=PI*j/2
    const slat=(u:number,v:number,w:number,h:number) =>
      vanes.block(m.ink,[u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle),0],[w,h,.052],0,angle)
    slat(0,.846,.077,1.782)
    slat(.346,1.032,.047,1.367)
    for(let k=0;k<8;k++) slat(.172,.361+.19*k,.371,.043)
  }
  vanes.disk(m.brass,[0,0,.043],.184,.124)
  vanes.disk(m.red,[0,0,.112],.091,.077)
  vanes.close()
  return (t,p) => { rotor.rotation.z = .893-.294*t-(p-.85)*4.19 }
}

function banner(set: SetDesign, phrase: string, light: string, dark: string, back: boolean) {
  const map = set.paper(1024, 288, (c, w, h) => {
    if (back) { c.translate(0, h); c.scale(1, -1) }
    const wash = c.createLinearGradient(0, 0, w, .4 * h)
    wash.addColorStop(0, dark)
    wash.addColorStop(.177, light)
    wash.addColorStop(.833, light)
    wash.addColorStop(1, dark)
    c.fillStyle = wash
    c.fillRect(0, 0, w, h)
    c.fillStyle = dark
    c.fillRect(0, 16, w, 3)
    c.fillRect(0, h - 19, w, 3)
    c.textAlign = 'center'
    c.font = 'italic bold 227px Georgia, "Times New Roman", serif'
    c.fillText(phrase, .5 * w, h * .73, w * .724)
    grain(c, w, h, .079)
  })
  const mat = finish(0xffffff, .09, .54, map)
  mat.side = back ? THREE.BackSide : THREE.FrontSide
  return mat
}

function conversation(set: SetDesign) {
  const stage = part(set.group)
  const m = post()
  const holder = part(stage)
  holder.scale.x = 1.127
  const mail = inlay(holder)
  mail.block(m.brass,[0,-1.604,.009],[6.598,2.269,2.426],.102)
  mail.block(m.cream,[0,-1.613,.019],[6.634,2.163,2.466],.073)
  mail.block(m.shade,[0,-.467,.014],[6.317,.071,2.209],.033)
  // Air-mail chevrons on both edges and scored diagonal folds.
  for (const side of [-1,1]) {
    for (let i=-12;i<=12;i++)
      mail.block(i%2 ? m.sky : m.red,[i*.253,-1.587+side*.938,1.259],[.113,.222,.017],0,-.584)
    mail.block(m.sand,[side*2.661,-1.106,1.269],[1.505,.023,.029],0,side*.624)
    mail.block(m.sand,[side*2.661,-2.037,1.269],[1.491,.023,.029],0,-side*.647)
    mail.disk(m.brass,[side*2.718,-1.597,1.289],.171,.064)
    mail.disk(m.shade,[side*2.718,-1.597,1.334],.111,.045)
  }
  mail.close()
  const cities = [london,towers,molino].map(build => {
    const pop = part(stage,0,-.466,0)
    return { pop, animate: build(pop,m) }
  })
  const signs = [
    banner(set,'Hello!','#b3f3de','#103342',false),
    banner(set,'Привет!','#ffe4a0','#481638',true),
    banner(set,'¡Hola!','#ffd4b1','#621835',false),
  ]
  const structure = new THREE.PlaneGeometry(1,1,90,6)
  const pos = structure.getAttribute('position') as THREE.BufferAttribute
  pos.setUsage(THREE.DynamicDrawUsage)
  const strips = signs.map(sign => object(stage,structure,sign))
  strips.forEach(mesh=>{mesh.frustumCulled=false})
  const letter = part(stage)
  // Four facets of a paper glider, with an inked underside.
  const tip: XYZ = [1.135,0,0]
  for(const side of [-1,1]) {
    const tail: XYZ[] = [[-.599,-.369,0],[-.506,.027,side*.112],[-.991,.24,side*.748]]
    const colours = [0xd2673f,side>0?0xf0b666:0xfff3ce]
    for(let i=0;i<2;i++) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.Float32BufferAttribute([...tail[i],...tail[i+1],...tip],3))
      geo.computeVertexNormals()
      const paper = finish(colours[i],.073,.517)
      paper.side = THREE.DoubleSide
      object(letter,geo,paper)
    }
    object(letter,tube([tail[2],tip],.021,4),m.red)
    object(letter,tube([tail[0],tail[1],tail[2]],.019,8),m.ink)
  }
  set.animate((t,p) => {
    const route = step(.197,.425,p) + step(.592,.822,p)
    const flight = sin(PI*route)
    const air = sin(1.27*t+p*turn)
    const loop = step(.243,.389,p)+step(.637,.782,p)
    const swoop = sin(loop*PI)**2
    for (const [i,{pop,animate}] of cities.entries()) {
      const d = route-i
      const open = 1-step(.039,.754,abs(d))
      pop.visible = open > .002
      if(!pop.visible)continue
      // The next miniature rises corner first. Moving backwards puts it
      // exactly back into its own slot, with no dissolve between towns.
      const fold = 1-open
      pop.position.set(-2.417*d*fold,-.472-.308*fold,.074-.191*fold)
      pop.scale.set(1-.459*fold,open,1-.711*fold)
      pop.rotation.set(.164*d*fold,.141*d+.018*sin(.81*t+i),.059*d*fold)
      animate(t,p,open)
    }
    const windward = step(1.46,1.92,route)
    letter.position.set(1.514+.985*sin(route*PI/2)+.176*cos(t*.911)-4.22*swoop+.49*windward,
      2.044-1.062*swoop+.292*sin(turn*loop)+.121*air+.152*windward,.669+1.416*swoop)
    letter.rotation.set(.659+.156*air,.237*cos(route*PI),.357+.107*air+turn*loop)
    letter.scale.setScalar(1+.352*swoop)
    stage.rotation.set(.123+.026*cos(.632*t),-.184*cos(route*PI)+.037*sin(t*.694),.039*cos(route*PI)+.023*flight)
    strips[0].visible=p<=.519
    strips[2].visible=p>.519
    for(let i=0;i<pos.count;i++) {
      const u=(i%91)/45-1
      const v=.638*(1-Math.floor(i/91)/3)
      // A reply travels left to right, then back from the other margin.
      const hinge=step(.22+u*.073,.376+u*.073,p)+step(.641-u*.068,.768-u*.068,p)
      const angle=PI*hinge+.094*sin(u*PI+.791*t)
      pos.setXYZ(i, 2.806*u, -1.582+v*cos(angle)+.034*sin(4.71*u+1.046*t),
        1.466+(.211+.247*flight*flight)*(1-u*u)+.672*sin(angle)**2+v*sin(angle))
    }
    pos.needsUpdate=true
    structure.computeVertexNormals()
  })
}

// --- Литература · лист разбирается на строки, строки становятся морем ---------

const verse = [
  'Белеет парус одинокий',
  'В тумане моря голубом!..',
  'Что ищет он в стране далёкой?',
  'Что кинул он в краю родном?..',
]
function typeset(line: number): Paint {
  return (ctx, w, h) => {
    // The fold, unprinted gutter and laid stock continue across all six
    // strips. Keep the larger inner margin when the lines become waves.
    const stock = ctx.createLinearGradient(0, 0, w, 0)
    stock.addColorStop(0, '#804737'); stock.addColorStop(.05, '#cd945f')
    stock.addColorStop(.13, '#ffe4bf'); stock.addColorStop(.68, '#ffe8c7')
    stock.addColorStop(1, '#f4cf9f')
    ctx.fillStyle = stock
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#7b3e31'
    for (const x of [112, w - 41]) ctx.fillRect(x, 0, 2, h)
    ctx.fillStyle = '#bf7b48'
    for (const x of [103, w - 32]) ctx.fillRect(x, 0, 1, h)
    ctx.textAlign = 'center'
    const center = w * .536
    if (line === 0) {
      ctx.fillStyle = '#9b2d1f'
      ctx.fillRect(112, 38, w - 152, 3)
      ctx.fillRect(103, 30, w - 134, 1)
      ctx.font = 'italic 56px Georgia, serif'
      ctx.fillText('М. Ю. Лермонтов', center, 125)
      ctx.font = 'bold italic 206px Georgia, "Times New Roman", serif'
      ctx.fillText('Парус', center, 305)
    } else if (line <= 4) {
      ctx.fillStyle = '#171126'
      ctx.font = 'italic 81px Georgia, "Times New Roman", serif'
      ctx.fillText(verse[line - 1], center, h * .729, .742 * w)
    } else {
      ctx.fillRect(103, h - 30, w - 134, 1)
      ctx.fillStyle = '#7b3e31'
      ctx.fillRect(112, h - 38, w - 152, 3)
      ctx.font = 'italic 44px Georgia, serif'
      const date = w * .304
      ctx.fillText('1832', date, h * .47)
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
        ctx.strokeStyle = '#8b5949'; ctx.lineWidth = j === 0 ? 2 : 1
        ctx.beginPath()
        for (let k = 0; k < 101; k++) ctx.lineTo(date + side * (68 + k), h * .368 + j * 7 + sin(k * .13) * 3)
        ctx.stroke()
      }
    }
    grain(ctx, w, h, .148)
  }
}

function woodcut(dark: boolean): Paint {
  return (ctx, w, h) => {
    // The ink lives on the reverse side of the sheet.
    ctx.translate(0, h)
    ctx.scale(1, -1)
    ctx.fillStyle = dark ? '#082041' : '#1a6c85'
    ctx.fillRect(0, 0, w, h)
    for (let j = 0; j < 19; j++) {
      ctx.strokeStyle = j < 2 ? '#f5d7a1' : j % 4 === 1 ? '#93d7d9' : '#47a2bd'
      ctx.lineWidth = j === 0 ? 8 : j === 1 ? 4 : 1 + sample(j) * 2.4
      ctx.beginPath()
      for (let x = 0; x <= w; x += 2) {
        ctx.lineTo(x, 6 + j * 12 + sin(.028 * x + j * .45) * (j > 2 ? 6 : 1))
      }
      ctx.stroke()
    }
    grain(ctx, w, h, .24)
    ctx.fillStyle = dark ? '#082041' : '#1a6c85'
    ctx.fillRect(0, .807 * h, w, .2 * h)
  }
}

function seaPhase(u: number, i: number, t: number, p: number) {
  return u * 13.77 - (8.67 * p + .49 * t) + i * 2.23
}
function tide(phase: number, height: number) {
  return height * (sin(phase) - .34 * cos(phase * 2.12) + .21 * sin(phase * 3.13))
}

const pageCamber = (u: number) => .09 - .37 * u * u + .057 * cos(3 * u + .5)

/** Before the first gust the short edges of the signatures and the linen
 * cover are visible under the poem. The open volume leaves with the gutter,
 * not with the loose strips of text. */
function binding(set: SetDesign, stage: THREE.Group): Act {
  const book = part(stage)
  const linen = finish(0x832f26, .03, .76, set.paper(192, 256, (c, w, h) => {
    c.fillStyle = '#fef1d4'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#81372577'
    for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h)
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1)
  }))
  const gilding = finish(0xe4a153, .52, .33)
  const layers = (width: number, height: number, z: number, thickness: number) => {
    const geo = new THREE.BoxGeometry(width, height, thickness, 48, 1, 1)
    const a = geo.attributes.position
    for (let j = 0; j < a.count; j++) a.setZ(j, a.getZ(j) + z + pageCamber(a.getX(j) / 2.4))
    geo.computeVertexNormals()
    return geo
  }
  object(book, layers(5.114, 4.22, -.394, .097), linen, -.084, -.085)
  const edges = Array.from({ length: 5 }, (_, i) =>
    layers(4.99 - i * .031, 4.064 - i * .026, -.322 + i * .043, .039)
      .translate(-.044 + .008 * i, -.073, 0))
  object(book, join(edges), finish(0xe6b880, .06, .67))
  object(book, new RoundedBoxGeometry(.229, 4.214, .416, 3, .089), linen, -2.518, -.085, -.548)
  object(book, join([-1.83, -1.67, -.976, .895, 1.53, 1.69].map(y =>
    new RoundedBoxGeometry(.236, .022, .426, 2, .009).translate(-2.518, y, -.548))), gilding)
  return (_, p) => {
    const tuck = step(.006, .17, p)
    book.visible = tuck < .998
    book.position.set(-tuck * .19, -2.62 * tuck, -3.22 * tuck)
    book.rotation.x = tuck * .42
    book.scale.y = 1 - .91 * tuck
  }
}

function pages(set: SetDesign, stage: THREE.Group) {
  const blues = [false, true].map(shade => {
    const m = finish(0xffffff, .08, .68, set.paper(1536, 224, woodcut(shade)))
    m.side = THREE.BackSide
    return m
  })
  const engraving = finish(0xffffff, .07, .63, set.paper(896, 280, (ctx, w, h) => {
    ctx.fillStyle = '#17576d'
    ctx.fillRect(0, 0, w, h)
    for (let j = -1; j < 32; j++) {
      ctx.strokeStyle = j % 4 === 0 ? '#ffd792' : '#8bd0d7'
      ctx.lineWidth = j % 4 === 0 ? 2.8 : 1.5
      ctx.beginPath()
      for (let x = 0; x <= w; x += 3) ctx.lineTo(x, 7 + 9 * j + 2.7 * sin(x * .085 + j * .68))
      ctx.stroke()
    }
  }))
  engraving.side = THREE.BackSide
  const space = .464
  const spread = [
    { y: 1.218, height: 1.38, sea: .173, depth: -1.844 },
    { y: .296, height: space, sea: -.937, depth: .847 },
    { y: -.168, height: space, sea: -1.397, depth: .847 },
    { y: -.632, height: space, sea: -.704, depth: -.846 },
    { y: -1.096, height: space, sea: -1.117, depth: .581 },
    { y: -1.678, height: .7, sea: -2.359, depth: 1.114 },
  ]
  return spread.map(({ y, height, sea, depth }, i) => {
    const rows = i === 0 ? 26 : 6
    const sheet = new THREE.PlaneGeometry(1, 1, 106, rows)
    const pos = sheet.getAttribute('position') as THREE.BufferAttribute
    pos.setUsage(THREE.DynamicDrawUsage)
    const mat = finish(0xffffff, .03, .79, set.paper(1280, i === 0 ? 388 : i === 5 ? 192 : 128, typeset(i)))
    const front = object(stage, sheet, mat)
    front.frustumCulled = false
    const printed = i === 1 || i === 2
    // The lines forming the waves return as the two questions. Turn each
    // printed ribbon over in the wind instead of cross-fading the lettering.
    const reverse = printed ? finish(0xffffff, .03, .79, set.paper(1280, 128, (ctx, w, h) => {
      ctx.translate(0,h); ctx.scale(1,-1)
      typeset(i+2)(ctx,w,h)
    })) : i === 0 ? engraving : blues[i % 2]
    reverse.side = THREE.BackSide
    const back = object(stage, sheet, reverse)
    back.frustumCulled = false
    return (t: number, p: number) => {
      const storm = step(.615, .925, p)
      const heading = i === 0
      // The final lines dive from the foot of the page, then turn over.
      // Widen the engraved waves only once the type is out of sight.
      const lag = .014 * (5 - i)
      const open = heading ? step(.024, .471, p) : printed ? step(.092, .382, p) : step(.064 + lag, .366 + lag, p)
      const seaWidth = i < 3 ? open : step(.164, .413, p)
      const dive = i < 3 ? 0 : step(.064, .22, p) * (1 - step(.22, .415, p)) * (i === 3 ? .143 : i === 4 ? .331 : .461)
      const waveHeight = printed ? .089 + .078 * storm : i === 4 ? .201 + .257 * storm : i === 5 ? .139 + .147 * storm : .251 + .261 * storm
      const spin = heading ? open * PI : printed ? 0 : PI * step(.061 + lag, .209 + lag, p)
      const destY = sea + (printed ? .061 : i === 5 ? .09 : .196) * storm
      front.visible = !heading || open < .991
      back.visible = front.visible
      if (!front.visible) return
      const leaf = 1 - step(.014, .19, p)
      // The breeze lifts the free corner in a cylinder rather than stretching
      // the print. Its engraved reverse previews the sea under the poem.
      const fold = 3.94 - .84 * (.5 - .5 * cos(1.58 * t + .26))
      const turning = sin(open * PI)
      for (let col = 0; col <= 106; col++) {
        const u = col / 53 - 1
        const phase = printed ? u * 5.13 - (8.67 * p + .49 * t) + .27 : seaPhase(u, i, t, p)
        const power = .74 + abs(u) * .551
        const swell = tide(phase, waveHeight * power)
        const gust = .033 * u + .024 * (i - 1)
        const bend = printed ? PI * step(.537 + gust,.671 + gust,p) :
          spin + sin(seaWidth * PI) * .92 * u + .257 * seaWidth * sin(phase)
        const foreground = printed ? .71 * step(.292, .499, p) : 0
        const width = printed ? .325 + .496 * u ** 14 : heading ? .292 : i === 5 ? 1.023 : 1.462
        const x = u * (2.4 + seaWidth * width) * (printed ? 1 - .105 * turning : 1)
        const curl = pageCamber(u)
        const free = leaf * (.5 + .5 * u)
        for (let row = 0; row <= rows; row++) {
          const v = .5 - row / rows
          const taper = 1 - seaWidth * u ** 8 * (printed ? .23 : .815)
          const length = (height + seaWidth * (printed ? .006 : .708)) * taper
          const line = v * length
          const paperY = y + v * height
          const pressure = 1.92 * t - 2.68 * u + .62 * paperY
          const wind = free * (.12 * sin(pressure) + .039 * cos(1.23 * t + u * 3.1 - paperY) + .068)
          const d = heading && leaf ? Math.max(0, (u * 2.4 + paperY - fold) * Math.SQRT1_2) : 0
          const theta = Math.min(2.68, d / .168), over = d - .168 * theta
          const roll = leaf * Math.SQRT1_2 * (.168 * sin(theta) + over * cos(theta) - d)
          const lift = leaf * (.168 * (1 - cos(theta)) + over * sin(theta))
          const lip = seaWidth * (i === 5 ? .383 : i === 4 ? .185 : .086) * u ** 4
          const rollOut = heading ? .991 * step(.684, .989, open) : 0
          pos.setXYZ(row * 107 + col,
            x * (1 - rollOut) + (printed ? 0 : .143) * open * cos(phase) * line + roll - .29 * wind,
            y + (destY - y + swell) * open + line * cos(bend) * (1 - rollOut) - dive + lip + roll + .063 * free * sin(pressure - .86),
            foreground + curl + (depth - curl + .117 * cos(phase)) * open + line * sin(bend) + (printed ? .49 : -.336) * turning * (1 - u * u) + wind + lift)
        }
      }
      pos.needsUpdate = true
      sheet.computeVertexNormals()
    }
  })
}

function etchedSun(set: SetDesign, stage: THREE.Group) {
  const g = part(stage, -.487, .54, -2.063)
  const map = set.paper(768, 768, (ctx, w, h) => {
    const sunset = ctx.createLinearGradient(0, 0, 0, h)
    sunset.addColorStop(0, '#ffdb91')
    sunset.addColorStop(.38, '#ff8b41')
    sunset.addColorStop(.86, '#dd3121')
    sunset.addColorStop(1, '#ac1b2b')
    ctx.fillStyle = sunset
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#8a153093'
    for (let j = 0; j < 94; j++) ctx.fillRect(0, 8 * j, w, .4 + 5.4 * (j / 94) ** 2)
    ctx.strokeStyle = '#ffd49d'
    for (const radius of [359, 368, 373]) {
      ctx.beginPath()
      ctx.arc(384, 384, radius, 0, turn)
      ctx.stroke()
    }
    grain(ctx, w, h, .19)
  })
  object(g, new THREE.CircleGeometry(1.71, 108), new THREE.MeshBasicMaterial({ map: map ?? null, toneMapped: false }))
  const rays = join(Array.from({ length: 107 }, (_, j) => {
    const l = j % 3 === 0 ? .31 + .27 * sample(j) : .064 + .093 * sample(j)
    return new THREE.PlaneGeometry(.008, l).translate(0, 1.77 + l * .5, 0).rotateZ(j * turn / 107)
  }))
  const glimmer = object(g, rays, new THREE.MeshBasicMaterial({ color: 0xffc28b, transparent: true, opacity: .63, depthWrite: false }))
  halo(set, g, 0xff672e, 7.79, 0, 0, -.16).mat.opacity = .61
  const gull = new THREE.Shape()
  gull.moveTo(-1, .27)
  gull.quadraticCurveTo(-.25, .234, 0, -.111)
  gull.quadraticCurveTo(.456, .27, 1, .187)
  gull.quadraticCurveTo(.23, .125, 0, -.324)
  gull.quadraticCurveTo(-.405, .055, -1, .27)
  const birds = set.copies(stage, new THREE.ShapeGeometry(gull, 6), finish(0x1a1223), 9)
  const model = new THREE.Object3D()
  return (t: number, p: number) => {
    const rise = step(.046, .352, p)
    const fall = step(.63, 1, p)
    g.position.set(-.743 + fall * 1.02, -2.395 + rise * 3.005 - .106 * fall, -2.063)
    g.scale.setScalar(.764 + .224 * rise + .398 * fall)
    glimmer.rotation.z = .36 * p + .013 * t
    g.visible = birds.visible = rise > .014
    for (let j = 0; j < birds.count; j++) {
      const s = .086 + sample(j + 22) * .122
      const a = j * 2.33 + t * 1.2
      model.position.set(1.263 - p * 5 + sample(j) * 1.433 + .079 * sin(a),
        .501 + .928 * sample(j + 7) + .66 * p + .051 * sin(a), -1.883 + .63 * sample(j + 4))
      model.scale.set(s, s * (1.01 + .576 * cos(a * 2)), s)
      model.rotation.z = -.37 + sample(j + 1) * .74
      model.updateMatrix()
      birds.setMatrixAt(j, model.matrix)
    }
    birds.instanceMatrix.needsUpdate = true
  }
}

function windSail(set: SetDesign, rig: THREE.Group, side: number) {
  const linen = set.paper(512, 640, (ctx, w, h) => {
    const light = ctx.createLinearGradient(0, 0, w, .29 * h)
    light.addColorStop(0, '#cd905a')
    light.addColorStop(.105, '#fae8c5')
    light.addColorStop(.64, '#ffeec7')
    light.addColorStop(1, '#cd864f')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#a8603b'
    ctx.setLineDash([6, 6])
    for (let i = 1; i < 7; i++) {
      ctx.beginPath()
      ctx.moveTo(.5 * w, 0)
      ctx.lineTo(i * w / 7, h)
      ctx.stroke()
    }
    ctx.fillStyle = '#9d4c38'
    for (const y of [546, 621]) ctx.fillRect(0, y, w, 2)
    if (side < 0) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
      ctx.font = 'italic bold 102px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#b03122'
      ctx.fillText('Парус', .503 * w, .808 * h, w * .804)
    }
    grain(ctx, w, h, .18)
  })
  const geo = new THREE.PlaneGeometry(1, 1, 22, 21)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  pos.setUsage(THREE.DynamicDrawUsage)
  const paper = finish(0xffffff, .034, .72, linen)
  paper.side = THREE.DoubleSide
  const sail = object(rig, geo, paper)
  sail.frustumCulled = false
  return (t: number, p: number) => {
    const spread = step(.252 + .056 * side, .526 + .022 * side, p)
    const gust = .37 + .15 * sin(p * 21 + t * 1.58 + side)
    for (let row = 0; row <= 21; row++) {
      const v = row / 21
      const height = side < 0 ? 1.947 : 1.7
      const bow = sin(v * PI)
      for (let col = 0; col <= 22; col++) {
        const u = col / 22
        const belly = sin(PI * u) * bow
        pos.setXYZ(row * 23 + col,
          side * (.048 + .106 * v + (1.069 * v + .011) * u * spread) + .204 * bow * spread,
          .092 + height * (1 - v) + v * (.13 * u + .076 * sin(PI * u)),
          .011 + spread * (gust * belly + .107 * v * sin(PI * u + t * 1.24)))
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function sailboat(set: SetDesign, stage: THREE.Group) {
  const ship = part(stage)
  const rig = part(ship, -.132, .044, -.074)
  const gold = finish(0xffb03f, .66, .32)
  const ink = finish(0x142440, .22, .37)
  const red = finish(0xdd2314, .11, .38)
  const shell = new THREE.Shape()
  shell.moveTo(-1.311, .169)
  shell.quadraticCurveTo(-.051, -.096, 1.347, .237)
  shell.lineTo(.936, -.371)
  shell.quadraticCurveTo(0, -.512, -.922, -.403)
  shell.closePath()
  object(ship, relief(shell, .31, .024), ink, 0, 0, -.172)
  object(ship, join([0, .108].map(dy => tube([[-1.31 + dy * .57, .17 - dy, .17], [-.398, .052 - dy, .17],
    [.608, .119 - dy, .17], [1.357 - dy * .62, .242 - dy, .17]], .019, 31))), gold)
  object(ship, join(Array.from({ length: 11 }, (_, i) =>
    new THREE.CylinderGeometry(.041, .041, .018, 12).rotateX(PI / 2).translate((i - 5) * .189, -.205 + .073 * ((i - 5) / 5) ** 2, .158))), gold)
  object(rig, new THREE.CylinderGeometry(.016, .029, 2.29, 10), gold, 0, 1.101)
  object(rig, new THREE.SphereGeometry(.044, 10, 7), gold, 0, 2.255)
  const pennant = new THREE.Shape()
  pennant.moveTo(0, 0)
  pennant.quadraticCurveTo(.171, .069, .554, -.103)
  pennant.quadraticCurveTo(.257, -.063, 0, -.181)
  const flag = object(rig, relief(pennant, .016, .008), red, 0, 2.242, .014)
  const lines = object(rig, join([
    tube([[-1.152, .135, -.024], [-.514, 1.14, -.071], [0, 2.166, -.053]], .008),
    tube([[1.46, .225, -.002], [.692, 1.08, -.048], [0, 2.166, -.053]], .008),
  ]), gold)
  const port = windSail(set, rig, -1)
  const starboard = windSail(set, rig, 1)
  return (t: number, p: number) => {
    const emerge = step(.137, .426, p)
    const wind = step(.545, .972, p)
    ship.visible = emerge > .006
    if (!ship.visible) return
    const x = -1.09 + 1.095 * emerge + .963 * wind
    const scale = step(.143, .295, p) * (.728 + .336 * emerge - .263 * wind)
    const crest = seaPhase(x / 3.862, 4, t, p)
    const storm = step(.615, .925, p)
    const y = -.561 + .196 * storm + tide(crest, (.74 + abs(x / 3.862) * .551) * (.201 + .257 * storm))
    ship.position.set(x, -1.132 * (1 - emerge) + y * (1.05 + .095 * wind) + .218 * scale,
      -.435 + .648 * emerge - .934 * wind)
    ship.rotation.set(.103 + .063 * sin(t), -.243 + .523 * wind, -.168 + .166 * emerge + .139 * cos(crest))
    ship.scale.setScalar(scale)
    rig.scale.y = .001 + .999 * step(.182, .442, p)
    lines.scale.x = step(.254, .496, p)
    flag.rotation.y = .36 * sin(t * 2.04 + p * 16)
    port(t, p)
    starboard(t, p)
  }
}

function poem(set: SetDesign) {
  const stage = part(set.group)
  const animate = [etchedSun(set, stage), binding(set, stage), ...pages(set, stage), sailboat(set, stage)]
  set.animate((t, p) => {
    const opening = step(0, .475, p)
    const reading = 1 - step(.04, .345, p)
    // The full stanza now lives on one sheet at all aspect ratios. No
    // duplicate mobile scene: the aperture holds both the gutter and flag.
    stage.rotation.set(.219 * (opening - 1), .263 * (1 - opening) + .065 * sin(p * 8),
      .126 * (opening - 1) + (.031 - .02 * reading) * sin(t * .476 + p * 8))
    stage.position.set(.079 - .062 * opening - .104 * reading,
      .047 + .119 * reading + .198 * opening, .059)
    stage.scale.set(.823 + .097 * opening, .864 + .136 * opening, 1)
    for (const act of animate) act(t, p)
  })
}
