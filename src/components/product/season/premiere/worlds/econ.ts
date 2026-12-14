import * as THREE from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Six reversible stage machines. Progress is an absolute position in the shot;
 * time only moves incidental detail, never a plot point or a data value.
 * No external textures, fonts or additional render passes.
 */
type XYZ = [number, number, number]
type XY = [number, number]
type Cue = (time: number, progress: number) => void
type Group = THREE.Group
type Paint = THREE.MeshStandardMaterial
const { sin, cos, PI, abs } = Math
const TAU = 2 * PI
const mix = THREE.MathUtils.lerp
const ease = (lo: number, hi: number, p: number) => THREE.MathUtils.smootherstep(p, lo, hi)
const beat = (lo: number, mid: number, hi: number, p: number) => ease(lo, mid, p) * (1 - ease(mid, hi, p))
const clear = (color: number, roughness: number, metalness = .12, emission = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: emission })

function finishes() {
  return {
    obsidian: clear(0x0b1021, .32, .61),
    gunmetal: clear(0x233349, .26, .83),
    silver: clear(0xc3c6d6, .24, .81),
    gold: clear(0xffbf55, .25, .79),
    copper: clear(0xba5535, .28, .81),
    foil: clear(0xffd697, .26, .5, .32),
    cream: clear(0xf7ddaf, .45),
    teal: clear(0x007673, .27, .38),
    blue: clear(0x2239aa, .25, .44),
    red: clear(0xc61522, .26, .27),
    purple: clear(0x671697, .3, .46),
    coral: clear(0xff391e, .23, .38, .4),
    mint: clear(0x19f7dd, .25, .35, .63),
    neon: clear(0xffac27, .23, .27, 1.65),
    lilac: clear(0xc897ff, .29, .38, .5),
    white: clear(0xfff1d8, .26, .12, 1.12),
  }
}
type Palette = ReturnType<typeof finishes>

function part(parent: Group, x = 0, y = 0, z = 0) {
  const child = new THREE.Group()
  parent.add(child)
  child.position.set(x, y, z)
  return child
}

function object(parent: Group, geometry: THREE.BufferGeometry, material: Paint, at: XYZ) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}

function slab(parent: Group, mat: Paint, at: XYZ, size: XYZ, bevel = 0) {
  const shape = bevel > 0 ? new RoundedBoxGeometry(...size, 2, bevel) : new THREE.BoxGeometry(...size)
  return object(parent, shape, mat, at)
}
function orb(parent: Group, mat: Paint, at: XYZ, r: number, quality = 20) {
  return object(parent, new THREE.SphereGeometry(r, quality, Math.round(quality * .7)), mat, at)
}
function barrel(parent: Group, mat: Paint, at: XYZ, r: number, h: number, top = r, quality = 48) {
  return object(parent, new THREE.CylinderGeometry(top, r, h, quality), mat, at)
}
function face(parent: Group, mat: Paint, at: XYZ, r: number, h: number, sides = 48) {
  const cap = barrel(parent, mat, at, r, h, r, sides)
  cap.rotation.x = PI * .5
  return cap
}
function rail(parent: Group, mat: Paint, at: XYZ, r: number, gauge: number, span = TAU, start = 0, quality = 64) {
  const curve = new THREE.TorusGeometry(r, gauge, 7, Math.max(Math.ceil(quality * span / TAU), 6), span)
  const ring = object(parent, curve, mat, at)
  ring.rotation.z = start
  return ring
}
function ring(parent: Group, mat: Paint, at: XYZ, r: number, gauge: number, sides = 56) {
  const piece = rail(parent, mat, at, r, gauge, TAU, 0, sides)
  piece.rotation.x = PI / 2
  return piece
}
function wire(parent: Group, mat: Paint, points: XYZ[], gauge: number, segments = 32, radial = 7) {
  const path = points.length === 2
    ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1]))
    : new THREE.CatmullRomCurve3(points.map(spot => new THREE.Vector3(...spot)))
  return object(parent, new THREE.TubeGeometry(path, points.length === 2 ? 1 : segments, gauge, radial), mat, [0, 0, 0])
}
function cast(parent: Group, mat: Paint, at: XYZ, path: THREE.Shape | XY[], depth: number, bevel = .022) {
  const shape = Array.isArray(path) ? new THREE.Shape(path.map(xy => new THREE.Vector2(...xy))) : path
  const body = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 16, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  })
  return object(parent, body.translate(0, 0, -depth / 2), mat, at)
}
function turned(parent: Group, mat: Paint, profile: XY[], sides = 56) {
  return object(parent, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), sides), mat, [0, 0, 0])
}

/** One draw per finish in each moving assembly, not per engraving. */
function bake(parent: Group) {
  const finishes = new Map<Paint, THREE.BufferGeometry[]>()
  for (const child of [...parent.children]) {
    if (child instanceof THREE.Group) bake(child)
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh ||
      !(child.material instanceof THREE.MeshStandardMaterial)) continue
    const geometry: THREE.BufferGeometry = child.geometry
    child.updateMatrix()
    geometry.applyMatrix4(child.matrix)
    if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i))
    if (!finishes.has(child.material)) finishes.set(child.material, [])
    finishes.get(child.material)!.push(geometry)
    parent.remove(child)
  }
  for (const [material, source] of finishes) {
    const merged = source.length > 1 ? mergeGeometries(source) : null
    if (merged) {
      object(parent, merged, material, [0, 0, 0])
      source.forEach(g => g.dispose())
    } else for (const g of source) object(parent, g, material, [0, 0, 0])
  }
}

function copies(parent: Group, geometry: THREE.BufferGeometry, material: Paint, count: number) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  const pose = new THREE.Object3D()
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  parent.add(mesh)
  return {
    mesh,
    put(i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, yaw = 0, roll = 0, pitch = 0) {
      pose.position.set(x, y, z)
      pose.rotation.set(pitch, yaw, roll, 'YXZ')
      pose.scale.set(Math.max(.0001, sx), Math.max(.0001, sy), Math.max(.0001, sz))
      pose.updateMatrix()
      mesh.setMatrixAt(i, pose.matrix)
    },
    upload() { mesh.instanceMatrix.needsUpdate = true },
  }
}

/** Local soft spill on the film plane; unlike a bloom pass it costs two triangles. */
function spill(parent: Group, color: number, at: XYZ, width: number, height = width) {
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) }, gain: { value: .42 } },
    vertexShader: `
      varying vec2 spot;
      void main() {
        spot = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float gain;
      varying vec2 spot;
      void main() {
        float a = max(0.0, 1.0 - length(spot));
        gl_FragColor = vec4(tint, gain * a * a * a);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true,
  })
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  glow.position.set(...at)
  parent.add(glow)
  return material.uniforms.gain
}

/** Cast the same Manrope Bold as the desk, without canvas fonts or a
 * late network request. Outlines from public/fonts/manrope-bold.ttf;
 * SIL Open Font License, see public/fonts/manrope-OFL.txt. */
const dies = new Font({
  familyName: 'Manrope', ascender: 391, descender: -107, resolution: 400,
  boundingBox: { xMin: -61, xMax: 501, yMin: -122, yMax: 481 },
  underlinePosition: -39, underlineThickness: 18, original_font_information: {},
  glyphs: {
    А: { ha: 268, x_min: 8, x_max: 260, o: 'm 8 0 l 99 288 l 169 288 l 260 0 l 211 0 l 128 258 l 139 258 l 58 0 l 8 0 m 59 62 l 59 107 l 210 107 l 210 62 l 59 62' },
    Д: { ha: 301, x_min: 13, x_max: 285, o: 'm 13 -48 l 13 45 q 36 52 27 45 q 51 72 45 59 q 60 100 57 84 q 65 136 63 117 q 69 184 67 160 q 72 233 70 208 q 75 288 73 259 l 263 288 l 263 45 l 285 45 l 285 -48 l 237 -48 l 237 0 l 61 0 l 61 -48 l 13 -48 m 88 45 l 215 45 l 215 243 l 119 243 q 117 204 118 222 q 115 167 116 186 q 111 127 114 149 q 107 91 109 105 q 100 66 105 76 q 88 45 96 55' },
    Е: { ha: 234, x_min: 28, x_max: 214, o: 'm 28 0 l 28 288 l 214 288 l 214 243 l 76 243 l 76 172 l 190 172 l 190 127 l 76 127 l 76 45 l 214 45 l 214 0 l 28 0' },
    Ж: { ha: 366, x_min: 4, x_max: 362, o: 'm 4 0 l 112 147 l 12 288 l 70 288 l 159 158 l 159 288 l 207 288 l 207 158 l 296 288 l 354 288 l 254 147 l 362 0 l 303 0 l 207 131 l 207 0 l 159 0 l 159 131 l 64 0 l 4 0' },
    И: { ha: 287, x_min: 28, x_max: 259, o: 'm 259 0 l 210 0 l 210 203 l 77 0 l 28 0 l 28 288 l 77 288 l 77 85 l 210 288 l 259 288 l 259 0' },
    Л: { ha: 289, x_min: 8, x_max: 261, o: 'm 8 0 l 8 40 q 24 42 18 40 q 35 50 31 44 q 43 68 40 56 q 50 96 47 79 q 58 147 54 121 q 63 200 61 174 q 66 249 65 226 q 68 288 67 271 l 261 288 l 261 0 l 213 0 l 213 243 l 113 243 q 110 210 112 229 q 107 170 109 192 q 102 124 105 148 q 94 78 99 100 q 85 40 90 57 q 70 13 79 24 q 46 -1 61 2 q 8 0 31 -5' },
    Н: { ha: 289, x_min: 28, x_max: 261, o: 'm 28 0 l 28 288 l 76 288 l 76 167 l 213 167 l 213 288 l 261 288 l 261 0 l 213 0 l 213 122 l 76 122 l 76 0 l 28 0' },
    О: { ha: 300, x_min: 12, x_max: 288, o: 'm 150 -6 q 76 13 107 -6 q 28 66 45 32 q 12 144 12 99 q 28 222 12 189 q 76 275 45 256 q 150 294 107 294 q 224 275 193 294 q 271 222 255 256 q 288 144 288 189 q 271 66 288 99 q 224 13 255 32 q 150 -6 193 -6 m 150 39 q 198 52 179 39 q 227 89 217 65 q 237 144 237 112 q 227 199 237 176 q 198 235 217 222 q 150 249 179 248 q 102 236 121 249 q 73 199 82 223 q 63 144 63 176 q 73 89 63 112 q 102 53 82 66 q 150 39 121 40' },
    П: { ha: 289, x_min: 28, x_max: 261, o: 'm 28 0 l 28 288 l 261 288 l 261 0 l 213 0 l 213 243 l 76 243 l 76 0 l 28 0' },
    Р: { ha: 255, x_min: 28, x_max: 243, o: 'm 28 0 l 28 288 l 147 288 q 158 288 151 288 q 170 286 164 287 q 211 270 195 283 q 236 238 228 257 q 243 194 243 218 q 235 151 243 171 q 211 119 227 132 q 170 102 195 106 q 158 101 164 101 q 147 101 151 101 l 76 101 l 76 0 l 28 0 m 76 146 l 145 146 q 154 146 149 146 q 163 148 159 146 q 182 158 175 151 q 192 175 189 166 q 195 194 195 185 q 192 213 195 203 q 182 230 189 223 q 163 241 175 238 q 154 242 159 242 q 145 243 149 243 l 76 243 l 76 146' },
    С: { ha: 295, x_min: 12, x_max: 279, o: 'm 150 -6 q 76 13 107 -6 q 28 66 45 32 q 12 144 12 99 q 28 222 12 189 q 76 275 45 256 q 150 294 107 294 q 233 269 200 294 q 279 202 266 244 l 231 189 q 202 233 222 217 q 150 249 182 249 q 102 236 121 249 q 72 199 82 223 q 63 144 63 176 q 72 89 63 112 q 101 52 82 65 q 150 39 121 39 q 202 55 182 39 q 231 99 222 71 l 279 86 q 233 19 266 44 q 150 -6 200 -6' },
    Ц: { ha: 300, x_min: 28, x_max: 296, o: 'm 248 -45 l 248 0 l 28 0 l 28 288 l 76 288 l 76 43 l 216 43 l 216 281 l 264 281 l 264 43 l 296 43 l 296 -45 l 248 -45' },
  },
})

/** A small enamel nameplate, not a projected text label. */
function legend(parent: Group, label: string, width: number, ink: Paint, paper: Paint, brass: Paint) {
  function plaque(w: number, h: number, z: number, material: Paint) {
    const r = h / 2, span = (w - h) / 2
    const face = new THREE.Shape()
    face.moveTo(-span, -r)
    face.lineTo(span, -r)
    face.absarc(span, 0, r, -PI / 2, PI / 2, false)
    face.lineTo(-span, r)
    face.absarc(-span, 0, r, PI / 2, PI * 1.5, false)
    cast(parent, material, [0, 0, z], face, .042, .017)
  }
  plaque(width, .437, -.039, brass)
  plaque(width - .069, .369, .006, paper)
  const shape = dies.generateShapes(label, .293)
  const letters = new THREE.ExtrudeGeometry(shape, { depth: .012, curveSegments: 4, bevelEnabled: false })
  letters.center()
  letters.computeBoundingBox()
  const box = letters.boundingBox!
  letters.scale((width - .363) / (box.max.x - box.min.x), 1, 1)
  object(parent, letters, ink, [0, .003, .05])
}

function economics(root: Group, f: Palette): Cue {
  // At every price y the two illuminated carriages follow the exact inverse
  // of y = ±.63x + .055x². Their separation, not a fictional score, is the spread.
  const market = part(root)
  const ink = part(market, 0, 0, -.84)
  const book = part(market, 0, -1.54, -.74)
  const price = part(market, 0, 0, .47)
  const cross = part(market, 0, 0, .56)
  const graduations = clear(0x839791, .42, .15)
  const walnut = clear(0x86412a, .298, .31)
  const ceramic = clear(0xffe6b9, .381, .106)
  const bottle = clear(0x035348, .294, .24)
  const vermilion = clear(0xa12414, .283, .22)
  const lapis = clear(0x122836, .276, .338)
  const mint = clear(0xe89532, .382, .534)
  // A finite order book. Minted stacks, each with a bevel catching the
  // window light. Height follows pressure while both price guides travel.
  const rows = 3, cols = 13, coins = 6
  const rim = [[.908, -.5], [1, -.407], [1, .242], [.967, .422], [.895, .5], [.751, .5], [.724, .297], [0, .297]]
  const stacks = copies(book, new THREE.LatheGeometry(rim.map(xy => new THREE.Vector2(...xy)), 22),
    clear(0xffeab7, .337, .512), rows * cols * coins)
  const crowns = copies(book, new THREE.CylinderGeometry(1, 1, 1, 20), clear(0xffebb2, .351, .417), rows * cols)
  slab(book, walnut, [0, -.531, -.558], [5.017, .244, 1.609], .118)
  slab(book, f.gold, [0, -.58, -.548], [5.023, .047, 1.61], .023)
  slab(book, bottle, [0, -.438, -.576], [4.966, .091, 1.56], .044)
  slab(book, f.gold, [0, -.398, -.59], [4.917, .031, 1.479], .015)
  for (const x of [-2.235, 2.235]) {
    barrel(book, lapis, [x, -.669, -.089], .125, .087)
    ring(book, mint, [x, -.663, -.089], .125, .014)
  }
  for (let j = 0; j < rows * cols; j++) {
    const col = j % cols - (cols - 1) / 2
    const warm = [0xffba57, 0xf49b33, 0xffc054]
    const cool = [0x23afa9, 0x60b5a3, 0x0e8a82]
    const copper = [0xed6532, 0xeb9251, 0xf29a50]
    for (let k = 0; k < coins; k++) {
      const metal = k === coins - 1 || j % 3 === 1 ? warm : col < 0 ? cool : copper
      stacks.mesh.setColorAt(j * coins + k, new THREE.Color(metal[(j + k) % 3]))
    }
    crowns.mesh.setColorAt(j, new THREE.Color(col < 0 ? 0x19968a : 0xe75f28))
  }
  for (let i = -4; i <= 4; i++) {
    const x = .512 * i
    slab(ink, graduations, [x, .049, -.03], [.011, 3.13, .012])
    slab(ink, f.copper, [x, -1.506, -.008], [.017, i % 2 ? .069 : .11, .016])
  }
  for (let i = -3; i <= 3; i++) {
    const y = .477 * i
    slab(ink, graduations, [0, y, -.04], [4.31, .011, .01])
    slab(ink, f.copper, [-2.156, y, .01], [.08, .015, .012])
  }
  slab(ink, f.gold, [-2.154, .086, 0], [.044, 3.194, .049])
  slab(ink, f.copper, [.052, -1.512, 0], [4.42, .028, .027])

  const slopes = [-1, 1].map(side => {
    const negative = side < 0
    const enamel = negative ? f.teal : vermilion, light = negative ? f.mint : f.coral
    const ribbon = part(market)
    const points = (x: number) => side * .63 * x + .055 * x * x
    const half = 1.97
    const path = new THREE.Shape()
    const l = points(-half), r = points(half)
    const control = -.055 * half * half
    path.moveTo(-half, l - .084)
    path.quadraticCurveTo(0, control - .084, half, r - .084)
    path.lineTo(half, r + .084)
    path.quadraticCurveTo(0, control + .084, -half, l + .084)
    path.closePath()
    cast(ribbon, enamel, [0, 0, 0], path, .312, .039)
    for (const [off, z, gauge, m] of [
      [.088, .19, .023, f.gold], [-.088, .19, .018, f.foil], [.119, -.106, .013, f.gold],
    ] as const) {
      const rail: XYZ[] = Array.from({ length: 19 }, (_, i) => {
        const x = half * (i / 9 - 1)
        return [x, points(x) + off, z]
      })
      wire(ribbon, m, rail, gauge, 54)
    }
    for (let i = 0; i <= 42; i++) {
      const x = half * (i / 21 - 1)
      slab(ribbon, i % 7 ? enamel : f.foil, [x, points(x) - .009, .197],
        [.012, i % 7 ? .055 : .094, .011]).rotation.z = Math.atan(side * .63 + .11 * x)
    }
    const label = negative ? 'СПРОС' : 'ПРЕДЛОЖЕНИЕ'
    const badge = part(ribbon, side * (negative ? 1.749 : 1.134), 1.882, .094)
    badge.scale.set(1.206, 1.306, 1)
    legend(badge, label, negative ? 1.416 : 2.469, negative ? bottle : vermilion, ceramic, f.gold)
    const riser = side * (negative ? 1.866 : 1.806)
    barrel(ribbon, f.gold, [riser, 1.519, .037], .035, .376)
    face(ribbon, f.gold, [riser, points(riser), .213], .073, .045, 16)
    const carriage = part(price)
    face(carriage, f.gunmetal, [0, 0, -.014], .181, .088)
    rail(carriage, f.gold, [0, 0, .028], .169, .019)
    rail(carriage, light, [0, 0, .036], .122, .018)
    orb(carriage, f.foil, [0, 0, .029], .063)
    for (let i = 0; i < 6; i++) {
      const t = TAU * i / 6
      orb(carriage, f.silver, [.147 * sin(t), .147 * cos(t), .036], .011, 8)
    }
    spill(carriage, negative ? 0x22ffd7 : 0xff622b, [0, 0, .039], .972).value = .163
    const drop = part(market)
    for (let i = 0; i < 15; i++) slab(drop, light, [0, (i + .5) / 15, 0], [.017, .036, .015])
    const sparks = copies(ribbon, new THREE.SphereGeometry(1, 10, 7), light, 12)
    return (t: number, p: number, x: number, y: number, lock: number) => {
      const open = ease(.015, .408, p)
      ribbon.position.z = mix(negative ? .162 : -.59, negative ? .024 : -.30, open)
      // The market can be read from either side. Its two headings turn
      // towards the student, never shifting off the matching price track.
      badge.rotation.y = -market.rotation.y * .79
      badge.rotation.x = -market.rotation.x * .75
      carriage.position.x = side * x
      carriage.scale.setScalar(1 - .93 * lock)
      drop.position.set(side * x, -1.52, .33)
      drop.scale.set(1, y + 1.52, 1)
      drop.visible = side > 0 || lock < .86
      for (let j = 0; j < 12; j++) {
        const u = ((j / 12 + .048 * t + .327 * p) % 1)
        const a = side * (1 - 2 * u) * half
        sparks.put(j, a, points(a) + .077, .222, .014 + .022 * sin(PI * u))
      }
      sparks.upload()
    }
  })
  slab(price, f.gold, [0, 0, -.061], [4.39, .027, .048])
  slab(price, f.neon, [0, 0, -.03], [4.39, .011, .016])
  // The brass slider reads against the Y axis. It follows the clearing line
  // without covering the crossing or either of the two carriages.
  const ticket = part(price, -2.862, 0, -.031)
  ticket.scale.set(1.141, 1.249, 1)
  slab(ticket, f.gold, [.568, 0, -.03], [.32, .061, .051])
  legend(ticket, 'ЦЕНА', 1.227, ceramic, lapis, f.gold)
  const match = part(price, 0, 0, .005)
  slab(match, f.neon, [0, 0, 0], [1, .045, .032])
  const halo = spill(cross, 0xff8832, [0, 0, .182], 2.17)
  rail(cross, f.gold, [0, 0, .044], .253, .048)
  rail(cross, f.white, [0, 0, .078], .251, .012)
  orb(cross, f.neon, [0, 0, .075], .172, 32)
  // This pulse settles into the brass graduation behind both labels.
  const wave = part(market, 0, 0, -.629)
  rail(wave, f.neon, [0, 0, 0], 1, .007)
  const orbit = part(market, 0, 0, -.587)
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60
    slab(orbit, i % 5 ? f.copper : f.gold, [1.32 * cos(a), 1.32 * sin(a), 0],
      [i % 5 ? .041 : .118, .017, .017]).rotation.z = a
  }
  return (time, p) => {
    const settle = ease(.46, .824, p)
    const y = mix(.965, -.404, ease(.012, .51, p)) * (1 - settle)
    const x = (-.63 + Math.sqrt(.63 ** 2 + 4 * .055 * y)) / .11
    const lock = ease(.677, .796, p), wide = ease(.04, .81, p)
    market.rotation.set(.159 - wide * .073, -.334 + .269 * wide + sin(time * .55) * .048, -.041 * (1 - wide))
    market.position.set(.103 * (1 - wide), -.071 * (1 - wide), .466 * (1 - wide))
    ticket.rotation.y = -market.rotation.y * .83
    price.position.y = y
    match.scale.x = Math.max(.001, 2 * abs(x))
    cross.visible = lock > .002
    cross.scale.setScalar(.001 + lock + .24 * beat(.731, .79, .871, p))
    halo.value = .497 + .688 * beat(.69, .79, .95, p) + .064 * sin(time * 2)
    wave.visible = p > .762 && p < .961
    wave.scale.setScalar(.209 + 1.157 * ease(.755, .963, p))
    orbit.scale.setScalar(.5 + .52 * ease(.277, .91, p))
    orbit.visible = p > .31
    orbit.rotation.z = p * .27
    slopes.forEach(play => play(time, p, x, y, lock))
    for (let i = 0; i < rows * cols; i++) {
      const col = i % cols - (cols - 1) / 2, row = Math.floor(i / cols)
      const pressure = Math.max(0, 1 - abs(col * .357 - Math.sign(col) * x) * .63)
      const h = .217 + sin(col * 1.133 + row * .72) ** 2 * .187 + row * .11 +
        pressure * (.272 + .069 * sin(row * .62 + time * .724)) + .396 * beat(.56, .775, .97, p) / (1 + abs(col))
      const z = -row * .431
      const floor = -.379
      for (let k = 0; k < coins; k++) {
        const pos = col * .373 + .014 * sin(i * 7.59 + k)
        stacks.put(i * coins + k, pos, floor + (k + .5) * h / coins, z, .177, h / coins, .177)
      }
      crowns.put(i, col * .373, floor + h * .972, z, .109, .013, .109)
    }
    stacks.upload()
    crowns.upload()
  }
}


function society(root: Group, f: Palette): Cue {
  // A single ribbon microphone in front of an unlit assembly hall. A first
  // wave reaches the delegates; a second, lateral relay crosses the aisles.
  const room = part(root)
  const mic = part(room)
  const grille = part(mic, 0, .396, 0)
  slab(grille, f.obsidian, [0, 0, 0], [1.048, 1.48, .773], .358)
  // Recessed mesh and a comb of bowed polished grille ribs.
  for (let i = -10; i <= 10; i++) {
    const x = i * .039
    const z = .384 - Math.max(0, abs(x) - .151) ** 2 * .96
    slab(grille, f.gunmetal, [x, 0, z], [.016, 1.24, .017])
  }
  for (let i = -6; i <= 6; i++) {
    const y = i * .098
    const fall = Math.max(0, abs(i) - 3.8) ** 2 * .014
    const offset = .502 - fall
    const r = .416 - fall
    wire(grille, i === 6 || i === -6 ? f.gold : f.silver,
      [[-offset, y, -.062], [-offset, y, .102], [-offset * .78, y, r * .79],
        [-offset * .38, y, r], [0, y, r * 1.013], [offset * .38, y, r],
        [offset * .78, y, r * .79], [offset, y, .102], [offset, y, -.062]], .028, 24)
  }
  slab(grille, f.gold, [0, 0, .415], [.128, 1.325, .084], .036)
  slab(grille, f.obsidian, [0, .098, .46], [.07, .837, .02], .008)
  face(grille, f.copper, [0, -.394, .451], .121, .068)
  face(grille, f.coral, [0, -.394, .487], .073, .021)
  const indicator = spill(grille, 0xff5020, [0, -.394, .504], .88)
  for (const sign of [-1, 1]) {
    const x = sign * .702
    slab(mic, f.gold, [x, .038, 0], [.104, .939, .182], .046)
    for (const [w, depth, r, mat] of [[.139, .094, .117, f.silver], [.075, .155, .148, f.copper], [.047, .092, .082, f.gold]] as const) {
      barrel(mic, mat, [x + sign * (w - .131), .387, 0], r, depth, r, 30).rotation.z = PI / 2
    }
  }
  wire(mic, f.gold, [[-.702, -.362, 0], [-.649, -.538, 0], [-.448, -.602, 0], [0, -.602, 0],
    [.448, -.602, 0], [.649, -.538, 0], [.702, -.362, 0]], .07, 32, 10)
  turned(mic, f.gunmetal, [[0, -1.372], [.567, -1.372], [.605, -1.322], [.563, -1.201],
    [.171, -1.125], [.088, -1.031], [.088, -.775], [.137, -.747], [.137, -.633], [0, -.63]])
  ring(mic, f.gold, [0, -1.319, 0], .594, .018)
  ring(mic, f.copper, [0, -.721, 0], .145, .029)
  wire(mic, f.coral, [[-.103, -1.297, -.269], [-.796, -1.312, -.311],
    [-.892, -1.303, .149], [-.47, -1.309, .498], [.849, -1.321, .384], [1.272, -1.319, -.224], [1.263, -1.32, -.727]], .023)
  face(mic, f.gold, [1.263, -1.32, -.785], .061, .14, 16)

  const forum = part(room, 0, -.979, -.575)
  const ranks = [7, 9, 11, 13, 15]
  const seats = ranks.reduce((n, count) => n + count, 0)
  const core = copies(forum, new THREE.SphereGeometry(1, 14, 9), f.silver, seats)
  const torso = [[0, -.5], [.901, -.5], [1, -.36], [.992, .121], [.893, .272], [.691, .429], [.418, .495], [0, .5]]
  const jackets = copies(forum, new THREE.LatheGeometry(torso.map(pt => new THREE.Vector2(...pt)), 14), f.silver, seats)
  const benches = copies(forum, new RoundedBoxGeometry(1, 1, 1, 1, .088), f.gunmetal, seats)
  // A delegate raises an actual hand with a voting card, not another sound ring.
  // Local elbow, wrist, and ballot stay aligned even in the outermost seats.
  const sleeves = copies(forum, new THREE.CylinderGeometry(.76, 1, 1, 8), f.silver, seats)
  const hands = copies(forum, new THREE.SphereGeometry(1, 9, 6), f.foil, seats)
  const slips = copies(forum, new RoundedBoxGeometry(1, 1, 1, 1, .092), clear(0xffffff, .56, .035, .043), seats)
  const ticks = copies(forum, new THREE.BoxGeometry(), f.obsidian, 2 * seats)
  const cold = new THREE.Color(0x8097cb), warm = new THREE.Color(0xffbc62)
  const skin = new THREE.Color()
  const voices = [0x2da6ac, 0xf36e2c, 0x455bba, 0xb3426e]
  for (let i = 0; i < seats; i++) {
    const dye = new THREE.Color(voices[i % voices.length])
    jackets.mesh.setColorAt(i, dye)
    sleeves.mesh.setColorAt(i, dye)
    slips.mesh.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0xffac27 : 0x31f8cc))
  }
  const podiums = ranks.map((count, row) => {
    const radius = 1.214 + row * .593
    const floor = row * .359
    const arc = part(forum, 0, floor, 0)
    const extent = 1.17
    for (const [offset, gauge, color] of [[-.219, .013, f.copper], [.213, .021, f.gold]] as const) {
      rail(arc, color, [0, -.256, 0], radius + offset, gauge, 2 * extent, PI / 2 - extent, 92).rotation.x = -PI / 2
    }
    const coords = Array.from({ length: count }, (_, n) => {
      const theta = (n / (count - 1) - .5) * 2 * extent
      return { x: radius * sin(theta), z: -radius * cos(theta), a: theta }
    })
    return { floor, coords, arc }
  })
  const fronts = [0, 1, 2].map(() => {
    const sound = part(forum)
    const band = clear(0x89ffee, .26, .187, .48)
    band.transparent = true
    band.depthWrite = false
    rail(sound, band, [0, 0, 0], 1, .008, 2.45, PI / 2 - 1.225, 96).rotation.x = -PI / 2
    return { sound, band }
  })
  const lamp = spill(forum, 0xfe7b1b, [0, .555, -2.241], 5.52, 4)
  return (time, p) => {
    const pull = ease(.04, .683, p), turn = ease(.11, .638, p)
    room.rotation.set(.103 + .066 * pull, -.094 + .11 * pull, .018 - .018 * pull)
    mic.position.set(-1.073 * turn, .139 - 1.271 * pull, 1.362 - 1.114 * pull)
    mic.scale.setScalar(1.121 - .646 * pull)
    mic.rotation.set(.096, -.583 + .895 * turn + .046 * sin(time * .684), -.103 + .103 * turn)
    grille.rotation.x = -.088 - .155 * turn + .04 * sin(time * .897)
    indicator.value = .3 + .3 * beat(.123, .349, .585, p) + .089 * sin(time * 2.497)
    forum.rotation.x = .023 + .312 * pull
    forum.position.set(.132 * pull, -1.246 + .103 * pull, -.575 + .745 * pull)
    forum.scale.x = 1 - .073 * pull
    lamp.value = .23 + .254 * beat(.22, .45, .825, p)
    let idx = 0
    for (let row = 0; row < ranks.length; row++) {
      const { floor, arc, coords } = podiums[row]
      const open = ease(.036 + row * .038, .453 + row * .059, p)
      const y = floor - (1 - open) * (1.275 + floor)
      arc.position.y = y
      for (const { x, z, a } of coords) {
        const delay = .218 + row * .111 + abs(a) * .121 + .013 * sin(idx * 8.31)
        const reach = ease(delay, delay + .143, p)
        const pulse = beat(delay, delay + .127, delay + .238, p)
        const lift = ease(delay + .036, delay + .18, p)
        const h = .232 + .218 * reach + .101 * pulse + .035 * cos(idx * 5.29) + .022 * sin(idx + time * 1.87)
        const gap = Math.sign(a) * (row === 0 ? .134 : .055)
        const scale = .122 + .018 * reach
        const sx = x + gap, sy = y - .105 + h
        benches.put(idx, sx, y - .353, z, .388, .493, .378, -a)
        jackets.put(idx, sx, sy - h / 2, z, .184, h, .153, -a)
        core.put(idx, sx, sy + scale, z, scale, scale * 1.113, scale)
        core.mesh.setColorAt(idx, skin.copy(cold).lerp(warm, reach))
        // Preserve the crescent-shaped aisles in projection.
        const dir = .173 + .055 * pulse
        const ox = sx + dir * cos(a) - .117 * sin(a)
        const oz = z + dir * sin(a) + .117 * cos(a)
        const arm = .114 + .337 * lift + .075 * pulse
        const wy = sy - .135 + arm
        sleeves.put(idx, ox, wy - arm / 2, oz, .077, arm, .079)
        hands.put(idx, ox, wy, oz, .064 * lift)
        const card = .127 * lift
        const cy = wy + card
        const cz = oz + .035
        slips.put(idx, ox, cy, cz, 2.24 * card, 1.786 * card, .028 * lift, 0, 0, -.156)
        // The two strokes are attached to the face of the card, pitched back
        // to counter the high angle from which the assembly is seen.
        ticks.put(2 * idx, ox - card * .291, cy - .097 * card, cz + .032 * lift,
          card * .727, card * .218, card * .079, 0, -.782)
        ticks.put(2 * idx + 1, ox + card * .253, cy + card * .082, cz + .032 * lift,
          card * 1.164, card * .218, card * .079, 0, .836)
        idx++
      }
    }
    benches.upload()
    core.upload()
    if (core.mesh.instanceColor) core.mesh.instanceColor.needsUpdate = true
    jackets.upload()
    sleeves.upload()
    hands.upload()
    slips.upload()
    ticks.upload()
    fronts.forEach(({ sound: plane, band }, i) => {
      const r = (p - i * .112 - .086) / .567
      plane.visible = r > 0 && r < 1
      band.opacity = .714 * beat(0, .371, 1, r)
      const scale = .45 + 4.12 * Math.max(0, r)
      plane.scale.setScalar(scale)
      plane.position.y = .118 + Math.max(0, r) * 1.179
    })
  }
}

// A calligraphic section sign drawn with two interlocking strokes, so the
// impression remains a relief even when the press is seen from the side.
function section(parent: Group, f: Paint, z: number) {
  const centre: XYZ[] = [[.173, .281, z], [.149, .388, z], [-.054, .423, z], [-.177, .335, z], [-.143, .208, z],
    [.147, .046, z], [.197, -.073, z], [.082, -.186, z]]
  for (const d of [-1, 1]) {
    wire(parent, f, centre.map(([x, y]) => [x * d, y * d, z]), .049, 40, 10)
    orb(parent, f, [.173 * d, .281 * d, z], .06, 14)
  }
}

function law(root: Group, f: Palette): Cue {
  const assembly = part(root)
  const table = part(assembly, 0, 0, -.775)
  // A real beam and two suspended pans. The second brief counterbalances
  // the first; the scroll then swings both written arguments under the die.
  const scales = part(root)
  const brass = clear(0xe4a04a, .248, .71)
  const enamel = clear(0x096457, .26, .49)
  const saddle = part(scales, 0, .693, .079)
  const spindle = part(scales, 0, .693, .18)
  turned(scales, brass, [[0, -1.305], [.653, -1.305], [.661, -1.202], [.506, -1.11], [.471, -1.006],
    [.312, -.942], [.256, -.893], [.155, -.764], [.122, -.706], [.104, .455], [.143, .526],
    [.16, .889], [.071, 1.052], [.046, 1.256], [0, 1.357]])
  turned(scales, enamel, [[.607, -1.217], [.675, -1.171], [.66, -1.137], [.489, -1.026],
    [.414, -.977], [.373, -.955], [.342, -.925], [.279, -.89], [.253, -.839], [0, -.833]])
  turned(scales, enamel, [[0, -.725], [.152, -.714], [.154, -.65], [.138, -.545],
    [.122, .257], [.146, .401], [.145, .48], [0, .48]])
  // As we move under the foot it reveals the die of the next shot.
  const die = part(scales, 0, -1.307, 0)
  die.rotation.x = PI * .5
  face(die, enamel, [0, 0, 0], .554, .015)
  rail(die, f.gold, [0, 0, .011], .498, .018)
  section(die, f.gold, .034)
  for (const [y, r] of [[-.869, .276], [-.728, .173], [-.623, .148], [.259, .125], [.431, .151], [.951, .137]]) {
    ring(scales, f.foil, [0, y, 0], r, .024, 38)
  }
  for (const side of [-1, 1]) {
    const sx = (x: number) => x * side
    const lobe: XY[] = [[0, .079], [sx(.362), .027], [sx(.759), .064], [sx(1.104), .156],
      [sx(1.204), .119], [sx(1.158), -.012], [sx(.653), -.095], [sx(.163), -.112], [0, -.156]]
    cast(saddle, brass, [0, 0, 0], lobe, .136, .026)
    wire(saddle, f.foil, [[sx(.081), .108, .052], [sx(.401), .166, .052], [sx(.923), .14, .052],
      [sx(1.164), .228, .052], [sx(1.193), .122, .052]], .021, 22)
    face(saddle, f.obsidian, [sx(1.116), .082, .061], .079, .085)
    face(saddle, f.foil, [sx(1.116), .082, .106], .036, .018)
    wire(spindle, brass, [[0, 0, 0], [sx(.142), .322, 0], [0, .507, 0]], .019, 16)
  }
  face(spindle, f.gold, [0, 0, .025], .245, .145)
  face(spindle, f.red, [0, 0, .111], .205, .037)
  const mark = part(spindle, 0, 0, .129)
  mark.scale.setScalar(.357)
  section(mark, f.foil, .051)
  const pans = [-1, 1].map(side => {
    const pan = part(saddle, side * 1.116, .082, -.024)
    const dish = part(pan, 0, -1.212, 0)
    // A flared gilt rim and recessed enamel belly read above a dark page.
    turned(dish, brass, [[0, -.238], [.142, -.217], [.32, -.167], [.477, -.064],
      [.532, .006], [.529, .05], [.489, .061], [.443, -.009], [.296, -.113], [0, -.185]])
    turned(dish, enamel, [[0, -.246], [.201, -.21], [.358, -.156], [.466, -.092], [.471, -.078]])
    ring(dish, f.foil, [0, .025, 0], .534, .026, 52)
    ring(dish, f.gold, [0, -.176, 0], .302, .017, 40)
    orb(dish, f.gold, [0, -.256, 0], .049, 14)
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 - .416
      const x = .504 * cos(a), z = .504 * sin(a)
      wire(pan, f.foil, [[0, -.014, 0], [x, -1.194, z]], .012)
      orb(pan, f.gold, [x, -1.181, z], .043, 10)
      for (let j = 1; j < 8; j++) {
        const u = j / 8
        orb(pan, brass, [x * u, -.014 - 1.18 * u, z * u], .024, 7)
      }
    }
    const brief = part(dish, -.017, .11, -.03)
    const roll = part(brief)
    roll.rotation.z = PI / 2
    barrel(roll, side < 0 ? f.cream : f.blue, [0, 0, 0], .123, .674)
    barrel(roll, side < 0 ? f.red : f.teal, [0, 0, 0], .133, .114)
    for (const d of [-1, 1]) {
      ring(roll, f.gold, [0, d * .076, 0], .128, .012)
      ring(roll, f.gold, [0, d * .321, 0], .122, .009)
    }
    brief.rotation.y = side * -.448
    return { pan, side, brief }
  })
  const amberLight = spill(scales, 0xff9842, [0, .426, -.679], 5.631, 4.939)
  const sheets = [-1, 1].map(side => {
    const page = part(assembly)
    const mat = side < 0 ? f.cream : f.blue
    const ink = side < 0 ? f.gunmetal : f.foil
    // Gilt edge, blind tooling and records of two opposite arguments.
    slab(page, f.obsidian, [0, 0, -.116], [2.11, 3.069, .168], .075)
    slab(page, f.gold, [0, 0, -.025], [2.065, 3.026, .074], .035)
    slab(page, mat, [0, 0, .022], [2.026, 2.973, .06], .028)
    for (const sign of [-1, 1]) {
      slab(page, f.copper, [sign * .886, 0, .056], [.011, 2.7, .014])
      slab(page, f.copper, [0, sign * 1.345, .056], [1.776, .011, .014])
    }
    slab(page, ink, [0, 1.113, .056], [1.186, .097, .019])
    slab(page, f.copper, [0, 1.006, .056], [.853, .022, .017])
    for (let i = 0; i < 10; i++) {
      const y = .816 - i * .169
      const length = i === 2 || i === 6 ? .778 : 1.48 - ((i * 3) % 7) * .052
      slab(page, ink, [length / 2 - .738, y, .058], [length, .017 + (i % 3) * .006, .01])
    }
    for (let i = 0; i < 3; i++) {
      const y = .8 - .786 * i
      slab(page, i === 0 ? f.coral : f.gold, [side * 1.013, y, -.069], [.249, .307, .046], .022)
    }
    wire(page, side < 0 ? f.blue : f.foil, [[-.718, -.942, .069], [-.352, -.847, .069], [-.499, -1.113, .069],
      [-.156, -.962, .069], [-.23, -1.072, .069], [.018, -1.032, .069], [.296, -.924, .069]], .015)
    return page
  })
  for (let n = 0; n < 3; n++) rail(table, n === 1 ? f.copper : f.gunmetal, [0, 0, -n * .16], 2.388 + n * .323, .021)
  for (let i = 0; i < 96; i++) {
    const a = i * TAU / 96
    slab(table, i % 4 ? f.gunmetal : f.gold, [2.265 * cos(a), 2.265 * sin(a), .059],
      [i % 4 ? .083 : .216, .023, .017]).rotation.z = a
  }
  const wax = part(assembly, 0, -.277, .386)
  // Pressed sealing wax swells unevenly around the circular die.
  const edge: XY[] = Array.from({ length: 72 }, (_, i) => {
    const a = i * TAU / 72
    const r = .693 + .042 * sin(5 * a + 1.75) + .025 * sin(11 * a)
    return [r * cos(a), r * sin(a)]
  })
  cast(wax, f.red, [0, 0, -.026], edge, .092, .056)
  // The bevel rises to z=.076. Keep the two dies and the milled rim proud of it.
  face(wax, clear(0x940e1e, .4, .14), [0, 0, .077], .534, .011)
  rail(wax, f.coral, [0, 0, .083], .552, .034)
  rail(wax, f.gold, [0, 0, .091], .496, .017)
  for (let i = 0; i < 36; i++) {
    const a = i * TAU / 36
    face(wax, f.gold, [.618 * cos(a), .618 * sin(a), .081], i % 3 ? .012 : .022, .017, 8)
  }
  section(wax, f.foil, .111)
  const lacquer = spill(wax, 0xff3d24, [0, 0, .121], 2.686)
  const tails = [-1, 1].map(side => {
    const ribbon = part(assembly, 0, -.312, .222)
    cast(ribbon, side < 0 ? f.coral : f.red, [0, 0, 0],
      [[-.171, 0], [.171, 0], [.171, -1.364], [0, -1.21], [-.171, -1.364]], .047, .011)
    slab(ribbon, f.gold, [side * .117, -.646, .029], [.016, 1.25, .011])
    return ribbon
  })
  const stamp = part(assembly)
  turned(stamp, f.gold, [[0, .053], [.52, .053], [.59, .119], [.591, .275], [.529, .343],
    [.31, .369], [.241, .434], [.216, .561], [0, .563]])
  turned(stamp, f.obsidian, [[0, .502], [.262, .502], [.229, .64], [.175, .875],
    [.183, 1.021], [.288, 1.303], [.347, 1.399], [.35, 1.545], [.295, 1.629], [.182, 1.674], [0, 1.683]])
  for (const [y, r] of [[.19, .592], [.263, .595], [.502, .246], [.587, .24], [1.507, .349]]) {
    ring(stamp, f.copper, [0, y, 0], r, .02)
  }
  ring(stamp, f.foil, [0, .327, 0], .524, .029)
  const mould = part(stamp, 0, .056, 0)
  mould.rotation.x = PI * .5
  face(mould, f.copper, [0, 0, 0], .477, .034)
  section(mould, f.gold, .017)
  const impact = part(assembly, 0, -.277, .522)
  rail(impact, f.foil, [0, 0, 0], 1, .011)
  return (time, p) => {
    const reveal = ease(.024, .376, p), press = ease(.292, .446, p), release = ease(.451, .726, p)
    const macro = beat(.216, .438, .657, p), jolt = beat(.412, .446, .54, p)
    assembly.rotation.set(-.406 + .383 * release - .17 * macro, -.253 + .394 * reveal, -.057 + .157 * release)
    assembly.position.set(.541 * (1 - reveal), .43 * (1 - reveal) - .097 * macro,
      1.424 * (1 - reveal) - .197 * release + 1.097 * macro - .17 * jolt)
    const answer = ease(.033, .141, p)
    const withdrawal = ease(.137, .246, p), handoff = ease(.135, .182, p)
    const unfold = ease(.135, .259, p)
    const floor = 1 - ease(.14, .29, p)
    const span = .816, centre = .098, level = .082
    const lean = (.151 + .128 * sin(1.79 * time) + .023 * sin(3.57 * time)) * (1 - answer)
      - .121 * beat(.095, .171, .231, p)
    scales.visible = withdrawal < .999
    scales.position.set(centre - .146 * withdrawal, level + 1.028 * withdrawal, .181 - 1.896 * withdrawal)
    scales.scale.setScalar(span * (1 - .999 * withdrawal))
    scales.rotation.set(.138 - .083 * answer - .324 * withdrawal, -.178 + .046 * sin(time * .664) + .367 * withdrawal, 0)
    saddle.rotation.z = lean
    spindle.rotation.z = lean * .9
    for (const { pan, side, brief } of pans) {
      // The pan is a child of the beam, but gravity keeps its rim level.
      pan.rotation.z = -lean + .051 * sin(1.79 * time - .716 + side * .27) * (1 - answer)
      pan.rotation.x = .024 * cos(time * 1.28 + side)
      const load = (side > 0 ? answer : 1) * (1 - handoff)
      brief.visible = load > .003
      brief.scale.setScalar(.001 + .999 * load)
      brief.position.y = .11 + (side > 0 ? .395 * (1 - answer) : 0)
    }
    amberLight.value = .369 * (1 - withdrawal) + .066 * sin(time * 1.32)
    // The pair of opposing briefs opens into full folios. The two
    // stages share the same centre; no paper is parked behind the title.
    assembly.visible = handoff > .001
    assembly.scale.setScalar(mix(.896, span, floor))
    assembly.rotation.x = mix(assembly.rotation.x, .056, floor)
    assembly.rotation.y = mix(assembly.rotation.y, -.154, floor)
    assembly.position.x = mix(assembly.position.x + .218 + .163 * macro, centre, floor)
    assembly.position.y = mix(assembly.position.y, level - .325 * span, floor)
    assembly.position.z = mix(assembly.position.z, .376, floor)
    table.scale.setScalar(.001 + .999 * ease(.169, .321, p))
    table.rotation.z = -.362 + .396 * p
    sheets.forEach((page, i) => {
      const side = i ? 1 : -1
      page.position.set(side * (.858 + .49 * release + .114 * jolt + (i ? 1.32 * (1 - reveal) : 0)),
        (i ? 1.751 : -.444) * (1 - reveal) + side * (.087 + .201 * release + .073 * jolt), i * .143 - .15 - .072 * jolt)
      page.position.x = mix(side * 1.116, page.position.x, unfold)
      page.position.y = mix(-.067 * side, page.position.y, unfold)
      page.scale.set(.316 + .684 * unfold, .012 + .988 * unfold, .025 + .975 * handoff)
      page.rotation.z = side * (-.271 + .204 * press + .066 * release) * unfold
      page.rotation.y = side * mix(-.418, -.13 + .072 * press - .122 * release, unfold)
      tails[i].rotation.z = side * (.234 + .132 * release)
      tails[i].scale.setScalar(.024 + .973 * ease(.215, .546, p))
    })
    // At impact, the local -Y face of the die is parallel to the wax (+Z).
    const approach = ease(.194, .302, p)
    const imprint = approach * (1 - release)
    stamp.scale.setScalar((.82 + .28 * macro) * Math.max(.001, imprint))
    stamp.position.set(-1.32 * (1 - reveal) + 2.421 * release,
      -.277 + 1.75 * (1 - reveal) + 1.51 * release, .457 + .682 * (1 - press) + 1.27 * release)
    stamp.rotation.set(.491 + 1.08 * press - 1.377 * release, .12 * (1 - press), -.42 * (1 - press) - .679 * release)
    stamp.position.y += .491 * (1 - approach)
    stamp.visible = release < .999 && approach > .002
    wax.visible = p > .356
    wax.scale.setScalar(.001 + 1.139 * ease(.356, .469, p) + .138 * beat(.412, .458, .551, p))
    lacquer.value = .053 + .76 * beat(.409, .458, .617, p)
    impact.visible = p >= .446 && p <= .681
    impact.scale.setScalar(.497 + 2.49 * ease(.446, .694, p))
    assembly.position.y += .017 * sin(time * .811)
  }
}


/** Travertine and its cool oxide veins stay attached to the cut surfaces.
 * A local 3-D field avoids UV seams on the flutes and needs no texture maps. */
function mineral(color: number) {
  const stone = clear(color, .87, .024)
  stone.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vQuarry;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vQuarry = position;
        #ifdef USE_INSTANCING
          vQuarry = position * vec3(.26, .49, .26) + float(gl_InstanceID) * vec3(.813, .593, .121);
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vQuarry;
        float gritHash(vec3 v) {
          v = fract(v * vec3(.1031, .11369, .13787));
          v += dot(v, v.yxz + 19.19);
          return fract((v.x + v.y) * v.z);
        }
        float gritNoise(vec3 v) {
          vec3 a = floor(v), t = fract(v);
          t = t * t * (3.0 - 2.0 * t);
          vec3 x = vec3(1.,0.,0.), y = x.yxz, z = x.yzx;
          return mix(
            mix(mix(gritHash(a), gritHash(a+x), t.x), mix(gritHash(a+y), gritHash(a+x+y), t.x), t.y),
            mix(mix(gritHash(a+z), gritHash(a+x+z), t.x), mix(gritHash(a+y+z), gritHash(a+x+y+z), t.x), t.y), t.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vQuarry + vec3(3.21, 1.49, .65);
        float beds = gritNoise(q * 3.2);
        float flecks = gritNoise(q * 24.);
        float sand = gritNoise(q * 87.);
        float veins = abs(sin(dot(q, vec3(4.3, 10.1, 3.1)) + 6.8 * beds + .86 * flecks));
        float seam = smoothstep(.032, .139 + fwidth(veins) * .34, veins);
        vec3 oxide = mix(vec3(.34, .55, .74), vec3(1.31, .895, .62), smoothstep(.225, .69, beds + (flecks - .5) * .283));
        diffuseColor.rgb *= oxide * (.34 + .59 * flecks + .49 * sand) * (.54 + .46 * seam);`)
  }
  stone.customProgramCacheKey = () => 'season-quarry-v1'
  return stone
}

function columnDrum() {
  const shape = new THREE.CylinderGeometry(.972, 1, 1, 80, 4)
  const pos = shape.getAttribute('position')
  // Fluting is cut directly into every drum, not painted on its surface.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const angle = Math.atan2(x, z)
    const rim = Math.abs(pos.getY(i)) > .48 ? 1 : 0
    const wear = .995 - rim * (.054 + .027 * sin(angle * 17 + 3.13) + .061 * Math.max(0, cos(angle * 5 + 2.123)) ** 7)
    const cut = (.904 + .096 * cos(16 * angle)) * wear
    pos.setXYZ(i, x * cut, pos.getY(i) * (1 - rim * .041 * sin(angle * 11) ** 2), z * cut)
  }
  shape.computeVertexNormals()
  return shape
}

// Analytic contact shadows on the tread and on the lifted tile. Two
// triangles each, no extra render target or mobile shadow-map pass.
const contactVertex = `
  varying vec2 place;
  void main() {
    place = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`

function history(root: Group, f: Palette): Cue {
  const ruin = part(root)
  const marble = mineral(0xab7955), limestone = mineral(0xdeb887)
  const basalt = mineral(0x374655), clay = mineral(0x93492b)
  const verdigris = clear(0x256264, .667, .49), bronze = clear(0xb6753b, .48, .519)
  // The cut below the monument exposes the order of its archaeological layers.
  const strata = [basalt, clay, basalt, marble].map(mat => {
    const layer = part(ruin)
    const corners: XY[] = [[-2.067, -.838], [-1.794, -1.019], [.687, -1.066],
      [1.737, -1.139], [2.043, -.927], [2.135, .833], [1.75, 1.072], [-1.895, .975], [-2.156, .305]]
    cast(layer, mat, [0, 0, 0], corners, .134, .026).rotation.x = -PI / 2
    for (let n = -7; n < 8; n++) {
      const px = n * .254, py = .021 * sin(n * 7.887)
      const g = object(layer, new THREE.DodecahedronGeometry(.073, 0), n % 3 === 0 ? f.copper : mat, [px, py, 1.035 + .032 * sin(n)])
      g.scale.set(.84 + Math.pow(cos(n * 1.48), 2) * 1.27, .691, .494)
      g.rotation.y = n * .641
    }
    return layer
  })
  const steps = part(ruin)
  for (let i = 0; i < 3; i++) {
    const blocks = 5 + i
    const width = (4.035 - .214 * i) / blocks
    for (let j = 0; j < blocks; j++) {
      slab(steps, i === 1 ? marble : limestone, [(j - (blocks - 1) / 2) * width, -1.109 + i * .112, .012 * sin(j * 7.54)],
        [width - .011, .105, 2.084 - i * .224], .012 + .008 * cos(j * 1.396) ** 2)
    }
  }
  slab(steps, basalt, [0, -.827, -.48], [3.36, .053, .364])
  const pillars = 8, levels = 4
  const drums = copies(ruin, columnDrum(), limestone, pillars * levels)
  const mortar = copies(ruin, new THREE.CylinderGeometry(1, 1, 1, 32), bronze, pillars * levels)
  const crowns = copies(ruin, new RoundedBoxGeometry(1, 1, 1, 1, .085), marble, pillars)
  const capRims = copies(ruin, new THREE.CylinderGeometry(1, .762, 1, 40), limestone, pillars)
  const locations = Array.from({ length: pillars }, (_, i) => {
    const x = (i % 4 - 1.5) * .997
    const z = i < 4 ? .566 : -.56
    barrel(steps, marble, [x, -.758, z], .226, .147, .193, 32)
    ring(steps, verdigris, [x, -.692, z], .193, .015, 32)
    ring(steps, bronze, [x, -.789, z], .223, .018, 32)
    return { x, z }
  })
  const ray = new THREE.Vector3()
  const footing = new THREE.Mesh(new THREE.PlaneGeometry(3.564, 1.59), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ray: { value: ray } },
    vertexShader: contactVertex,
    fragmentShader: `
      varying vec2 place;
      uniform vec3 ray;
      void main() {
        vec2 p = vec2(place.x, -place.y);
        vec2 q = vec2(mod(p.x, .997) - .4985, p.y - (p.y > 0. ? .566 : -.56));
        vec2 dir = normalize(p - q - ray.xy + vec2(.0001));
        float a = clamp(dot(q, dir), 0., .386);
        float contact = 1. - smoothstep(.16, .362, length(q));
        float penumbra = (1. - smoothstep(.078, .213, length(q - dir * a)))
          * (1. - smoothstep(.146, .474, a));
        gl_FragColor = vec4(.083, .039, .026, contact * .436 + penumbra * ray.z * .311);
      }`
  }))
  footing.rotation.x = -PI / 2
  footing.position.y = -.827
  ruin.add(footing)
  const lintel = part(ruin)
  slab(lintel, marble, [0, .951, 0], [3.71, .162, 1.843], .02)
  slab(lintel, limestone, [0, 1.12, 0], [3.806, .183, 1.962], .015)
  // Carved triglyphs and recessed bronze metopes interrupt the upper beam.
  slab(lintel, verdigris, [0, 1.123, .983], [3.783, .178, .027], .011)
  slab(lintel, bronze, [0, 1.016, .929], [3.826, .032, .172], .011)
  for (let j = -5; j <= 5; j++) {
    const x = .342 * j
    for (const t of [-1, 0, 1]) slab(lintel, marble, [x + t * .053, 1.125, 1.012], [.033, .181, .064])
    if (j < 5) {
      slab(lintel, bronze, [x + .171, 1.123, 1.001], [.12, .12, .04]).rotation.z = PI / 4
      face(lintel, f.gold, [x + .171, 1.122, 1.027], .035, .037, 8)
    }
  }
  const pediment = part(ruin)
  const relief: XY[] = [[-1.947, 1.265], [0, 1.893], [1.947, 1.265]]
  cast(pediment, marble, [0, 0, 0], relief, 1.913, .021)
  cast(pediment, basalt, [0, 0, .981], [[-1.563, 1.302], [0, 1.791], [1.563, 1.302]], .045, .008)
  for (const sign of [-1, 1]) {
    const x = sign * .997
    slab(pediment, limestone, [x, 1.612, 0], [2.158, .098, 2.153], .019).rotation.z = sign * -.309
    slab(pediment, f.gold, [x, 1.605, 1.083], [2.164, .037, .017]).rotation.z = sign * -.309
    for (let i = 0; i < 6; i++) {
      const s = i * .144
      const leaf = orb(pediment, i % 2 ? bronze : verdigris, [sign * (.376 + s), 1.429 - .091 * s, 1.033], .094, 12)
      leaf.scale.set(.541, 1.193 - .533 * s, .57)
      leaf.rotation.z = -.621 * sign
    }
  }
  slab(pediment, limestone, [0, 1.246, 0], [4.046, .078, 2.074], .016)
  face(pediment, f.gold, [0, 1.437, 1.033], .124, .06)
  rail(pediment, bronze, [0, 1.437, 1.061], .137, .019, PI * 1.27, -.424)
  rail(pediment, verdigris, [0, 1.437, 1.069], .083, .014)
  for (let i = 0; i < 13; i++) {
    const a = i * PI / 12
    slab(pediment, f.foil, [cos(a) * .231, 1.437 + sin(a) * .231, 1.055], [.128, .02, .025]).rotation.z = a
  }
  const strataLight = spill(ruin, 0xff7724, [0, -.826, -.739], 6.26, 2.48)
  const cool = spill(ruin, 0x67c7ed, [-1.312, .308, -1.095], 4.543, 5.3)
  // Two columns and a weathered course of the architrave survived. Their
  // spacing is the clue from which the missing rhythm can be recovered.
  const surviving = [4, 4, 0, 1, 2, 1, 0, 3]
  const daylight = part(root, 0, 0, -1.697)
  const dusk = spill(daylight, 0xff7c28, [0, 0, -.085], 5.61, 5.32)
  const sun = new THREE.ShaderMaterial({
    uniforms: { transit: { value: 0 } },
    vertexShader: `
      varying vec2 field;
      void main(){
        field=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 field;
      uniform float transit;
      void main(){
        float height=smoothstep(-1.26,.94,field.y+transit*.18);
        float edge=smoothstep(.864,1.,dot(field,field));
        vec3 amber=mix(vec3(.92,.258,.114),vec3(1.,.876,.548),height);
        gl_FragColor=vec4(amber+edge*vec3(.06,.099,.085),1.);
      }
    `,
  })
  daylight.add(new THREE.Mesh(new THREE.CircleGeometry(.749, 72), sun))
  const rimLight = new THREE.PointLight(0xff9a52, 0, 4.276, 2)
  rimLight.position.z = .514
  daylight.add(rimLight)
  const local = new THREE.Matrix4()
  const fragment = new THREE.Vector3()
  const shards = copies(ruin, new THREE.DodecahedronGeometry(1, 0), f.gold, 66)
  return (time, p) => {
    const uncover = ease(.015, .478, p), restore = ease(.353, .897, p)
    const age = 1 - ease(.009, .412, p)
    // The moving sun grazes the flutes and disappears behind the strata.
    // Time only controls daylight; every piece of masonry is reversible.
    const hour = (time * .097 + .244) % 1
    const noon = sin(PI * hour), duskScale = ease(.003, .216, noon)
    const sunScale = duskScale * (1 - ease(.327, .892, p))
    daylight.position.set(-1.256 + 3.134 * hour, -.816 + 1.832 * noon, -1.606)
    daylight.scale.setScalar(Math.max(.001, sunScale))
    daylight.rotation.z = .045 * sin(time)
    sun.uniforms.transit.value = noon
    dusk.value = .369 * noon
    rimLight.intensity = (1.789 + 2.946 * noon) * sunScale
    ruin.scale.setScalar(.91 + .067 * age)
    ruin.position.set(.482 * age, .137 * age - .047 * restore, .697 * age - .237 * restore)
    ruin.rotation.set(.144 + .154 * beat(.03, .381, .801, p) - .086 * restore,
      -.512 + .21 * uncover - .094 * restore + .027 * sin(time * .532), -.041 * (1 - restore))
    ruin.updateMatrix()
    local.copy(ruin.matrix).invert()
    ray.copy(daylight.position).applyMatrix4(local)
    ray.set(ray.x, ray.z, noon * sunScale)
    strata.forEach((layer, i) => {
      const spread = beat(0, .32, .674, p)
      layer.position.set((i - 1.5) * spread * .183, -1.765 + .171 * i - .224 * spread * (3 - i), .035 * cos(i))
      layer.rotation.y = (.271 * cos(i * 2.1) - .138) * (1 - restore)
    })
    for (let i = 0; i < pillars; i++) {
      const { x, z } = locations[i]
      for (let j = 0; j < levels; j++) {
        const k = i * levels + j
        const rise = .035 + (i % 4) * .051 + j * .08
        const intact = j < surviving[i]
        const fitted = intact ? 1 : ease(rise, rise + .278, p)
        const drift = 1 - fitted
        const fallen = i === 2 || i === 3
        // A toppled shaft still has its courses in order. Other drums lie
        // partly buried, rather than forming a pile of unrelated fragments.
        const trenchX = i === 2 ? .017 + j * .36 : i === 3 ? 1.429 - j * .349 : x + .367 * sin(k * .844)
        const trenchZ = i === 2 ? .464 : i === 3 ? .909 : z - .141 - .179 * sin(k * .767)
        const trenchY = i === 2 ? -.65 : i === 3 ? -.786 : -.735 + .107 * sin(k * 3.568)
        let x0 = mix(trenchX, x, fitted)
        const lift = sin(PI * fitted) * .649
        let y0 = mix(trenchY, -.508 + j * .353, fitted) + lift
        let z0 = mix(trenchZ, z, fitted)
        // The lens picks out two broken rims only once the dig starts.
        if (k === 11 || k === 15) {
          const left = k === 11
          const macro = left ? beat(.025, .186, .424, p) : beat(.104, .26, .47, p)
          fragment.set(left ? -.603 : .336, left ? .313 : -.262, left ? 3.858 : 3.163).applyMatrix4(local)
          x0 = mix(x0, fragment.x, macro)
          y0 = mix(y0, fragment.y, macro)
          z0 = mix(z0, fragment.z, macro)
        }
        const r = .181 - j * .007
        const pitch = drift * (fallen ? .051 : .911) * sin(k + 3.417) + .359 * sin(PI * fitted)
        const roll = drift * (fallen ? PI / 2 : PI / 2 * cos(k * 6.173))
        drums.put(k, x0, y0, z0, r, .354, r, (fallen ? .017 : k * .142) * drift, roll, pitch)
        mortar.put(k, x0, y0 + .178, z0, r * fitted, .018, r * fitted)
      }
      const snap = surviving[i] === levels ? 1 : ease(.311 + (i % 4) * .043, .648 + (i % 4) * .041, p)
      const y = .842 + .695 * (1 - snap)
      crowns.put(i, x, y, z, .439 * snap, .085, .435 * snap, .573 * (1 - snap))
      capRims.put(i, x, y - .103, z, .219 * snap, .128, .219 * snap)
    }
    drums.upload()
    mortar.upload()
    crowns.upload()
    capRims.upload()
    const fit = ease(.294, .756, p), cap = ease(.408, .88, p)
    const span = beat(.023, .347, .754, p)
    lintel.position.set(-.997 * (1 - fit) + .468 * span, 1.024 * span,
      .561 * (1 - fit) - 1.761 * span)
    lintel.scale.set(.479 + .521 * fit, 1, .414 + .586 * fit)
    lintel.rotation.set(.331 * span, -.237 * span, .146 * span)
    const horizon = ease(.226, .574, p)
    pediment.scale.setScalar(.002 + .998 * horizon)
    pediment.visible = horizon > .003
    pediment.position.set(-1.42 * (1 - cap), 1.116 * (1 - cap) + 1.673 * (1 - horizon), -3.437 * (1 - cap))
    pediment.rotation.set(.04 * (1 - cap), .62 * (1 - cap), -.174 * (1 - cap))
    const lift = beat(.03, .414, .92, p)
    strataLight.value = .139 + .656 * lift
    cool.value = .084 + .133 * lift + .047 * (1 - noon) * age
    for (let i = 0; i < 66; i++) {
      const rise = (i * .62397 + time * .031 + p * .513) % 1
      const x = 2.856 * sin(i * 13.78 + rise * .49)
      const h = Math.pow(sin(PI * rise), 2) * (.009 + sin(i) ** 2 * .017) * (.411 + lift)
      shards.put(i, x, -1.681 + 4.26 * rise, 1.692 * sin(i * 42.39), h, h * 1.284, h, i, i + time * .321)
    }
    shards.upload()
  }
}

function psychology(root: Group, f: Palette): Cue {
  // Figure/ground reversal: the same sampled line defines the two silhouettes
  // AND the lathed vessel. No cross-fade between unrelated illustrations.
  const contour: XY[] = [
    [.929, 1.663], [.929, 1.579], [.779, 1.535], [.753, 1.466],
    [.704, 1.358], [.684, 1.105], [.732, .862], [.775, .746],
    [.739, .639], [.678, .503], [.519, .302], [.415, .195],
    [.404, .139], [.454, .098], [.624, .061], [.636, -.033],
    [.571, -.113], [.499, -.168], [.623, -.218], [.54, -.268],
    [.522, -.323], [.643, -.409], [.63, -.491], [.569, -.618],
    [.582, -.746], [.686, -.835], [.856, -.856], [1.113, -.877],
    [1.233, -.975], [1.117, -1.109], [.67, -1.327],
    [.549, -1.422], [.765, -1.482], [.944, -1.536], [1.022, -1.596], [1.02, -1.675],
  ]
  const path = new THREE.CatmullRomCurve3(contour.map(([x, y]) => new THREE.Vector3(x, y, 0)))
  const points: XY[] = path.getPoints(123).map(v => [v.x, v.y])
  const stage = part(root)
  const faces = [-1, 1].map(side => {
    const mask = part(stage)
    const silhouette = new THREE.Shape()
    silhouette.moveTo(side * points[0][0], points[0][1])
    for (const [x, y] of points.slice(1)) silhouette.lineTo(side * x, y)
    silhouette.lineTo(2.121 * side, -1.675)
    silhouette.quadraticCurveTo(1.634 * side, -1.016, 1.936 * side, -.413)
    silhouette.bezierCurveTo(2.704 * side, .978, 1.852 * side, 1.826, .929 * side, 1.663)
    silhouette.closePath()
    cast(mask, f.purple, [0, 0, -.151], silhouette, .382, .018)
    cast(mask, f.obsidian, [0, 0, .058], silhouette, .065, .018)
    // An enamel edge lights both the face and the outline of the cup.
    wire(mask, f.lilac, points.map(([x, y]) => [x * side, y, .117]), .014, 184, 5)
    wire(mask, f.copper, [[1.639 * side, 1.243, .115], [1.949 * side, .739, .115],
      [1.919 * side, .022, .115], [1.558 * side, -.816, .115], [1.557 * side, -1.513, .115]], .013, 40)
    const line = part(mask, 0, .682, .119)
    wire(line, f.foil, [[.867 * side, .026, 0], [1.099 * side, -.081, 0],
      [1.222 * side, -.078, 0], [1.415 * side, 0, 0]], .019)
    wire(line, f.gold, [[.832 * side, .166, 0], [1.113 * side, .259, 0], [1.429 * side, .227, 0]], .025)
    return { mask, line }
  })
  const chalice = part(stage)
  const cream = clear(0xf7ba78, .29, .6)
  cream.emissive.set(0x9d4319)
  turned(chalice, cream, [[0, -1.675], ...[...points].reverse(), [.826, 1.663], [.709, 1.48], [0, 1.46]], 72)
  for (const [y, r] of [[1.628, .934], [1.489, .758], [-.986, 1.223], [-1.522, .925], [-1.608, 1.027]]) {
    ring(chalice, f.gold, [0, y, 0], r, .023)
  }
  const eye = part(stage)
  const almond = new THREE.Shape()
  almond.moveTo(-2.082, 0)
  almond.bezierCurveTo(-.885, 1.526, .789, 1.526, 2.082, 0)
  almond.bezierCurveTo(.764, -1.496, -.802, -1.496, -2.082, 0)
  almond.closePath()
  cast(eye, f.gold, [0, 0, -.102], almond, .233, .071)
  cast(eye, f.obsidian, [0, 0, .043], almond, .068, .031)
  for (const s of [-1, 1]) {
    const pts: XYZ[] = [[-1.951, 0, .104], [-1.144, s * .698, .117], [0, s * 1.055, .13],
      [1.124, s * .719, .123], [1.968, 0, .101]]
    wire(eye, f.foil, pts, .017, 52)
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      const x = s * (1.112 + t * .696)
      const h = .571 - t * .553
      slab(eye, f.gunmetal, [x, 0, .121], [.025, 2 * h, .03])
    }
  }
  const iris = part(eye, 0, 0, .121)
  face(iris, f.purple, [0, 0, .067], .903, .088)
  rail(iris, f.gold, [0, 0, .05], .914, .052)
  rail(iris, f.lilac, [0, 0, .14], .841, .016)
  for (let i = 0; i < 96; i++) {
    const a = i * TAU / 96, length = .276 + .17 * cos(i * 19.21) ** 2
    const r = .787 - length / 2
    slab(iris, i % 4 === 0 ? f.foil : i % 2 ? f.lilac : f.blue, [r * cos(a), r * sin(a), .129],
      [length, i % 4 ? .012 : .026, .019]).rotation.z = a + .161
  }
  const pupil = part(iris, 0, 0, .193)
  orb(pupil, f.obsidian, [0, 0, 0], .433, 36).scale.z = .646
  rail(pupil, f.gold, [0, 0, .052], .424, .019)
  orb(pupil, f.white, [-.143, .166, .242], .072).scale.set(1.3, .72, .29)
  orb(pupil, f.white, [-.044, .103, .271], .027)
  const frost = spill(eye, 0x9542ff, [0, 0, .108], 4.12)
  const reveal = spill(stage, 0xff9a45, [0, 0, .297], 4.138, 5.276)
  return (time, p) => {
    const focus = ease(.008, .353, p), turn = ease(.302, .795, p), complete = ease(.69, .987, p)
    // The faces stay registered with the contour of the vase. A tiny change
    // of viewpoint and grazing light trades the perceived foreground at rest.
    const gaze = turn * (.5 - .5 * cos(time * .928))
    stage.rotation.y = (-.153 + .041 * sin(time * .492)) * (1 - turn) + .051 * sin(time * .928) * turn
    cream.roughness = .291 + .063 * gaze
    cream.emissiveIntensity = .525 * gaze
    stage.position.z = 1.124 * (1 - focus)
    stage.scale.setScalar(1 - .099 * turn)
    eye.position.set(0, .079 * (1 - turn), .644 + .145 * focus)
    eye.scale.setScalar(Math.max(.001, 1 - turn))
    eye.visible = turn < .999
    iris.position.x = -.303 * (1 - focus) + .297 * beat(.222, .431, .61, p) + .022 * sin(time * .865)
    iris.rotation.z = .577 * focus - .842 * turn
    pupil.scale.setScalar(.621 + .876 * focus - .713 * turn + .026 * sin(time * 1.531))
    frost.value = .274 + .584 * beat(.056, .367, .652, p)
    faces.forEach(({ mask, line }, i) => {
      const side = i ? 1 : -1
      const visible = ease(.163, .795, p)
      mask.position.set(side * (2.502 * (1 - visible) + .041), -.208 * (1 - visible), -.684 * (1 - visible))
      mask.rotation.y = side * -.58 * (1 - visible)
      line.scale.y = .218 + .783 * beat(.201, .717, 1, p) + (.172 + .593 * (1 - gaze)) * complete
    })
    chalice.position.z = -.137 - .843 * (1 - turn)
    chalice.scale.set(.487 + .497 * turn, .002 + .996 * ease(.482, .845, p), .144 + .302 * complete)
    chalice.visible = p > .492
    reveal.value = .493 * beat(.511, .806, .98, p) + .152 * gaze
  }
}

function pedagogy(root: Group, f: Palette): Cue {
  // A square and a sitting fox are two arrangements of the SAME seven tiles.
  // Target centroids use a diagonal grid: one step is half a square diagonal.
  const lesson = part(root)
  const outline = part(lesson, 0, 0, -.246)
  const guide = part(lesson, 0, 0, -.171)
  const amber = clear(0xf37014, .29, .31)
  const fire = clear(0xec3e08, .32, .21)
  const chestnut = clear(0x9d2b13, .32, .42)
  const ivory = clear(0xffecc8, .51)
  const step = Math.SQRT1_2
  const toX = (v: number) => (v - 2) * step
  const toY = (v: number) => (v - 1.5) * step
  const pieces: Array<[XY[], Paint, number, number, number]> = [
    [[[-2, 0], [0, 2], [0, 0]], amber, 2 / 3, 0, 1], // upright chest
    [[[0, 0], [0, 2], [2, 0]], fire, 11 / 3, 1, 3], // brush
    [[[-1, -1], [0, -2], [1, -1]], fire, 4 / 3, -4 / 3, 1], // haunch
    [[[-2, 0], [-1, 0], [-1, -1]], chestnut, -2 / 3, 4, -1], // ear
    [[[-1, 0], [0, 0], [0, -1], [-1, -1]], amber, 0, 3, 1], // face
    [[[0, 0], [1, 0], [0, -1]], chestnut, 2 / 3, 4, 1], // ear
    [[[1, 0], [2, 0], [1, -1], [0, -1]], f.copper, 2.5, -.5, 1], // tail root
  ]
  const eyes: Group[] = []
  const tiles = pieces.map(([polygon, mat, gx, gy, eighths], index) => {
    const turn = eighths * PI / 4
    const tile = part(lesson)
    const x = polygon.reduce((s, [a]) => s + a, 0) / polygon.length
    const y = polygon.reduce((s, [, b]) => s + b, 0) / polygon.length
    const local: XY[] = polygon.map(([a, b]) => [(a - x) * .936, (b - y) * .936])
    cast(tile, f.gunmetal, [0, 0, -.158], local, .121, .016)
    cast(tile, f.gold, [0, 0, -.082], local, .041, .023)
    cast(tile, mat, [0, 0, .027], local, .141, .017)
    for (let i = 0; i < local.length; i++) {
      const [a, b] = local[i], [c, d] = local[(i + 1) % local.length]
      wire(tile, f.foil, [[.926 * a, .926 * b, .114], [.926 * c, .926 * d, .114]], .007, 1, 5)
    }
    // Small inlays reveal the image only after the learner has found the silhouette.
    const detail = part(tile, 0, 0, .115)
    detail.rotation.z = -turn
    const inlay = (paint: Paint, path: XY[]) =>
      cast(detail, paint, [0, 0, paint === f.obsidian ? .024 : .007], path.map(([a, b]) => [(a - gx) * step, (b - gy) * step] as XY), .013, .005)
    if (index === 0) {
      inlay(ivory, [[.095, 1.762], [.95, .907], [.786, .925], [.861, .455], [.686, .594], [.468, -.092], [.125, .32]])
      inlay(f.obsidian, [[.095, -.691], [.429, -1.093], [.121, -1.688]])
    } else if (index === 1) {
      inlay(ivory, [[3.097, 2.771], [4.386, 1.476], [3.934, 1.622], [4.024, 1.297], [3.539, 1.596], [3.56, 1.192], [3.097, 1.634]])
      for (let n = 0; n < 3; n++) {
        const yy = .09 + n * .212
        wire(detail, f.gold, [[-.239, yy - .54, .02], [.021, yy - .443, .02], [.235, yy - .237, .02]], .012, 10)
      }
    } else if (index === 2) {
      inlay(f.obsidian, [[.254, -1.903], [.827, -1.414], [1.209, -1.903]])
      rail(detail, f.gold, [.127, -.124, .019], .19, .013, PI * 1.25, -.562, 26)
    } else if (index === 3 || index === 5) {
      const d = index === 3 ? -1 : 1
      inlay(amber, [[d * .866, 4.634], [d * .859, 3.351], [d * .19, 4]])
      inlay(f.obsidian, [[d * .809, 4.408], [d * .759, 3.693], [d * .469, 4]])
    } else if (index === 4) {
      for (const d of [-1, 1]) {
        inlay(ivory, [[.858 * d, 3], [.332 * d, 2.939], [.013 * d, 2.553], [.013 * d, 2.167]])
        const eye = part(detail, d * .216, .071, .036)
        eyes.push(eye)
        const lid = orb(eye, f.obsidian, [0, 0, 0], .087, 16)
        lid.scale.set(1.05, .771, .56)
        lid.rotation.z = d * .328
        orb(eye, f.white, [-.017, .014, .042], .017, 8)
      }
      inlay(f.obsidian, [[-.172, 2.523], [.172, 2.523], [0, 2.301]])
    } else {
      for (let n = 0; n < 3; n++) {
        const y0 = -.19 + n * .192
        wire(detail, f.gold, [[-.179, y0 - .145, .017], [.151, y0 + .183, .017]], .011, 1)
      }
    }
    return { tile, detail, x, y, tx: toX(gx), ty: toY(gy) - (gy >= 3 ? .07 : 0), turn }
  })
  // The learner finds the smaller square inside the seven-part square.
  // Its incised edges catch the pencil in sequence, then the tile lifts.
  const lessonFace = tiles[4].tile
  const halo = part(lessonFace, 0, 0, .131)
  const incisions = Array.from({ length: 4 }, (_, i) => {
    const corner = part(halo, i === 1 || i === 2 ? .411 : -.411, i < 2 ? .411 : -.411, 0)
    corner.rotation.z = -PI * .5 * i
    slab(corner, f.white, [.411, 0, 0], [.822, .017, .011], .004)
    return corner
  })
  const nib = new THREE.Vector3()
  const direction = new THREE.Vector2()
  const axis = new THREE.Vector3()
  const inverse = new THREE.Quaternion()
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(.934, .934), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { nib: { value: nib }, direction: { value: direction } },
    vertexShader: contactVertex,
    fragmentShader: `
      varying vec2 place;
      uniform vec3 nib;
      uniform vec2 direction;
      void main() {
        vec2 delta = place - nib.xy;
        float len = clamp(dot(delta, direction), 0., .748);
        float d = length(delta - direction * len);
        float v = (1. - smoothstep(.019, .096 + len * .197, d)) * (1. - smoothstep(0., .748, len));
        gl_FragColor = vec4(.19, .06, .021, nib.z * v);
      }`
  }))
  shade.position.z = .119
  lessonFace.add(shade)
  const rimGlow = spill(lessonFace, 0xffc963, [0, 0, .143], 1.352)
  const point = new THREE.Vector3()
  // Ruler marks give way to a dotted clue, not the finished answer.
  slab(outline, f.obsidian, [0, 0, -.138], [3.232, 3.232, .113], .047)
  for (const sign of [-1, 1]) {
    const a = 1.516 * sign
    slab(outline, f.foil, [0, a, 0], [3.046, .016, .016])
    slab(outline, f.foil, [a, 0, 0], [.016, 3.046, .016])
    slab(outline, f.gunmetal, [0, a, -.056], [3.273, .101, .064])
    for (let n = -7; n <= 7; n++) {
      slab(outline, f.silver, [n * .192, a + .071 * sign, -.05], [.013, n % 2 === 0 ? .127 : .067, .016])
    }
  }
  const clue: XY[] = [[-1, 3], [-1, 5], [0, 4], [1, 5], [1, 3], [0, 2], [0, -2], [2, -2], [3, -1], [3, 3], [5, 1], [3, -1]]
  const lines = clue.slice(1).map(([x, y], i) => {
    const [u, v] = clue[i], len = Math.hypot(x - u, y - v) * step
    const mark = part(guide, toX(u), toY(v), 0)
    mark.rotation.z = Math.atan2(y - v, x - u)
    const n = Math.round(len / .123)
    for (let j = 0; j < n; j++) slab(mark, i < 5 ? f.foil : f.mint, [len * (j + .5) / n, 0, 0], [.071, .019, .015])
    return mark
  })
  const pencil = part(lesson)
  barrel(pencil, f.teal, [0, 1.02, 0], .109, 1.394, .109, 6)
  // Two gold ferrules and a hairline on the lacquer make the hexagonal
  // barrel legible even against a specular highlight from the board.
  barrel(pencil, f.gold, [0, .35, 0], .112, .048, .112, 6)
  barrel(pencil, f.foil, [0, 1.57, 0], .112, .03, .112, 6)
  for (const sign of [-1, 1]) {
    const stripe = slab(pencil, f.gold, [sign * .052, .894, .083], [.011, 1.028, .009])
    stripe.rotation.y = sign * PI / 6
  }
  barrel(pencil, f.cream, [0, .216, 0], .033, .249, .108, 6)
  barrel(pencil, f.obsidian, [0, .051, 0], .003, .105, .036, 12)
  barrel(pencil, f.silver, [0, 1.776, 0], .112, .199, .112, 28)
  barrel(pencil, f.coral, [0, 1.916, 0], .104, .088, .104, 28)
  for (let n = 0; n < 3; n++) ring(pencil, f.gunmetal, [0, 1.707 + n * .045, 0], .111, .007, 24)
  const glint = part(lesson)
  const trace = spill(glint, 0xffc33f, [0, 0, .014], .763)
  const warmth = spill(lesson, 0xfd7617, [-.273, -.446, -.583], 6.7, 5.37)
  return (time, p) => {
    const split = ease(.026, .576, p), end = ease(.532, .967, p)
    const practice = 1 - ease(.009, .144, p)
    const lap = (time * .867 + .317) % 5
    const check = beat(3.715, 4.453, 5, lap)
    const segment = Math.min(3, Math.floor(lap)), along = ease(0, 1, lap - segment)
    for (let j = 0; j < incisions.length; j++) {
      const shown = (j < segment ? 1 : j === segment ? along : 0) * (1 - ease(4.09, 4.956, lap))
      incisions[j].scale.set(Math.max(.001, shown), Math.max(.001, practice), 1)
    }
    halo.visible = practice > .012
    rimGlow.value = .388 * practice * (.613 + check)
    const blink = 1 - .904 * beat(.142, .198, .259, (time / 4.372) % 1)
    for (const eye of eyes) eye.scale.y = blink
    lesson.rotation.set(-.157 + split * .121 - .22 * practice, -.323 * (1 - split) + .043 * sin(time * .52) - .037 * practice,
      -.067 * (1 - end) - .051 * practice)
    const drawing = ease(.044, .217, p) * (1 - ease(.443, .606, p))
    const margin = .757 + .153 * split + .052 * end
    lesson.position.set(.097 + .109 * end, .038 + end * .057 + .017 * practice - .078 * drawing,
      .946 - 1.088 * split - .439 * practice - .252 * drawing)
    lesson.scale.setScalar(margin * (1 - .139 * split + .012 * end - .012 * practice))
    outline.position.z = -.286 - 2.15 * split
    outline.scale.setScalar(Math.max(.003, 1 - ease(.191, .58, p)))
    outline.visible = p < .578
    tiles.forEach(({ tile, detail, x, y, tx, ty, turn }, i) => {
      const begin = .071 + i * .019
      const lift = beat(begin, .362 + .018 * i, .724 + .027 * i, p)
      const u = ease(begin, .707 + .028 * i, p)
      const launch = i % 2 === 0 ? 1 : -1
      tile.position.set(mix((x - y) * step, tx, u) + .436 * x * lift,
        mix((x + y) * step, ty, u) + .442 * y * lift + .124 * lift * sin(i * 5.29),
        lift * (.648 + .63 * sin(i * 5.82 + .41)))
      tile.rotation.set(.796 * lift * launch, .565 * lift * cos(i * 3.12),
        mix(PI / 4, turn, u) + launch * lift * (.611 + .166 * i))
      // Keep all seven outlines legible while the chosen face rises from
      // the tray. Neighbouring wedges respond to the pencil's weight.
      const recess = i === 4 ? .198 + .354 * check : .048 + .059 * cos(1.37 * time - i * .832)
      tile.position.z += practice * recess
      if (i === 4) {
        tile.rotation.x += practice * (.092 + .321 * check)
        tile.rotation.y += practice * (-.076 - .217 * check)
      } else {
        tile.rotation.x += practice * .052 * sin(i * .812 + 1.061 * time)
        tile.rotation.y += practice * .055 * cos(i * 1.122 + 1.051 * time)
      }
      detail.scale.setScalar(.001 + .999 * ease(.695 + .014 * i, .876 + .014 * i, p))
      detail.visible = p > .695 + .014 * i
    })
    const sketch = ease(.127, .64, p) * 5
    lines.forEach((line, i) => {
      line.scale.x = .001 + .999 * (i < 5 ? ease(i, i + 1, sketch) : ease(.423 + i * .014, .641 + i * .014, p))
      line.scale.y = .001 + .999 * (1 - ease(.742, .875, p))
    })
    guide.visible = p > .13 && p < .875
    guide.position.z = -.184 - 1.186 * end
    const k = Math.min(4, Math.floor(sketch))
    const [a, b] = clue[k], [c, d] = clue[k + 1]
    const enter = ease(.005, .128, p), out = ease(.634, .822, p)
    pencil.position.set(mix(1.43, toX(mix(a, c, sketch - k)), enter) + 3.56 * out,
      mix(-1.436, toY(mix(b, d, sketch - k)), enter) + 1.126 * out, .259 + .311 * split)
    // The tip follows the actual tilted tile in XYZ, including its lifted
    // finish, before the scroll hands it over to the dotted fox outline.
    lessonFace.updateMatrix()
    const cut = incisions[segment]
    // Ignore the incision's fade: the pencil leaves the cut at its
    // corner, never travelling backward as the last ink line disappears.
    point.set(.822 * along, 0, .148 + .232 * check).applyQuaternion(cut.quaternion).add(cut.position)
    nib.set(point.x, point.y, .593 * practice * (1 - check))
    point.applyMatrix4(lessonFace.matrix)
    const aim = .434 + .513 * Math.max(0, -point.x) - .27 * Math.max(0, point.x)
    pencil.position.x = mix(pencil.position.x, point.x, practice)
    pencil.position.y = mix(pencil.position.y, point.y, practice)
    pencil.position.z = mix(pencil.position.z, point.z, practice) + .418 * beat(.068, .201, .327, p)
    const steer = ease(.031, .142, p) * (1 - ease(.443, .606, p))
    pencil.rotation.set(.294 + .312 * practice, -.073 + practice * (.123 * sin(time * 1.19) - .093),
      mix(-.392 - .802 * split - .304 * end + practice * (.392 - aim), -1.717, steer))
    pencil.scale.setScalar(1 - .992 * out - practice * (.091 + .069 * sin(lap * PI * .8)) - .161 * beat(.125, .279, .431, p))
    pencil.visible = p < .815
    shade.visible = practice > .01
    axis.set(0, 1, 0).applyQuaternion(pencil.quaternion).applyQuaternion(inverse.copy(lessonFace.quaternion).invert())
    direction.set(axis.x + .205, axis.y - .319).normalize()
    glint.position.copy(pencil.position)
    glint.quaternion.identity().slerp(lessonFace.quaternion, practice)
    glint.visible = pencil.visible
    trace.value = .146 + .411 * beat(.025, .28, .64, p) + practice * (.394 - .264 * check)
    warmth.value = .132 + .349 * end
  }
}

const subjects: Record<string, (root: Group, f: Palette) => Cue> = { economics, society, law, history, psychology, pedagogy }
export function createWorld(subject: string) {
  const group = new THREE.Group()
  const update = (subjects[subject] ?? economics)(group, finishes())
  bake(group)
  update(0, 0)
  return {
    group, update,
    dispose() {
      // The shared renderer owns all geometries and materials; instance matrices
      // belong to the InstancedMesh and need their own disposal.
      group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose() })
    },
  }
}
