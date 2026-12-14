import * as THREE from 'three'
import type { PersonalKind, Piece } from './types'
import { enamel, alloy, paper, shadow } from './studio'

// Match the pose of the printed plate, even when WebGL starts a moment later.
const openingTime: Record<PersonalKind, number> = {
  overview: .84, welcome: .53, profile: .42, portfolio: .13, documents: .81,
}

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos } = Math
const ink = 0x233139
const tide = 0x087573
const red = 0xe33922
const brass = 0xe5b976
const cream = 0xfff9ea

type Material = THREE.MeshStandardMaterial
type Parent = THREE.Object3D
type Point = (p: THREE.Vector3, u: number, v: number) => void

function place<T extends Parent>(parent: Parent, node: T, x = 0, y = 0, z = 0): T {
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function mesh(parent: Parent, geometry: THREE.BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  return place(parent, new THREE.Mesh(geometry, material), x, y, z)
}

function stage(width: number, y: number, strength = .22) {
  const group = new THREE.Group()
  const object = place(group, new THREE.Group())
  const shade = place(group, shadow(width, .34, strength), 0, y, -2.35)
  return { group, object, shade }
}

function repeats(
  parent: Parent, geometry: THREE.BufferGeometry, material: Material, count: number,
  pose: (node: THREE.Object3D, i: number) => void,
) {
  const instance = new THREE.InstancedMesh(geometry, material, count)
  const n = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    pose(n, i)
    n.updateMatrix()
    instance.setMatrixAt(i, n.matrix)
  }
  parent.add(instance)
  return instance
}

// Revolve the cross-section around the camera-facing Z axis.
function turned(profile: number[][], segments = 72) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments).rotateX(PI / 2)
}

function hoop(radius: number, tube: number, segments = 72) {
  return new THREE.TorusGeometry(radius, tube, 8, segments)
}

function slab(shape: THREE.Shape, depth: number, bevel: number, curves = 16) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: curves,
  }).translate(0, 0, -depth / 2)
}

function panel(w: number, h: number, depth: number, r: number) {
  const x = w / 2 - r, y = h / 2 - r
  const path = new THREE.Shape()
  path.moveTo(x + r, y)
  path.absarc(x, y, r, 0, PI / 2, false)
  path.absarc(-x, y, r, PI / 2, PI, false)
  path.absarc(-x, -y, r, PI, PI * 1.5, false)
  path.absarc(x, -y, r, PI * 1.5, TAU, false)
  path.closePath()
  return slab(path, depth, Math.min(.022, depth * .45), 5)
}

// A single, reusable indexed net. Deformation changes the silhouette as well
// as its light; no new geometry, canvas or material is built on a frame.
function skin(parent: Parent, material: Material, nx: number, ny: number,
  light?: (p: THREE.Vector3, u: number, v: number) => number) {
  const size = (nx + 1) * (ny + 1)
  const positions = new THREE.BufferAttribute(new Float32Array(3 * size), 3).setUsage(THREE.DynamicDrawUsage)
  const uv = new THREE.BufferAttribute(new Float32Array(2 * size), 2)
  const indices: number[] = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i
    uv.setXY(k, i / nx, j / ny)
    if (i < nx && j < ny) indices.push(k, k + 1, k + nx + 1, k + nx + 1, k + 1, k + nx + 2)
  }
  const geo = new THREE.BufferGeometry()
  const tone = light ? new THREE.BufferAttribute(new Float32Array(3 * size), 3).setUsage(THREE.DynamicDrawUsage) : null
  if (tone) {
    material.vertexColors = true
    geo.setAttribute('color', tone)
  }
  geo.setAttribute('position', positions)
  geo.setAttribute('uv', uv)
  geo.setIndex(indices)
  material.side = THREE.DoubleSide
  const surface = mesh(parent, geo, material)
  surface.frustumCulled = false
  const p = new THREE.Vector3()
  return (point: Point) => {
    let k = 0
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      point(p, i / nx, j / ny)
      if (light && tone) {
        const c = light(p, i / nx, j / ny)
        tone.setXYZ(k, c, c, c)
      }
      positions.setXYZ(k++, p.x, p.y, p.z)
    }
    if (tone) tone.needsUpdate = true
    positions.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function print(material: Material, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return material
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 384
  const ctx = c.getContext('2d')
  if (!ctx) return material
  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(0, 0, c.width, c.height)
  draw(ctx)
  material.map = new THREE.CanvasTexture(c)
  material.map.colorSpace = THREE.SRGBColorSpace
  material.map.anisotropy = 4
  return material
}

function event(phase: number, reduced: boolean) {
  return reduced || phase <= 0 || phase >= 1 ? 0 : sin(PI * phase)
}

// The day's dial rises out of three unequal pressed leaves. The needle
// describes the next task, not the current time; it settles after a change.
function overview(): Piece {
  const { group, object, shade } = stage(3.43, -1.29)
  object.position.y = -.027
  const dial = place(object, new THREE.Group(), 0, .12, -.77)
  const rim = alloy(brass, .25)
  const sun = enamel(red, .24)
  const alloyRing = alloy(0xe4d4bc, .31)
  mesh(dial, turned([[0, -.10], [.92, -.10], [.98, -.075], [1, -.023], [.998, .024], [.97, .056],
    [.922, .076], [.69, .133], [.38, .179], [0, .198]], 96), sun)
  mesh(dial, hoop(1.002, .021), rim)
  mesh(dial, hoop(1.108, .011), alloyRing, 0, 0, -.092)
  const rays = repeats(dial, new THREE.BoxGeometry(.021, .1, .047), rim, 31, (n, i) => {
    const a = (i - 15) * PI / 28
    n.position.set(1.183 * sin(a), 1.183 * cos(a), -.085)
    n.rotation.z = -a
    n.scale.y = i % 5 === 0 ? 1.72 : .70
  })
  const needle = place(dial, new THREE.Group())
  mesh(needle, new THREE.CylinderGeometry(.013, .018, 1.23, 10), rim, 0, .613, .232)
  mesh(needle, new THREE.SphereGeometry(.067, 18, 12), alloyRing, 0, 1.117, .232)
  mesh(needle, new THREE.SphereGeometry(.076, 18, 12), rim, 0, 0, .22)
  const crest = Array.from({ length: 3 }, () => new Float32Array(57))
  const leaves = [enamel(tide, .32), paper(cream), enamel(ink, .31)].map((m, i) => {
    const sheet = skin(object, m, 56, 10, (p, u, v) => {
      if (i === 2) return .68 + .32 * v
      const d = Math.max(0, p.y - crest[i + 1][Math.round(u * 56)])
      return 1 - .63 * Math.exp(-d * 14)
    })
    const lip = skin(object, i === 1 ? paper(0xdac6a0) : rim, 56, 3)
    const offset = [-.67, 2.27, .14][i]
    const bottom = new Float32Array(57)
    const height = new Float32Array(57)
    const depth = new Float32Array(57)
    return (t: number, push: number, compact: boolean) => {
      const sway = .33 * sin(.91 * t + 2.35 * i) + .37 * push
      const w = compact ? 1.627 : 2.071
      for (let k = 0; k <= 56; k++) {
        const x = k / 28 - 1
        bottom[k] = -.302 + .186 * x - (.751 + .089 * i) * (1 - x * x)
        height[k] = (1 - x * x) ** .68 * (1.12 - .286 * i + .464 * sin(3.16 * x + offset + sway))
        crest[i][k] = bottom[k] + height[k]
        depth[k] = .41 * i + .147 * sin(3.69 * x + offset + sway * .48)
      }
      sheet((p, u, v) => {
        const k = Math.round(u * 56)
        p.set(w * (2 * u - 1), bottom[k] + v * height[k], depth[k] + height[k] * (.084 * cos(v * 3.15) - .08 * v))
      })
      lip((p, u, v) => {
        const k = Math.round(u * 56)
        const r = Math.min(height[k], .03)
        p.set(w * (2 * u - 1), bottom[k] + height[k] - r * .38 * (1 + cos(v * PI)),
          depth[k] - .164 * height[k] + r * (.22 + .68 * sin(v * PI)))
      })
    }
  }).reverse()
  return { group, update(time, _dt, s) {
    const t = s.reduced ? openingTime.overview : time
    const push = event(s.phase, s.reduced)
    const lift = sin(.79 * t)
    dial.position.x = -.146 + .12 * sin(.54 * t)
    dial.position.y = .116 + .066 * lift + .076 * push + (s.completed ? .04 : 0)
    dial.rotation.set(.095 * cos(.74 * t), -.22 + .14 * sin(.83 * t), -.067)
    rays.rotation.z = .034 * sin(.7 * t) + .18 * push
    needle.rotation.z = (s.completed ? -.99 : -.55 - .037 * Math.min(7, s.count)) + .154 * sin(.72 * t) - .46 * push
    sun.emissive.setHex(0x751601)
    // The light follows the hand rather than rocking the whole instrument.
    sun.emissiveIntensity = .095 + .043 * sin((t - openingTime.overview) * 1.44) + .20 * push
    leaves.forEach(l => l(t, push, s.compact))
    object.scale.setScalar(s.compact ? .91 : .975)
    shade.scale.x = s.compact ? .8 : 1
  } }
}

// The four setup steps are four resting angles of the same unbound leaf.
// Endpapers, cover boards and the silk marker keep their own weight.
function welcome(): Piece {
  const { group, object, shade } = stage(3.82, -1.16, .19)
  const cover = paper(0x075853)
  const paperEdge = paper(0xc9a677)
  const spineAxis = new THREE.Vector3(.254, .401, -1)
  for (const sign of [-1, 1]) {
    const edge = new THREE.Vector3(1.842 * sign, -.086 - .143 * sign, .48 * sign + .017)
    const x = edge.clone().normalize().multiplyScalar(sign)
    const y = spineAxis.clone().normalize()
    const n = new THREE.Vector3().crossVectors(x, y).normalize()
    const board = panel(edge.length(), 2.51 * spineAxis.length(), .055, .061)
    board.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, n))
    const offset = edge.multiplyScalar(.5).addScaledVector(n, -.042)
    mesh(object, board, cover, offset.x, offset.y - .356, offset.z)
  }
  const stock = paper(cream)
  const chart = print(paper(cream), c => {
    c.fillStyle = '#d6a25f'
    c.fillRect(202, 36, 12, 27)
    c.fillStyle = '#193531'
    c.fillRect(46, 44, 99, 7)
    for (let i = 0; i < 5; i++) c.fillRect(46, 265 + 11 * i, i === 4 ? 104 : 159, 2)
    c.lineWidth = 4.1
    c.strokeStyle = '#174d49'
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.ellipse(128, 164, 87, 30, (i - 1) * 1.05, 0, TAU)
      c.stroke()
    }
    c.fillStyle = '#e9472e'
    c.beginPath()
    c.arc(128, 164, 30, 0, TAU)
    c.fill()
  })
  const index = print(paper(cream), c => {
    c.fillStyle = '#1b4848'
    c.fillRect(38, 46, 147, 11)
    c.fillStyle = '#da4b2f'
    c.fillRect(38, 73, 72, 6)
    c.fillStyle = '#60757a'
    for (let i = 0; i < 13; i++) c.fillRect(38, 120 + 13 * i, i % 5 === 4 ? 85 : 156 + 18 * sin(i), 4)
    c.fillStyle = '#ae8249'
    c.fillRect(193, 296, 12, 27)
  })
  const fly = print(paper(cream), c => {
    c.strokeStyle = '#dfb87b'
    c.lineWidth = 2.5
    c.strokeRect(17, 18, 222, 348)
    c.fillStyle = '#dc4226'
    c.beginPath()
    c.moveTo(132, 66)
    c.bezierCurveTo(142, 156, 149, 173, 212, 188)
    c.bezierCurveTo(153, 202, 142, 222, 129, 301)
    c.bezierCurveTo(116, 219, 108, 200, 46, 188)
    c.bezierCurveTo(109, 172, 117, 153, 132, 66)
    c.fill()
  })
  const pages = [paperEdge, stock, paperEdge, stock, chart, fly].flatMap((mat, i) => {
    const floating = i === 5
    const base = [.006, .054, .104, .18, .293, 0][i]
    return (floating ? [1] : [-1, 1]).map(side => {
      let spill = 0
      const curve = skin(object, i === 4 && side === 1 ? index : mat, floating ? 26 : 18, floating ? 10 : 4,
        (_p, u) => {
          const fold = .18 + .82 * (1 - Math.exp(-6 * u))
          const shade = Math.min(1, Math.max(0, 3 * (spill - u) + .5))
          return fold * (1 - .52 * shade) * (i < 4 ? .71 : 1)
        })
      return (t: number, activeAngle: number, press: number) => {
        spill = i === 4 ? Math.max(0, side * cos(activeAngle + .147 * sin(t * 1.217))) : 0
        const breeze = (.025 + .027 * press) * sin(t * 1.19 + side * 1.3 + i * .285)
        curve((p, u, v) => {
          const d = 2 * v - 1
          const a = floating
            ? activeAngle + (.185 * sin(1.217 * t + .74 * d) + .18 * cos(PI * u) + .083 * sin(2.15 * u - t * .96) * u)
            : base + (i > 0 ? breeze * Math.min(1, i / 3) : 0)
          const x = side * 1.728 * u * cos(a)
          const y = 1.415 * u * sin(a)
          const curveH = (.192 + .029 * i) * sin(PI * u) * (floating ? .56 : 1)
          const depth = d * 1.18
          p.set(x + .254 * depth, -.356 + y + curveH + .401 * depth - .079 * x,
            -depth + .266 * x - .214 * y)
        })
      }
    })
  })
  const spine = mesh(object, new THREE.CylinderGeometry(.104, .104, 2.861, 24), enamel(0x0b4342), 0, -.394, 0)
  spine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spineAxis.normalize())
  mesh(spine, new THREE.CylinderGeometry(.106, .106, .044, 20), alloy(brass), 0, -1.388)
  const marker = skin(object, enamel(red, .42), 8, 24)
  const step = (value: number) => [.782, 1.041, 2.117, 2.388][Math.min(3, Math.max(0, Math.round(value) - 1))]
  return { group, update(time, _dt, s) {
    const t = s.reduced ? openingTime.welcome : time
    const kick = event(s.phase, s.reduced)
    const previous = step(s.value - s.direction)
    const progress = s.reduced ? 1 : .5 - .5 * cos(PI * s.phase)
    // A passing draught lifts the free leaf first. The bookmark catches it
    // slightly later; neither the binding nor the cover leaves the desk.
    const breeze = t - openingTime.welcome
    const gust = sin(breeze * 1.61) * (.5 - .5 * cos(breeze * .84))
    const a = THREE.MathUtils.lerp(previous, step(s.value), progress)
      + .105 * gust + kick * (s.direction ? .16 * s.direction : .116)
    pages.forEach(turn => turn(t, a, kick))
    marker((p, u, v) => {
      const edge = u - .5
      const wake = sin(breeze * 1.61 - .69 * v) * (.5 - .5 * cos(breeze * .84))
      const curl = .65 * sin(4.5 * v + .91 * t) + .31 * v * (wake + kick)
      p.set(.062 + .24 * edge * cos(curl) + .416 * v + .092 * v * sin(t * 1.86) - .095 * v * v * wake,
        -.713 - .569 * v + .115 * v * v + .116 * edge - .082 * sin(PI * v) - .058 * v * Math.abs(edge * 2),
        1.443 + v * .477 + .148 * edge * sin(curl) + .12 * sin(v * TAU + t) * v)
    })
    object.scale.set(s.compact ? .711 : .989, s.compact ? .924 : .952, s.compact ? .796 : .944)
    object.rotation.set(.024 * cos(t * .81), .045 * sin(t * .83), -.031 - .058 * kick * s.direction)
    shade.scale.x = s.compact ? .8 : 1
  } }
}

// An enamel ID plaque. The portrait stands proud of the face; the
// three brass mechanical sliders react to interests, goals and saving.
function profile(): Piece {
  const { group, object, shade } = stage(3.92, -1.286)
  const metal = alloy(brass), nickel = alloy(0xd1cdc3, .234)
  const creamFace = print(paper(0xfff0d1), c => {
    const recess = (x: number, y: number, w: number, h: number, dark: number) => {
      c.save()
      c.translate(x, y)
      c.scale(w, h)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, 'rgba(58,38,12,' + dark + ')')
      g.addColorStop(1, 'rgba(58,38,12,0)')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    recess(69, 184, 37, 97, .44)
    recess(68, 327, 56, 49, .43)
    recess(68, 110, 53, 58, .48)
    for (let i = 0; i < 3; i++) recess(182, 121 + 88 * i, 71, 34, .43)
  })
  const ocean = enamel(tide, .28)
  const carbon = enamel(ink, .331)
  const signal = enamel(red, .225)
  const tag = place(object, new THREE.Group(), 0, -.111)
  mesh(tag, panel(3.49, 1.916, .112, .207), ocean)
  mesh(tag, panel(3.397, 1.832, .072, .165), metal, 0, 0, .083)
  const plate = panel(3.338, 1.774, .046, .148)
  const points = plate.getAttribute('position'), uv = plate.getAttribute('uv')
  for (let i = 0; i < points.count; i++) uv.setXY(i, .5 + points.getX(i) / 3.4, .5 + points.getY(i) / 1.824)
  mesh(tag, plate, creamFace, 0, 0, .173)
  const portrait = place(tag, new THREE.Group(), -.849, -.092, .247)
  portrait.scale.setScalar(.91)
  const head = mesh(portrait, new THREE.SphereGeometry(.314, 28, 16), ocean, 0, .247, .054)
  head.scale.set(.946, 1.073, .49)
  const chest = new THREE.LatheGeometry([
    [0, -.223], [.486, -.223], [.563, -.198], [.608, -.155], [.617, -.103], [.579, -.042],
    [.505, .044], [.383, .133], [.242, .197], [.1, .229], [0, .237],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 32)
  mesh(portrait, chest, ocean, 0, -.434, .066).scale.z = .284
  const cap = place(portrait, new THREE.Group(), 0, .587, .184)
  const shape = new THREE.Shape()
  shape.moveTo(-.617, .099)
  shape.lineTo(0, .312)
  shape.lineTo(.619, .099)
  shape.lineTo(0, -.121)
  shape.closePath()
  mesh(cap, slab(shape, .083, .024), carbon, 0, 0, .031)
  const cord = place(cap, new THREE.Group(), .481, .128, .119)
  mesh(cord, new THREE.CylinderGeometry(.023, .023, .403, 10), metal, 0, -.2)
  const tassel = place(cord, new THREE.Group(), 0, -.395)
  mesh(tassel, new THREE.CylinderGeometry(.04, .091, .203, 12), signal, 0, -.093)
  mesh(tassel, new THREE.SphereGeometry(.049, 14, 8), metal)
  const clamp = place(tag, new THREE.Group(), -.07, .981)
  mesh(clamp, panel(.73, .446, .108, .081), nickel, 0, .043, .225)
  mesh(clamp, panel(.493, .141, .021, .055), carbon, 0, .076, .31)
  mesh(clamp, new THREE.CylinderGeometry(.065, .065, .782, 18).rotateZ(PI / 2), signal, 0, -.131, .312)
  const grip = mesh(clamp, panel(.257, .368, .115, .052), ocean, 0, .236, .324)
  mesh(grip, new THREE.SphereGeometry(.064, 14, 8), metal, 0, -.055, .074)
  const row = (i: number) => .4 - i * .419
  repeats(tag, panel(1.548, .125, .043, .052), nickel, 3, (n, i) => n.position.set(.696, row(i), .212))
  repeats(tag, panel(1.454, .053, .023, .021), carbon, 3, (n, i) => n.position.set(.696, row(i), .242))
  const knobs = [carbon, signal, carbon].map((mat, i) => {
    const knob = place(tag, new THREE.Group(), 0, row(i), .293)
    mesh(knob, turned([[0, -.04], [.183, -.04], [.183, .033], [.158, .068], [.108, .073], [0, .073]], 25), metal)
    mesh(knob, new THREE.SphereGeometry(.151, 24, 16), mat, 0, 0, .066).scale.z = .58
    return knob
  })
  const origins = [0, 0, 0]
  const stops = [0, 0, 0]
  const moved = [false, false, false]
  let previous = 1
  let initialized = false
  return { group, update(time, _dt, s) {
    const t = s.reduced ? openingTime.profile : time
    const press = event(s.phase, s.reduced)
    object.scale.setScalar(s.compact ? .81 : .951)
    object.rotation.set(-.084 + .081 * cos(.812 * t), -.262 + .143 * sin(.91 * t), .112 + .058 * cos(t * 1.07) + .048 * press)
    cap.rotation.z = .077 * sin(.967 * t) + .072 * press
    cap.position.y = .532 + (s.completed ? .109 : .044) * press
    cord.rotation.z = .115 + .196 * sin(1.73 * t) + .178 * press
    tassel.rotation.z = .164 * sin(1.73 * t - .69) + .097 * press
    clamp.rotation.x = .087 * cos(t * 1.31) + .286 * press
    const progress = s.reduced ? 1 : .5 - .5 * cos(PI * s.phase)
    for (let i = 0; i < knobs.length; i++) {
      const target = i === 0 ? .183 + s.value / (5 + s.value)
        : i === 1 ? .211 + s.count / (1.25 + s.count)
          : s.completed ? 1.135 : .32
      const pos = knobs[i].position
      if (!initialized) origins[i] = stops[i] = target
      else if (previous > s.phase || stops[i] !== target) {
        moved[i] = stops[i] !== target
        origins[i] = pos.x
        stops[i] = target
      }
      const lift = moved[i] ? press : 0
      // Slider settings are data. Only the cap, clasp and tassel drift.
      const offset = .073 * sin(openingTime.profile * 1.37 + i * 1.91)
      pos.x = THREE.MathUtils.lerp(origins[i], stops[i] + offset, progress)
      pos.z = .293 + lift * .112
      knobs[i].scale.setScalar(1 + .132 * lift)
    }
    initialized = true
    previous = s.phase
    shade.scale.x = s.compact ? .78 : 1
  } }
}

// Pressed metal. The outline, roof and recessed faces are cut separately
// so each glints as the hanging medal rocks, without spinning the whole coin.
function rose() {
  const geo = new THREE.BufferGeometry()
  const corners: THREE.Vector3[] = []
  const coords: number[] = []
  const apex = new THREE.Vector3(0, 0, .246)
  const base = new THREE.Vector3(0, 0, .048)
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8
    const radius = i % 2 ? .232 : i % 4 ? .485 : .718
    corners.push(new THREE.Vector3(radius * cos(a), radius * sin(a), i % 2 ? .099 : .064))
  }
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length]
    for (const p of [apex, a, b, base, b, a]) coords.push(p.x, p.y, p.z)
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  geo.computeVertexNormals()
  return geo
}

function portfolio(): Piece {
  const { group, object, shade } = stage(2.42, -1.294, .23)
  const metal = alloy(brass, .249)
  const cut = alloy(0xffdf9a, .235)
  const face = enamel(0x075c5e, .19)
  const reserved = new THREE.Color(0x163d49), awarded = new THREE.Color(0x086867)
  const previous = new THREE.Color()
  let status: boolean | undefined
  const fabric = print(paper(0xffffff), c => {
    c.fillStyle = '#e23520'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#ffdb99'
    for (const x of [19, 229]) c.fillRect(x, 0, 8, 384)
    c.fillStyle = '#832010'
    for (const x of [10, 243]) c.fillRect(x, 0, 3, 384)
    c.strokeStyle = 'rgba(77,10,7,.28)'
    c.lineWidth = 1.8
    c.beginPath()
    for (let y = -10; y < 470; y += 6) {
      c.moveTo(0, y)
      c.lineTo(128, y - 64)
      c.lineTo(256, y)
    }
    c.stroke()
  })
  fabric.roughness = .53
  const ribbons = [-1, 1].map(side => {
    const loop = skin(object, fabric, 12, 30)
    return (t: number, rise: number) => loop((p, u, v) => {
      const w = 2 * u - 1
      const fold = sin(PI * v)
      const wind = sin(t * 1.51 + side + 5.85 * v)
      const width = .34 + .66 * fold
      p.set(side * (.061 + 1.005 * fold + .274 * v + .04 * wind * fold - .115 * w * width),
        .862 + .692 * fold - .583 * v + .197 * w * width + .033 * wind * fold + rise * (1 - v),
        -.06 - .32 * v + .285 * sin(TAU * v) + width * (.057 * sin(u * TAU + side) + .114 * w * wind))
    })
  })
  const hook = place(object, new THREE.Group(), 0, .796)
  mesh(hook, hoop(.14, .04, 36), metal)
  const medallion = place(hook, new THREE.Group(), 0, -1.05)
  mesh(medallion, turned([[0, -.119], [.893, -.119], [.955, -.089], [.957, .074], [.927, .115],
    [.863, .115], [.835, .097], [.822, .055], [0, .055]], 96), metal)
  repeats(medallion, new THREE.BoxGeometry(.022, .025, .142), cut, 100, (n, i) => {
    const a = TAU * i / 100
    n.position.set(.954 * cos(a), .954 * sin(a), -.009)
    n.rotation.z = a
  })
  mesh(medallion, turned([[.829, .044], [.827, .082], [.812, .101], [.76, .111], [0, .119]], 80), face)
  mesh(medallion, hoop(.855, .019), cut, 0, 0, .12)
  repeats(medallion, new THREE.BoxGeometry(.01, .056, .016), cut, 48, (n, i) => {
    const a = i * TAU / 48
    n.position.set(.755 * sin(a), .755 * cos(a), .114)
    n.rotation.z = -a
    n.scale.y = i % 6 === 0 ? 1.31 : .61
  })
  const seal = mesh(medallion, rose(), cut, 0, 0, .057)
  const bead = mesh(medallion, new THREE.SphereGeometry(.061, 18, 13), enamel(red), 0, 0, .291)
  return { group, update(time, _dt, s) {
    // The medallion carries more weight than the ribbons. Keep the first
    // pose identical to its printed plate and reserve the flourish for a win.
    const t = openingTime.portfolio + (s.reduced ? 0 : (time - openingTime.portfolio) * .71)
    const bump = event(s.phase, s.reduced)
    const rise = .087 * bump
    ribbons.forEach(wind => wind(t, rise))
    hook.position.y = .796 + rise
    hook.rotation.z = -.071 + .177 * sin(1.48 * t + .26) + bump * .19
    medallion.rotation.set(.089 * sin(t * 1.32), -.412 + .24 * sin(t * 1.035) + .22 * bump, -.038)
    seal.rotation.z = -.047 + .35 * bump
    bead.scale.setScalar(1 + .26 * bump)
    const active = !!s.count || s.completed
    const next = active ? awarded : reserved
    if (status !== active) {
      previous.copy(status === undefined ? next : face.color)
      status = active
    }
    face.color.lerpColors(previous, next, s.reduced ? 1 : s.phase)
    if (s.phase === 1) previous.copy(next)
    object.scale.setScalar(s.compact ? .917 : .945)
    shade.position.x = .18 * sin(1.48 * t)
    shade.scale.x = 1 - .16 * bump
  } }
}

// An archive press. The sheet bows in front of the metal roller, curls at
// the top corner and flattens behind it. The press is not a progress meter.
function documents(): Piece {
  const { group, object, shade } = stage(3.13, -1.285)
  const nickel = alloy(0xdcdad4, .265)
  const bronze = alloy(brass)
  const rail = enamel(ink)
  const folder = enamel(tide, .34)
  mesh(object, panel(2.247, 2.568, .109, .112), folder, 0, -.024, -.164)
  mesh(object, panel(.774, .248, .065, .061), folder, -.574, 1.235, -.164)
  const back = mesh(object, panel(2.058, 2.42, .057, .044), paper(0xcfb88f), -.086, -.018, -.056)
  const middle = mesh(object, panel(2.027, 2.374, .048, .042), paper(cream), .055, -.018, .022)
  let lettering: CanvasRenderingContext2D | undefined
  let inked: boolean | undefined
  const top = print(paper(cream), c => { lettering = c })
  // An empty folder gets a blank guide leaf, not a fictional signed file.
  function imprint(c: CanvasRenderingContext2D, filled: boolean) {
    c.fillStyle = '#fffdf8'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = filled ? '#173e3c' : '#9daea1'
    c.fillRect(23, 39, 126, 17)
    c.fillRect(23, 72, 81, 6)
    if (filled) {
      c.fillStyle = '#586e6b'
      for (let i = 0; i < 6; i++) c.fillRect(23, 113 + i * 19, (i % 3 === 2) ? 128 : 204 - 7 * (i % 3), 5)
      c.fillRect(23, 307, 83, 4)
      c.strokeStyle = '#ac7334'
      c.lineWidth = 4
      c.beginPath()
      c.arc(177, 299, 37, 0, TAU)
      c.stroke()
      c.beginPath()
      c.arc(177, 299, 29, 0, TAU)
      c.stroke()
      c.strokeStyle = '#104e49'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(109, 315)
      c.bezierCurveTo(168, 274, 141, 342, 183, 286)
      c.bezierCurveTo(184, 333, 212, 292, 224, 294)
      c.stroke()
    }
    c.fillStyle = '#d6c9b0'
    c.beginPath()
    c.moveTo(197, 0)
    c.lineTo(256, 0)
    c.lineTo(256, 69)
    c.fill()
  }
  let contact = 0
  const sheet = skin(object, top, 24, 42, p => {
    const d = p.y - contact + .071
    return 1 - .46 * Math.exp(-39 * d * d)
  })
  const carriage = place(object, new THREE.Group(), 0, 0, .304)
  for (const sign of [-1, 1]) {
    const x = sign * 1.08
    mesh(object, new THREE.CylinderGeometry(.035, .035, 2.176, 12), bronze, x, -.013, .071)
    mesh(carriage, panel(.201, .412, .269, .056), rail, x, .01, -.036)
    mesh(carriage, new THREE.CylinderGeometry(.135, .135, .117, 28).rotateZ(PI / 2), nickel, x * 1.128)
    mesh(carriage, new THREE.CylinderGeometry(.091, .091, .039, 20).rotateZ(PI / 2), bronze, x * 1.19)
  }
  const rotor = place(carriage, new THREE.Group())
  mesh(rotor, new THREE.CylinderGeometry(.138, .138, 1.99, 40).rotateZ(PI / 2), enamel(red, .225))
  repeats(rotor, hoop(.14, .011, 28).rotateY(PI / 2), nickel, 8, (n, i) => {
    n.position.x = (i >= 4 ? 1 : -1) * (.798 + .042 * (i % 4))
  })
  mesh(rotor, new THREE.BoxGeometry(1.56, .023, .009), bronze, 0, 0, .137)
  const ray = enamel(0x24ada0)
  ray.emissive.setHex(0x2ba48e)
  mesh(carriage, new THREE.BoxGeometry(1.935, .021, .008), ray, 0, -.195, -.135)
  return { group, update(time, _dt, s) {
    const t = s.reduced ? openingTime.documents : time
    const press = event(s.phase, s.reduced)
    const files = Math.min(s.count, s.value)
    if (inked !== (files > 0) && lettering && top.map) {
      inked = files > 0
      imprint(lettering, inked)
      top.map.needsUpdate = true
    }
    back.visible = files > 2
    middle.visible = files > 1
    back.rotation.z = .132 + .02 * sin(.83 * t) + .051 * press
    middle.rotation.z = -.089 + .016 * cos(.76 * t) - .036 * press
    const feed = press * (s.direction < 0 ? -.182 : .182)
    const y = (.46 + (s.count ? .084 : 0)) * sin(t * .93 + .25) - .195 * press
    contact = y
    carriage.position.y = y
    rotor.rotation.x = (y - feed) / .138
    // A new document brightens the scan; the reflected line fades at
    // the ends of the rail, where the head changes direction.
    const stroke = Math.abs(cos(t * .93 + .25))
    ray.emissiveIntensity = .06 + .309 * stroke + .64 * press
    const bend = 2.56 + .245 * sin(t * 1.46) - .44 * press
    sheet((p, u, v) => {
      const px = (u - .5) * 1.942
      const py = (v - .5) * 2.31 + feed
      const fold = Math.max(0, px + py - feed - 1.748)
      const retraction = .5 * fold * (1 - cos(bend))
      const dy = py - y
      const h = .069 * Math.exp(-15 * dy * dy) + .055 * (2 * u - 1) ** 2 * v
      p.set(px - retraction, py - retraction, .09 + h + .707 * fold * sin(bend))
    })
    object.scale.setScalar(s.compact ? .898 : .945)
    object.rotation.set(-.481 + .043 * sin(t * .73), -.359 - .108 * press, -.258 + .041 * cos(t * .88))
    shade.scale.x = s.compact ? .84 : 1
  } }
}

export function makePersonal(kind: PersonalKind): Piece {
  return { ...({ overview, welcome, profile, portfolio, documents })[kind](), openingTime: openingTime[kind] }
}
