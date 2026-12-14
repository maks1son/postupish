import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Five little working instruments. Units are local to the shared studio;
// the host owns lighting, camera, pause/reduced motion and mesh disposal.
const pi = Math.PI, tau = pi * 2
const { sin, cos } = Math
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
type XYZ = [number, number, number]
type Paint = THREE.MeshStandardMaterial
type Parent = THREE.Object3D

function enamel(color: string, roughness = .27, metalness = .24) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function finishes() {
  return {
    chrome: enamel('#acbfd9', .16, .95),
    nickel: enamel('#a6b0bd', .3, .88),
    graphite: enamel('#202632', .34, .56),
    gold: enamel('#ffad38', .23, .79),
    porcelain: enamel('#e9f1fb', .29, .15),
    vermilion: enamel('#f43814', .25, .24),
  }
}

function rig(parent: Parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group()
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

function put(parent: Parent, geo: THREE.BufferGeometry, mat: Paint, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geo, mat)
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

function block(parent: Parent, mat: Paint, dims: XYZ, center: XYZ, radius = .018) {
  return put(parent, radius ? new RoundedBoxGeometry(...dims, 2, radius) : new THREE.BoxGeometry(...dims), mat, ...center)
}

// Disc and torus normals point towards the studio camera (+z).
function disc(parent: Parent, mat: Paint, r: number, depth: number, x: number, y: number, z: number, segments = 48) {
  return put(parent, new THREE.CylinderGeometry(r, r, depth, segments).rotateX(pi / 2), mat, x, y, z)
}

function hoop(parent: Parent, mat: Paint, r: number, wire: number, x: number, y: number, z: number) {
  return put(parent, new THREE.TorusGeometry(r, wire, 8, 64), mat, x, y, z)
}

function rod(parent: Parent, mat: Paint, a: XYZ, b: XYZ, r: number, sides = 16) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
  const center = start.clone().lerp(end, .5)
  const shaft = put(parent, new THREE.CylinderGeometry(r, r, start.distanceTo(end), sides), mat)
  shaft.position.copy(center)
  shaft.quaternion.setFromUnitVectors(Y, end.sub(start).normalize())
  return shaft
}

// Fine repeating details (pin headers, engraved ticks, screws) share a draw call.
function stamp(parent: Parent, geo: THREE.BufferGeometry, mat: Paint, count: number,
  place: (part: THREE.Object3D, index: number) => void) {
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  const part = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    place(part, i)
    part.updateMatrix()
    mesh.setMatrixAt(i, part.matrix)
  }
  parent.add(mesh)
  return mesh
}

function marks(parent: Parent, mat: Paint, r: number, z: number, count: number, span: number, width: number) {
  stamp(parent, new THREE.BoxGeometry(1, width, .008), mat, count, (part, i) => {
    const a = i / count * tau, length = i % 5 ? .55 * span : span
    part.position.set((r - length / 2) * cos(a), (r - length / 2) * sin(a), z)
    part.rotation.z = a
    part.scale.x = length
  })
}

function instrument(group: THREE.Group, update: (seconds: number, progress: number) => void) {
  update(0, 0)
  return {
    group, update,
    dispose() {
      group.traverse(part => {
        if (part instanceof THREE.InstancedMesh) part.dispose()
      })
    },
  }
}

function geometry() {
  const group = new THREE.Group()
  const { chrome, graphite, gold, porcelain, vermilion } = finishes()
  const blue = enamel('#083dd9', .23, .33)
  group.position.y = .082
  const ribbon = rig(group, 0, 0, -.274)
  // Half a twist per revolution: both rolled edges form ONE continuous rail.
  const point = (angle: number, u: number, v: number) => {
    const twist = angle * .5 + .28
    const radius = 1.395 + u * cos(twist) - v * sin(twist)
    return new THREE.Vector3(radius * cos(angle), radius * sin(angle), u * sin(twist) + v * cos(twist))
  }
  const pos: number[] = [], idx: number[] = []
  const sides = 16, stations = 128
  for (let i = 0; i <= stations; i++) {
    for (let k = 0; k < sides; k++) {
      const corner = Math.floor(k / 4), a = (corner + k % 4 / 3) * pi / 2
      const u = (corner === 0 || corner === 3 ? .333 : -.333) + .046 * cos(a)
      const v = (corner < 2 ? .024 : -.024) + .046 * sin(a)
      pos.push(...point(tau * i / stations, u, v).toArray())
      const left = i * sides + k, right = i * sides + (k + 1) % sides
      if (i < stations) idx.push(left, left + sides, right + sides, left, right + sides, right)
    }
  }
  const band = new THREE.BufferGeometry()
  band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  band.setIndex(idx)
  band.computeVertexNormals()
  put(ribbon, band, blue)
  const rail = Array.from({ length: 170 }, (_, i) => point(2 * tau * i / 170, .381, 0))
  put(ribbon, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail, true), 196, .016, 7, true), chrome)
  stamp(ribbon, new THREE.BoxGeometry(1, .016, .016), porcelain, 160, (part, i) => {
    const a = i / 160 * tau * 2, length = i % 5 ? .082 : .177
    part.position.copy(point(a, .307 - length / 2, .071))
    part.quaternion.setFromUnitVectors(X, point(a, 1, 0).sub(point(a, 0, 0)))
    part.scale.x = length
  })
  const bead = put(ribbon, new THREE.SphereGeometry(.154, 28, 16), gold)

  const compass = rig(group, -.1, .85, .822)
  compass.scale.setScalar(.955)
  compass.rotation.z = .19
  const legs = [-1, 1].map(side => {
    const leg = rig(compass)
    block(leg, chrome, [.202, 1.64, .147], [0, -.88, 0], .046)
    block(leg, vermilion, [.21, 1.18, .16], [0, -.756, 0], .05)
    block(leg, graphite, [.105, .52, .035], [0, -.801, .067])
    block(leg, chrome, [.17, .265, .18], [0, -1.757, .004])
    disc(leg, graphite, .066, .035, 0, -1.75, .096, 20)
    block(leg, chrome, [.07, .014, .012], [0, -1.75, .116], 0).rotation.z = .54
    put(leg, new THREE.ConeGeometry(.071, .403, 18).rotateZ(pi), side === 1 ? graphite : chrome, 0, -2.07)
    return leg
  })
  const grip = rig(compass, 0, -.87, -.017)
  const screw = rod(grip, graphite, [-.62, 0, 0], [.62, 0, 0], .037)
  rod(grip, gold, [-.089, 0, 0], [.089, 0, 0], .148, 32)
  stamp(grip, new THREE.BoxGeometry(.152, .013, .018), graphite, 28, (part, i) => {
    const a = i / 28 * tau
    part.position.set(0, -.148 * sin(a), .148 * cos(a))
    part.rotation.x = a
  })
  rod(compass, graphite, [0, .13, 0], [0, .645, 0], .107)
  rod(compass, gold, [0, .555, 0], [0, .636, 0], .113)
  disc(compass, graphite, .333, .291, 0, 0, 0)
  hoop(compass, chrome, .3, .04, 0, 0, .132)
  disc(compass, graphite, .255, .079, 0, 0, .145)
  marks(compass, gold, .224, .186, 36, .061, .012)
  disc(compass, chrome, .107, .069, 0, 0, .192, 8)
  block(compass, graphite, [.117, .021, .01], [0, 0, .229], 0).rotation.z = -.57

  return instrument(group, (t, p) => {
    const opening = .435 + .052 * sin(t * .81) + .082 * p
    legs[0].rotation.z = -opening
    legs[1].rotation.z = opening
    screw.scale.y = .3 + 1.38 * Math.tan(opening)
    grip.rotation.x = opening * 18
    ribbon.rotation.set(-.428 + .107 * sin(t * .3), .194, -.55 + t * .077 + p * .72)
    bead.position.copy(point(-1.27 + t * .54 + p * 1.6, -.066, .219))
  })
}


// Exploded CPU package: copper fan-out, ceramic carrier, mirrored die and a
// raised </> on the lid. Everything, including traces, is physical geometry.
function silicon() {
  const group = new THREE.Group()
  const { graphite, gold, nickel, chrome, porcelain } = finishes()
  group.scale.setScalar(1.118)
  const solder = enamel('#004658', .36, .34), substrate = enamel('#023235', .32, .4)
  const crystal = enamel('#0e2634', .16, .55)
  const mint = enamel('#4bfae5', .24, .33)
  mint.emissive.set('#0b5b54')
  const board = rig(group, 0, 0, -.33)
  block(board, graphite, [2.403, 2.403, .196], [0, 0, -.063], .091)
  block(board, gold, [2.36, 2.36, .041], [0, 0, .027])
  block(board, solder, [2.395, 2.395, .095], [0, 0, .085], .041)
  block(board, substrate, [1.451, 1.451, .094], [0, 0, .163], .045)
  stamp(board, new THREE.TorusGeometry(.081, .016, 8, 24), gold, 4, (part, i) => {
    part.position.set(i & 1 ? 1.042 : -1.042, i & 2 ? 1.042 : -1.042, .134)
  })
  stamp(board, new THREE.CylinderGeometry(.065, .065, .025, 20).rotateX(pi / 2), graphite, 4, (part, i) => {
    part.position.set(i & 1 ? 1.042 : -1.042, i & 2 ? 1.042 : -1.042, .134)
  })
  const contact = (i: number) => {
    const a = Math.floor(i / 11) * pi / 2, n = i % 11 - 5
    return (x: number, y: number, z: number) =>
      new THREE.Vector3(x * n * cos(a) - y * sin(a), x * n * sin(a) + y * cos(a), z)
  }
  stamp(board, new THREE.BoxGeometry(.022, 1, .014), gold, 44 * 3, (part, i) => {
    const path = contact(Math.floor(i / 3))
    const points = [path(.122, .716, .138), path(.122, .78, .138), path(.173, 1.023, .138), path(.173, 1.141, .138)]
    const a = points[i % 3], b = points[i % 3 + 1]
    part.position.lerpVectors(a, b, .5)
    part.scale.y = a.distanceTo(b) + .008
    part.quaternion.setFromUnitVectors(Y, b.sub(a).normalize())
  })
  stamp(board, new THREE.CylinderGeometry(.036, .036, .015, 12).rotateX(pi / 2), gold, 44,
    (part, i) => part.position.copy(contact(i)(.173, 1.087, .146)))
  stamp(board, new RoundedBoxGeometry(.098, .259, .069, 1, .022), gold, 44, (part, i) => {
    part.position.copy(contact(i)(.175, 1.238, -.059))
    part.rotation.z = Math.floor(i / 11) * pi / 2
  })
  stamp(board, new THREE.BoxGeometry(.075, .077, .151), gold, 44, (part, i) => {
    part.position.copy(contact(i)(.175, 1.326, -.136))
    part.rotation.z = Math.floor(i / 11) * pi / 2
  })
  // Underside contacts remain visible as the package opens on scroll.
  stamp(board, new THREE.CylinderGeometry(.035, .035, .15, 8).rotateX(pi / 2), gold, 64, (part, i) => {
    part.position.set((i % 8 - 3.5) * .17, (Math.floor(i / 8) - 3.5) * .17, .261)
  })
  const carrier = rig(group)
  block(carrier, nickel, [1.637, 1.637, .149], [0, 0, 0], .053)
  block(carrier, porcelain, [1.603, 1.603, .077], [0, 0, .065], .031)
  block(carrier, gold, [1.473, 1.473, .061], [0, 0, .119])
  stamp(carrier, new THREE.BoxGeometry(.085, .117, .048), graphite, 32, (part, i) => {
    const a = Math.floor(i / 8) * pi / 2, x = (i % 8 - 3.5) * .165
    part.position.set(x * cos(a) - .729 * sin(a), x * sin(a) + .729 * cos(a), .132)
    part.rotation.z = a
  })
  const die = rig(group)
  block(die, graphite, [1.366, 1.366, .135], [0, 0, 0], .045)
  block(die, chrome, [1.314, 1.314, .074], [0, 0, .061], .031)
  block(die, crystal, [1.251, 1.251, .083], [0, 0, .092], .041)
  const strokes: [number, number, number, number][] = [
    [-.256, .219, -.494, 0], [-.494, 0, -.256, -.219],
    [.256, .219, .494, 0], [.494, 0, .256, -.219],
    [-.126, -.343, .126, .343],
  ]
  for (const [x0, y0, x1, y1] of strokes) {
    const length = Math.hypot(x1 - x0, y1 - y0)
    const stroke = block(die, mint, [length + .061, .104, .061], [(x0 + x1) / 2, (y0 + y1) / 2, .161], .027)
    stroke.rotation.z = Math.atan2(y1 - y0, x1 - x0)
  }
  disc(die, gold, .053, .012, -.498, .485, .134, 20)
  // Clock pulses run from the four edge connectors towards the die.
  const signals = [-1, 0, 1, 2].map((n, i) => ({
    signal: put(board, new THREE.SphereGeometry(.045, 10, 8), mint),
    path: contact(i * 11 + 5 + n * 2),
  }))
  return instrument(group, (t, p) => {
    group.position.set(-.247 + .36 * p, .309 + .126 * p, 0)
    group.rotation.set(-.54 + .073 * sin(t * .58), -.38, .32 + .054 * sin(t * .48))
    const open = .08 * (1 - cos(t * 1.12)) + .29 * p
    board.position.z = -.336 - open
    carrier.position.z = .07 - .08 * open
    die.position.z = .306 + open
    signals.forEach(({ signal, path }, i) => {
      const travel = (t * .52 + .264 * i + p) % 1
      const f = THREE.MathUtils.clamp((1.023 - (1.141 - .425 * travel)) / .243, 0, 1)
      signal.position.copy(path(.173 - f * .051, 1.141 - .425 * travel, .159))
      signal.scale.setScalar(Math.sqrt(sin(pi * travel)))
    })
  })
}

function cradle() {
  const group = new THREE.Group()
  const { chrome, graphite, gold, vermilion, nickel } = finishes()
  group.position.y = .088
  const body = enamel('#4a36cd', .22, .39)
  const cable = enamel('#1f2033', .38, .52)
  const steel = enamel('#a9bbdc', .145, .92)
  block(group, graphite, [3.022, .184, 1.168], [0, -1.029, 0], .091)
  block(group, chrome, [3.166, .102, 1.238], [0, -.976, 0], .047)
  block(group, body, [3.209, .227, 1.297], [0, -.9, 0], .097)
  block(group, graphite, [2.63, .026, .62], [0, -.786, 0], .011)
  block(group, gold, [.797, .136, .047], [0, -.896, .648], .019)
  stamp(group, new THREE.BoxGeometry(.017, 1, .013), graphite, 15, (part, i) => {
    part.position.set((i - 7) * .045, -.895, .673)
    part.scale.y = .022 + .062 * (.5 + .5 * cos(i * .909))
  })
  const wireZ = .398, axle = 1.075
  for (const z of [-wireZ, wireZ]) {
    const arch = new THREE.CurvePath<THREE.Vector3>()
    const v = (x: number, y: number) => new THREE.Vector3(x, y, z)
    arch.add(new THREE.LineCurve3(v(-1.331, -.78), v(-1.331, .833)))
    arch.add(new THREE.QuadraticBezierCurve3(v(-1.331, .833), v(-1.331, axle), v(-1.089, axle)))
    arch.add(new THREE.LineCurve3(v(-1.089, axle), v(1.089, axle)))
    arch.add(new THREE.QuadraticBezierCurve3(v(1.089, axle), v(1.331, axle), v(1.331, .833)))
    arch.add(new THREE.LineCurve3(v(1.331, .833), v(1.331, -.78)))
    put(group, new THREE.TubeGeometry(arch, 78, .072, 16, false), chrome)
  }
  for (const [mat, r, h, y] of [[graphite, .13, .159, -.715], [gold, .137, .048, -.655], [nickel, .097, .082, -.608]] as const) {
    stamp(group, new THREE.CylinderGeometry(r, r, h, 22), mat, 4, (part, i) => {
      part.position.set(i & 1 ? -1.331 : 1.331, y, i & 2 ? wireZ : -wireZ)
    })
  }
  const radius = .236, length = 1.438
  stamp(group, new THREE.CylinderGeometry(.097, .097, .106, 20).rotateZ(pi / 2), body, 10, (part, i) => {
    part.position.set((i % 5 - 2) * radius * 2, axle, i > 4 ? -wireZ : wireZ)
  })
  stamp(group, new THREE.CylinderGeometry(.1, .1, .021, 20).rotateZ(pi / 2), gold, 10, (part, i) => {
    part.position.set((i % 5 - 2) * radius * 2, axle, i > 4 ? -wireZ : wireZ)
  })
  const balls = [vermilion, steel, body, steel, vermilion].map((surface, i) => {
    const pivot = rig(group, (i - 2) * radius * 2, axle, 0)
    for (const side of [-1, 1]) {
      rod(pivot, cable, [0, 0, side * wireZ], [0, -length + radius, 0], .009, 8)
    }
    put(pivot, new THREE.CylinderGeometry(.045, .066, .075, 18), gold, 0, -length + radius)
    put(pivot, new THREE.SphereGeometry(radius, 36, 24), surface, 0, -length)
    return pivot
  })
  return instrument(group, (t, p) => {
    group.rotation.set(.299 + .038 * sin(t * .48), -.458, -.045)
    // Only the two end balls swing. The handedness switches at contact.
    const impulse = -.653 * cos(t * 2.75 + p * 3.8)
    balls[0].rotation.z = Math.min(impulse, 0)
    balls[4].rotation.z = Math.max(impulse, 0)
  })
}


// Involute flanks keep all three gears on the same pitch, regardless of size.
const pitch = .047
function wheelBlank(teeth: number, depth: number) {
  const shape = new THREE.Shape()
  const r = pitch * teeth, base = r * cos(pi / 9), tip = r + .089, root = r - .116
  const flank = (d: number) => {
    const a = Math.acos(Math.min(1, base / d))
    return (.446 * pi / teeth) + Math.tan(pi / 9) - pi / 9 - Math.tan(a) + a
  }
  const cursor = (angle: number, radius: number) => shape.lineTo(cos(angle) * radius, sin(angle) * radius)
  shape.moveTo(root * cos(-pi / teeth), root * sin(-pi / teeth))
  for (let k = 0; k < teeth; k++) {
    const a = tau * k / teeth, da = flank(base) + .022
    cursor(a - da, root)
    for (let j = 0; j <= 4; j++) {
      const d = base + (tip - base) * j / 4
      cursor(a - flank(d), d)
    }
    for (let j = 4; j >= 0; j--) {
      const d = base + (tip - base) * j / 4
      cursor(a + flank(d), d)
    }
    cursor(a + da, root)
    if (k + 1 < teeth) cursor(a + pi / teeth, root)
  }
  shape.closePath()
  const count = teeth === 20 ? 5 : teeth === 14 ? 6 : 4
  for (let i = 0; i < count; i++) {
    const hole = new THREE.Path()
    const mid = i / count * tau, span = .404
    if (teeth === 20) {
      hole.absarc(0, 0, .698, mid - span, mid + span, false)
      hole.absarc(0, 0, .382, mid + span - .056, mid - span + .056, true)
      hole.closePath()
    } else {
      hole.absarc(r * .575 * cos(mid), r * .575 * sin(mid), r * .16, 0, tau, true)
    }
    shape.holes.push(hole)
  }
  return new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, bevelSize: .009, bevelThickness: .018, bevelSegments: 2, curveSegments: 7,
  }).translate(0, 0, -depth / 2)
}

function movement() {
  const group = new THREE.Group()
  const { graphite, nickel, gold, chrome, vermilion, porcelain } = finishes()
  group.scale.setScalar(1.093)
  const orange = enamel('#e45104', .285, .48), blue = enamel('#0e359c', .26, .48)
  const alloy = enamel('#586682', .274, .765)
  const center = new THREE.Vector3(.512, -.132, -.231)
  const axes = [
    { teeth: 20, surface: orange, angle: 0, position: center },
    ...[{ teeth: 14, surface: blue, angle: 2.49 }, { teeth: 11, surface: alloy, angle: 3.65 }].map(gear => ({
      ...gear, position: center.clone().addScaledVector(new THREE.Vector3(cos(gear.angle), sin(gear.angle), 0), (20 + gear.teeth) * pitch),
    })),
  ]
  // A rear bridge carries three fixed axles, visible through the milled windows.
  for (let i = 0; i < 3; i++) {
    const a = axes[i].position, b = axes[(i + 1) % 3].position
    const frame = rig(group, (a.x + b.x) * .5, (a.y + b.y) * .5, -.328)
    frame.rotation.z = Math.atan2(b.y - a.y, b.x - a.x)
    block(frame, graphite, [a.distanceTo(b), .364, .18], [0, 0, 0], .079)
    block(frame, nickel, [a.distanceTo(b) - .55, .141, .078], [0, 0, .088], .037)
  }
  const rotors = axes.map(({ teeth, surface, position, angle }, i) => {
    const bearing = rig(group, position.x, position.y)
    const r = pitch * teeth, h = i === 0 ? .281 : .234
    const hub = Math.max(.19, .322 * r)
    disc(bearing, graphite, hub * 1.31, .224, 0, 0, -.32)
    disc(bearing, chrome, .101, .718, 0, 0, .012)
    const rotor = rig(bearing)
    put(rotor, wheelBlank(teeth, h), surface)
    const crown = h / 2 + .019
    hoop(rotor, i === 1 ? porcelain : chrome, r - .164, .013, 0, 0, crown)
    if (i === 0) {
      hoop(rotor, graphite, .353, .013, 0, 0, crown)
      marks(rotor, graphite, .811, crown + .003, 60, .027, .011)
    }
    disc(rotor, graphite, hub, .107, 0, 0, crown + .031)
    hoop(rotor, chrome, hub * .877, .031, 0, 0, crown + .074)
    stamp(rotor, new THREE.SphereGeometry(hub * .1, 10, 7), gold, 8, (part, j) => {
      part.position.set(hub * .63 * cos(j * pi / 4), hub * .63 * sin(j * pi / 4), crown + .086)
    })
    disc(rotor, chrome, hub * .501, .117, 0, 0, crown + .108, 6)
    disc(rotor, graphite, hub * .247, .039, 0, 0, crown + .165, 6)
    if (i === 0) disc(rotor, vermilion, .038, .025, 0, 0, crown + .188)
    return { rotor, teeth, phase: angle + pi + (20 * angle - pi) / teeth }
  })
  return instrument(group, (t, p) => {
    group.rotation.set(-.315 + .08 * sin(t * .41), -.34, -.121 + .125 * p)
    const turn = t * .285 + p * 1.8
    rotors.forEach(({ rotor, teeth, phase }, i) => {
      rotor.rotation.z = i === 0 ? turn : phase - turn * 20 / teeth
      rotor.position.z = p * (.08 + .066 * i) + .01 * i
    })
  })
}

// A tiny weather system: latitude bands and a whirlpool are baked into the
// vertices, not a downloaded image or a per-frame noise pass.
function gasGiant() {
  const surface = new THREE.SphereGeometry(1.047, 104, 115)
  const position = surface.getAttribute('position'), colors = []
  const violet = new THREE.Color('#240766'), indigo = new THREE.Color('#4017b3')
  const iris = new THREE.Color('#958aff'), peach = new THREE.Color('#f6550a')
  const shell = new THREE.Color('#ffb776'), c = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const lat = y + .021 * sin(7 * x + 3 * z + 4 * y) + .011 * cos(15 * z - 10 * y + x) + .004 * sin(27 * x + z * 19)
    const band = sin(lat * 12 + .76) * .42 + cos(lat * 28) * .23 + sin(lat * 68) * .093 + cos(lat * 153) * .065
    c.copy(indigo).lerp(band > 0 ? iris : violet, Math.abs(band) * 1.23)
    const stripe = Math.min(1, Math.max(0, 1.36 - Math.abs(lat + .141) * 11))
    c.lerp(peach, stripe * .93).lerp(shell, Math.max(0, 1 - Math.abs(lat + .143) * 31))
    c.lerp(shell, .62 * Math.max(0, 1 - Math.abs(lat - .387) * 23))
    if (z > .3) {
      const eddy = Math.hypot((x - .22) / .263, (lat + .395) / .105)
      c.lerp(peach, THREE.MathUtils.smoothstep(1.16 - eddy, 0, .43))
      c.lerp(shell, .79 * Math.max(0, 1 - 4.8 * Math.abs(eddy - .733)))
    }
    c.multiplyScalar(.658 - .339 * THREE.MathUtils.smoothstep(-y, .095, .681))
    colors.push(c.r, c.g, c.b)
  }
  surface.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return surface
}

function astronomy() {
  const group = new THREE.Group()
  const { graphite, gold, chrome, nickel } = finishes()
  const orbit = rig(group, -.07, -.018)
  orbit.rotation.order = 'ZXY'
  const planet = put(orbit, gasGiant(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .18 }))
  // Cassini gap between the broad, warm inner disc and the cooler outer ring.
  const rings: [number, number, string][] = [
    [1.209, 1.244, '#38206b'], [1.274, 1.331, '#7746cd'], [1.351, 1.386, '#ff962a'],
    [1.403, 1.643, '#db7420'], [1.657, 1.69, '#ffe4ba'], [1.752, 1.828, '#5531a7'],
    [1.853, 1.891, '#b39bff'], [1.933, 1.944, '#492688'],
  ]
  for (const [inner, outer, color] of rings) {
    const mat = enamel(color, .339, .47)
    mat.side = THREE.DoubleSide
    const ring = new THREE.RingGeometry(inner, outer, 144, 2).rotateX(-pi / 2)
    const positions = ring.getAttribute('position'), shades = []
    for (let i = 0; i < positions.count; i++) {
      // Soft-edged eclipse on the far side of the rings.
      const shade = .21 + .79 * THREE.MathUtils.smoothstep(positions.getZ(i) - .53 * positions.getX(i), -1.65, -1.09)
      shades.push(shade, shade, shade)
    }
    mat.vertexColors = true
    ring.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
    put(orbit, ring, mat)
  }
  hoop(orbit, gold, 1.557, .012, 0, 0, 0).rotation.x = -pi / 2
  // Small two-winged observatory.
  const satellite = rig(group, -.983, 1.029, .329)
  satellite.scale.setScalar(.915)
  const solar = enamel('#172766', .2, .54)
  block(satellite, gold, [.322, .327, .281], [0, 0, 0], .041)
  block(satellite, graphite, [.175, .182, .043], [0, 0, .135])
  disc(satellite, chrome, .068, .069, 0, 0, .166, 16)
  disc(satellite, solar, .053, .013, 0, 0, .204, 16)
  rod(satellite, nickel, [-.342, 0, 0], [.342, 0, 0], .027)
  for (const sign of [-1, 1]) {
    const panel = rig(satellite, sign * .442)
    block(panel, chrome, [.41, .256, .044], [0, 0, 0])
    stamp(panel, new THREE.BoxGeometry(.089, .102, .017), solar, 8, (part, i) => {
      part.position.set((i % 4 - 1.5) * .096, (i < 4 ? .056 : -.056), .026)
    })
  }
  const scanner = rig(satellite, 0, .149, 0)
  scanner.rotation.x = .757
  const ceramic = enamel('#fbf3dc', .381, .27)
  ceramic.side = THREE.DoubleSide
  put(scanner, new THREE.SphereGeometry(.25, 28, 8, 0, tau, 2.268, pi - 2.268), ceramic, 0, .268)
  hoop(scanner, gold, .192, .012, 0, .107, 0).rotation.x = pi / 2
  rod(scanner, graphite, [0, .012, 0], [0, .22, 0], .011, 8)
  put(scanner, new THREE.SphereGeometry(.035, 12, 8), gold, 0, .22)
  const rock = new THREE.IcosahedronGeometry(1, 9)
  const pos = rock.getAttribute('position')
  const craters = [[-.505, .249, .826, .312], [.53, -.355, .77, .25], [.181, .502, .845, .166], [-.347, -.437, .83, .139]]
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    let r = .246 + .006 * sin(x * 16 + y * 8) * sin(z * 21 - y * 12)
    for (const [cx, cy, cz, size] of craters) {
      const d = Math.hypot(x - cx, y - cy, z - cz) / size
      if (d < 1.21) r += .017 * Math.cos(pi * (d - 1)) - .008
    }
    pos.setXYZ(i, r * x, r * y, r * z)
  }
  rock.computeVertexNormals()
  const moon = put(group, rock, enamel('#747188', .65, .15))
  return instrument(group, (t, p) => {
    orbit.rotation.set(.373 + .047 * sin(t * .57) + .12 * p, 0, .353 + .057 * sin(t * .4) + .27 * p, 'ZXY')
    planet.rotation.y = t * .145 - .26 + p * .93
    satellite.position.set(-1.08 + .116 * sin(t * .57) + .203 * p, 1.089 + .085 * cos(t * .65) + p * .163, .312 + p * .319)
    satellite.rotation.set(.092, .15 + .134 * cos(t * .7), -.337 + .141 * sin(t * .52) - p * .16)
    moon.position.set(1.122 + .127 * cos(t * .52) - p * .171, -.868 + .109 * sin(t * .73) - p * .246, .42 + .28 * p)
    moon.rotation.y = .445 * sin(t * .46) - .3 * p
  })
}

export function createWorld(subject: string) {
  switch (subject) {
    case 'informatics': return silicon()
    case 'physics': return cradle()
    case 'engineering': return movement()
    case 'astronomy': return astronomy()
    default: return geometry()
  }
}

