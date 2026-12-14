import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * A small collection of instruments under the same studio light. All meshes are
 * local to one exhibit: no global caches, downloaded maps, timers or DOM state.
 * The stage owns lighting, its outer group's transform and resource disposal.
 */
type World = { group: THREE.Group; update: (timeSec: number, progress: number) => void; dispose?(): void }
type Point = [number, number, number]
type Paint = THREE.Material
const TAU = Math.PI * 2
const { sin, cos, PI, pow, abs } = Math
const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const yAxis = vector(0, 1, 0)
const paint = (color: number, roughness = 0.3, metalness = 0.08) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })

function mount(parent: THREE.Group, x = 0, y = 0, z = 0) {
  const part = new THREE.Group()
  part.position.set(x, y, z)
  parent.add(part)
  return part
}
function prop(parent: THREE.Group, geometry: THREE.BufferGeometry, material: Paint, point?: Point) {
  const part = new THREE.Mesh(geometry, material)
  if (point) part.position.set(...point)
  parent.add(part)
  return part
}
function bead(parent: THREE.Group, material: Paint, radius: number, point: Point, detail = 16) {
  return prop(parent, new THREE.SphereGeometry(radius, detail, detail * 0.625 | 0), material, point)
}
function bar(parent: THREE.Group, material: Paint, a: THREE.Vector3, b: THREE.Vector3, radius: number, segments = 12) {
  const span = vector().subVectors(b, a)
  const part = prop(parent, new THREE.CylinderGeometry(radius, radius, span.length(), segments), material)
  part.quaternion.setFromUnitVectors(yAxis, span.normalize())
  part.position.lerpVectors(a, b, 0.5)
  return part
}
function pipe(
  parent: THREE.Group, material: Paint, radius: number,
  path: Point[], steps = 32, sides = 8, loop = false,
) {
  const curve = new THREE.CatmullRomCurve3(path.map(p => vector(...p)), loop)
  return prop(parent, new THREE.TubeGeometry(curve, steps, radius, sides, loop), material)
}
function ring(parent: THREE.Group, material: Paint, radius: number, wire: number, point: Point, segments = 64, sides = 10) {
  return prop(parent, new THREE.TorusGeometry(radius, wire, sides, segments), material, point)
}
function turned(parent: THREE.Group, material: Paint, profile: [number, number][], segments = 64) {
  return prop(parent, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), segments), material)
}

// Bake stationary pieces of the same finish into one draw call. Only direct
// mesh children are combined; groups act as joints for the kinetic parts.
function batch(parent: THREE.Group) {
  const bins = new Map<Paint, THREE.Mesh<THREE.BufferGeometry, Paint>[]>()
  for (const part of parent.children) {
    if (!(part instanceof THREE.Mesh) || part instanceof THREE.InstancedMesh || Array.isArray(part.material)) continue
    const list = bins.get(part.material) ?? []
    list.push(part)
    bins.set(part.material, list)
  }
  for (const [material, parts] of bins) {
    if (parts.length < 2) continue
    const geometries = parts.map(part => {
      part.updateMatrix()
      part.geometry.deleteAttribute('uv') // none of these materials use maps
      return part.geometry.applyMatrix4(part.matrix)
    })
    const joined = mergeGeometries(geometries)
    if (!joined) throw new Error('Несовместимая геометрия экспоната')
    parent.remove(...parts)
    geometries.forEach(geo => geo.dispose())
    prop(parent, joined, material)
  }
}

// Parametric panels, including the two seam vertices for stable silhouettes.
function surface(columns: number, rows: number, point: (u: number, v: number) => Point, reverse = false, loop = true) {
  const vertices: number[] = []
  const faces: number[] = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      vertices.push(...point(i / columns, j / rows))
      if (j === rows || i === columns) continue
      const a = j * (columns + 1) + i, b = a + columns + 1
      if (reverse) faces.push(a, b, a + 1, a + 1, b, b + 1)
      else faces.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  if (loop) {
    const normal = geo.getAttribute('normal')
    const left = vector(), right = vector()
    for (let j = 0; j <= rows; j++) {
      const first = j * (columns + 1), last = first + columns
      left.fromBufferAttribute(normal, first)
      right.fromBufferAttribute(normal, last)
      left.add(right).normalize()
      normal.setXYZ(first, left.x, left.y, left.z)
      normal.setXYZ(last, left.x, left.y, left.z)
    }
  }
  return geo
}

// Tinted optical shells: an analytic grazing-angle sheen instead of screen-
// space transmission (which would force a full additional mobile render pass).
function glass(tint: number, density = 0.12) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(tint) }, density: { value: density } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vNormal, vEye;
      void main() {
        vec4 local = vec4(position, 1.);
        #ifdef USE_INSTANCING
          // The bubbles use uniform scale and translation only.
          local = instanceMatrix * local;
        #endif
        vec4 mv = modelViewMatrix * local;
        vNormal = normalMatrix * normal;
        vEye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float density;
      varying vec3 vNormal, vEye;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(vEye);
        vec3 r = reflect(-eye, n);
        float edge = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.);
        float strip = 1. - smoothstep(.06, .105, abs(dot(r, normalize(vec3(1.,-.24,.13))) + .63));
        float fill = 1. - smoothstep(.03, .065, abs(r.x - .74));
        float rim = smoothstep(.57, .81, edge);
        float sheen = clamp(strip * .81 + fill * .45 + rim, 0., 1.);
        vec3 base = mix(tint, vec3(.005, .092, .15), smoothstep(.05, .6, edge));
        vec3 colour = mix(base, vec3(1.4,1.56,1.62), sheen);
        gl_FragColor = vec4(colour, min(.94, density + edge * .86 + sheen * .61));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Interlocking enamel bands, their cut edges and turned metal rungs. */
function biology(): World {
  const group = new THREE.Group()
  const stand = mount(group)
  stand.rotation.set(0.08, 0, -0.64)
  const helix = mount(stand)
  const blue = paint(0x086482, 0.2, 0.39), jade = paint(0x00b8a0, 0.21, 0.34)
  const lime = paint(0xbbf264, 0.29), coral = paint(0xfe5044, 0.2, 0.21)
  const silver = paint(0xd8f6f1, 0.23, 0.83), ivory = paint(0xfff1d6, 0.27)
  const amber = paint(0xffb23a, 0.21, 0.63)
  const height = 3.13, radius = 0.61, winding = 1.43 * TAU
  const bias = -0.15 - winding / 2
  // Local cylindrical and binormal axes keep the outside edge facing out at
  // both crossings, even when the helix is rotated with the season scrubber.
  const norm = Math.hypot(radius * winding, height)
  const signed = (x: number) => Math.sign(x) * pow(abs(x), 0.58)
  const sample = (v: number, side: number, d = 0, w = 0): Point => {
    const a = winding * v + bias + side * PI
    return [
      cos(a) * (radius + d) + sin(a) * w * height / norm,
      (v - 0.5) * height + w * radius * winding / norm,
      sin(a) * (radius + d) - cos(a) * w * height / norm,
    ]
  }

  for (const side of [0, 1]) {
    const band = surface(20, 100, (u, v) =>
      sample(v, side, signed(cos(TAU * u)) * 0.102, signed(sin(TAU * u)) * 0.184))
    const material = side === 0 ? coral : blue
    material.side = THREE.DoubleSide
    prop(helix, band, material)
    // The thin inlaid rail and matching end ferrules are structural details,
    // not extra particles or labels floating over the model.
    const samples = Array.from({ length: 60 }, (_, i) => sample(i / 59, side, 0.098, 0.102))
    pipe(helix, side === 0 ? amber : jade, 0.014, samples, 108)
    for (let i = 0; i < 38; i++) {
      const t = 0.036 + (0.928 * i) / 37
      const inset = i % 4 === 0 ? 0.038 : 0.014
      bar(helix, side ? jade : ivory,
        vector(...sample(t, side, 0.095, -0.116)),
        vector(...sample(t, side, 0.102, -0.102 + inset)), 0.008, 6)
    }
    for (const end of [0, 1]) {
      const centre = sample(end, side)
      const cap = bead(helix, material, 1, centre, 24)
      const a = winding * end + bias + PI * side
      cap.scale.set(0.103, 0.198, 0.075)
      cap.rotation.set(-Math.atan(height / (winding * radius)), -a, 0, 'YXZ')
      const detail = sample(end, side, 0.091)
      bead(helix, amber, 0.047, detail)
    }
  }

  const pairs = [[jade, lime], [ivory, coral], [lime, jade], [coral, ivory]]
  for (let i = 0; i <= 16; i++) {
    const t = 0.025 + 0.95 * i / 16
    const a = vector(...sample(t, 0)), b = vector(...sample(t, 1))
    const at = (u: number) => vector().lerpVectors(a, b, u)
    const [first, second] = pairs[(i * 3 + Math.floor(i / 4)) % pairs.length]
    bar(helix, first, at(0.055), at(0.483), 0.055, 14)
    bar(helix, second, at(0.517), at(0.945), 0.055, 14)
    bar(helix, silver, at(0.48), at(0.52), 0.057)
    for (const start of [0.072, 0.878]) {
      bar(helix, silver, at(start), at(start + 0.05), 0.073)
    }
  }
  batch(helix)
  const membrane = glass(0x46dfdf, 0.16)
  const cells = ([
    [-1.34, 0.29, 0.13, 0.28], [0.92, -0.82, 0.32, 0.235],
    [-0.29, 1.34, -0.35, 0.145], [1.32, -0.37, 0.02, 0.102],
  ] as const).map(([x, y, z, s], k) => {
    const cell = mount(group, x, y, z)
    bead(cell, membrane, s, [0, 0, 0], 24)
    bead(cell, k % 2 ? coral : jade, s * 0.56, [-s * 0.13, 0, 0], 20)
    bead(cell, k % 2 ? amber : lime, s * 0.17, [s * 0.5, s * 0.34, 0.01], 12)
    return { cell, y }
  })
  return { group, update(time, progress) {
    helix.rotation.y = 0.3 * sin(time * 0.46) + 1.95 * progress
    cells.forEach(({ cell, y }, i) => {
      cell.position.y = y + 0.07 * sin(time * 0.73 + i)
      cell.rotation.y = time * 0.57 + i * 0.8
    })
  } }
}


/** A graduated flask, a suspended meniscus and a ball-and-stick satellite. */
function chemistry(): World {
  const group = new THREE.Group()
  const vessel = mount(group, 0, 0.035)
  vessel.rotation.set(0.254, 0.08, -0.187)
  const shell = mount(vessel)
  const sapphire = paint(0x063e60, 0.17, 0.39), mint = paint(0x00b2a1, 0.2, 0.24)
  const enamel = paint(0xf1fffa, 0.19), aluminium = paint(0xb2dfe5, 0.18, 0.86)
  const coral = paint(0xff5634, 0.2, 0.24), amber = paint(0xffb93c, 0.2, 0.47)
  const clear = glass(0x088ca6, 0.19)
  const mainShell = turned(shell, clear, [
    [0, -1.33], [1.029, -1.33], [1.121, -1.31], [1.182, -1.254], [1.20, -1.178],
    [1.194, -1.119], [1.159, -1.043], [0.407, 0.5], [0.38, 0.565], [0.373, 0.667],
    [0.373, 1.30], [0.39, 1.36], [0.437, 1.38], [0.463, 1.409], [0.463, 1.48],
    [0.418, 1.522], [0.337, 1.526], [0.315, 1.472], [0.314, 0.948],
  ], 80)
  mainShell.renderOrder = 2
  // Back rim, rolled lip and foot give a clear sense of thickness on pale paper.
  for (const [radius, y, width] of [[1.077, -1.282, 0.028], [0.402, 1.489, 0.027], [0.346, 1.408, 0.014]]) {
    ring(shell, aluminium, radius, width, [0, y, 0]).rotation.x = PI / 2
  }
  turned(shell, sapphire, [
    [0.368, 0.872], [0.388, 0.878], [0.398, 0.89], [0.398, 1.053], [0.385, 1.067], [0.369, 1.067],
  ])
  ring(shell, coral, 0.397, 0.020, [0, 0.922, 0]).rotation.x = PI / 2
  ring(shell, aluminium, 0.396, 0.009, [0, 0.964, 0]).rotation.x = PI / 2
  for (let i = 0; i < 48; i++) {
    const a = i * TAU / 48, x = sin(a) * 0.397, z = cos(a) * 0.397
    bar(shell, aluminium, vector(x, 0.983, z), vector(x, 1.04, z), 0.006, 5)
  }

  const slope = 0.487
  const sideRadius = (y: number) => 1.114 - slope * (y + 1.05)
  const inside = mount(vessel)
  // Intersect the tilted plane of the liquid with the tapered flask, so the
  // edge adheres as the entire local volume rocks about its axis.
  const level = (a: number) => (0.055 + sideRadius(0) * sin(a) * 0.202 + sin(3 * a) * 0.041)
    / (1 + sin(a) * 0.202 * slope)
  const liquid = surface(80, 20, (u, v) => {
    const a = TAU * u
    const ymin = -1.05
    const y = v < 0.25
      ? [-1.251, -1.253, -1.24, -1.205, -1.157][Math.round(20 * v)]
      : ymin + (level(a) - ymin) * (v - 0.25) / 0.75
    const radius = v < 0.25 ? [0, 1.005, 1.075, 1.117, 1.132][Math.round(20 * v)] : sideRadius(y)
    return [sin(a) * radius, y, cos(a) * radius]
  })
  const liquidColour = paint(0xffffff, 0.15, 0.27)
  liquidColour.vertexColors = true
  const deep = new THREE.Color(0x01234b), mid = new THREE.Color(0x006ace), light = new THREE.Color(0x04e0be)
  const dyes: number[] = []
  const p = liquid.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const height = Math.min(1, Math.max(0, (p.getY(i) + 1.24) / 1.28))
    const local = Math.min(1, height + 0.083 * cos(4 * p.getX(i) - 6 * p.getY(i)) * sin(height * PI))
    const colour = local < 0.52 ? deep.clone().lerp(mid, local / 0.52) : mid.clone().lerp(light, (local - 0.52) / 0.48)
    dyes.push(...colour.toArray())
  }
  liquid.setAttribute('color', new THREE.Float32BufferAttribute(dyes, 3))
  prop(inside, liquid, liquidColour)
  const top = (u: number, v: number): Point => {
    const a = TAU * u, r = sideRadius(level(a)) * v
    const y = level(a) * v + 0.036 * (1 - v) - 0.026 * sin(PI * v)
    return [r * sin(a), y, r * cos(a)]
  }
  prop(inside, surface(80, 9, top, true), mint)
  pipe(inside, sapphire, 0.015, Array.from({ length: 60 }, (_, i) => top(i / 60, 0.995)), 80, 6, true)
  pipe(inside, enamel, 0.009, Array.from({ length: 60 }, (_, i) => top(i / 60, 0.937)), 80, 6, true)
  const engraving = (y: number, a: number): Point => {
    const r = sideRadius(y) + 0.056
    return [sin(a) * r, y, cos(a) * r]
  }
  for (let i = 0; i <= 16; i++) {
    const y = -1.011 + i * 0.086
    const wide = i % 4 === 0
    const ink = y > 0.068 ? sapphire : enamel
    const arc = wide ? 0.394 : 0.192
    const pts = Array.from({ length: 5 }, (_, j) => engraving(y, -0.685 + arc * j / 4))
    pipe(shell, ink, wide ? 0.014 : 0.009, pts, 6, 6)
    if (wide) bead(shell, ink, 0.027, engraving(y, -0.785), 10)
  }
  // White hexagon screen-printed across the curve of the vessel, not a decal.
  const seal = (a: number, y: number) => engraving(-0.74 + y, 0.275 + a)
  const nodes = Array.from({ length: 6 }, (_, i) => seal(0.225 * sin(TAU * i / 6), 0.182 * cos(TAU * i / 6)))
  nodes.forEach((start, i) => {
    const end = nodes[(i + 1) % nodes.length]
    bar(shell, enamel, vector(...start), vector(...end), 0.019)
    bead(shell, enamel, 0.022, start, 8)
  })
  bead(shell, enamel, 0.060, seal(0, 0))
  batch(shell)

  const cluster = mount(group, -0.98, 0.83, 0.04)
  bead(cluster, coral, 0.278, [0, 0, 0], 32)
  for (const [x, y, z] of [[0.33, 0.398, -0.16], [-0.325, -0.378, 0.124], [-0.4, 0.255, 0.13]]) {
    bar(cluster, aluminium, vector(), vector(x, y, z), 0.065)
    bead(cluster, x < -0.35 ? sapphire : enamel, 0.178, [x, y, z], 24)
  }
  batch(cluster)
  const satellite = mount(group, 1.219, 0.386, 0.06)
  bead(satellite, amber, 0.196, [0, 0, 0], 22)
  bead(satellite, coral, 0.131, [0.242, 0.23, -0.103], 20)
  bead(satellite, sapphire, 0.12, [0.263, -0.262, 0.051], 20)
  bar(satellite, aluminium, vector(), vector(0.242, 0.23, -0.103), 0.041)
  bar(satellite, aluminium, vector(), vector(0.263, -0.262, 0.051), 0.041)
  batch(satellite)

  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), glass(0x62ead4, 0.39), 16)
  bubbles.frustumCulled = false
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  inside.add(bubbles)
  const bubble = new THREE.Matrix4()
  const moving = (time: number, progress: number) => {
    inside.rotation.y = 0.35 * sin(time * 1.17) + progress * 0.28
    cluster.rotation.y = 0.38 * sin(time * 0.77) - progress * 0.8
    cluster.rotation.z = 0.079 * sin(time * 0.8)
    cluster.position.y = 0.835 + 0.052 * sin(time * 1.09)
    satellite.rotation.z = -0.17 + 0.47 * cos(time * 0.64) + progress * 0.7
    satellite.position.y = 0.386 + 0.081 * sin(time * 0.87 + 2.2)
    for (let i = 0; i < bubbles.count; i++) {
      const t = THREE.MathUtils.euclideanModulo(time * (0.17 + 0.032 * (i % 5)) + i * 0.654 + progress * 0.31, 1)
      const a = i * 2.4 + t * 1.4
      const r = (0.412 - 0.266 * t) * (0.6 + 0.33 * cos(i * 0.35))
      const size = (0.027 + 0.025 * (i % 4)) * Math.min(1, 7 * t, 5 * (1 - t))
      bubble.makeScale(size, size, size).setPosition(r * sin(a), t * 1.53 + 0.058, r * cos(a))
      bubbles.setMatrixAt(i, bubble)
    }
    bubbles.instanceMatrix.needsUpdate = true
  }
  moving(0, 0)
  return { group, update: moving, dispose() { bubbles.dispose() } }
}


/** A lacquered heart with a travelling porcelain inlay and a stethoscope. */
function medicine(): World {
  const group = new THREE.Group()
  const ruby = paint(0xeb1434, 0.212, 0.21), red = paint(0xcb1733, 0.34, 0.16)
  const steel = paint(0xc9d9db, 0.19, 0.9), brass = paint(0xffba57, 0.2, 0.73)
  const cord = paint(0x062f3c, 0.35), teal = paint(0x007587, 0.23, 0.34)
  const white = paint(0xfff9ea, 0.23, 0.12)
  const heart = mount(group, -0.212, 0.058, 0.035)
  heart.rotation.set(0.06, -0.14, 0.106)
  const hull = mount(heart)
  const right: Point[] = [
    [0.17, 0.811, 0], [0.47, 0.934, 0], [0.737, 0.916, 0], [0.965, 0.78, 0],
    [1.11, 0.57, 0], [1.16, 0.301, 0], [1.091, -0.034, 0], [0.757, -0.48, 0],
    [0.3, -0.936, 0], [0.105, -1.087, 0],
  ]
  const path = new THREE.CatmullRomCurve3([
    vector(0, 0.69, 0), ...right.map(p => vector(...p)), vector(0, -1.13, 0),
    ...[...right].reverse().map(([x, y]) => vector(-x, y)),
  ], true)
  const outline = path.getPoints(128)
  const depth = 0.578
  const body = surface(128, 42, (u, v) => {
    const { x, y } = outline[Math.round(u * 128)]
    const a = (v - 0.5) * PI, r = cos(a)
    return [x * r, y * r, depth * sin(a)]
  }, true)
  prop(hull, body, ruby)
  const edge: Point[] = outline.slice(0, -1).map(({ x, y }) => [x, y, 0])
  pipe(hull, brass, 0.012, edge, 150, 6, true)
  // Trace the convex enamel precisely instead of laying a flat symbol across it.
  function onHeart(x: number, y: number): Point {
    let ratio = 0
    for (let i = 1; i < outline.length; i++) {
      const a = outline[i - 1], b = outline[i]
      const dx = b.x - a.x, dy = b.y - a.y
      const determinant = x * dy - y * dx
      if (Math.abs(determinant) < 1e-8) continue
      const mix = (a.x * y - a.y * x) / determinant
      if (mix < 0 || mix > 1) continue
      const factor = (a.x * dy - a.y * dx) / determinant
      if (factor > 0) { ratio = 1 / factor; break }
    }
    const z = depth * Math.sqrt(Math.max(0, 1 - ratio * ratio))
    return [x, y, z + 0.016]
  }
  const beat = [
    [-0.89, 0.144], [-0.735, 0.144], [-0.627, 0.25], [-0.524, 0.144], [-0.391, 0.144],
    [-0.294, -0.04], [-0.141, 0.526], [0.019, -0.302], [0.16, 0.144], [0.289, 0.144],
    [0.381, 0.235], [0.495, 0.144], [0.882, 0.144],
  ]
  const trace: Point[] = []
  for (let i = 1; i < beat.length; i++) {
    const [x0, y0] = beat[i - 1], [x, y] = beat[i]
    const divisions = Math.ceil(8 * Math.hypot(x - x0, y - y0))
    for (let n = 0; n < divisions; n++) trace.push(onHeart(x0 + (x - x0) * n / divisions, y0 + (y - y0) * n / divisions))
  }
  trace.push(onHeart(beat.at(-1)![0], beat.at(-1)![1]))
  pipe(hull, white, 0.034, trace, 172, 10)
  for (const [x, y] of beat.slice(1, -1)) bead(hull, white, 0.035, onHeart(x, y), 14)
  const pulsePath = new THREE.CatmullRomCurve3(trace.map(p => vector(...p)))
  const light = bead(heart, brass, 0.06, trace[0], 24)
  for (const socket of [trace[0], trace[trace.length - 1]]) bead(hull, white, 0.048, socket)
  batch(hull)

  const scope = mount(group)
  const bifurcation: Point = [1.035, 0.346, 0.635]
  pipe(scope, cord, 0.083, [
    bifurcation, [1.214, -0.051, 0.315], [1.278, -0.576, 0.093],
    [1.012, -1.12, 0.271], [0.462, -1.381, 0.359], [-0.044, -1.432, 0.316],
    [-0.587, -1.176, 0.375], [-0.913, -0.774, 0.508],
  ], 80, 14)
  bead(scope, cord, 0.128, bifurcation, 24)
  const rails: Point[][] = [
    [bifurcation, [0.694, 0.569, 0.698], [0.482, 0.823, 0.623], [0.415, 1.129, 0.531],
      [0.493, 1.365, 0.43], [0.607, 1.446, 0.421], [0.759, 1.397, 0.396]],
    [bifurcation, [1.27, 0.529, 0.505], [1.409, 0.765, 0.336], [1.406, 1.062, 0.213],
      [1.295, 1.264, 0.135], [1.157, 1.328, 0.125], [1.029, 1.276, 0.13]],
  ]
  for (const ear of rails) {
    pipe(scope, steel, 0.047, ear, 42, 12)
    pipe(scope, teal, 0.074, ear.slice(0, 3), 24, 12)
    const sleeve = vector(...ear[2])
    const direction = vector(...ear[3]).sub(vector(...ear[1])).normalize()
    bar(scope, brass, sleeve.clone().addScaledVector(direction, -0.054), sleeve.clone().addScaledVector(direction, 0.017), 0.077, 18)
    const a = vector(...ear[5]), b = vector(...ear[6])
    const socket = vector().lerpVectors(a, b, 0.366)
    bar(scope, cord, socket, b, 0.079, 18)
    bead(scope, cord, 0.081, ear[6], 18)
    bead(scope, cord, 0.078, socket.toArray(), 18)
  }
  batch(scope)

  // Machined chestpiece, knurled rim, raised cross, retaining ring.
  const drum = mount(group, -0.951, -0.716, 0.567)
  drum.rotation.set(0.113, 0.347, -0.152)
  const back = turned(drum, steel, [
    [0.001, -0.18], [0.106, -0.17], [0.196, -0.105], [0.359, -0.067],
    [0.407, -0.014], [0.407, 0.05], [0.384, 0.078], [0.325, 0.078], [0, 0.078],
  ])
  back.rotation.x = PI / 2
  ring(drum, cord, 0.363, 0.043, [0, 0, 0.065])
  ring(drum, brass, 0.307, 0.012, [0, 0, 0.085])
  const disk = prop(drum, new THREE.CylinderGeometry(0.305, 0.31, 0.041, 64), teal)
  disk.rotation.x = PI / 2
  disk.position.z = 0.068
  for (let i = 0; i < 44; i++) {
    const a = TAU * i / 44
    const tick = i % 4 ? 0.236 : 0.218
    bar(drum, steel, vector(tick * sin(a), tick * cos(a), 0.091), vector(0.27 * sin(a), 0.27 * cos(a), 0.091), 0.005, 6)
  }
  for (const a of [0, PI / 2]) {
    const badge = prop(drum, new THREE.BoxGeometry(0.099, 0.306, 0.024), white, [0, 0, 0.096])
    badge.rotation.z = a
  }
  batch(drum)

  // Each concave disk is one revolved mesh; all are decorative.
  const discs = ([
    [-1.322, 1.002, 0.19, 0.258], [-0.551, 1.466, -0.13, 0.16],
    [1.552, -0.12, 0.343, 0.176], [0.604, -0.704, 0.223, 0.142],
  ] as const).map(([x, y, z, s], k) => {
    const obj = turned(group, red, [
      [0, -0.126], [0.235, -0.151], [0.478, -0.287], [0.715, -0.359],
      [0.865, -0.33], [0.963, -0.184], [1, 0], [0.963, 0.184], [0.865, 0.33], [0.715, 0.359],
      [0.478, 0.287], [0.235, 0.151], [0, 0.126],
    ], 32)
    obj.position.set(x, y, z)
    obj.scale.setScalar(s)
    obj.rotation.set(0.83, 0, 0.32 - 0.48 * k, 'ZXY')
    return { obj, y }
  })
  return { group, update(time, progress) {
    const phase = THREE.MathUtils.euclideanModulo(time * 0.541 + progress * 0.41, 1)
    const amplitude = Math.exp(-((phase - 0.42) ** 2) * 295) + 0.45 * Math.exp(-((phase - 0.55) ** 2) * 393)
    heart.scale.setScalar(1 + 0.037 * amplitude)
    pulsePath.getPointAt(phase, light.position)
    light.scale.setScalar(Math.min(1, phase * 12, 12 * (1 - phase)))
    drum.rotation.z = -0.152 + 0.052 * sin(time * 0.87) + 0.195 * progress
    discs.forEach(({ obj, y }, i) => {
      obj.rotation.x = 0.885 + 0.416 * sin(time * 0.669 + 0.878 * i + progress * 2)
      obj.position.y = y + 0.053 * sin(time * 1.235 + 1.804 * i + progress)
    })
  } }
}


type GeoPoint = [number, number]
// Hand-drawn, simplified coastlines. This is a sculpted school globe, not a
// political map; longitude/latitude pairs are projected directly onto its shell.
const coasts: GeoPoint[][] = [
  // Africa
  [[-17,15],[-16,22],[-13,26],[-10,29],[-9,32],[-6,35],[-2,36],[9,37],[11,34],[10,32],[15,32],[20,30],[22,33],[26,32],[31,31],[34,30],[34,26],[37,22],[40,16],[43,12],[46,11],[51,12],[49,8],[47,5],[43,1],[41,-2],[39,-6],[40,-11],[40,-15],[35,-19],[35,-23],[32,-26],[31,-29],[27,-33],[20,-35],[18,-34],[15,-29],[12,-18],[13,-13],[9,-4],[9,2],[8,4],[5,4],[2,6],[-5,5],[-8,4],[-14,9]],
  [[43,-17],[46,-15],[49,-12],[50,-16],[48,-22],[46,-26],[44,-25],[43,-21]],
  // Eurasia
  [[-9,36],[-9,43],[-2,44],[-2,47],[-5,48],[-2,49],[1,51],[4,52],[7,54],[9,54],[9,57],[11,57],[11,54],[16,54],[19,55],[21,56],[23,59],[29,60],[21,61],[23,65],[20,64],[18,61],[18,59],[15,56],[13,55],[11,59],[8,58],[5,59],[5,62],[11,65],[15,68],[26,71],[31,70],[34,69],[40,68],[41,66],[37,65],[44,65],[49,67],[55,68],[65,69],[68,67],[69,73],[73,73],[73,69],[81,72],[87,75],[101,77],[107,76],[113,73],[126,73],[130,71],[136,72],[141,71],[151,72],[161,68],[174,70],[179,67],[177,65],[171,65],[171,61],[163,59],[162,55],[157,51],[155,55],[156,60],[151,59],[147,60],[141,58],[137,55],[140,52],[139,49],[135,45],[130,42],[130,38],[127,35],[125,39],[123,40],[121,39],[120,36],[122,36],[119,34],[121,32],[120,29],[117,24],[111,22],[109,21],[106,22],[106,19],[109,16],[109,11],[104,9],[105,12],[101,13],[100,7],[104,2],[102,2],[99,6],[97,15],[94,16],[92,21],[89,22],[83,18],[80,15],[78,8],[76,9],[72,19],[69,22],[67,25],[62,25],[57,26],[56,28],[53,27],[51,26],[48,29],[51,22],[55,25],[59,22],[57,18],[47,13],[43,12],[39,21],[35,28],[35,32],[36,36],[30,36],[27,37],[27,40],[30,42],[37,41],[41,42],[39,45],[33,45],[30,47],[28,44],[28,41],[24,40],[23,37],[21,37],[20,40],[15,44],[13,45],[14,42],[17,41],[16,39],[12,42],[10,44],[7,44],[3,43],[-1,38],[-5,36]],
  [[-6,50],[-3,51],[-5,52],[-3,54],[-5,56],[-5,58],[-2,58],[-2,56],[0,54],[2,52],[1,51]],
  [[-10,52],[-10,54],[-8,55],[-6,55],[-6,53],[-8,52]],
  [[-24,65],[-21,66],[-14,66],[-14,64],[-20,63]],
  [[8,41],[9,43],[10,41],[9,39],[8,39]],
  [[13,38],[16,38],[15,36]],
  [[80,10],[82,7],[81,6],[80,6]],
  [[130,31],[131,34],[135,35],[139,39],[141,43],[144,44],[145,42],[142,40],[141,36],[137,34],[134,33],[132,31]],
  [[120,22],[121,25],[122,23],[121,21]],
  [[95,5],[98,5],[106,-4],[106,-6],[101,-4]],
  [[106,-6],[114,-7],[114,-9],[107,-8]],
  [[109,2],[114,5],[117,7],[119,3],[117,-4],[111,-3]],
  [[121,6],[120,12],[120,17],[122,19],[125,13],[124,9]],
  [[130,-2],[135,-2],[139,-3],[143,-3],[152,-6],[150,-10],[144,-8],[138,-8],[136,-4]],
  [[113,-22],[118,-19],[123,-16],[126,-14],[129,-15],[133,-12],[136,-12],[137,-16],[141,-18],[143,-11],[145,-15],[149,-20],[153,-25],[153,-29],[149,-36],[146,-39],[139,-36],[136,-35],[133,-32],[128,-32],[124,-34],[116,-35],[115,-29]],
  [[166,-46],[173,-41],[174,-42],[170,-46]],
  [[174,-41],[175,-39],[174,-36],[178,-38],[177,-40]],
  // Americas and Greenland
  [[-166,65],[-169,68],[-155,71],[-146,70],[-139,69],[-128,71],[-113,70],[-109,67],[-95,70],[-88,67],[-95,63],[-90,58],[-84,55],[-79,52],[-79,62],[-70,60],[-62,56],[-55,51],[-59,48],[-65,49],[-63,45],[-68,44],[-72,41],[-76,38],[-76,35],[-80,32],[-80,26],[-82,25],[-84,29],[-91,29],[-95,27],[-98,22],[-96,19],[-91,19],[-90,22],[-87,21],[-87,16],[-83,15],[-82,10],[-78,9],[-78,7],[-84,9],[-87,13],[-93,15],[-103,18],[-109,23],[-114,30],[-110,23],[-113,24],[-117,31],[-124,39],[-124,47],[-128,52],[-136,57],[-141,60],[-148,59],[-154,58],[-164,55],[-159,59],[-165,61]],
  [[-73,78],[-66,81],[-48,84],[-29,83],[-16,80],[-22,74],[-22,70],[-33,66],[-42,59],[-50,63],[-53,69],[-57,75]],
  [[-79,8],[-75,11],[-70,12],[-63,10],[-60,7],[-53,5],[-49,0],[-45,-2],[-39,-3],[-34,-7],[-39,-17],[-41,-22],[-47,-24],[-51,-30],[-55,-35],[-59,-38],[-62,-39],[-65,-47],[-68,-52],[-66,-55],[-74,-54],[-75,-47],[-72,-38],[-71,-31],[-70,-19],[-76,-14],[-81,-5],[-80,0],[-77,4]],
  [[-84,22],[-78,22],[-74,20],[-79,20]],
  [[-86,72],[-78,73],[-66,69],[-61,65],[-68,64],[-74,66],[-79,68],[-83,68]],
]

function relief(sea: number) {
  const scale = PI / 180
  const mesh = new THREE.BufferGeometry()
  const vertices: number[] = [], colours: number[] = [], normals: number[] = []
  const alpine = new THREE.Color(0xffedc4), sand = new THREE.Color(0xf39841)
  const grass = new THREE.Color(0x46c455), rain = new THREE.Color(0x00715f)
  const mix = new THREE.Color(), normal = vector()
  const corner = ([x, y]: GeoPoint, wall = false, base = false) => {
    const lat = y * scale, lon = x * scale
    normal.set(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat))
    const fold = sin(0.52 * x + 0.9 * y) * cos(0.756 * y - 0.33 * x)
    const band = abs(y + 4 * sin(x * 0.15) + 2.5 * fold)
    if (band < 16) mix.copy(rain).lerp(grass, band / 16)
    else if (band < 34) mix.copy(grass).lerp(sand, sin((band - 16) * PI / 18))
    else if (band < 50) mix.copy(grass).lerp(rain, (band - 34) / 16)
    else mix.copy(rain).lerp(alpine, Math.min(1, (band - 50) / 21))
    const peaks = Math.exp(-(((x - 86) / 20) ** 2 + ((y - 31 + (x - 85) / 6) / 5) ** 2))
      + Math.exp(-(((x + 71) / 4) ** 2 + ((y + 22) / 28) ** 2))
    mix.lerp(alpine, Math.min(peaks, 1)).multiplyScalar(wall ? 0.34 : 0.77 + 0.139 * fold)
    const r = sea + (base ? -0.004 : 0.033 + 0.011 * fold + 0.055 * peaks)
    vertices.push(normal.x * r, normal.y * r, normal.z * r)
    normals.push(normal.x, normal.y, normal.z)
    colours.push(mix.r, mix.g, mix.b)
  }
  const span = (a: GeoPoint, b: GeoPoint) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
  const centre = (a: GeoPoint, b: GeoPoint): GeoPoint => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  // Split by angular span (also along shared coasts) so long flat triangles
  // never sink into the sea. One buffer serves the complete raised map.
  function triangle(a: GeoPoint, b: GeoPoint, c: GeoPoint) {
    const ab = span(a, b), bc = span(b, c), ca = span(c, a)
    if (Math.max(ab, bc, ca) <= 25) {
      corner(a); corner(b); corner(c)
    } else if (ab >= bc && ab >= ca) {
      const m = centre(a, b)
      triangle(a, m, c); triangle(m, b, c)
    } else if (bc >= ca) {
      const m = centre(b, c)
      triangle(b, m, a); triangle(m, c, a)
    } else {
      const m = centre(c, a)
      triangle(c, m, b); triangle(m, a, b)
    }
  }
  function coast(a: GeoPoint, b: GeoPoint) {
    if (span(a, b) > 25) {
      const m = centre(a, b)
      coast(a, m); coast(m, b)
      return
    }
    corner(a, true); corner(b, true); corner(b, true, true)
    corner(a, true); corner(b, true, true); corner(a, true, true)
  }
  for (const shape of coasts) {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape.map(p => new THREE.Vector2(...p)), [])) {
      triangle(shape[a], shape[b], shape[c])
    }
    for (let i = 0; i < shape.length; i++) coast(shape[i], shape[(i + 1) % shape.length])
  }
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
  return mesh
}

/** A survey globe in a graduated brass gimbal, with a working compass needle. */
function geography(): World {
  const group = new THREE.Group()
  const tilt = mount(group, -0.071, 0.052)
  tilt.rotation.set(0.291, 0, -0.317, 'ZXY')
  const ball = mount(tilt), frame = mount(tilt)
  const ocean = paint(0x075488, 0.245, 0.24), ink = paint(0x052a42, 0.24, 0.37)
  const gold = paint(0xffac37, 0.265, 0.74), champagne = paint(0xf6daa1, 0.228, 0.7)
  const ice = paint(0xfff9df, 0.28), coral = paint(0xf83e22, 0.2, 0.27)
  const grid = paint(0x45b2be, 0.34, 0.34), land = paint(0xffffff, 0.54)
  land.vertexColors = true
  land.side = THREE.DoubleSide
  const radius = 1.279
  bead(ball, ocean, radius, [0, 0, 0], 72)
  prop(ball, relief(radius), land)
  const meridians = mount(ball)
  for (let j = -4; j <= 4; j++) {
    const a = j * PI / 10
    const latitude = ring(meridians, grid, radius * cos(a), j ? 0.0046 : 0.008, [0, radius * sin(a), 0], 80, 5)
    latitude.rotation.x = PI / 2
  }
  for (let j = 0; j < 10; j++) {
    ring(meridians, grid, radius, 0.0045, [0, 0, 0], 80, 5).rotation.y = j * PI / 10
  }
  batch(meridians)

  // Little cut-stone mountain ranges deliberately exaggerate the relief.
  const ranges = mount(ball)
  const stone = paint(0x568b76, 0.59)
  const peak = (lon: number, lat: number, height: number) => {
    const a = lon * PI / 180, b = lat * PI / 180
    const n = vector(sin(a) * cos(b), sin(b), cos(a) * cos(b))
    const rock = prop(ranges, new THREE.ConeGeometry(height * 0.48, height, 5), stone)
    rock.position.copy(n).multiplyScalar(radius + height / 2)
    rock.quaternion.setFromUnitVectors(yAxis, n)
    const cap = prop(ranges, new THREE.ConeGeometry(height * 0.20, height * 0.4, 5), ice)
    cap.position.copy(n).multiplyScalar(radius + height * 0.816)
    cap.quaternion.copy(rock.quaternion)
  }
  for (const [lon, lat, count, stepX, stepY, size] of [
    [6, 45, 4, 2.45, 0.366, 0.092], [76, 33, 6, 3.32, -0.91, 0.147],
    [-70, -34, 8, 0.12, 3.48, 0.127], [-5, 31, 4, 2.82, 0.566, 0.102],
    [40, 43, 3, 2.51, -0.41, 0.09], [37, -3, 2, 0.122, 3.11, 0.115],
  ]) {
    for (let i = 0; i < count; i++) {
      peak(lon + stepX * i, lat + stepY * i + 0.56 * sin(i * 4.1), size * (1 + sin(i * 2.4) * 0.22))
    }
  }
  batch(ranges)
  frame.rotation.y = -0.322
  ring(frame, gold, 1.492, 0.046, [0, 0, 0], 100)
  ring(frame, champagne, 1.541, 0.013, [0, 0, 0], 100)
  for (let i = 0; i < 128; i++) {
    const a = TAU * i / 128, r = i % 4 === 0 ? 1.392 : 1.436
    bar(frame, i % 4 === 0 ? gold : champagne,
      vector(r * sin(a), r * cos(a), 0.021), vector(1.48 * sin(a), 1.48 * cos(a), 0.021),
      i % 4 === 0 ? 0.014 : 0.008, 6)
  }
  for (const pole of [-1, 1]) {
    const axis = mount(frame)
    if (pole < 0) axis.rotation.z = PI
    turned(axis, gold, [[0.04, 1.22], [0.072, 1.336], [0.088, 1.483], [0.112, 1.527], [0.106, 1.604], [0, 1.629]], 28)
    turned(axis, ink, [[0.058, 1.342], [0.107, 1.36], [0.11, 1.405], [0.089, 1.454], [0.058, 1.463]], 28)
    bead(axis, pole < 0 ? ink : coral, 0.084, [0, 1.628, 0], 20)
  }
  batch(frame)

  // A second, oblique navigation arc with an enamel cursor. No map overlay
  // texture; the route rises physically above the globe.
  const trail = mount(tilt)
  trail.rotation.set(-0.49, -0.24, 0.697)
  const track = (v: number): Point => {
    const a = -1.78 + 3.38 * v, r = 1.412 + 0.254 * sin(PI * v)
    return [sin(a) * r, 0, cos(a) * r]
  }
  pipe(trail, champagne, 0.012, Array.from({ length: 60 }, (_, j) => track(j / 59)), 88)
  const cursor = mount(trail)
  bead(cursor, coral, 0.096, [0, 0, 0], 22)
  ring(cursor, ice, 0.092, 0.019, [0, 0, 0]).rotation.x = PI / 2

  const compass = mount(group, 0.928, -0.916, 0.973)
  compass.rotation.set(0.215, -0.287, -0.264)
  const dial = mount(compass)
  const bezel = turned(dial, gold, [
    [0, -0.121], [0.397, -0.121], [0.456, -0.082], [0.462, -0.064],
    [0.462, 0.033], [0.432, 0.071], [0.36, 0.071], [0.36, 0.011], [0, 0.011],
  ])
  bezel.rotation.x = PI / 2
  prop(dial, new THREE.CircleGeometry(0.382, 64), ice, [0, 0, 0.032])
  ring(dial, ink, 0.382, 0.015, [0, 0, 0.061])
  ring(dial, champagne, 0.428, 0.013, [0, 0, 0.067])
  for (let i = 0; i < 48; i++) {
    const a = TAU * i / 48, r = i % 12 === 0 ? 0.236 : i % 3 === 0 ? 0.295 : 0.322
    bar(dial, ink, vector(r * sin(a), r * cos(a), 0.034), vector(0.353 * sin(a), 0.353 * cos(a), 0.034), i % 12 ? 0.006 : 0.011, 6)
  }
  batch(dial)
  const needle = mount(compass, 0, 0, 0.077)
  for (const sign of [-1, 1]) {
    const pointer = prop(needle, new THREE.ConeGeometry(0.088, 0.32, 4), sign > 0 ? coral : ink, [0, sign * 0.16, 0])
    pointer.scale.z = 0.393
    pointer.rotation.z = sign > 0 ? 0 : PI
  }
  bead(needle, gold, 0.052, [0, 0, 0.031], 18)
  return { group, update(time, progress) {
    ball.rotation.y = -0.48 - 1.123 * progress - 0.228 * sin(time * 0.312)
    const v = 0.524 + 0.305 * sin(time * 0.449 + 0.62 + 2.533 * progress)
    cursor.position.set(...track(v))
    needle.rotation.z = -0.38 + 0.289 * sin(time * 1.314) + 0.805 * progress
  } }
}


/** A floating cross-section: water, sediment, roots, foliage, pollinator. */
function ecology(): World {
  const group = new THREE.Group()
  const island = mount(group, -0.03, -0.49, 0)
  island.rotation.set(0.218, -0.061, 0.03)
  const ground = mount(island)
  const stem = paint(0x0d6844, 0.424), moss = paint(0x38a74e, 0.515), lime = paint(0xc3eb59, 0.447)
  const earth = paint(0x723f29, 0.629), ochre = paint(0xe3863e, 0.468), sand = paint(0xffcc75, 0.42)
  const gold = paint(0xffb324, 0.247, 0.43), wing = glass(0x38aac1, 0.5)
  const vein = paint(0x88bc34, 0.378)
  const meadow = paint(0xffffff, 0.785, 0.04)
  meadow.vertexColors = true
  const cushions = Array.from({ length: 23 }, (_, i) => {
    const a = i * TAU / 23
    const radius = 0.728 + 0.161 * cos(i * 7.872)
    return { x: radius * sin(a), z: radius * cos(a), size: 0.152 + 0.052 * sin(i * 4.12) }
  })
  const flowers = [[-0.767, 0.414, 0.089], [0.829, 0.285, 0.087], [0.637, 0.606, 0.065], [-0.559, 0.648, 0.062]]
  const water = paint(0x028aa7, 0.21, 0.224), pearl = paint(0xfff9df, 0.291)
  const dark = paint(0x103036, 0.23, 0.25)
  type Stratum = [radius: number, height: number, wave: number]
  const contour = ([r, h, wave]: Stratum, a: number): Point => {
    const radius = r * (1 + 0.037 * sin(3 * a) + 0.024 * sin(5 * a + 1.66))
    const y = h + wave * (0.057 * sin(4 * a + 0.68) + 0.027 * cos(6 * a))
    return [sin(a) * radius, y, cos(a) * radius]
  }
  function layer(material: Paint, rows: Stratum[]) {
    const geo = surface(68, rows.length - 1, (u, v) => contour(rows[Math.round(v * (rows.length - 1))], u * TAU))
    if (material === meadow) {
      // Bake soft contact shadows beneath the stem, moss and flowers. The
      // stage can stay shadow-map free, including on low-power phones.
      const color = new THREE.Color(0x329339), shade = new THREE.Color()
      const vertex = geo.getAttribute('position'), shades: number[] = []
      for (let i = 0; i < vertex.count; i++) {
        const x = vertex.getX(i), z = vertex.getZ(i)
        const pocket = (cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r))
        let cover = 0.796 * pocket(-0.129, 0, 0.23) + 0.214 * pocket(0, -0.07, 0.58)
        for (const bud of cushions) cover += 0.688 * pocket(bud.x, bud.z, bud.size * 0.95)
        for (const [px, pz, radius] of flowers) cover += 0.648 * pocket(px, pz, radius * 1.4)
        const grain = 0.111 * sin(x * 16 + z * 7.02) * cos(z * 24)
        shade.copy(color).multiplyScalar(Math.max(0.103, 1 + grain - cover))
        shades.push(shade.r, shade.g, shade.b)
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
    }
    prop(ground, geo, material)
  }
  layer(water, [[0, -0.939, 0], [0.26, -0.923, 0.14], [0.5, -0.862, 0.21],
    [0.701, -0.774, 0.47], [0.824, -0.663, 0.55], [0.881, -0.602, 0.63]])
  layer(ochre, [[0.881, -0.602, 0.63], [0.931, -0.574, 0.67], [1.021, -0.462, 0.83]])
  layer(sand, [[1.021, -0.462, 0.83], [1.057, -0.408, 0.78], [1.068, -0.373, 0.7]])
  layer(earth, [[1.068, -0.373, 0.7], [1.121, -0.283, 0.63], [1.166, -0.112, 0.498]])
  const topsoil = Array.from({ length: 17 }, (_, i): Stratum => {
    const r = 1 - i / 16
    return [1.154 * r, 0.104 - 0.085 * r * r, 0.43 * r * r]
  })
  layer(meadow, [[1.166, -0.112, 0.498], [1.207, -0.097, 0.478], [1.229, -0.057, 0.472],
    [1.216, -0.022, 0.47], ...topsoil])
  for (let i = 0; i < 13; i++) {
    const a = i * TAU / 13
    const t = 0.36 + 0.25 * sin(i * 7.926)
    const p0 = contour([1.173, -0.122, 0.49], a)
    const p1 = contour([1.144, -0.201, 0.58], a + 0.039)
    const p2 = contour([1.114, -0.299, 0.646], a - 0.013)
    const p3 = contour([1.08, -0.36, 0.69], a - t * 0.12)
    pipe(ground, sand, 0.009, [p0, p1, p2, p3], 12, 6)
    pipe(ground, sand, 0.0058, [p1, contour([1.127, -0.255, 0.62], a + 0.091),
      contour([1.115, -0.287, 0.64], a + 0.133)], 8, 5)
    bead(ground, ochre, 0.019 + 0.014 * t, contour([1.125, -0.271, 0.615], a + 0.298), 10)
  }
  cushions.forEach(({ x, z, size }, i) => {
    const bud = bead(ground, [moss, stem, lime][i % 3], size, [x, 0.063, z], 14)
    bud.scale.y = 0.53 + 0.28 * cos(i * 1.77)
  })
  for (const [x, z, s] of flowers) {
    pipe(ground, stem, 0.015, [[x, 0.042, z], [x, 2.4 * s, z], [x + 0.011, 3.13 * s, z + 0.023]], 10, 5)
    bead(ground, gold, s * 0.664, [x, 3.15 * s, z + 0.025], 12)
    for (let i = 0; i < 5; i++) {
      const a = TAU * i / 5
      const petal = bead(ground, pearl, s * 0.553, [x + 0.83 * s * sin(a), s * (3.15 + 0.65 * cos(a)), z - 0.003], 10)
      petal.scale.z = 0.61
    }
  }
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, r = 0.131 + 0.159 * (i % 4) / 3
    const blade = prop(ground, new THREE.ConeGeometry(0.034, 0.12 + 0.062 * sin(a), 5),
      i % 4 ? stem : lime, [r * sin(a) - 0.118, 0.131, r * cos(a)])
    blade.quaternion.setFromUnitVectors(yAxis, vector(sin(a), 1.03, cos(a)).normalize())
  }
  batch(ground)
  const shoot = mount(island)
  pipe(shoot, stem, 0.065, [[-0.15, 0.063, 0], [0.019, 0.42, 0.018], [0.048, 0.746, 0.014],
    [-0.016, 1.007, -0.017], [0.083, 1.387, -0.009]], 52, 14)
  const foliage = paint(0xffffff, 0.329, 0.178)
  foliage.side = THREE.DoubleSide
  foliage.vertexColors = true
  const leaves = [
    { from: [0.024, 1.176, -0.012], to: [0.457, 2.232, -0.103], width: 0.327, bend: -0.117, twist: -0.13, color: 0x008651 },
    { from: [0.01, 0.919, 0.004], to: [-1.22, 1.792, -0.216], width: 0.466, bend: 0.107, twist: 0.144, color: 0x3caa34 },
    { from: [0.049, 0.724, 0.018], to: [1.445, 1.265, -0.077], width: 0.438, bend: -0.105, twist: -0.124, color: 0x007548 },
    { from: [0.018, 0.456, 0.029], to: [-1.218, 0.526, 0.381], width: 0.251, bend: 0.208, twist: 0.058, color: 0x007758 },
    { from: [0.008, 0.431, 0.017], to: [0.59, 0.623, 0.721], width: 0.173, bend: -0.156, twist: 0.046, color: 0x6dad12 },
  ].map(({ from, to, width, bend, twist, color }, j) => {
    const leaf = mount(shoot, from[0], from[1], from[2])
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]
    const len = Math.hypot(dx, dy)
    const panel = (u: number, v: number): Point => {
      const t = 2 * u - 1, wave = sin(v * PI)
      const w = width * pow(wave, 0.792) * (1.162 - 0.32 * v)
      const spread = t * w + wave * bend
      return [
        dx * v + dy * spread / len,
        dy * v - dx * spread / len,
        dz * v + wave * (0.212 - 0.098 * abs(t) - 0.074 * t * t + twist * t + 0.161 * t * (v - 0.5)),
      ]
    }
    const blade = surface(14, 26, panel, false, false)
    const colours: number[] = []
    const dark = new THREE.Color(color), pale = new THREE.Color(j % 2 ? 0xb9db2b : 0x51be4e)
    for (let k = 0; k <= 26; k++) {
      for (let i = 0; i <= 14; i++) {
        const c = dark.clone().lerp(pale, 0.369 * (k / 26) ** 2 + 0.066 * abs(i / 7 - 1))
        const striae = 0.062 * cos((k / 26 - abs(i / 7 - 1) * 0.192) * TAU * 8.82)
        c.multiplyScalar((i < 7 ? 0.721 : 1) * (0.382 + 0.579 * k / 26 + striae))
        colours.push(c.r, c.g, c.b)
      }
    }
    blade.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
    prop(leaf, blade, foliage)
    pipe(leaf, lime, width * 0.034, Array.from({ length: 14 }, (_, k) => panel(0.5, k / 13 * 0.979)), 26, 7)
    for (let i = 0; i < 6; i++) {
      const v = 0.115 + 0.113 * i
      for (const sign of [-1, 1]) {
        const a = sign * 0.391
        const knots = [panel(0.5, v), panel(0.5 + a * 0.44, v + 0.078), panel(0.5 + a, v + 0.18)]
        pipe(leaf, vein, width * 0.018, knots, 9, 6)
      }
    }
    for (let i = 0; i < (j < 3 ? 2 : 1); i++) {
      const r = (i ? 0.085 : 0.179) * width
      const position = panel(i ? 0.275 : 0.703, i ? 0.533 : 0.369)
      position[2] += r * 0.39
      bead(leaf, wing, r, position, 18)
    }
    batch(leaf)
    return leaf
  })
  // A wind-up pollinator: black glass eyes, striped abdomen and clear wings.
  const bee = mount(group, 1.006, 1.162, 0.18)
  const insect = mount(bee)
  const abdomen = bead(insect, gold, 0.175, [0.031, 0, 0], 24)
  abdomen.scale.x = 1.373
  for (const x of [0.013, 0.155]) {
    const band = Math.sqrt(1 - ((x - 0.031) / 0.24) ** 2) * 0.162
    ring(insect, dark, band, 0.032, [x, 0, 0], 24, 8).rotation.y = PI / 2
  }
  bead(insect, dark, 0.141, [-0.168, 0.045, 0], 20)
  bead(insect, pearl, 0.034, [-0.204, 0.085, 0.126], 12)
  for (const sign of [-1, 1]) {
    const tip: Point = [-0.322, 0.247, 0.098 * sign]
    pipe(insect, dark, 0.009, [[-0.216, 0.136, 0], [-0.261, 0.225, 0.06 * sign], tip], 12, 6)
    bead(insect, gold, 0.026, tip, 12)
  }
  batch(insect)
  const wings = [-1, 1].map((sign) => {
    const joint = mount(bee, -0.018, 0.081, sign * 0.053)
    const oval = bead(joint, wing, 1, [0.078, 0.139, 0], 20)
    oval.scale.set(0.097, 0.183, 0.051)
    oval.rotation.z = -0.474
    return joint
  })
  return { group, update(time, progress) {
    shoot.rotation.z = 0.031 * sin(time * 0.693) - 0.082 * progress
    leaves.forEach((leaf, i) => {
      leaf.rotation.x = 0.08 * sin(time * 1.14 + i * 0.917) + progress * 0.12
      leaf.rotation.y = 0.049 * sin(time * 0.812 + i) - progress * 0.183
    })
    bee.position.set(1.034 + 0.167 * cos(time * 0.685) - progress * 0.059,
      1.131 + 0.057 * sin(time * 1.56) + 0.046 * progress, 0.259 + 0.094 * sin(time * 0.842) + 0.109 * progress)
    bee.rotation.z = 0.128 + 0.135 * sin(time * 1.21) + 0.147 * progress
    wings[0].rotation.x = -0.619 - 0.403 * cos(time * 13.78)
    wings[1].rotation.x = -wings[0].rotation.x
  } }
}

export function createWorld(subject: string): World {
  switch (subject) {
    case 'chemistry': return chemistry()
    case 'biology': return biology()
    case 'medicine': return medicine()
    case 'geography': return geography()
    case 'ecology': return ecology()
    default: throw new Error('Для этого предмета нет естественно-научной сцены')
  }
}

