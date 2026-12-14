import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Painted metal, blown glass and lacquer. Every detail is made in local coordinates.
 * The only texture is a small, procedurally embossed leather tile on the basketball. */
type V = [number, number, number]
type XY = [number, number]
type World = { group: THREE.Group; update: (seconds: number, progress: number) => void; dispose?: () => void }
const { PI, sin, cos } = Math
const TAU = 2 * PI
const zero: V = [0, 0, 0]
const enamel = (color: number, metalness = .12, roughness = .32) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })

function group(parent: THREE.Group, at: V = zero) {
  const part = new THREE.Group()
  part.position.set(...at)
  parent.add(part)
  return part
}
function piece(parent: THREE.Group, geometry: THREE.BufferGeometry, mat: THREE.Material, at: V = zero) {
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}
function ball(parent: THREE.Group, mat: THREE.Material, at: V, r: number, detail = 16) {
  return piece(parent, new THREE.SphereGeometry(r, detail, Math.ceil(detail * .62)), mat, at)
}
function box(parent: THREE.Group, mat: THREE.Material, at: V, size: V, bevel = 0) {
  const geo = bevel ? new RoundedBoxGeometry(...size, bevel < .02 ? 1 : 2, bevel) : new THREE.BoxGeometry(...size)
  return piece(parent, geo, mat, at)
}
function turn(parent: THREE.Group, mat: THREE.Material, profile: XY[], sides = 48) {
  return piece(parent, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), sides), mat)
}
function ring(parent: THREE.Group, mat: THREE.Material, y: number, r: number, tube: number, n = 48) {
  const mesh = piece(parent, new THREE.TorusGeometry(r, tube, 8, n), mat, [0, y, 0])
  mesh.rotation.x = PI * .5
  return mesh
}
function thread(parent: THREE.Group, mat: THREE.Material, points: V[], r: number, seg = 18, closed = false, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed)
  return piece(parent, new THREE.TubeGeometry(curve, seg, r, sides, closed), mat)
}
function cast(parent: THREE.Group, mat: THREE.Material, shape: THREE.Shape, thickness: number, bevel: number, z = 0) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, steps: 1, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 9,
  })
  return piece(parent, geometry.translate(0, 0, -thickness / 2), mat, [0, 0, z])
}
/** Combine static detail per finish. Subgroups are kept as pivots for motion. */
function bake(parent: THREE.Group) {
  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const mesh of [...parent.children]) {
    if (mesh instanceof THREE.Group) { bake(mesh); continue }
    if (!(mesh instanceof THREE.Mesh)) continue
    mesh.updateMatrix()
    const geo: THREE.BufferGeometry = mesh.geometry
    geo.applyMatrix4(mesh.matrix)
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    if (!bins.has(mesh.material)) bins.set(mesh.material, [])
    bins.get(mesh.material)!.push(geo)
    parent.remove(mesh)
  }
  for (const [mat, geometries] of bins) {
    const merged = geometries.length > 1 ? mergeGeometries(geometries) : null
    if (merged) {
      piece(parent, merged, mat)
      for (const geo of geometries) geo.dispose()
    } else for (const geo of geometries) piece(parent, geo, mat)
  }
}

function leather() {
  const size = 96
  const pixels = new Uint8Array(size * size)
  // Stagger the rows so the pebbles read as grain and not a square pixel grid.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dy = (y % 12) - 6, dx = ((x + (Math.floor(y / 12) % 2) * 6) % 12) - 6
    const radius = Math.max(0, 1 - (dx * dx + dy * dy) / 30)
    pixels[size * y + x] = Math.round(245 * Math.sqrt(radius))
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RedFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.repeat.set(16, 8)
  map.needsUpdate = true
  return map
}

/** A miniature half-court. The basket is in front of the board and shot from just above the rim. */
function sport(): World {
  const base = new THREE.Group()
  const court = group(base, [0, -.02, 0])
  const board = group(court, [0, .51, -.91])
  const midnight = enamel(0x142447, .22, .31)
  const marine = enamel(0x164694, .27, .29)
  const shell = enamel(0xffefd8, .06, .36)
  const coral = enamel(0xe4250f, .22, .24)
  const metal = enamel(0xb2c5e1, .84, .26)
  // The cut-out scoring target and concentric rails of a frosted backboard.
  const panel = new THREE.MeshPhysicalMaterial({
    color: 0x85e2ff, roughness: .25, metalness: .1, transparent: true,
    opacity: .43, clearcoat: .65, depthWrite: false,
  })
  box(board, panel, [0, 0, 0], [2.78, 1.65, .072], .035)
  const frame = (width: number, height: number, radius: number, widthTube: number, y: number, z: number, mat: THREE.Material) => {
    const pts: V[] = []
    for (let corner = 0; corner < 4; corner++) {
      const sx = corner === 0 || corner === 3 ? 1 : -1
      const sy = corner < 2 ? 1 : -1
      for (let j = 0; j <= 4; j++) {
        const a = (corner + j / 4) * PI / 2
        pts.push([sx * (width / 2 - radius) + radius * cos(a), y + sy * (height / 2 - radius) + radius * sin(a), z])
      }
    }
    // Straight rails, round corners: a centripetal spline keeps the silhouette intact.
    thread(board, mat, pts, widthTube, 96, true, 8)
  }
  frame(2.78, 1.65, .165, .067, 0, 0, midnight)
  frame(2.61, 1.48, .11, .018, 0, .033, shell)
  frame(1.31, .82, .06, .038, -.185, .046, marine)
  for (const x of [-1.23, 1.23]) for (const y of [-.65, .65]) {
    ball(board, metal, [x, y, .054], .047, 10).scale.z = .55
  }
  box(board, marine, [0, -.655, .094], [1.01, .23, .102], .045)
  for (const side of [-1, 1]) {
    box(board, coral, [side * .205, -.61, .26], [.083, .166, .35], .028)
    ball(board, metal, [side * .393, -.65, .139], .032, 10)
  }
  const hoop = group(court, [0, -.095, .137])
  ring(hoop, coral, 0, .82, .066, 80)
  ring(hoop, midnight, -.046, .82, .023, 80)
  const net = group(hoop)
  // Two sets of counterwound cord, knotted at the crossing of every diamond.
  const n = 12
  const rows = [[0, .815], [-.161, .757], [-.41, .655], [-.677, .573], [-.935, .55], [-1.126, .593]]
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n
    for (const side of [-1, 1]) {
      const path = rows.map(([y, r], row): V => {
        const t = a + side * row * PI / n
        return [r * cos(t), y, r * sin(t)]
      })
      thread(net, shell, path.slice(0, 4), .02, 12, false, 5)
      thread(net, marine, path.slice(3), .018, 8, false, 5)
    }
    for (const row of [0, 2, 4]) {
      const [y, r] = rows[row]
      ball(net, row === 0 ? coral : row === 4 ? marine : shell, [r * cos(a), y - .018, r * sin(a)], row ? .03 : .041, 8)
    }
  }
  ring(net, marine, -1.125, .593, .019)
  const leatherTile = leather()
  const orange = enamel(0xcb3601, .075, .49)
  orange.bumpMap = leatherTile
  orange.bumpScale = .018
  const air = group(court, [.435, .987, .38])
  const leatherBall = group(air)
  const seam = enamel(0x17192b, .055, .42)
  const r = .722
  ball(leatherBall, orange, zero, r, 52)
  for (let kind = 0; kind < 4; kind++) {
    const path: V[] = Array.from({ length: 64 }, (_, k) => {
      const angle = k * TAU / 64
      const m = r - .01
      if (kind === 0) return [cos(angle) * m, 0, sin(angle) * m]
      if (kind === 1) return [0, cos(angle) * m, sin(angle) * m]
      const x = (kind === 2 ? 1 : -1) * (.44 + .315 * cos(angle) ** 2)
      const span = Math.sqrt(1 - x * x)
      return [x * m, cos(angle) * m * span, sin(angle) * m * span]
    })
    thread(leatherBall, seam, path, .025, 72, true, 7)
  }
  // Trajectory arcs fade into a handful of polished markers on the left.
  for (let j = 0; j < 3; j++) {
    const trail = group(court, [-.23 - .086 * j, .78 - .126 * j, .28])
    thread(trail, j === 1 ? coral : shell, [[0, 0, 0], [-.296, .027, .04], [-.716 + j * .069, -.087, .055]], .023, 12)
    ball(trail, j === 1 ? coral : shell, [-.809 + j * .069, -.139, .051], .028, 8)
  }
  bake(base)
  function update(t: number, p: number) {
    const stroke = .5 - .5 * cos(t * 1.75 + .73)
    court.rotation.set(.16 + sin(t * .45) * .03, -.29 + p * .09 + .078 * sin(t * .6), -.16)
    air.position.set(.22 + stroke * .35, .747 + .332 * stroke - .17 * p, .39)
    leatherBall.rotation.set(.22 + .185 * sin(t * .8), -.19 + t * .321 + p * 1.03, .326 + t * .224)
    net.scale.set(1 + .029 * sin(t * 1.75), .995 + .088 * sin(t * 1.75 + .66), 1)
    net.rotation.y = .038 * sin(t * 1.75 - .35)
  }
  update(0, 0)
  return { group: base, update, dispose: () => leatherTile.dispose() }
}

/** Round the two lobes in depth as well as in silhouette, like an inflated porcelain form. */
function heartShape() {
  const shape = new THREE.Shape()
  shape.moveTo(0, .404)
  shape.bezierCurveTo(.332, .905, .854, .744, .958, .297)
  shape.bezierCurveTo(1.075, -.186, .613, -.594, .061, -.987)
  shape.bezierCurveTo(.026, -1.013, -.026, -1.013, -.061, -.987)
  shape.bezierCurveTo(-.613, -.594, -1.075, -.186, -.958, .297)
  shape.bezierCurveTo(-.854, .744, -.332, .905, 0, .404)
  return shape
}

function puffedHeart() {
  const count = 88
  const bands = 24
  const vertices: number[] = [], indices: number[] = []
  const path = heartShape().getSpacedPoints(count).slice(0, count)
  for (let j = 0; j <= bands; j++) {
    const a = PI * (j / bands - .5)
    const s = Math.max(.001, Math.pow(cos(a), .61))
    for (let i = 0; i < count; i++) {
      const { x, y } = path[i]
      const bulge = .425 + .054 * x * x * s - .044 * Math.min(1, Math.max(-y * s, 0))
      vertices.push(x * s, y * s, bulge * sin(a))
      if (j === bands) continue
      const k = j * count + i, next = j * count + ((i + 1) % count)
      indices.push(k, k + count, next, next, k + count, next + count)
    }
  }
  for (let i = 1; i < count - 1; i++) {
    const v = bands * count
    indices.push(0, i, i + 1, v, v + i + 1, v + i)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function gleam(parent: THREE.Group, mat: THREE.Material, at: V, size: number) {
  const glint = group(parent, at)
  const shape = new THREE.Shape()
  shape.moveTo(0, 1)
  shape.quadraticCurveTo(.13, .115, .8, 0)
  shape.quadraticCurveTo(.13, -.115, 0, -1)
  shape.quadraticCurveTo(-.13, -.115, -.8, 0)
  shape.quadraticCurveTo(-.13, .115, 0, 1)
  cast(glint, mat, shape, .23, .046)
  glint.scale.setScalar(size)
  return glint
}

/** Two matching sculpted hands open around a floating heart; the two cuffs echo the brand accent. */
function volunteering(): World {
  const base = new THREE.Group()
  const hands = group(base, [0, -.015, 0])
  const heart = group(base, [0, .53, .25])
  const ivory = enamel(0xe98e51, .13, .38)
  const ochre = enamel(0x9d4316, .29, .41)
  const gold = enamel(0xffba24, .81, .23)
  const brass = enamel(0xd57811, .77, .31)
  const pearl = enamel(0xffeed9, .18, .24)
  const red = new THREE.MeshPhysicalMaterial({
    color: 0xb1001a, metalness: .15, roughness: .32, clearcoat: .58, clearcoatRoughness: .19,
  })
  piece(heart, puffedHeart(), red)
  const piping = heartShape().getSpacedPoints(80).slice(0, 80).map(({ x, y }): V => [x * .999, y * .999, -.022])
  thread(heart, gold, piping, .016, 96, true)
  const teal = enamel(0x00515a, .26, .29)
  const ultramarine = enamel(0x11369d, .22, .29)
  const turquoise = enamel(0x269683, .22, .3)
  const aqua = enamel(0x3889cf, .26, .26)
  const palms: THREE.Group[] = []
  for (const sign of [-1, 1]) {
    const hand = group(hands)
    palms.push(hand)
    hand.scale.x = sign
    const front = new THREE.Shape()
    front.moveTo(.13, -1.22)
    front.lineTo(.141, -.91)
    front.bezierCurveTo(.145, -.71, .221, -.557, .375, -.411)
    front.lineTo(.799, -.012)
    front.bezierCurveTo(.942, .093, 1.058, -.082, .982, -.217)
    front.lineTo(.788, -.466)
    front.bezierCurveTo(.969, -.332, 1.054, -.283, 1.087, -.091)
    front.lineTo(1.196, .492)
    front.bezierCurveTo(1.227, .67, 1.392, .645, 1.407, .477)
    front.lineTo(1.423, -.21)
    front.bezierCurveTo(1.412, -.555, 1.305, -.735, 1.119, -.881)
    front.lineTo(.822, -1.102)
    front.lineTo(.728, -1.273)
    front.closePath()
    // Staggered fingertips behind the raised index finger; the thumb stays in front.
    for (let i = 0; i < 3; i++) {
      const x = 1.136 + i * .109, y = .394 - i * .117
      const layer = i * .097 - .235
      thread(hand, ivory, [[.792, -.734, layer], [x, -.264, layer], [x + .06, y, layer]], .099, 15, false, 10)
      ball(hand, ivory, [x + .06, y, layer], .099, 12)
    }
    cast(hand, ivory, front, .19, .053)
    thread(hand, ochre, [[.497, -.843, .145], [.553, -.635, .149], [.757, -.49, .151], [.844, -.418, .15]], .008, 12)
    thread(hand, ochre, [[1.168, -.526, .147], [1.255, -.35, .151], [1.283, -.145, .148]], .007, 10)
    // The porcelain cuff and the coloured, curved sleeve are aligned with the wrist.
    const wrist = group(hand, [.437, -1.264, .025])
    wrist.rotation.z = -.181
    box(wrist, pearl, [0, .079, 0], [.76, .204, .388], .057)
    box(wrist, sign > 0 ? teal : ultramarine, [0, -.135, 0], [.837, .426, .438], .093)
    box(wrist, sign > 0 ? turquoise : aqua, [0, -.065, .222], [.748, .033, .02], .008)
    box(wrist, sign > 0 ? turquoise : aqua, [0, -.263, .212], [.748, .018, .017], .006)
    for (let i = 0; i < 4; i++) box(wrist, sign > 0 ? turquoise : aqua, [-.286 + .051 * i, -.17, .219], [.018, .093, .015], .006)
    ball(wrist, brass, [.231, -.16, .225], .085).scale.z = .38
    ball(wrist, gold, [.231, -.16, .244], .068).scale.z = .33
    for (const x of [.21, .252]) ball(wrist, brass, [x, -.16, .267], .01, 8)
  }
  const stars = [
    { mesh: gleam(base, gold, [-1.184, 1.122, -.114], .23), size: .23 },
    { mesh: gleam(base, brass, [1.026, 1.225, .035], .185), size: .185 },
    { mesh: gleam(base, gold, [.082, 1.555, -.09], .12), size: .12 },
  ]
  ball(base, gold, [-.832, 1.446, -.1], .056)
  ball(base, gold, [1.36, .915, -.22], .071)
  bake(base)
  function update(t: number, p: number) {
    const heartBeat = Math.pow(.5 + .5 * cos(4.05 * t), 9) + .57 * Math.pow(.5 + .5 * cos(4.05 * t - 1.32), 11)
    heart.scale.setScalar(.967 + .057 * heartBeat)
    heart.rotation.set(.194 + .055 * cos(.74 * t), -.319 + .231 * sin(.722 * t), -.093 + .048 * sin(.76 * t))
    heart.position.y = .528 + .049 * sin(t * 1.09) + p * .102
    hands.rotation.y = .05 * sin(.71 * t)
    palms.forEach((g, i) => {
      const sign = i ? 1 : -1
      g.rotation.z = sign * (.043 + .036 * sin(1.1 * t + .26) - p * .085)
      g.position.x = sign * (.043 - .015 * sin(1.1 * t + .26) + p * .068)
    })
    stars.forEach(({ mesh, size }, i) => {
      mesh.scale.setScalar(size * (.85 + .21 * cos(1.8 * t + i * 2.67)))
      mesh.rotation.set(.086, .22 * sin(t * 1.566 + i), sin(t * 1.043 + i) * .19 + p * .25)
    })
  }
  update(0, 0)
  return { group: base, update }
}

/** One-pass acrylic instead of a transmission buffer. Two soft boxes and a blue
 * Fresnel edge keep the atom visible at small sizes on the light studio backdrop. */
function acrylic() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vView = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vView);
        float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.45);
        vec2 st = n.xy;
        float a = length((st - vec2(-.52, .43)) * vec2(5.8, 3.4));
        float b = length((st - vec2(.75, .19)) * vec2(13.0, 2.18));
        float c = length((st - vec2(-.28, .54)) * vec2(21.0, 12.0));
        float highlight = .82 * (1.0 - smoothstep(.56, 1., a)) + .66 * (1.0 - smoothstep(.56,1.,b)) + .92 * (1.0 - smoothstep(.48, 1., c));
        vec3 albedo = mix(vec3(.54,.89,1.), vec3(.022, .176, .48), smoothstep(.15,.83,edge));
        gl_FragColor = vec4(mix(albedo, vec3(1.0), highlight), min(.96,.105 + .875 * edge + .8 * highlight));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function projects(): World {
  const base = new THREE.Group()
  const lamp = group(base, [0, -.024, 0])
  const gold = enamel(0xe38d19, .75, .24)
  const brass = enamel(0xffbf47, .77, .23)
  const blue = enamel(0x00349a, .28, .27)
  const navy = enamel(0x0b1c48, .3, .32)
  const turquoise = enamel(0x007d98, .36, .25)
  const red = enamel(0xe8220e, .18, .24)
  const shell = enamel(0xfff0c4, .11, .33)
  const chrome = enamel(0x637b93, .95, .19)
  const amber = enamel(0xffae03, .17, .215)
  amber.emissive.set(0xa93300)
  amber.emissiveIntensity = .3

  // Profile from lower neck to the top of the globe; smooth the transition near the shoulder.
  const contour = new THREE.SplineCurve([
    [.42, -.932], [.489, -.79], [.522, -.632], [.61, -.446], [.79, -.244],
    [.985, .072], [1.029, .355], [.969, .694], [.823, .946],
    [.627, 1.137], [.345, 1.269], [.141, 1.321], [0, 1.33],
  ].map(p => new THREE.Vector2(...p)))
  turn(lamp, acrylic(), contour.getPoints(42).map(p => [p.x, p.y]), 68)
  turn(lamp, navy, [[0, -1.571], [.212, -1.568], [.276, -1.504], [.341, -1.421], [.363, -1.336], [.363, -1.268], [0, -1.268]])
  turn(lamp, brass, [[.002, -1.631], [.144, -1.62], [.216, -1.587], [.228, -1.547], [.212, -1.523], [.002, -1.524]])
  turn(lamp, chrome, [[.01, -1.463], [.314, -1.459], [.397, -1.407], [.429, -1.335], [.441, -.826], [.01, -.83]])
  // Rolled brass thread rather than separate rings: the pitch stays visible on rotation.
  const threadPath = Array.from({ length: 118 }, (_, i): V => {
    const t = i / 117
    const a = 4.1 * TAU * t
    const radius = .401 + .027 * t
    return [radius * cos(a), -1.387 + .502 * t, radius * sin(a)]
  })
  thread(lamp, brass, threadPath, .064, 128, false, 8)
  turn(lamp, blue, [[.04, -.958], [.419, -.951], [.477, -.922], [.504, -.854], [.504, -.712], [.487, -.677], [.437, -.662], [0, -.662]])
  ring(lamp, navy, -.914, .481, .027)
  ring(lamp, gold, -.684, .482, .036)
  for (let i = 0; i < 36; i++) {
    const a = TAU * i / 36
    box(lamp, i % 3 === 0 ? shell : navy, [.501 * cos(a), -.8, .501 * sin(a)], [.016, .106, i % 3 === 0 ? .032 : .025]).rotation.y = -a
  }
  turn(lamp, turquoise, [[0, -.676], [.222, -.674], [.185, -.514], [.091, -.466], [0, -.466]])
  ring(lamp, brass, -.512, .154, .019)
  for (const sign of [-1, 1]) {
    const points: V[] = [[sign * .073, -.51, .01], [sign * .075, -.343, .012], [sign * .221, -.204, -.016], [sign * .145, .183, 0], [sign * .105, .256, 0]]
    thread(lamp, gold, points, .023, 19, false, 7)
    ball(lamp, navy, points[0], .046, 10)
    ball(lamp, gold, points[4], .05, 10)
  }
  const gyro = group(lamp, [0, .344, 0])
  const orbitParts: Array<THREE.Group> = []
  for (let i = 0; i < 3; i++) {
    const orbit = group(gyro)
    orbit.rotation.order = 'ZXY'
    orbit.rotation.z = i * PI / 3 + .3
    orbit.rotation.x = 1.146
    const axis = group(orbit)
    orbitParts.push(axis)
    const circle = piece(orbit, new THREE.TorusGeometry(.773, .027, 7, 64), [turquoise, navy, blue][i])
    circle.rotation.z = i
    ball(axis, [red, gold, turquoise][i], [.773, 0, 0], .103, 16)
    for (let k = 0; k < 2; k++) {
      const a = -.239 - k * .19
      ball(axis, brass, [.773 * cos(a), .773 * sin(a), 0], .046 - .01 * k, 10)
    }
  }
  const nucleus = group(gyro)
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5
    ball(nucleus, i % 2 ? red : amber, [.135 * cos(angle), .135 * sin(angle), .045 * sin(angle * 2)], .136, 20)
  }
  ball(nucleus, brass, [0, 0, .126], .129, 20)
  ball(nucleus, red, [0, 0, -.12], .119, 18)
  const rays = group(lamp, [0, .347, -.113])
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * .514
    const len = i % 2 ? .182 : .313
    const r = 1.153 + len / 2
    box(rays, i % 2 ? gold : amber, [r * sin(a), r * cos(a), .105 * sin(a * 2)], [.072, len, .074], .035).rotation.z = -a
  }
  const glint = gleam(lamp, brass, [-1.079, -.598, .157], .205)
  const glintTwo = gleam(lamp, blue, [1.182, -.427, -.047], .127)
  bake(base)
  function update(t: number, p: number) {
    lamp.rotation.set(.044 + sin(t * .557) * .081, -.136 + sin(t * .597) * .215, -.264 + .07 * sin(t * .501) + p * .228)
    gyro.rotation.y = .321 * sin(.563 * t) + .29 * p
    nucleus.rotation.set(t * .27, t * .54, t * .32)
    orbitParts.forEach((g, i) => { g.rotation.z = (t * (.712 + .125 * i) + 2.06 * i + p * .921) * (i === 1 ? -1 : 1) })
    rays.scale.setScalar(.977 + .031 * sin(t * 2.12 + .25) + .029 * p)
    glint.rotation.z = .24 * sin(1.893 * t)
    glintTwo.rotation.y = .49 * sin(1.292 * t)
  }
  update(0, 0)
  return { group: base, update }
}

export function createWorld(subject: string): World {
  switch (subject) {
    case 'sport': return sport()
    case 'volunteering': return volunteering()
    default: return projects()
  }
}
