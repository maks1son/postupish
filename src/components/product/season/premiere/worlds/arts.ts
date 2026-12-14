import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** These are scroll scores: a scene is determined by the current position, never
 * by an accumulated simulation. Time adds only secondary movement. */
type V = [number, number, number]
type XY = [number, number]
type Node = THREE.Object3D
type Beat = (time: number, progress: number) => void
const worlds: Record<string, (stage: THREE.Group) => Beat> = {}
const { PI, sin, cos, abs, pow, max, min, sqrt } = Math
const turn = PI * 2
const ramp = (a: number, b: number, p: number) => THREE.MathUtils.smoothstep(p, a, b)
const mix = THREE.MathUtils.lerp
const v = (p: V) => new THREE.Vector3(...p)
function rng(seed: number) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

export function createWorld(subject: string) {
  const group = new THREE.Group()
  const update = worlds[subject](group)
  update(0, 0)
  return {
    group, update,
    dispose() {
      const maps = new Set<THREE.Texture>()
      group.traverse(part => {
        if (part instanceof THREE.InstancedMesh) part.dispose()
        if (part instanceof THREE.Mesh) {
          for (const prop of Object.values(part.material)) if (prop instanceof THREE.Texture) maps.add(prop)
        }
      })
      maps.forEach(map => map.dispose())
    },
  }
}

function at<T extends Node>(host: Node, piece: T, pos: V) {
  host.add(piece)
  piece.position.set(...pos)
  return piece
}
const node = (host: Node, pos: V = [0, 0, 0]) => at(host, new THREE.Group(), pos)
const coat = (color: number, metalness = .05, roughness = .38) => new THREE.MeshStandardMaterial({ color, metalness, roughness })
const unlit = (color: number) => new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide })
function form<T extends THREE.Material>(host: Node, geom: THREE.BufferGeometry, mat: T, pos: V = [0, 0, 0]) {
  return at(host, new THREE.Mesh(geom, mat), pos)
}
function box(host: Node, mat: THREE.Material, size: V, pos: V, radius = 0) {
  return form(host, radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size), mat, pos)
}
function orb(host: Node, mat: THREE.Material, radius: number, pos: V, n = 18) {
  return form(host, new THREE.SphereGeometry(radius, n, Math.ceil(n * .72)), mat, pos)
}
function line(host: Node, mat: THREE.Material, path: V[], radius: number, segments = 22) {
  const curve = path.length === 2 ? new THREE.LineCurve3(v(path[0]), v(path[1])) : new THREE.CatmullRomCurve3(path.map(v))
  return form(host, new THREE.TubeGeometry(curve, path.length === 2 ? 1 : segments, radius, 6), mat)
}
function profile(host: Node, mat: THREE.Material, points: XY[], n = 36) {
  return form(host, new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), n), mat)
}
function paper(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function printed(map: THREE.Texture) {
  return new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide, alphaTest: .38 })
}
function pane(host: Node, mat: THREE.Material, w: number, h: number, pos: V) {
  return form(host, new THREE.PlaneGeometry(w, h), mat, pos)
}

// Combine rigid parts by finish. Animating a whole book of folds, a street of
// windows or a run of lamps should not require one draw call per fastener.
function batch(host: Node) {
  const bins = new Map<THREE.Material, THREE.Mesh[]>()
  for (const mesh of host.children) {
    if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh) continue
    const list = bins.get(mesh.material) ?? []
    list.push(mesh)
    bins.set(mesh.material, list)
  }
  for (const [mat, pieces] of bins) {
    if (pieces.length < 2) continue
    const geometries = pieces.map(piece => {
      piece.updateMatrix()
      const geom: THREE.BufferGeometry = piece.geometry
      if (!geom.index) geom.setIndex(Array.from({ length: geom.attributes.position.count }, (_, i) => i))
      return geom.applyMatrix4(piece.matrix)
    })
    const joined = mergeGeometries(geometries)
    if (!joined) continue
    for (const piece of pieces) { host.remove(piece); piece.geometry.dispose() }
    form(host, joined, mat)
  }
}
function halo(host: Node, color: number, w: number, h: number, pos: V, opacity: number) {
  const map = paper(96, 96, c => {
    const grad = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(.38, '#ffffff70')
    grad.addColorStop(1, '#ffffff00')
    c.fillStyle = grad
    c.fillRect(0, 0, 96, 96)
  })
  const mat = new THREE.MeshBasicMaterial({
    map, color, transparent: true, depthWrite: false, toneMapped: false, opacity, blending: THREE.AdditiveBlending,
  })
  return form(host, new THREE.PlaneGeometry(w, h), mat, pos)
}

/** A wet stroke turns the blank linen into a dawn. Five sheets of gouache
 * slide out of the flat painting into the air, in order of distance. */
worlds.art = stage => {
  const g = node(stage)
  const rand = rng(461)
  const brush = node(g)
  const dark = coat(0x171227, .18, .24), gold = coat(0xffbb52, .78, .23), scarlet = coat(0xe52522, .09, .2)
  const scene = node(g)
  const width = 5.25, height = 3.75
  // One portable box easel: the hinges sit behind the linen; the ledge
  // catches the shadow of each layer as the painting fans out.
  const easel = node(g)
  const walnut = coat(0x75412c, .09, .42), maple = coat(0xd89651, .06, .41)
  const brass = coat(0xd6a064, .67, .25)
  box(easel, walnut, [.27, 4.93, .26], [0, -.06, -.37], .04)
  box(easel, maple, [.184, 4.93, .08], [0, -.06, -.231], .021)
  for (const sign of [-1, 1]) {
    const rung = box(easel, maple, [.201, 4.96, .189], [sign * 1.22, -.343, -.243], .026)
    rung.rotation.z = .253 * sign
    box(easel, walnut, [.222, .214, .206], [sign * 1.817, -2.662, -.244], .033).rotation.z = .253 * sign
    box(easel, brass, [.198, .222, .25], [sign * 1.655, -2.02, -.22], .034)
    orb(easel, brass, .06, [sign * 1.655, -1.997, .18], 12).scale.z = .64
    orb(easel, brass, .047, [sign * .19, 1.969, .087], 12).scale.z = .55
  }
  box(easel, walnut, [5.65, .221, .423], [0, -1.99, -.016], .037)
  box(easel, maple, [5.662, .057, .451], [0, -1.923, -.009], .019)
  box(easel, brass, [5.57, .027, .023], [0, -2.05, .198], .008)
  box(easel, walnut, [.683, .223, .424], [0, 1.969, -.117], .04)
  box(easel, brass, [.417, .064, .223], [0, 2.117, -.126], .027)
  form(easel, new THREE.CylinderGeometry(.047, .047, .427, 12), brass, [0, 2.257, -.103])
  box(easel, walnut, [.386, .126, .125], [0, 2.398, -.097], .046)
  line(easel, brass, [[1.621, -1.997, .18], [1.617, -2.146, .734], [1.912, -1.947, 1.303]], .069)
  line(easel, walnut, [[2.462, -1.995, .181], [2.468, -2.097, .765], [2.195, -1.875, 1.263]], .074)
  batch(easel)

  // A real thumb hole in the tray. The brush comes back to the same dab of
  // vermilion as the colour planes separate.
  const tray = node(g, [2.023, -1.847, 1.349])
  tray.rotation.set(-.595, -.074, -.077)
  const paddle = new THREE.Shape()
  paddle.moveTo(.821, -.223)
  paddle.bezierCurveTo(.566, -.674, .104, -.532, -.133, -.257)
  paddle.bezierCurveTo(-.372, .019, -.466, -.406, -.724, -.219)
  paddle.bezierCurveTo(-1.133, .092, -.514, .658, .211, .556)
  paddle.bezierCurveTo(.67, .492, 1.015, .118, .821, -.223)
  const hole = new THREE.Path()
  hole.absellipse(-.514, .073, .125, .099, 0, turn, false, .17)
  paddle.holes.push(hole)
  form(tray, new THREE.ExtrudeGeometry(paddle, {
    depth: .073, bevelThickness: .022, bevelSize: .022, bevelSegments: 2, curveSegments: 17,
  }), maple)
  for (const [i, color] of [0xe53525, 0xffc149, 0xf6e9c4, 0x1e8e94, 0x182955].entries()) {
    const a = i * .579 - .41
    const dye = coat(color, .026, .204)
    const x = .557 * cos(a) + .053, y = .323 * sin(a)
    orb(tray, dye, .138, [x, y, .115], 14).scale.set(1.025, .86, .68)
    orb(tray, dye, .078, [x + .036, y - .021, .166], 10).scale.set(.873, .641, .804)
  }
  batch(tray)
  const sceneLayers: THREE.Mesh[] = []
  const fronts: THREE.IUniform<number>[] = []
  const W = 1152, H = 820
  const fibers = document.createElement('canvas')
  fibers.width = W; fibers.height = H
  const grain = fibers.getContext('2d')!
  // The same ridged edge cuts all the layers. A few loose hairs run ahead.
  function layer(paint: (ctx: CanvasRenderingContext2D) => void) {
    const map = paper(W, H, c => {
      paint(c)
      // Composite the fibres once per plate, not once per hair.
      grain.clearRect(0, 0, W, H)
      for (let i = 0; i < 4300; i++) {
        const xx = rand() * W, yy = rand() * H
        grain.fillStyle = rand() > .5 ? '#fff1be17' : '#2c122111'
        grain.fillRect(xx, yy, 1 + rand() * 20, .5 + rand() * 1.8)
      }
      c.globalCompositeOperation = 'source-atop'
      c.drawImage(fibers, 0, 0)
    })
    const edge = { value: 0 }
    const mat = printed(map)
    mat.onBeforeCompile = shader => {
      shader.uniforms.edge = edge
      shader.fragmentShader = 'uniform float edge;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float y = vMapUv.y;
        float bristle = .018*sin(103.2*y) + .008*sin(355.*y) + .014*sin(981.*y) + .01*sin(3451.*y);
        float arc = vMapUv.x - .084*sin(4.5*y - .56);
        if(arc + bristle > edge) discard;
      `)
    }
    fronts.push(edge)
    sceneLayers.push(pane(scene, mat, width, height, [0, 0, sceneLayers.length * .014]))
  }
  const linen = paper(768, 562, c => {
    c.fillStyle = '#edd9b8'
    c.fillRect(0, 0, 768, 562)
    c.fillStyle = '#5c351414'
    for (let i = 0; i < 768; i += 3) { c.fillRect(i, 0, 1, 562); c.fillRect(0, i, 768, 1) }
    c.strokeStyle = '#47301b67'
    c.lineWidth = 1.25
    c.beginPath()
    c.arc(328, 200, 125, 0, turn)
    c.stroke()
    for (let j = 0; j < 5; j++) {
      c.beginPath()
      for (let i = -10; i < 780; i += 8) c.lineTo(i, 334 + j * 24 + 59 * sin(i * .012 + j) - 72 * sin(i * .004 + j * .2) + rand() * 6)
      c.stroke()
    }
  })
  pane(scene, printed(linen), width, height, [0, 0, -.024])
  box(scene, coat(0xc69b71), [width + .027, height + .026, .095], [0, 0, -.079], .014)
  layer(c => {
    const grad = c.createLinearGradient(0, 0, 0, 550)
    grad.addColorStop(0, '#6e1640'); grad.addColorStop(.29, '#e32a47'); grad.addColorStop(.74, '#ff8141'); grad.addColorStop(1, '#ffdda0')
    c.fillStyle = grad
    c.fillRect(0, 0, W, H)
    for (let i = 0; i < 380; i++) {
      c.fillStyle = rand() > .45 ? '#ffd07d30' : '#e2233540'
      const x = rand() * W, y = rand() * 405
      c.beginPath(); c.ellipse(x, y, rand() * 130, .4 + 8 * rand(), -.03, 0, turn); c.fill()
    }
  })
  layer(c => {
    c.fillStyle = '#ffe5a0'
    c.beginPath(); c.arc(487, 290, 180, 0, turn); c.fill()
    c.strokeStyle = '#fff29f'; c.lineWidth = 1.5
    c.beginPath(); c.arc(487, 290, 195, 0, turn); c.stroke()
    c.fillStyle = '#f78b55'
    for (let i = 0; i < 10; i++) c.fillRect(291, 356 + 10 * i, 395, i * .65)
    c.strokeStyle = '#291332'
    for (const [x, y, s] of [[288, 180, .9], [250, 195, .5], [320, 159, .56], [260, 142, .46], [351, 191, .58]]) {
      c.lineWidth = s * 4
      c.beginPath(); c.moveTo(x - 25 * s, y - 6 * s)
      c.quadraticCurveTo(x - s * 9, y - s * 8, x, y + s * 5)
      c.quadraticCurveTo(x + 5 * s, y - 7 * s, x + 17 * s, y - 10 * s); c.stroke()
    }
  })
  const ridges = [
    [340, 418, 362, 402, 295, 371, 403, 313, 238, 316, 205, 292, 185],
    [276, 362, 389, 463, 506, 442, 511, 484, 435, 389, 343, 396, 370],
    [643, 529, 516, 603, 562, 617, 579, 637, 514, 508, 446, 409, 299],
    [501, 590, 656, 649, 732, 799, 786, 738, 694, 679, 660, 614, 653],
  ]
  ridges.forEach((ys, i) => layer(c => {
    c.fillStyle = ['#9e3355', '#552961', '#242553', '#0d1735'][i]
    c.beginPath()
    for (let x = 0; x < W; x += 2) {
      const k = x / 96, j = Math.floor(k)
      const y = mix(ys[j], ys[j + 1], k - j) + sin(x * .13) * 2 + sin(x * .044) * 6 + rand() * 4
      c.lineTo(x, y)
    }
    c.lineTo(W, H); c.lineTo(0, H); c.fill()
    if (i < 3) {
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = ['#d35862', '#99416b', '#4b3266'][i]
      for (let j = 1; j < ys.length - 1; j++) if (ys[j] < ys[j - 1]) {
        c.beginPath(); c.moveTo(j * 96 - 2, ys[j] - 4); c.lineTo(j * 96 - 71, ys[j - 1] + 63)
        c.lineTo(j * 96 - 28, ys[j] + 39); c.lineTo(j * 96 - 35, ys[j] + 58); c.fill()
      }
      c.globalCompositeOperation = 'source-over'
    }
    if (i > 1) for (let x = 0; x < W; x += 5 + rand() * 15) {
      const k = x / 96, j = Math.floor(k)
      const y = mix(ys[j], ys[j + 1], k - j) + 14, h = 20 + pow(rand(), 4) * (i === 3 ? 226 : 96)
      if (x > 270 && x < 820 && i === 3) continue
      c.fillRect(x - 1.5, y - h, 3, h + 8)
      for (let n = 0; n < 16; n++) {
        c.beginPath(); c.moveTo(x, y - h * (1 - n * .052))
        c.lineTo(x - h * (.012 + n * .006) * (.8 + rand() * .6), y - h * (.89 - n * .052))
        c.lineTo(x + h * (.012 + n * .006) * (.8 + rand() * .6), y - h * (.89 - n * .052)); c.fill()
      }
    }
  }))
  profile(brush, dark, [[.13, .94], [.138, 1.16], [.152, 1.47], [.086, 3.5], [.055, 4.2], [0, 4.35]])
  profile(brush, gold, [[.179, .51], [.18, .56], [.15, .95], [.148, .993], [.14, 1.08], [.14, 1.13], [.13, 1.15]])
  profile(brush, coat(0x5c2115, .15), [[.01, -.025], [.12, .15], [.2, .38], [.18, .54]])
  profile(brush, scarlet, [[0, -.08], [.09, -.01], [.182, .16], [.189, .28], [.2, .34]])
  for (let i = 0; i < 25; i++) {
    const a = i / 25 * turn, r = .13 + .045 * rand()
    line(brush, i % 4 === 1 ? gold : scarlet, [[r * sin(a), .47, r * cos(a)], [.196 * sin(a), .26, .196 * cos(a)], [.12 * sin(a) - .07, .047, .13 * cos(a)], [-.175 + .055 * rand(), -.045 - .07 * rand(), .068 * cos(a)]], .012, 8)
  }
  for (const y of [.57, .61, .94, 1.04, 1.13, 1.31, 1.39]) {
    const ring = form(brush, new THREE.TorusGeometry(y < .69 ? .173 : .143, .01, 6, 32), y < 1.14 ? dark : gold, [0, y, 0])
    ring.rotation.x = PI * .5
  }
  batch(brush)
  const paint = node(g)
  const beads = [copies(paint, new THREE.SphereGeometry(1, 10, 8), scarlet, 42), copies(paint, new THREE.SphereGeometry(1, 10, 8), gold, 22)]
  const cursor = [0, 0], bead = new THREE.Object3D()
  const drops = Array.from({ length: 64 }, (_, i) => {
    const tone = i % 3 ? 0 : 1
    return { tone, slot: cursor[tone]++, size: .012 + rand() ** 3 * .052, ang: rand() * turn, r: rand(), speed: rand() }
  })
  return (t, p) => {
    const write = ramp(0, .809, p), stand = ramp(.541, 1, p), dip = ramp(.592, .96, p)
    const stroke = .018 * sin(t * 1.354) * (1 - write)
    const x = mix(.458, 1.237, write) + stroke
    const y = -.583 + sin(write * PI * 1.39) * .776 + .088 * sin(t * 1.533)
    fronts.forEach((edge, i) => { edge.value = x - i * .022 })
    sceneLayers.forEach((sheet, i) => { sheet.position.z = i * (.014 + stand * .185) })
    g.rotation.set(.148 + .05 * stand, -.49 + .77 * p + .388 * stand, .097 - .154 * write)
    g.position.set(.261 - .436 * write, .021 + .042 * write, .451 - .581 * write)
    g.scale.setScalar(1.055 - .068 * write)
    brush.position.set(mix((min(x, 1.015) - .524) * width, 2.593, dip), mix(y, -1.84, dip),
      mix(.156 + .072 * sin(PI * write) + .938 * stand, 1.65 + .029 * sin(t * 1.2), dip))
    brush.scale.set(1.024, .632 - .081 * sin(PI * write), 1.026)
    brush.rotation.set(.234, -.15, -.913 + .645 * write - .114 * dip + .066 * cos(p * 14 + t * .813))
    paint.position.copy(brush.position)
    paint.scale.setScalar(1 - ramp(.76, .95, p) * .995)
    for (const { tone, slot, size, ang, r, speed } of drops) {
      const stretch = .17 + r * (.59 + sin(write * PI) * .9)
      bead.position.set(stretch * cos(ang) - .15, stretch * sin(ang) + sin(t + speed * 12) * .05, speed * .64)
      bead.rotation.z = ang
      bead.scale.set((1 + r * 2) * size, size, size)
      bead.updateMatrix()
      beads[tone].setMatrixAt(slot, bead.matrix)
    }
    for (const mesh of beads) mesh.instanceMatrix.needsUpdate = true
  }
}

/** One continuous strip of laminated wood. The development drawing is fixed;
 * the four panels turn around their actual shared edges, in sequence. */
worlds.design = stage => {
  const shape = node(stage)
  const rand = rng(527)
  const sheet = paper(1024, 1024, c => {
    c.translate(512, 512)
    for (let j = -20; j <= 20; j++) {
      c.lineWidth = j % 4 === 0 ? 1.65 : .7
      c.strokeStyle = j % 4 === 0 ? '#28747886' : '#36768855'
      c.beginPath(); c.moveTo(-510, j * 25); c.lineTo(510, j * 25)
      c.moveTo(j * 25, -510); c.lineTo(j * 25, 510); c.stroke()
    }
    c.save()
    c.globalCompositeOperation = 'destination-in'
    const edge = c.createRadialGradient(0, 0, 185, 0, 0, 483)
    edge.addColorStop(0, '#fff')
    edge.addColorStop(1, '#fff0')
    c.fillStyle = edge
    c.fillRect(-512, -512, 1024, 1024)
    c.restore()
    const plot = (ps: XY[]) => {
      c.beginPath()
      for (const [x, y] of ps) c.lineTo(x, y)
      c.stroke()
    }
    c.lineWidth = 3.4
    c.strokeStyle = '#28677cb6'
    plot([[-215, -319], [-186, -18], [191, -18], [-180, 236], [195, 236]])
    plot([[-206, -319], [-177, -27], [206, -27], [-158, 228], [195, 228]])
    c.setLineDash([8, 8])
    plot([[-286, -319], [260, -319]]); plot([[-285, 236], [266, 236]])
    plot([[-285, 0], [266, 0]]); plot([[-188, -354], [-188, 315]])
    plot([[194, -354], [194, 315]])
    for (const [x, y, a] of [[-181, -21, -1.6], [195, -26, 2.45], [-173, 234, -.64]]) {
      c.beginPath(); c.arc(x, y, 108, a, a + .93); c.stroke()
    }
    c.setLineDash([])
    c.lineWidth = 2.5
    c.strokeStyle = '#bf552d'; c.fillStyle = '#934728'
    for (const [x, y, length, angle, label] of [[-277, 236, 556, -PI / 2, '840'], [-188, 290, 381, 0, '420'], [268, 236, 260, -PI / 2, '440']] as const) {
      c.save(); c.translate(x, y); c.rotate(angle)
      plot([[0, -11], [0, 11], [0, 0], [length, 0], [length, -11], [length, 11]])
      c.font = 'bold 29px monospace'; c.fillText(label, length / 2 - 28, -11); c.restore()
    }
    c.fillStyle = '#13586e'; c.font = 'bold 27px monospace'
    c.fillText('01 / 04', -345, -355); c.fillText('М 1 : 5', 225, 358)
    for (const [i, color] of ['#e75325', '#ebb065', '#214c6d', '#32898a', '#ecdaaa'].entries()) {
      c.fillStyle = color; c.fillRect(-330 + i * 46, 334, 43, 30)
    }
  })
  const blueprint = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
  const grid = pane(stage, blueprint, 8.6, 8.6, [.28, 0, -2.5])
  grid.rotation.z = .09
  const grain = paper(512, 512, c => {
    c.fillStyle = '#f9d99d'; c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i++) {
      c.strokeStyle = rand() > .5 ? '#88412229' : '#fff4bd55'; c.lineWidth = rand() * 2.5
      c.beginPath()
      for (let y = -10; y < 530; y += 12) c.lineTo(i + sin(i * .05 + y * .026) * (4 + 8 * sin(i * .01)), y)
      c.stroke()
    }
  })
  const oak = coat(0xffbb7d)
  oak.map = grain
  const indigo = coat(0x15576a, .153, .361), ink = coat(0x182940, .24, .26)
  const copper = coat(0xde5327, .269, .293), steel = coat(0xffcf77, .77, .21)
  // Face grain and the seven directions of veneer are separate: the narrow
  // cut edge stays legible even when the broad face catches a white softbox.
  const ply = paper(768, 128, c => {
    const tones = ['#eaad5e', '#763f30', '#fed28c', '#9c5438', '#eda356', '#713c32', '#ffd796']
    for (let j = 0; j < tones.length; j++) {
      const y = j * 18
      c.fillStyle = tones[j]; c.fillRect(0, y, 768, 20)
      for (let i = 0; i < 32; i++) {
        c.fillStyle = rand() > .5 ? '#ffedca71' : '#39182e57'
        c.fillRect(rand() * 766, y + rand() * 17, 5 + rand() * 72, .5 + rand() * 1.65)
      }
    }
  })
  const edge = coat(0xffedcd, .08, .42)
  edge.map = ply
  const ash = paper(512, 512, c => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 420; j++) {
      c.lineWidth = .32 + rand() * 2.26
      c.strokeStyle = rand() < .31 ? '#74638853' : '#b5a3c836'
      const x = rand() * 520 - 4
      c.beginPath()
      for (let y = -8; y <= 520; y += 6) {
        const knot = 17 * sin(x * .063) * Math.exp(-((y - 281) ** 2 + (x - 211) ** 2) / 6500)
        c.lineTo(x + knot + 3 * sin(x * .07 + y * .025) + 1.7 * sin(x * .16 + y * .056), y)
      }
      c.stroke()
    }
  })
  for (const face of [indigo, copper]) {
    face.map = ash
    face.bumpMap = ash
    face.bumpScale = .018
    face.roughness = .33
  }
  const lengths = [2.05, 2.55, 2.05, 1.78]
  const panels = lengths.map((length, i) => {
    const panel = node(shape)
    box(panel, oak, [2.15, .168, length], [0, 0, length / 2], .018)
    for (const sign of [-1, 1]) {
      box(panel, i === 1 ? copper : indigo, [2.155, .034, length], [0, .091 * sign, length / 2], .011)
      pane(panel, edge, length - .024, .142, [1.076 * sign, 0, length / 2]).rotation.y = sign * PI / 2
      pane(panel, edge, 2.116, .142, [0, 0, length / 2 + sign * (length / 2 + .001)]).rotation.y = sign > 0 ? 0 : PI
      for (let k = 0; k < 2; k++) {
        const x = .875 * sign, z = k ? length - .192 : .192
        form(panel, new THREE.CylinderGeometry(.071, .071, .219, 24), ink, [x, 0, z])
        form(panel, new THREE.CylinderGeometry(.061, .061, .225, 24), steel, [x, 0, z])
        form(panel, new THREE.CylinderGeometry(.024, .024, .228, 6), ink, [x, 0, z])
      }
    }
    if (i > 0) {
      form(panel, new THREE.CylinderGeometry(.11, .11, 2.157, 28), ink).rotation.z = PI / 2
      for (let j = -4; j <= 4; j++) {
        form(panel, new THREE.CylinderGeometry(.116, .116, .215, 26), j % 2 ? steel : copper, [j * .238, 0, 0]).rotation.z = PI / 2
      }
      for (const sign of [-1, 1]) {
        form(panel, new THREE.CylinderGeometry(.105, .105, .026, 28), steel, [1.084 * sign, 0, 0]).rotation.z = PI / 2
        form(panel, new THREE.CylinderGeometry(.061, .061, .032, 6), ink, [1.087 * sign, 0, 0]).rotation.z = PI / 2
        form(panel, new THREE.CylinderGeometry(.035, .035, .035, 18), steel, [1.091 * sign, 0, 0]).rotation.z = PI / 2
      }
    }
    if (i === 3) {
      // Printed registration bars along the back of the last fold.
      for (const sign of [-1, 1]) for (let n = 0; n < 6; n++) box(panel, n < 2 ? copper : oak, [n % 2 ? .052 : .014, .004, .265], [-.81 + n * .061, sign * .108, length - .33])
    }
    batch(panel)
    return panel
  })
  // A crease template rides the flat blank. Its arcs predict the angle of the
  // next hinge, then disappear once the surface becomes the seat support.
  const crease = printed(paper(448, 518, c => {
    c.strokeStyle = c.fillStyle = '#fff2bb'
    c.lineWidth = 2.4
    c.setLineDash([12, 8])
    c.strokeRect(56, 49, 336, 426)
    c.beginPath(); c.moveTo(60, 377); c.lineTo(390, 377)
    c.moveTo(228, 73); c.lineTo(228, 433); c.stroke()
    c.setLineDash([])
    c.beginPath(); c.moveTo(228, 377); c.lineTo(108, 274); c.moveTo(228, 377); c.lineTo(370, 377); c.stroke()
    c.beginPath(); c.arc(228, 377, 115, -2.443, 0); c.stroke()
    c.beginPath(); c.moveTo(134, 303); c.lineTo(153, 297); c.lineTo(142, 288); c.fill()
    c.beginPath(); c.moveTo(342, 378); c.lineTo(333, 359); c.lineTo(351, 359); c.fill()
    c.font = 'bold 53px monospace'; c.fillText('140°', 253, 240)
    c.font = '24px monospace'; c.fillText('02 / 04', 78, 99)
    for (let j = 0; j < 19; j++) c.fillRect(79 + j * 16, 432, 2, j % 3 ? 8 : 18)
  }))
  crease.transparent = true
  crease.depthWrite = false
  const mark = pane(panels[1], crease, 2.064, 2.495, [0, -.112, lengths[1] / 2])
  mark.rotation.x = PI * .5
  const trace = node(stage, [0, -1.94, 0])
  for (const sign of [-1, 1]) {
    const wire = unlit(0x38848e)
    for (let j = 0; j < 20; j++) box(trace, wire, [.095, .009, .011], [-1.77 + j * .182, 0, sign * 1.64])
    box(trace, wire, [.011, .009, 3.5], [sign * 1.65, 0, 0])
  }
  batch(trace)
  const shade = paper(192, 192, c => {
    c.filter = 'blur(12px)'; c.fillStyle = '#483328'; c.fillRect(20, 20, 152, 152)
  })
  const dim = new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
  const contact = pane(panels[0], dim, 3.1, 2.93, [.082, .119, 1.03])
  contact.rotation.x = PI * .5
  const projection = dim.clone()
  const silhouettes = panels.map(() => {
    const shadow = pane(stage, projection, 1, 1, [0, 0, 0])
    shadow.renderOrder = 2
    shadow.frustumCulled = false
    return shadow.geometry.attributes.position
  })
  grid.renderOrder = 1
  const pin = new THREE.Vector3()
  return (t, p) => {
    const finish = ramp(.52, 1, p)
    crease.opacity = 1 - ramp(.14, .43, p)
    mark.visible = crease.opacity > 0
    // Test the first crease before folding the stool. Hinge travel propagates
    // down the strip, so its projected outline and the veneer stay registered.
    const hinge = 1 - ramp(.015, .27, p)
    const flex = hinge * (.5 - .5 * cos(1.43 * t))
    const follow = hinge * (.5 - .5 * cos(1.43 * t - .89))
    const angles = [
      mix(1.81, PI, ramp(.17, .71, p)) + .158 * flex,
      mix(1.22, .697, ramp(.06, .63, p)) - .176 * flex,
      mix(1.86, PI, ramp(.05, .56, p)) + .164 * follow,
      mix(1.51, 1.73, ramp(.42, .78, p)) - .113 * follow,
    ]
    let y = 0, z = 0
    for (let i = 0; i < panels.length; i++) {
      panels[i].position.set(0, y, z)
      panels[i].rotation.x = -angles[i]
      y += sin(angles[i]) * lengths[i]
      z += cos(angles[i]) * lengths[i]
    }
    for (const panel of panels) { panel.position.y -= y * .5; panel.position.z -= z * .5 }
    shape.rotation.set(.24 + .17 * finish, -.28 - .97 * ramp(.04, .72, p) + .43 * finish + sin(t * .4) * .029, -.734 * (1 - ramp(.012, .53, p)))
    shape.scale.setScalar(.809 + .181 * ramp(.04, .82, p))
    shape.position.y = .178 * ramp(.26, .72, p)
    grid.rotation.y = -.18 + p * .25
    grid.rotation.z = .097 - p * .125
    blueprint.opacity = .964 - .456 * finish
    trace.scale.setScalar(.737 * ramp(.54, .82, p))
    trace.position.y = -1.582 + .295 * finish
    trace.rotation.set(shape.rotation.x, shape.rotation.y, 0)
    dim.opacity = .625 * ramp(.22, .61, p)
    projection.opacity = .168 + .021 * finish
    // Cast the live outline of each fold onto the technical drawing. No
    // shadow rendering pass or additional camera is needed for the four quads.
    shape.updateMatrix()
    panels.forEach((panel, i) => {
      panel.updateMatrix()
      const xy = silhouettes[i]
      for (let j = 0; j < 4; j++) {
        pin.set(j % 2 ? 1.27 : -1.27, 0, j < 2 ? lengths[i] + .14 : -.14)
        pin.applyMatrix4(panel.matrix).applyMatrix4(shape.matrix)
        const distance = pin.z + 2.12
        xy.setXYZ(j, pin.x + distance * .27, pin.y - distance * .24, -1.97)
      }
      xy.needsUpdate = true
    })
  }
}

/** Eight original cels on one travelling length of negative. The cat clears
 * the alley only in projection; pull back and all the moments coexist. */
worlds.media = stage => {
  const film = node(stage)
  // Two pierced, pressed metal flanges, separated by the actual width of
  // negative. The window sees a different lobe of the brass hub on each stop.
  const gate = node(stage), reel = node(gate)
  const nickel = coat(0xd0cec1, .789, .318), gold = coat(0xd8964e, .731, .239)
  const iron = coat(0x304355, .426, .312), celluloid = coat(0x271f2b, .21, .264)
  const flange = new THREE.Shape()
  flange.absarc(0, 0, 2.168, 0, turn, false)
  const wheel = (r: number, d: number, z: number, m: THREE.Material) =>
    form(reel, new THREE.CylinderGeometry(r, r, d, 68), m, [0, 0, z]).rotateX(PI / 2)
  const rim = (r: number, d: number, z: number, m: THREE.Material, x = 0, y = 0) =>
    form(reel, new THREE.TorusGeometry(r, d, 8, 66), m, [x, y, z])
  wheel(1.984, 1.57, 0, celluloid)
  for (let i = 0; i < 6; i++) {
    const a = i * turn / 6
    const cut = new THREE.Path()
    const x = 1.353 * cos(a), y = 1.353 * sin(a)
    cut.absarc(x, y, .484, 0, turn, true)
    flange.holes.push(cut)
    rim(.511, .034, .946, nickel, x, y)
    orb(reel, gold, .089, [.609 * cos(a), .609 * sin(a), .981], 12).scale.z = .727
    orb(reel, iron, .051, [1.961 * cos(a + PI / 6), 1.961 * sin(a + PI / 6), .937], 10).scale.z = .643
  }
  for (const z of [-.937, .805]) {
    const plate = new THREE.ExtrudeGeometry(flange, {
      depth: .102, bevelThickness: .031, bevelSize: .03, bevelSegments: 2, curveSegments: 17,
    })
    form(reel, plate, nickel, [0, 0, z])
    rim(2.139, .069, z + .071, iron)
  }
  rim(2.074, .019, .956, gold)
  rim(.737, .035, .96, iron)
  wheel(.482, .148, .973, iron)
  wheel(.326, .214, 1.071, gold)
  wheel(.167, .08, 1.18, celluloid)
  rim(.218, .028, 1.178, nickel)
  for (let j = 0; j < 11; j++) rim(1.986, .018, -.719 + j * .143, iron)
  batch(reel)
  const count = 8, W = 512, H = 340
  const frames = paper(W * count, H, c => {
    c.fillStyle = '#140e1a'; c.fillRect(0, 0, W * count, H)
    for (let frame = 0; frame < count; frame++) {
      const rand = rng(88)
      const phase = frame / (count - 1), flight = sin(PI * phase)
      c.save(); c.translate(frame * W, 0)
      c.strokeStyle = '#987454'; c.lineWidth = 2
      c.beginPath(); c.moveTo(0, 2); c.lineTo(W, 2); c.moveTo(0, H - 2); c.lineTo(W, H - 2); c.stroke()
      for (let i = 0; i < 10; i++) for (const y of [10, H - 29]) {
        c.save(); c.globalCompositeOperation = 'destination-out'
        c.beginPath(); c.roundRect(i * W / 10 + 13, y, 25, 19, 3); c.fill(); c.restore()
      }
      c.fillStyle = '#ffc67a'; c.font = 'bold 12px monospace'
      c.fillText('►  0' + (frame + 1) + ' A           35    •    24   К/С', 17, H - 32)
      c.fillText('МОНО      5219  /  0' + (frame + 1), 339, 42)
      c.save(); c.beginPath(); c.roundRect(6, 46, W - 12, H - 92, 3); c.clip()
      const grad = c.createLinearGradient(0, 38, 0, H - 44)
      grad.addColorStop(0, '#322056'); grad.addColorStop(.42, '#b42c62'); grad.addColorStop(1, '#ff9551')
      c.fillStyle = grad; c.fillRect(0, 0, W, H)
      c.fillStyle = '#fff7b4'
      for (let i = 0; i < 72; i++) c.fillRect(rand() * W, rand() * 180 + 37, 1 + rand() * 2, 1.4)
      c.beginPath(); c.arc(276, 161, 99, 0, turn); c.fill()
      c.fillStyle = '#ffc56d'
      for (let i = 0; i < 7; i++) c.fillRect(175, 197 + i * 10, 204, 1 + i * .72)
      for (let i = 0; i < 45; i++) {
        const x = rand() * (W + 70) - 25 - phase * 25, y = 172 + rand() * 68
        c.fillStyle = i < 24 ? '#773267' : '#432557'
        c.fillRect(x, y, 27, 154); c.fillRect(x + 2, y - 10, 10, 15)
        c.fillStyle = '#ffd276'
        for (let j = 0; j < 8; j++) if (rand() > .38) c.fillRect(x + 3 + j % 3 * 7, y + 7 + Math.floor(j / 3) * 11, 3, 5)
      }
      c.fillStyle = '#121129'
      for (const x of [-10, 352]) {
        c.fillRect(x, 227, 169, 80); c.fillRect(x - 4, 223, 177, 11)
        c.fillRect(x + 37, 179, 28, 54); c.fillRect(x + 31, 175, 40, 9)
        for (let j = 0; j < 5; j++) {
          c.fillStyle = j % 3 ? '#ffb352' : '#36213f'
          c.fillRect(x + j * 32 + 11, 246, 17, 26)
          c.fillStyle = '#121129'
          c.fillRect(x + j * 32 + 18, 245, 2, 28); c.fillRect(x + j * 32 + 8, 257, 21, 2)
        }
      }
      // A cat in silhouette, catching the light on the far edge of its ear.
      c.save(); c.translate(115 + 294 * phase, 190 - 64 * flight)
      c.rotate(-.27 * cos(PI * phase))
      c.fillStyle = c.strokeStyle = '#110e23'
      const ellipse = (x: number, y: number, a: number, b: number, theta = 0) => {
        c.beginPath(); c.ellipse(x, y, a, b, theta, 0, turn); c.fill()
      }
      const paw = (a: XY, b: XY, d: XY, size: number) => {
        c.lineWidth = size; c.lineCap = 'round'
        c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...b, ...d); c.stroke()
      }
      const reach = 33 * flight
      paw([-18, 0], [-60, 9], [-68, -26 + reach], 8)
      paw([-68, -26 + reach], [-78, -47 + reach], [-91, -32 + reach * .69], 6)
      paw([-19, 1], [-19 - reach, 24 - reach * .31], [-29 - reach, 29 - reach * .52], 8)
      paw([-17, 3], [-3 - reach, 12], [-9 - reach, 25 - reach * .35], 6)
      paw([15, 4], [28 + reach, 10], [38 + reach, 23 - reach * .65], 7)
      paw([13, 2], [12 + reach, 16], [20 + reach, 27 - reach * .52], 6)
      ellipse(-5, 0, 34, 15)
      ellipse(-22, 3, 15, 15)
      ellipse(27, -10, 17, 15, -.17); ellipse(39, -7, 9, 6)
      c.beginPath(); c.moveTo(13, -15); c.lineTo(13, -37); c.lineTo(29, -21); c.lineTo(39, -34); c.lineTo(41, -11); c.fill()
      c.fillStyle = '#ffe559'; ellipse(35, -13, 2.8, 1.8, -.3)
      c.restore()
      for (let i = 0; i < 4000; i++) {
        c.fillStyle = rand() > .4 ? '#ffcfbc15' : '#00061f17'
        c.fillRect(rand() * W, rand() * H, 1.5, 1.5)
      }
      c.restore(); c.restore()
    }
  })
  frames.wrapS = THREE.RepeatWrapping
  const geom = new THREE.PlaneGeometry(1, 1, 196, 8)
  const uv = geom.attributes.uv
  // Six frames visible around the reel; position is in units of one frame.
  for (let i = 0; i < uv.count; i++) uv.setX(i, ((uv.getX(i) - .5) * 6 + .5) / count)
  const strip = form(film, geom, printed(frames))
  strip.frustumCulled = false
  const windowFrame = node(stage, [0, 0, 1.5])
  const light = unlit(0xffefb4)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = sx * 1.69, y = sy * .94
    box(windowFrame, light, [.35, .016, .012], [x - sx * .167, y, 0])
    box(windowFrame, light, [.016, .32, .012], [x, y - sy * .157, 0])
  }
  batch(windowFrame)
  light.depthTest = false
  for (const bracket of windowFrame.children) bracket.renderOrder = 2
  const lamp = halo(stage, 0xff924e, 10, 7, [.3, .1, -3.2], .67)
  const stamp = unlit(0xff4a34)
  stamp.depthTest = false
  const record = form(windowFrame, new THREE.CircleGeometry(.066, 20), stamp, [1.47, .74, .05])
  record.renderOrder = 2
  let previous = -1
  return (t, p) => {
    const opened = ramp(.42, .95, p)
    const advance = p * (count - 1), lift = ramp(.265, .89, p)
    // The slack in the gate is less than a single sprocket. The strip takes
    // it up faster than it releases it; the frame counter stays on the first cel.
    const slack = 1 - ramp(0, .185, p)
    const takeUp = slack * (.5 - .5 * cos(t * 1.51 + .49 * sin(t * 1.51)))
    // The dwell at each perforation reads even on a continuous trackpad.
    frames.offset.x = (Math.floor(advance) + ramp(.28, .72, advance % 1) + .085 * takeUp) / count
    lamp.material.opacity = .51 + .19 * sin(advance * PI) ** 2 + .22 * takeUp
    record.scale.setScalar(.85 + .15 * sin(3 * t))
    gate.position.set(-2.886 + 1.317 * lift, 1.056 + .562 * lift, -1.32 - 3.725 * lift)
    gate.rotation.set(-.178 - .029 * sin(t * .633), -.291 - .466 * lift, .156)
    gate.scale.setScalar(1.066 - .617 * lift)
    reel.rotation.z = .348 - (advance + .085 * takeUp) * 1.235 - .041 * sin(.831 * t)
    film.rotation.set(.16 * sin(PI * p) + .056 * takeUp, -.213 + p * .337, .123 + .055 * ramp(0, .52, p) - .452 * opened + .034 * takeUp)
    film.position.set(.56 * (1 - lift), -.927 + .874 * lift + .031 * sin(t * 3.02), .522 - 1.327 * opened - .098 * takeUp)
    windowFrame.position.x = film.position.x
    windowFrame.position.y = film.position.y
    windowFrame.position.z = mix(1.47, 1.06, p)
    windowFrame.rotation.z = .105 * sin(PI * p)
    windowFrame.scale.setScalar(1 - .16 * opened)
    if (previous === p) return
    previous = p
    const pos = geom.attributes.position
    for (let i = 0; i < uv.count; i++) {
      const s = uv.getX(i) * count - .5, d = (uv.getY(i) - .5) * 2.94
      const curl = .714 + .485 * opened
      const a = s * curl, twist = .39 * sin(1.75 * s + p * PI)
      pos.setXYZ(i,
        4.43 * sin(a) / curl + d * sin(twist) * sin(a),
        d * cos(twist) + .57 * sin(s * 2 - p * 3) + .63 * s * opened,
        3.35 * (cos(a) - 1) / curl + d * sin(twist) + .71 * sin(s * 2 + p * 4))
    }
    pos.needsUpdate = true
  }
}

function copies(host: Node, geometry: THREE.BufferGeometry, mat: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geometry, mat, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  host.add(mesh)
  return mesh
}

/** A travelling chord. Keys touch down one at a time; the notes lift off the
 * keyboard and find their exact places on five brass wires above it. */
worlds.music = stage => {
  const keyboard = node(stage)
  const brass = coat(0xda912f, .66, .279), wire = unlit(0xad6742)
  const white = coat(0xfff9f0, .12, .29), black = coat(0x102937, .27, .24)
  // Fine longitudinal grain, a polished finger bed and a darker return
  // immediately under the felt. A single finish is shared by each family.
  const grain = rng(991)
  for (const key of [white, black]) {
    const pale = key === white
    const skin = paper(192, 768, c => {
      const fall = c.createLinearGradient(0, 0, 0, 768)
      fall.addColorStop(0, pale ? '#c1aca0' : '#65647a')
      fall.addColorStop(.13, pale ? '#e2d9ce' : '#bf98b4')
      fall.addColorStop(.73, pale ? '#fffaf1' : '#faf7ff')
      fall.addColorStop(1, pale ? '#e1d6c6' : '#a18590')
      c.fillStyle = fall; c.fillRect(0, 0, 192, 768)
      for (let i = 0; i < 390; i++) {
        const x = grain() * 192, y = grain() * 960 - 192
        c.strokeStyle = i % 3 ? '#ffebb623' : pale ? '#79503c0d' : '#19092e2b'
        c.lineWidth = .4 + grain() * 1.32
        c.beginPath(); c.moveTo(x, y)
        c.bezierCurveTo(x + grain() * 4, y + 72, x - grain() * 4, y + 174, x, y + 280)
        c.stroke()
      }
    })
    key.map = skin
    key.roughnessMap = skin
  }
  const ruby = coat(0xe63c2b, .167, .264)
  const N = 49
  const ivory = copies(keyboard, new RoundedBoxGeometry(.281, .189, 1.53, 2, .027), white, N)
  const sharps = copies(keyboard, new RoundedBoxGeometry(.168, .225, .94, 2, .028), black, 35)
  const feet = copies(keyboard, new RoundedBoxGeometry(.283, .121, 1.53, 1, .011), black, N)
  const rail = copies(keyboard, new THREE.BoxGeometry(.291, .079, .032), ruby, N)
  const lip = copies(keyboard, new THREE.BoxGeometry(.253, .012, .012), brass, N)
  const inlay = copies(keyboard, new THREE.BoxGeometry(.105, .007, .019), brass, 35)
  const source = new THREE.Object3D(), active = new THREE.Color(0xff6742), normal = new THREE.Color(0xffffff)
  const tint = new THREE.Color(), sharpTint = new THREE.Color(7.5, 1.4, 1.2)
  const resonance = at(keyboard, new THREE.PointLight(0xff8558, 0, 2.08), [0, 0, 0])
  // Two bars in A minor. White-key indices are diatonic (21 = middle C),
  // with G sharp leading back to the rolled A–C–E at the end of the phrase.
  // Each attack has its own hold; even the black key has a separate pivot.
  const score = [
    [19, 0, .66], [21, .5, .61], [23, 1, .83], [22, 1.76, .52],
    [24, 2.5, .71], [23, 3.08, .82], [20, 4, .58], [18, 4.5, .88],
    [20, 5.25, .48], [19, 6, 1.03], [21, 6.067, .98], [23, 6.14, .9],
  ].map(([key, start, duration]) => ({ key, start, duration, sharp: key === 18, age: 0 }))
  const presses = new Float32Array(N), glints = new Float32Array(N)
  const launches = Array.from({ length: N }, () => new THREE.Vector3())
  const track = node(stage)
  const sheet = node(track)
  const wave = (x: number) => .41 * sin(x * 1.44 - .2) + .13 * x
  for (let j = -2; j <= 2; j++) {
    const pts: V[] = []
    for (let i = 0; i <= 88; i++) {
      const x = (i - 44) * .16
      pts.push([x, .71 + wave(x) + j * .156, -.26 + .32 * sin(x * 1.5) - .095 * x * x])
    }
    line(sheet, j % 2 ? wire : brass, pts, j % 2 ? .007 : .012, 110)
  }
  batch(sheet)
  const clef = node(track)
  const path: XY[] = [
    [.14, -.25], [.35, -.15], [.33, .09], [.14, .21], [-.12, .17], [-.24, -.03],
    [-.14, -.25], [.08, -.34], [.32, -.3], [.49, -.1], [.43, .22], [.16, .37],
    [-.12, .4], [-.36, .26], [-.46, 0], [-.38, -.29], [-.09, -.47], [.19, -.46],
    [.28, -.41],
  ]
  // A separate looping stem keeps a fine counter open at the small end.
  line(clef, brass, path.map(([x, y]) => [x, y, 0] as V), .054, 78)
  line(clef, brass, [[-.4, .11, -.03], [-.19, .43, .03], [.11, .77, .05], [.23, 1.06, .02], [.14, 1.25, 0], [-.04, 1.13, -.03], [-.09, .83, -.03], [.01, .19, -.08], [.16, -.68, .01], [.08, -.92, .03], [-.15, -.96, .05], [-.26, -.8, .03]], .045, 60)
  orb(clef, brass, .113, [-.23, -.75, .04])
  batch(clef)
  const notes = [-3.61, -2.72, -.92, -.17, .54, 1.35, 2.03, 2.85, 3.64, 4.31].map((x, i) => {
    const note = node(track)
    const metal = i % 3 === 2 ? ruby : i % 3 === 1 ? black : brass
    orb(note, metal, .157, [0, 0, 0]).scale.set(1.16, .74, .82)
    line(note, metal, [[.148, .02, 0], [.148, .711, 0]], .023)
    if (i % 3 === 1) {
      line(note, metal, [[.154, .7, 0], [.34, .56, .023], [.446, .41, .02], [.407, .245, .04]], .036)
    } else {
      orb(note, metal, .142, [.353, .073, 0]).scale.set(1.08, .77, .73)
      line(note, metal, [[.485, .086, 0], [.485, .78, 0]], .023)
      box(note, metal, [.385, .094, .05], [.314, .72, 0], .012).rotation.z = .205
    }
    batch(note)
    return { note, x, i }
  })
  const bloom = halo(stage, 0xfa8f55, 4.9, 2.72, [0, -.19, -.59], .4)
  const rand = rng(817)
  const sparks = copies(stage, new THREE.OctahedronGeometry(.022), unlit(0xcd8b49), 91)
  const flecks = Array.from({ length: sparks.count }, () => [rand() * 2 - 1, rand(), rand()])
  const keyMatrix = new THREE.Matrix4()
  const action = new THREE.Matrix4(), cap = new THREE.Matrix4()
  const basis = new THREE.Matrix4()
  const across = new THREE.Vector3(), tangent = new THREE.Vector3(), top = new THREE.Vector3()
  const origin = new THREE.Vector3(), dummy = new THREE.Object3D()
  return (t, p) => {
    const rise = ramp(.01, .72, p), relax = ramp(.69, 1, p)
    const intro = 1 - ramp(.012, .26, p)
    const roll = -2.72 + 5.57 * p
    let sharpPress = 0, sharpGlow = 0, lightX = 0, strength = 0, peak = 0
    presses.fill(0); glints.fill(0)
    if (intro) for (const hit of score) {
      const age = hit.age = (t / .6 + .083 - hit.start + 8) % 8
      const press = ramp(0, .13, age) * (1 - ramp(hit.duration, hit.duration + .34, age))
      const glow = ramp(0, .09, age) * (1 - ramp(hit.duration * .48, hit.duration + .83, age))
      if (hit.sharp) {
        sharpPress = press; sharpGlow = glow
      } else {
        presses[hit.key] = max(presses[hit.key], press)
        glints[hit.key] = max(glints[hit.key], glow)
      }
      lightX += ((hit.key - 24) * .29 + 1.28 - 2.56 * p + (hit.sharp ? .145 : 0)) * glow
      strength += glow
      peak = max(peak, glow)
    }
    const center = (lightX + .013) / (strength + .052)
    const bringIn = intro
    const strike = mix(roll, center - .48 * bringIn, intro)
    resonance.position.set(center, .11 + .34 * sin(center), .63 - .105 * center * center - .43 * sin(.91 * center))
    resonance.intensity = .78 * peak * intro
    const curve = 1.02 - relax * .54
    let j = 0
    for (let i = 0; i < N; i++) {
      const x = (i - 24) * .29 + 1.28 - 2.56 * p
      const u = x * 1.03 + p * 3.55
      const pressure = Math.exp(-5.3 * (roll - x) ** 2) * (1 - .7 * relax)
      const beat = 1 + .21 * sin(t * 3.41 - x * 3.8)
      const played = mix(pressure * beat, presses[i], intro)
      const shine = mix(pressure * beat, glints[i], intro)
      const y = -.85 + .34 * sin(u) * curve
      const z = .17 - .105 * x * x - .43 * sin(.91 * x + p * 2)
      tangent.set(1, .35 * cos(u) * curve, -.21 * x - .39 * cos(.91 * x + p * 2)).normalize()
      across.set(0, -.67 + .22 * sin(x + p * 3.45), .79).normalize()
      top.crossVectors(across, tangent).normalize()
      across.crossVectors(tangent, top)
      basis.makeBasis(tangent, top, across)
      origin.set(x, y, z)
      source.position.copy(origin)
      source.quaternion.setFromRotationMatrix(basis)
      source.scale.x = 1 + .02 * x * x
      source.updateMatrix()
      const travel = (.13 + .061 * intro) * played
      action.makeRotationX(travel)
      action.setPosition(0, -mix(.15 * played, .725 * sin(travel), intro), .725 * (cos(travel) - 1) * intro)
      action.premultiply(source.matrix)
      ivory.setMatrixAt(i, action)
      ivory.setColorAt(i, tint.copy(normal).lerp(active, min(1, shine * .96)))
      keyMatrix.makeTranslation(0, -.076, .757)
      lip.setMatrixAt(i, keyMatrix.premultiply(action))
      keyMatrix.makeTranslation(0, -.16, 0)
      feet.setMatrixAt(i, keyMatrix.premultiply(action))
      keyMatrix.makeTranslation(0, .102, -.751)
      rail.setMatrixAt(i, keyMatrix.premultiply(source.matrix))
      if (intro && i >= 18 && i <= 24) launches[i].set(i === 18 ? .145 : 0, .32, -.31).applyMatrix4(source.matrix)
      if (i % 7 !== 2 && i % 7 !== 6) {
        const dip = i === 18 ? sharpPress * intro : 0
        const tilt = .126 * dip + (.13 * pressure * beat) * (1 - intro)
        cap.makeRotationX(tilt)
        cap.setPosition(.145, .161 - .477 * sin(tilt), -.283 + .477 * (cos(tilt) - 1))
        cap.premultiply(source.matrix)
        sharps.setMatrixAt(j, cap)
        sharps.setColorAt(j, tint.copy(normal).lerp(sharpTint, i === 18 ? sharpGlow * intro : 0))
        keyMatrix.makeTranslation(0, .113, .343)
        inlay.setMatrixAt(j++, keyMatrix.premultiply(cap))
      }
    }
    for (const mesh of [ivory, sharps, feet, rail, lip, inlay]) mesh.instanceMatrix.needsUpdate = true
    if (ivory.instanceColor) ivory.instanceColor.needsUpdate = true
    if (sharps.instanceColor) sharps.instanceColor.needsUpdate = true
    keyboard.position.set(-.48 * bringIn, .46 * (1 - rise) + .076 * bringIn, 1.74 * (1 - rise) - .37 * relax - .22 * bringIn)
    keyboard.rotation.set(-.05, -.13 + .22 * p, .26 - .57 * rise + .22 * relax)
    keyboard.updateMatrix()
    track.position.set(.293 - .393 * rise, mix(.128, .267, rise), -.362 - .2 * relax)
    sheet.scale.y = .786 + .214 * rise
    clef.position.set(-1.661 - 1.142 * intro, .518 + .085 * intro + sin(t) * .047, .143)
    clef.rotation.z = .13 - rise * .29
    clef.scale.setScalar(1.116 + .232 * rise)
    for (const { note, x, i } of notes) {
      const fly = ramp(i * .037, .49 + i * .041, p)
      const lift = sin(fly * PI)
      const level = ((i * 3) % 7 - 3) * .086
      note.position.set(x + lift * .39, mix(-.71, .71 + wave(x) + level, fly) + lift * .83 + .05 * sin(t + i), mix(.59, .09 - x * x * .088, fly) + lift * .84)
      note.rotation.set(.1, lift * 2.13 + .19 * sin(i * 2 + t * .6), .2 + lift * sin(i * 2.4) * .51)
      let size = .375 + .754 * fly
      if (intro) {
        const hit = score[i], q = min(1, hit.age / 2.45)
        // A struck note lifts from that precise key, then joins the stave.
        // Once the scroll takes over, all ten follow the original score.
        origin.copy(launches[hit.key]).applyMatrix4(keyboard.matrix).sub(track.position)
        origin.x -= q * (.79 + .18 * sin(i))
        const clearance = max(.36, min(1.355, 1.332 + .156 * sin(i) - origin.y - track.position.y))
        origin.y += mix(1.01, clearance, bringIn) * (1 - (1 - q) ** 2)
        origin.z -= .46 * q
        note.position.lerp(origin, intro)
        size = mix(size, .682 * ramp(.025, .32, q) * (1 - ramp(.62, 1, q)), intro)
      }
      note.visible = size > .002
      note.scale.setScalar(size)
    }
    bloom.position.x = strike
    bloom.material.opacity = mix(.6 + .17 * sin(t * 2.8), .18 + .52 * peak, intro) * (1 - relax * .64)
    for (let i = 0; i < flecks.length; i++) {
      const [x, y, z] = flecks[i]
      const a = (y + p * 1.93 + t * .09) % 1
      const pitch = (score[i % score.length].key - 24) * .29 + 1.28 - .48 * bringIn
      dummy.position.set(mix(roll, pitch - .45 * a, intro) + x * (1 + 1.72 * a - .49 * intro), -.63 + 2.43 * a, z * 1.35 - .81)
      dummy.scale.setScalar(sin(a * PI) * (1 + z * .61) * (1 - relax * .95))
      dummy.updateMatrix()
      sparks.setMatrixAt(i, dummy.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

/** The traveller curtains are pleated meshes, not a screen wipe. Their leading
 * edges are gathered first at the tiebacks and then at the stage floor. */
worlds.theatre = stage => {
  const rand = rng(301)
  const velvet = paper(640, 512, c => {
    const grad = c.createLinearGradient(0, 0, 640, 0)
    for (let j = 0; j < 8; j++) {
      for (const [k, color] of [[0, '#330216'], [.15, '#67031f'], [.47, '#c71732'], [.59, '#e32b36'], [.79, '#95071e'], [.93, '#4e031a']] as const) {
        grad.addColorStop((j + k) / 8, color)
      }
    }
    grad.addColorStop(1, '#37000e')
    c.fillStyle = grad; c.fillRect(0, 0, 640, 512)
    for (let i = 0; i < 25000; i++) {
      c.fillStyle = rand() > .5 ? '#ffb09210' : '#2c001617'
      c.fillRect(rand() * 640, rand() * 512, .6, 8)
    }
    c.fillStyle = '#ffb248'
    c.fillRect(2, 0, 3, 512); c.fillRect(10, 0, 1, 512)
    c.fillRect(0, 485, 640, 3); c.fillRect(0, 494, 640, 1)
    for (let i = 0; i < 640; i += 4) c.fillRect(i, 498, 2, 12)
  })
  const cloth = coat(0xe4cdd7, .14, .62)
  cloth.side = THREE.DoubleSide
  cloth.map = velvet
  const gilt = coat(0xffbf57, .81, .21)
  const drapes = [-1, 1].map(side => {
    const geom = new THREE.PlaneGeometry(1, 1, 128, 28)
    const panel = form(stage, geom, cloth)
    panel.frustumCulled = false
    const braid = node(stage)
    for (let i = 0; i < 3; i++) {
      line(braid, gilt, [[side * .05, -.17 - i * .041, 0], [side * .24, -.25 - i * .041, .17], [side * .77, -.17 - i * .041, .19], [side * 1.53, .42 - i * .041, .06]], .019)
    }
    line(braid, gilt, [[side * .2, -.24, .12], [side * .11, -.41, .26], [side * .16, -.74, .22]], .024)
    orb(braid, gilt, .081, [side * .16, -.76, .23])
    form(braid, new THREE.CylinderGeometry(.056, .106, .27, 21), gilt, [side * .16, -.94, .23])
    batch(braid)
    return { side, geom, braid, panel }
  })
  // A working miniature proscenium: curved apron, turned piers and a
  // sprung gilt crown. The footlights follow the actual cut of the boards.
  const boards = node(stage, [0, -1.75, -.29])
  const wood = coat(0x672932, .197, .349)
  const edge = coat(0x38202c, .316, .258)
  const merlot = coat(0xb21d35, .137, .465)
  const foot = unlit(0xffedb5)
  const forward = (x: number) => 2.38 - .066 * x * x
  const crown = (x: number) => 2.539 - .056 * x * x
  const arch = node(stage)
  for (let i = -10; i <= 10; i++) {
    const x = i * .319, front = forward(x)
    const length = front + 1.18
    box(boards, wood, [.316, .265, length], [x, -.092, front - length / 2], .018)
    box(boards, edge, [.322, .094, length], [x, -.257, front - length / 2], .016)
    orb(boards, foot, .045, [x, .113, front - .124], 12)
    box(boards, gilt, [.116, .072, .122], [x, .069, front - .124], .026)
  }
  for (const y of [-.007, -.215, -.306]) {
    const path: V[] = Array.from({ length: 41 }, (_, i) => {
      const x = (i - 20) * .164
      return [x, y, forward(x) + .026]
    })
    line(boards, gilt, path, .035, 56)
  }
  batch(boards)
  for (const side of [-1, 1]) {
    const x = side * 3.067
    const post = node(arch, [x, 0, 1.312])
    profile(post, wood, [[.202,-1.693],[.199,-1.427],[.147,-1.342],[.114,1.66],[.158,1.729],[.192,2.139]])
    for (const y of [-1.631,-1.529,-1.439,1.685,1.764,2.071]) {
      const size = abs(y) > 1.416 ? .212 : .179
      form(post, new THREE.CylinderGeometry(size, size, .065, 28), gilt, [0, y, 0])
    }
    for (let j = 0; j < 11; j++) {
      const a = j * turn / 11
      line(post, gilt, [[.146*cos(a),-1.397,.146*sin(a)],[.115*cos(a),1.698,.115*sin(a)]], .013)
    }
    orb(post, gilt, .145, [0, 2.241, 0])
    batch(post)
  }
  const valance = new THREE.Shape()
  valance.moveTo(-3.24, crown(-3.24))
  for (let i = 1; i <= 62; i++) {
    const x = 3.24 * (i / 31 - 1)
    valance.lineTo(x, crown(x))
  }
  for (let i = 62; i >= 0; i--) {
    const x = 3.24 * (i / 31 - 1)
    valance.lineTo(x, 1.773 + .069*cos(5.96*x))
  }
  valance.closePath()
  form(arch, new THREE.ExtrudeGeometry(valance, {
    depth: .247, bevelEnabled: true, bevelSize: .039, bevelThickness: .039, bevelSegments: 3,
  }), merlot, [0, 0, 1.339])
  for (const y of [.036,-.076,-.131]) {
    const path: V[] = Array.from({ length: 41 }, (_, i) => {
      const x = (i - 20)*.163
      return [x,crown(x)+y,1.633]
    })
    line(arch,gilt,path,y === .036 ? .049 : .017,65)
  }
  for (let i=-3;i<3;i++) {
    const x=i*1.065
    for (const y of [0,.064]) {
      line(arch,gilt,[[x,1.881+y,1.622],[x+.534,1.728+y,1.617],[x+1.065,1.881+y,1.622]],.018,19)
    }
    orb(arch,gilt,.053,[x,1.863,1.654])
  }
  form(arch, new THREE.CylinderGeometry(.312,.318,.12,48).rotateX(PI/2),edge,[0,2.203,1.617])
  form(arch,new THREE.TorusGeometry(.298,.042,7,48),gilt,[0,2.203,1.689])
  for (let i=0;i<8;i++) {
    const a=turn*i/8
    orb(arch,gilt,.076,[.129*cos(a),2.203+.129*sin(a),1.703],12).scale.set(.751,.751,.71)
  }
  orb(arch,gilt,.135,[0,2.203,1.758])
  batch(arch)
  const moon = form(stage, new THREE.CircleGeometry(1.665, 80), unlit(0xffda8c), [0, -.024, -.946])
  const aureole = halo(stage, 0xff863b, 5.84, 5.94, [0, .11, -1.145], .78)
  const spot = halo(stage, 0xffbb5f, 4.7, .94, [0, -1.61, .24], .76)
  const shafts = [-1, 1].map(side => {
    const map = paper(192, 384, c => {
      const grad = c.createLinearGradient(0, 0, 0, 384)
      grad.addColorStop(0, '#fff3ce'); grad.addColorStop(.71, '#ffb64f60'); grad.addColorStop(1, '#ffab3a00')
      c.fillStyle = grad; c.filter = 'blur(6px)'
      c.beginPath(); c.moveTo(92, -15); c.lineTo(99, -15); c.lineTo(184, 384); c.lineTo(8, 384); c.fill()
    })
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const mesh = pane(stage, mat, 1.877, 4.274, [side * .931, .172, .526])
    mesh.rotation.z = -.45 * side
    return mesh
  })
  const player = node(stage, [0, -1.677, .19])
  const doll = node(player, [0, 1.48, 0])
  const silhouette = coat(0x190d20, .41, .27)
  const pearl = coat(0xffe3ce, .2, .22)
  const torso = node(doll)
  // Tapered cross-sections give the cut-out a real profile under the light.
  function limb(parent: Node, mat: THREE.Material, path: V[], radii: number[]) {
    const curve = new THREE.CatmullRomCurve3(path.map(v))
    const n = 30, sides = 10
    const geom = new THREE.TubeGeometry(curve, n, 1, sides)
    const normal = geom.attributes.normal, pos = geom.attributes.position
    for (let i = 0; i <= n; i++) {
      const x = i / n * (radii.length - 1), j = min(radii.length - 2, Math.floor(x))
      const radius = mix(radii[j], radii[j + 1], x - j)
      const point = curve.getPointAt(i / n)
      for (let k = 0; k <= sides; k++) {
        const a = i * (sides + 1) + k
        pos.setXYZ(a, point.x + radius * normal.getX(a), point.y + radius * normal.getY(a), point.z + radius * normal.getZ(a))
      }
    }
    form(parent, geom, mat)
  }
  limb(player, silhouette, [[0, 0, 0], [-.024, .32, .003], [.001, .56, .046], [.014, .77, .05], [.008, 1.14, 0], [.016, 1.53, 0]], [.018, .046, .075, .065, .116, .121])
  limb(player, pearl, [[0, 0, 0], [-.04, .142, 0], [-.018, .245, .013]], [.019, .064, .052])
  const leg = node(doll, [-.068, 0, -.036])
  limb(leg, silhouette, [[0, 0, 0], [-.32, .01, 0], [-.72, .021, 0], [-.99, .03, 0], [-1.32, .058, 0], [-1.54, .12, 0]], [.122, .12, .077, .081, .046, .009])
  limb(leg, pearl, [[-1.25, .055, 0], [-1.43, .079, 0], [-1.58, .13, 0]], [.054, .05, .009])
  profile(torso, silhouette, [[.079, 0], [.147, .075], [.117, .26], [.168, .485], [.15, .559], [.058, .644], [.049, .794]])
  profile(torso, gilt, [[.152, .057], [.147, .126], [.145, .148]])
  orb(torso, silhouette, .168, [.017, .884, -.01], 28).scale.set(.9, 1.13, .86)
  orb(torso, silhouette, .091, [-.096, 1.026, -.06])
  orb(torso, gilt, .052, [-.046, 1.059, .017])
  for (const side of [-1, 1]) {
    const arm = node(torso, [side * .117, .535, 0])
    limb(arm, silhouette, [[0, 0, 0], [.28 * side, .11, .078], [.54 * side, .24, .14], [.83 * side, .36, .12], [1.01 * side, .41, .11]], [.066, .053, .049, .034, .008])
    orb(arm, gilt, .044, [.815 * side, .353, .118])
    arm.rotation.z = side === 1 ? .15 : -.72
    batch(arm)
  }
  const skirt = node(doll)
  const tutu = coat(0xffbe94, .17, .39)
  tutu.side = THREE.DoubleSide; pearl.side = THREE.DoubleSide
  for (let tier = 0; tier < 3; tier++) {
    const tulle = new THREE.PlaneGeometry(1, 1, 120, 10)
    const pos = tulle.attributes.position, uv = tulle.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i) * turn, d = uv.getY(i)
      const r = .127 + d * (.55 - tier * .051) + .038 * sin(18 * a) * d
      pos.setXYZ(i, r * cos(a), .1 - d * (.23 - tier * .058) + .048 * sin(a * 12) * d, r * sin(a))
    }
    tulle.computeVertexNormals()
    form(skirt, tulle, tier === 1 ? tutu : pearl)
  }
  batch(torso); batch(skirt); batch(leg)
  const dust = copies(stage, new THREE.OctahedronGeometry(.012), foot, 106)
  const grains = Array.from({ length: dust.count }, () => [rand() * 5 - 2.5, rand(), rand() * 1.7 - 1])
  const dummy = new THREE.Object3D()
  let previous = -1
  return (t, p) => {
    const open = ramp(.01, .71, p), turnOut = ramp(.19, .89, p)
    stage.rotation.set(.072 - .114 * open, -.193 + .246 * open + .033 * sin(t * .54), -.041 * (1 - open))
    stage.position.set(.182 * (1 - open), -.14 + .021 * open, 0)
    const gap = .183 + 1.826 * open
    if (previous !== p) {
      previous = p
      for (const { side, geom, braid } of drapes) {
        const pos = geom.attributes.position, uv = geom.attributes.uv
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i), y = uv.getY(i)
          const b = sin(y * PI), fold = sin(u * turn * 8 + .17 * sin(y * 6 + u * 11))
          const centre = gap * (.56 + .409 * b + .117 * (1 - y))
          const x = mix(centre, 3.065, u) + .035 * b * fold
          pos.setXYZ(i, side * x, -1.666 + 3.629 * y + .047 * fold * (1 - b) + open * .304 * (1 - u) ** 3, 1.065 + .143 * fold + .129 * b)
        }
        pos.needsUpdate = true
        geom.computeVertexNormals()
        braid.position.set(side * gap, .27, 1.53)
        braid.scale.setScalar(.179 + .518 * open)
      }
    }
    // A draught parts the curtain at the hem. Pin the leading edges to the
    // overhead rail and carry the tiebacks with the cloth, not the camera.
    const prelude = 1 - ramp(.01, .37, p)
    const glimpse = prelude * (.5 - .5 * cos(1.34 * t)) ** 1.75
    for (const { side, panel, braid } of drapes) {
      const shift = side * (.014 * prelude + .084 * glimpse * (1 + side * .14 * sin(1.34 * t)))
      const angle = shift / 4.2
      panel.rotation.z = angle
      panel.position.x = shift
      braid.position.set(shift + side * gap * cos(angle) - .27 * sin(angle), .27 * cos(angle) + side * gap * sin(angle), 1.53)
      braid.rotation.z = angle
    }
    player.rotation.y = -1.06 + turnOut * 1.19 + .041 * sin(t * .81) + .39 * glimpse
    torso.rotation.z = -.05 - .54 * turnOut + .12 * glimpse
    leg.rotation.z = mix(1.33, -.29, turnOut) + .047 * sin(t)
    skirt.rotation.set(.14, p * 1.91 + t * .1, -.17 - .24 * turnOut)
    player.scale.setScalar(1.084 + .117 * open)
    moon.scale.setScalar(.63 + .37 * open)
    aureole.material.opacity = .46 + .25 * open
    spot.material.opacity = .23 + .46 * open + .22 * glimpse
    shafts.forEach((shaft, i) => {
      shaft.rotation.z = (i ? -1 : 1) * (.76 - .35 * open + .033 * sin(t + i))
      shaft.material.opacity = .33 + .29 * open
    })
    for (let i = 0; i < grains.length; i++) {
      const [x, y, z] = grains[i]
      const f = (y + t * .034 + p * .33) % 1
      dummy.position.set(x + sin(t + z * 4) * .104, -1.66 + f * 3.53, z)
      dummy.scale.setScalar(sin(f * PI) * (1 + z * .5))
      dummy.updateMatrix(); dust.setMatrixAt(i, dummy.matrix)
    }
    dust.instanceMatrix.needsUpdate = true
  }
}

/** The rush of the lanes, a brass chronometer and a runner crossing a real
 * cloth finish line. The counter, stride and rip all reverse with the scroll. */
worlds.sport = stage => {
  const rand = rng(272)
  const arena = node(stage)
  const laneMap = paper(1024, 1792, c => {
    c.fillStyle = '#a1272b'; c.fillRect(0, 0, 1024, 1792)
    for (let j = 0; j < 7; j++) {
      const w = 1024 / 7, x = j * w
      c.fillStyle = ['#9e2033', '#ba2631', '#ca3429', '#e34527', '#c73529', '#b42730', '#991c34'][j]
      c.fillRect(x, 0, w, 1792)
      c.fillStyle = '#ffead2'; c.fillRect(x, 0, 4, 1792)
      c.textAlign = 'center'; c.font = 'italic 900 89px Arial'
      for (const y of [233, 871, 1483]) {
        c.fillText(String(j + 1), x + w / 2, y)
        c.fillRect(x + 5, y + 26, w - 5, 6)
      }
      for (let i = 0; i < 17; i++) c.fillRect(x + 5, 66 + i * 105, i % 4 === 0 ? 31 : 12, 3)
    }
    for (let i = 0; i < 40000; i++) {
      c.fillStyle = rand() > .5 ? '#ffecd52d' : '#1a061629'
      c.fillRect(rand() * 1024, rand() * 1792, rand() * 3, 1 + rand() * 2.5)
    }
  })
  laneMap.wrapT = THREE.RepeatWrapping
  laneMap.repeat.set(1, .851)
  const road = pane(arena, printed(laneMap), 13.3, 12.12, [0, -1.38, 0])
  road.rotation.x = -PI / 2
  const audience = node(arena)
  const light = unlit(0xfff0c3), steel = coat(0x153844, .343, .387)
  const gold = coat(0xffbd59,.685,.271), mint = coat(0x16897d,.32,.271)
  const ivory = coat(0xf4dcc0,.086,.371), coral = coat(0xe34523,.11,.364)
  const lanes = coat(0x9f252c,.18,.298)
  box(audience, lanes, [13.42,.438,12.213], [0,-1.605,0],.17)
  box(audience, gold, [13.36,.134,12.14], [0,-1.814,0],.06)
  box(audience, steel, [13.17,.239,12.07], [0,-1.955,0],.102)
  for (const side of [-1, 1]) {
    const x = side*6.53
    for (let j=0;j<3;j++) {
      const row = x + side*(.421+j*.554)
      const depth = 9.67 - j*1.262
      box(audience, steel, [.688,1.26+j*.516,depth], [row,-1.361+j*.256,-1.248],.091)
      for (let i=0;i<10-j;i++) {
        const seat = -5.567 + i*.868 + j*.324
        box(audience,(i+j)%3 ? mint : ivory, [.489,.246,.737], [row,-.701+j*.464,seat],.091)
      }
      box(audience, gold, [.069,.079,depth-.069], [row+.253*side,-.583+j*.475,-1.248],.038)
    }
    const rack = node(arena,[side*6.571,3.54,-3.506])
    box(audience, steel, [.178,5.578,.178],[side*6.571,1.094,-3.506],.044)
    rack.rotation.set(.193,-side*.451,-.129*side)
    box(rack,steel,[2.591,1.409,.27],[0,0,0],.126)
    for (let j=-3;j<=3;j++) for(let i=-1;i<=1;i++) {
      box(rack,light,[.241,.269,.093],[.334*j,.369*i,.163],.028)
    }
    halo(rack,0xffcb74,3.23,2.411,[0,0,.235],.358)
    batch(rack)
    box(audience,steel,[.129,5.85,.169],[side*2.013,1.514,-5.36])
    box(audience,gold,[.177,.11,.205],[side*2.013,3.407,-5.36])
  }
  batch(audience)
  const ribbon = paper(1536, 104, c => {
    c.fillStyle = '#ffe290'; c.fillRect(0, 0, 1536, 104)
    c.fillStyle = '#1b1a25'; c.setLineDash([6, 3]); c.lineWidth = 2; c.strokeStyle = '#453f20'
    c.strokeRect(4, 4, 1528, 96)
    c.font = 'italic 900 82px Arial'; c.textAlign = 'center'
    for (const x of [379,1157]) {
      c.fillText('ФИНИШ', x, 81)
      for (const d of [-1,1]) for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
        if ((i+j)%2) c.fillRect(x + d*223 + 18*i, 14 + j*19, 19, 19)
      }
    }
  })
  const tape = printed(ribbon)
  const halves = [-1, 1].map(side => {
    const geom = new THREE.PlaneGeometry(1, 1, 65, 12)
    const uv = geom.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, .5 + uv.getX(i) * side * .5)
    const piece = form(arena, geom, tape)
    piece.frustumCulled = false
    return { side, geom }
  })
  const marker = node(arena)
  for (const side of [-1, 1]) {
    box(marker, steel, [.089, 2.847, .1], [side * 5.22, .049, 0])
    box(marker, light, [.115, .085, .132], [side * 5.22, 1.37, 0])
  }
  box(marker, light, [13.3, .017, .14], [0, -1.369, 0])
  batch(marker)
  const board = node(arena, [0, 4.397, -5.34])
  board.scale.setScalar(.796)
  box(board, gold, [7.167, 2.651, .179], [0,0,-.203], .085)
  box(board, steel, [7.03, 2.49, .24], [0, 0, -.16], .095)
  const neon = unlit(0xffb345)
  const digits: THREE.Mesh[][] = []
  for (const x of [-2.26, -.88, .88, 2.26]) {
    const segments = []
    for (const y of [.8, 0, -.8]) segments.push(box(board, neon, [.9, .128, .039], [x, y, 0]))
    for (const dx of [-.47, .47]) for (const y of [.4, -.4]) segments.push(box(board, neon, [.125, .665, .039], [x + dx, y, 0]))
    digits.push(segments)
  }
  orb(board, neon, .141, [0, -.76, 0])
  const segMask = ['023456', '56', '01245', '01256', '1356', '01236', '012346', '056', '0123456', '012356']
  const confetti = copies(arena, new THREE.BoxGeometry(.061, .12, .007), unlit(0xffffff), 171)
  const shards = Array.from({ length: confetti.count }, (_, i) => {
    confetti.setColorAt(i, new THREE.Color([0x19bda5, 0x196467, 0xfa4435, 0xffad39][i % 4]))
    return [rand() * 2 - 1, rand() * 2 - 1, rand(), rand()]
  })
  // Lacquered, articulated running figure. The head and shoulders lead,
  // the knee folds on the return stride, the hands counter the forward foot.
  const runner = node(arena)
  runner.scale.setScalar(1.206)
  const hips = node(runner)
  const trunk = node(hips)
  const lacquer = coat(0x0b4650,.218,.221)
  const copper = coat(0xb66434,.448,.332)
  profile(trunk,mint,[[.326,0],[.427,.126],[.338,.376],[.437,.804],[.517,1.013],[.398,1.137],[.161,1.207]])
  profile(trunk,ivory,[[.347,.386],[.391,.612],[.403,.657]])
  orb(trunk,steel,.439,[0,.034,0]).scale.set(1.087,.693,.833)
  form(trunk,new THREE.CylinderGeometry(.132,.178,.387,14),copper,[0,1.259,0])
  orb(trunk,copper,.316,[0,1.535,.042],25).scale.set(.937,1.15,.995)
  orb(trunk,lacquer,.341,[0,1.714,.015],22).scale.set(1,.681,1)
  orb(trunk,coral,.347,[0,1.681,.151],19).scale.set(1,.157,1.215)
  line(trunk,gold,[[-.279,1.581,.163],[0,1.572,.365],[.279,1.581,.163]],.037)
  const bib = paper(128,128,c => {
    c.fillStyle='#ffedd2'; c.fillRect(0,0,128,128)
    c.fillStyle='#17404c'; c.font='italic 900 102px Arial'; c.textAlign='center'
    c.fillText('7',64,99)
  })
  pane(trunk,printed(bib),.46,.463,[0,.796,.473]).rotation.x=.219
  const limbs = [-1,1].map(side => {
    const upper=node(hips,[side*.232,.018,0])
    const lower=node(upper,[0,-.923,0])
    const shoe=node(lower,[0,-.892,0])
    const shoulder=node(trunk,[side*.479,1.016,0])
    const elbow=node(shoulder,[0,-.736,0])
    profile(upper,lacquer,[[.119,-.954],[.159,-.744],[.207,-.272],[.209,0]],20)
    orb(upper,steel,.144,[0,-.921,0])
    profile(lower,copper,[[.077,-.876],[.113,-.538],[.143,-.208],[.115,0]],18)
    profile(lower,ivory,[[.091,-.876],[.111,-.722],[.126,-.598]],17)
    orb(shoe,coral,.171,[0,-.032,.121]).scale.set(.883,.821,1.942)
    orb(shoe,ivory,.168,[0,-.112,.132]).scale.set(.902,.326,1.969)
    orb(shoulder,mint,.183,[0,0,0])
    profile(shoulder,mint,[[.136,-.306],[.173,-.088],[.174,0]],21)
    profile(shoulder,copper,[[.085,-.741],[.137,-.282]],17)
    orb(shoulder,copper,.099,[0,-.736,0])
    profile(elbow,copper,[[.076,-.645],[.099,-.168],[.087,0]],16)
    orb(elbow,copper,.122,[0,-.666,0]).scale.set(.821,1.364,.847)
    return {side,upper,lower,shoe,shoulder,elbow}
  })
  const contact=halo(arena,0x390e21,2.222,3.354,[0,-1.35,0],.46)
  contact.rotation.x=-PI/2
  contact.material.blending=THREE.NormalBlending
  const dummy = new THREE.Object3D()
  let previous = -1
  return (t,p) => {
    const through=ramp(.57,.801,p)
    const breath=sin(t*1.67)
    const changed=p!==previous
    const wind=.116+.652*(1-ramp(.015,.32,p))
    previous=p
    const stride=p*11.37+.53
    const run=-3.587+8.857*p-.319*through
    const travel=-.947+3.374*p
    const strain=ramp(.44,.637,p)
    laneMap.offset.y=p*.79
    marker.position.z=travel
    arena.rotation.set(.372-.089*sin(p*PI),.336-.638*p+.027*sin(t*.463),.012*sin(p*23)-.029*sin(p*turn))
    arena.scale.x=.881+.014*sin(p*PI)
    arena.position.y=-.483+.064*cos(stride*2)
    board.rotation.y=-arena.rotation.y*.77
    board.rotation.x=-arena.rotation.x*.61
    runner.position.set(.103*sin(stride),-1.351,run)
    contact.position.z=run
    let ground = 0
    trunk.rotation.set(.263+.129*strain-.247*through+.014*breath,.217*cos(stride),.069*sin(stride))
    for (const {side,upper,lower,shoe,shoulder,elbow} of limbs) {
      const angle=stride+(side===1 ? PI : 0)
      const drive=sin(angle)
      const fold=.216+.981*max(0,-cos(angle))
      upper.rotation.x=-.339-.684*drive
      lower.rotation.x=fold
      shoe.rotation.x=.114-(upper.rotation.x+fold)*.622
      const leg = .923*cos(upper.rotation.x)+.892*cos(upper.rotation.x+fold)
      ground = max(ground,leg+.157)
      shoulder.rotation.set(.748*drive-.232-.643*through,.067*side,side*(.164+.895*through+.023*breath))
      elbow.rotation.set(-1.183+.294*drive+.411*through,0,side*(.119+.376*through))
    }
    hips.position.y=ground+.141*sin(stride)**2+.014*breath
    if (changed) {
      const time = String(987 + Math.round(243 * min(1, p / .66))).padStart(4, '0')
      digits.forEach((list, i) => list.forEach((segment, j) => { segment.visible = segMask[Number(time[i])].includes(String(j)) }))
    }
    for (const { geom, side } of halves) {
      const uv = geom.attributes.uv, pos = geom.attributes.position
      for (let i = 0; i < uv.count; i++) {
        const u = abs(uv.getX(i) - .5) * 2, h = uv.getY(i) - .5
        const reach = 1 - u
        // A gust crosses the unbroken cloth. Signed coordinates agree at the
        // seam and amplitude is zero at both stakes, even on reverse scroll.
        const phase = side * u * 6.7 - 2.94 * t
        const gust = wind * (1 - u * u)
        const flutter = sin(p * 16 + u * 7) * reach + gust * (.91 * sin(phase) + .29 * cos(phase * 2 + h))
        const tear = sin(h * 31) * .037 * through * reach ** 9
        const lift = sin(through * PI) * (1.163 + .194 * flutter)
        pos.setXYZ(i,
          side * (u * 5.22 + 3.71 * through * reach + tear),
          .945 + h * .822 + .119 * flutter + side * (.111 * u + lift * reach) - .197 * strain * reach,
          travel + .135 * flutter + (.045 + .323 * strain) * reach ** 2 + .693 * sin(u * 15) * through * reach + gust * (.213 + .317 * h) * cos(phase))
      }
      pos.needsUpdate = true
    }
    if (!changed) return
    const burst = ramp(.57, 1, p)
    confetti.visible = burst > 0
    for (let i = 0; i < shards.length; i++) {
      const [x, y, z, k] = shards[i]
      dummy.position.set(x * (1 + burst * 5.1), .2 + y * burst * 2.712 + 1.511 * sin(burst * PI) + .093 * burst, 2.3 + z * 2.1 - burst * k * 5)
      dummy.rotation.set(7 * k + burst * 7, 9.2 * z + burst * 5, x + burst * k * 9)
      dummy.scale.setScalar(min(1, burst * 7) * (.35 + k))
      dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix)
    }
    confetti.instanceMatrix.needsUpdate = true
  }
}

/** One household passes a light to the next. The heart only exists when we
 * stand far enough back. The residents, lamps and plants are hand-cut cels. */
worlds.volunteering = stage => {
  const rand = rng(3379)
  const street = node(stage)
  const block = node(street)
  const exterior = coat(0x224b56, .12, .519), metal = coat(0x102936, .427, .337)
  const sill = coat(0x53908a, .219, .417)
  const glow = unlit(0xffcd6b)
  const pattern = [
    '01110001110', '11111011111', '11111111111',
    '11111111111', '01111111110', '00111111100',
    '00011111000', '00001110000', '00000100000',
  ]
  const rooms = Array.from({ length: 5 }, (_, i) => printed(paper(192, 180, c => {
    const grad = c.createRadialGradient(87, 97, 8, 92, 83, 132)
    grad.addColorStop(0, '#fff0b0'); grad.addColorStop(.52, '#ffb638'); grad.addColorStop(1, '#f76c34')
    c.fillStyle = grad; c.fillRect(0, 0, 192, 180)
    c.fillStyle = '#e87335'
    c.beginPath(); c.moveTo(0, 0); c.lineTo(45, 0); c.bezierCurveTo(48, 71, 13, 114, 39, 180); c.lineTo(0, 180); c.fill()
    c.beginPath(); c.moveTo(192, 0); c.lineTo(143, 0); c.bezierCurveTo(148, 48, 181, 111, 164, 180); c.lineTo(192, 180); c.fill()
    c.fillStyle = '#632134'
    if (i !== 0) {
      c.fillRect(55, 0, 2, 33)
      c.beginPath(); c.moveTo(46, 26); c.lineTo(66, 26); c.lineTo(79, 45); c.lineTo(33, 45); c.fill()
    }
    const ellipse = (x: number, y: number, a: number, b: number, angle = 0) => {
      c.beginPath(); c.ellipse(x, y, a, b, angle, 0, turn); c.fill()
    }
    c.fillStyle = '#32172b'
    for (let j = 0; j < 5; j++) ellipse(143 + sin(j * 3) * 9, 134 - j * 5, 6, 14, (j % 2 ? 1 : -1) * .46)
    c.fillRect(131, 146, 26, 34)
    if (i !== 4) {
      const x = i === 3 ? 115 : 67
      ellipse(x, 86, 15, 19, .23)
      if (i % 2 === 0) ellipse(x - 12, 72, 10, 10)
      c.fillRect(x - 5, 98, 11, 12)
      ellipse(x, 155, 21, 52)
      c.lineCap = 'round'; c.strokeStyle = '#32172b'; c.lineWidth = 9
      if (i !== 0) {
        c.beginPath(); c.moveTo(x + 11, 113); c.lineTo(x + 32, 127); c.lineTo(x + 42, 91 - (i % 2) * 37); c.stroke()
      }
    }
    c.fillStyle = '#432337'; c.fillRect(0, 33, 192, 4)
    if (i > 0) c.fillRect(i % 2 ? 94 : 121, 0, 4, 180)
  })))
  const shell = node(block)
  const brass = coat(0xf0b657,.712,.226), plaster = coat(0xffe6c1,.113,.363)
  const berry = coat(0xab302a,.136,.398), fir = coat(0x156558,.132,.386)
  box(shell, exterior, [5.66, 4.54, .9], [0, -.18, -.51])
  box(shell, metal, [5.81, .137, 1.1], [0, 2.084, -.47])
  box(shell, plaster, [5.75, .063, 1.08], [0, 2.163, -.47])
  box(shell, brass, [5.78,.036,1.103],[0,2.046,-.46])
  for (const x of [-2.197,0,2.197]) {
    const roof = new THREE.ConeGeometry(.647,.651,4)
    roof.rotateY(PI/4).scale(1.262,1,1.119)
    form(shell,roof,berry,[x,2.491,-.497])
    orb(shell,brass,.066,[x,2.814,-.497])
  }
  for (const x of [-2.734, -1.239, 1.239, 2.734]) box(shell, metal, [.048, 4.528, .081], [x, -.18, -.011])
  for (const x of [-1.76, 1.77]) {
    box(shell, exterior, [.29, .41, .32], [x, 2.267, -.6])
    box(shell, metal, [.384, .072, .403], [x, 2.47, -.6])
  }
  for (let i = 0; i < 9; i++) box(shell, metal, [5.648, .032, .088], [0, 1.76 - i * .435 - .23, .003])
  const glass = unlit(0x193346)
  const nodes: { x: number; y: number; start: number; style: number; slot: number; boundary: boolean }[] = []
  const counts = Array(5).fill(0)
  for (let j = 0; j < 9; j++) for (let i = 0; i < 11; i++) {
    const x = (i - 5) * .496, y = (4 - j) * .435
    box(shell, metal, [.393, .365, .059], [x, y, -.008])
    box(shell, glass, [.349, .313, .021], [x, y, .025])
    box(shell, sill, [.424, .039, .107], [x, y - .18, .027])
    if (pattern[j][i] === '0') continue
    const style = i === 5 && j === 4 ? 0 : 1 + Math.floor(4 * rand())
    nodes.push({
      x, y, style, slot: counts[style]++,
      // Neighbours first answer across the diagonal stairwell. Only the
      // last few responses make the second lobe and the tip legible.
      start: style ? min(.753, .216 + .046 * sqrt(x*x + y*y) + .119 * abs(.84*x - y) + rand() * .113) : -.18,
      boundary: pattern[j - 1]?.[i] !== '1' || pattern[j + 1]?.[i] !== '1' || pattern[j][i - 1] !== '1' || pattern[j][i + 1] !== '1',
    })
  }
  // A real street level beneath the picture, with a canopy and lit lobby.
  box(shell, exterior, [5.66, .262, .9], [0, -2.539, -.51])
  box(shell, exterior, [5.749, .167, 1.169], [0, -2.701, -.104], .043)
  box(shell, sill, [5.778, .049, 1.191], [0, -2.627, -.103])
  box(shell, brass, [5.781,.048,1.176],[0,-2.712,-.107],.02)
  box(shell, exterior, [1.315,.166,.428],[0,-2.661,.56],.061)
  box(shell, sill, [1.132,.131,.28],[0,-2.556,.369],.047)
  box(shell, metal, [.85, .061, .31], [0, -2.015, .048])
  for (const side of [-1, 1]) {
    box(shell, glow, [.232, .51, .048], [side * .13, -2.344, -.039])
    box(shell, metal, [.018, .16, .051], [side * .039, -2.374, -.002])
    for (let j = 0; j < 4; j++) box(shell, glass, [.351, .298, .043], [side * (.743 + j * .496), -2.314, -.036])
  }
  batch(shell)
  // The window we start in *is* the central pane of the final heart.
  // Its shutters fold to the sides as the whole street comes into view.
  const window = node(street)
  const woodwork = node(window)
  const mullions = node(woodwork)
  pane(window,rooms[0],.349,.313,[0,0,.041])
  const upper = new THREE.Shape()
  upper.moveTo(-.176,.154)
  upper.absarc(0,.154,.176,PI,0,true)
  upper.closePath()
  form(mullions,new THREE.ShapeGeometry(upper,31),glow,[0,0,.036])
  for (const [radius, gauge, color, z] of [
    [.197,.028,exterior,.028],[.183,.007,brass,.059],[.211,.008,brass,.055],
  ] as const) {
    form(mullions,new THREE.TorusGeometry(radius,gauge,9,65,PI),color,[0,.154,z])
  }
  for (let i=1;i<6;i++) {
    const a=PI*i/6
    line(mullions,brass,[[0,.155,.05],[.174*cos(a),.155+.174*sin(a),.05]],.0036)
  }
  orb(mullions,metal,.027,[0,.154,.053])
  orb(mullions,brass,.017,[0,.154,.077])
  box(mullions,exterior,[.411,.014,.025],[0,.157,.045],.004)
  box(mullions,plaster,[.482,.032,.073],[0,-.173,.069],.009)
  box(mullions,brass,[.449,.009,.063],[0,-.193,.064],.003)
  box(mullions,exterior,[.393,.029,.039],[0,-.201,.039],.011)
  const shutters = [-1,1].map(side => {
    box(mullions,exterior,[.044,.327,.072],[side*.195,-.002,.024],.008)
    box(mullions,brass,[.006,.327,.007],[side*.181,-.002,.061])
    const panel=node(woodwork,[side*.215,0,.019])
    box(panel,exterior,[.158,.317,.024],[side*.087,0,0],.008)
    for (let i=0;i<11;i++) {
      box(panel,sill,[.129,.017,.007],[side*.086,-.113+.0227*i,.013],.002).rotation.x=.073
    }
    for (const y of [-.102,.102]) {
      form(panel,new THREE.CylinderGeometry(.009,.009,.051,12),brass,[0,y,.008])
      box(panel,brass,[.056,.009,.013],[side*.029,y,.019])
    }
    batch(panel)
    return {panel,side}
  })
  batch(mullions)
  const lights = rooms.map((mat, i) => copies(block, new THREE.PlaneGeometry(.349, .313), mat, counts[i]))
  lights[0].visible=false
  // The heart is passed from a hand, not printed on the glass. Work in the
  // resident's original paper coordinates so the shoulder never comes loose.
  const sleeve = unlit(0x32172b)
  const arm = node(window, [-18 * .349 / 192, -23 * .313 / 180, .044])
  arm.scale.set(.349 / 192, .313 / 180, .00176)
  line(arm, sleeve, [[0, 0, 0], [21, -14, 0]], 4.5)
  orb(arm, sleeve, 4.5, [0, 0, 0], 10)
  const elbow = node(arm, [21, -14, 0])
  line(elbow, sleeve, [[0, 0, 0], [10, 36, 0]], 4.5)
  orb(elbow, sleeve, 4.5, [0, 0, 0], 10)
  orb(elbow, sleeve, 4.5, [10, 36, 0], 10)
  batch(arm); batch(elbow)
  // Keep the bevel clear of the glass even when the wrist turns edge-on.
  const lantern = node(elbow, [10, 40, 6])
  const cut = new THREE.Shape()
  cut.moveTo(0, 0)
  cut.bezierCurveTo(-55, 36, -10, 53, 0, 30)
  cut.bezierCurveTo(18, 54, 44, 30, 0, 0)
  form(lantern, new THREE.ExtrudeGeometry(cut, { depth: 2, bevelSize: .75, bevelThickness: .65, bevelSegments: 2 }), unlit(0xfff9bd))
  const ember = halo(lantern, 0xffc15e, 114, 100, [0, 19, 5], .35)
  const gold = new THREE.Color(0xffffff), blush = new THREE.Color(0xff6968), shade = new THREE.Color()
  const outside = node(block)
  // Terraced houses and two trees finish the silhouette on paper.
  for (const side of [-1, 1]) {
    for (let j=0;j<2;j++) {
      const house=node(outside,[side*(3.52+.997*j),-2.742,-1.286-.667*j])
      const height=(side>0 ? 4.529 : 3.876)-j*1.297
      const width=1.589-.339*j
      house.rotation.y=-side*.397
      box(house,j ? sill : exterior,[width,height,1.251],[0,height*.5,0],.076)
      box(house,metal,[width+.075,.137,1.314],[0,height+.01,0],.028)
      box(house,plaster,[width+.089,.053,1.334],[0,height+.084,0],.026)
      box(house,j ? berry : brass,[.262,.365,.382],[.146*side,height+.221,0],.025)
      for(let y=.343;y<height-.163;y+=.447)for(let k=-1;k<=1;k++) {
        const x=k*(width-.459)/2
        box(house,rand()>.777 ? glow : glass,[.249,.272,.037],[x,y,.631])
        box(house,sill,[.304,.027,.059],[x,y-.151,.641])
      }
      batch(house)
    }
    const lamp = node(outside, [side * 2.649, -2.631, .61])
    line(lamp, metal, [[0, 0, 0], [0, 1.291, 0], [-.08 * side, 1.463, 0], [-.32 * side, 1.499, 0]], .041)
    orb(lamp, glow, .108, [-.32 * side, 1.407, 0])
    form(lamp, new THREE.CylinderGeometry(.056, .155, .101, 16), metal, [-.32 * side, 1.514, 0])
    halo(lamp, 0xff9f3f, 1.18, 1.18, [-.32 * side, 1.407, .1], .64)
    const tree = node(outside,[side*3.418,-2.681,.169])
    form(tree,new THREE.CylinderGeometry(.133,.151,.647,9),metal,[0,.332,0])
    for(let i=0;i<3;i++) {
      const r=.596-.111*i
      form(tree,new THREE.ConeGeometry(r,1.297,13),fir,[0,.985+i*.443,0])
      form(tree,new THREE.ConeGeometry(r*.831,1.091,13),plaster,[0,1.182+i*.443,0])
    }
    orb(tree, brass, .081,[0,2.612,0])
    batch(tree)
  }
  batch(outside)
  const glowA = halo(window, 0xff721d, .431, .498, [0, 0, .104], .68)
  const glowB = halo(block, 0xff763e, 6.36, 5.29, [0, .04, .23], .36)
  const reflection = halo(window, 0xffb03f, .52, .083, [0, -.171, .085], .48)
  const snow = copies(block, new THREE.OctahedronGeometry(.012), unlit(0xffe6c8), 75)
  const grains = Array.from({ length: snow.count }, () => [rand() * 7.832 - 3.916, rand(), rand() * 1.961])
  // At the opening focal distance most of the street snow is behind the lens.
  // A sparse second depth layer passes through the light nearest the window.
  const near = copies(window, new THREE.OctahedronGeometry(.0051), unlit(0xffe4bd), 21)
  const flakes = Array.from({ length: near.count }, () => [rand() * .703 - .359, rand(), rand()])
  const dummy = new THREE.Object3D()
  let previous = -1
  return (t, p) => {
    const retreat = ramp(.057,.346,p)
    const unfold = ramp(.054,.326,p)
    street.rotation.set(.078 - .091 * retreat, -.196 + .247 * retreat + .038 * sin(.531*t), -.051 * (1 - retreat))
    street.position.set(.298*(1-retreat),-.611*(1-retreat)+.051*retreat,.103)
    window.scale.setScalar(mix(8.984,1,retreat))
    window.position.z=.591*(1-retreat)
    woodwork.scale.setScalar(1-.999*ramp(.209,.334,p))
    woodwork.visible=p<.331
    for(const {panel,side} of shutters) {
      panel.rotation.y=side*(.511+.245*sin(t*.891)+.91*ramp(.06,.274,p))
    }
    block.scale.setScalar(.001+.999*unfold)
    block.position.z=-1.751*(1-unfold)
    block.visible=unfold>.021
    if (p !== previous) {
      previous = p
      for (const { x, y, start, style, slot, boundary } of nodes) {
        const a = ramp(start, start + .081, p)
        dummy.position.set(x, y - .143 * (1 - a), .041)
        dummy.scale.set(1, max(.0001, a), 1)
        dummy.updateMatrix()
        lights[style].setMatrixAt(slot, dummy.matrix)
        // The last thank-you travels from the tip back up both sides.
        const rim = boundary ? ramp(.672 + .041 * y, .807 + .041 * y, p) : 0
        lights[style].setColorAt(slot, shade.copy(gold).lerp(blush, rim))
      }
      for (const mesh of lights) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    const closeUp = 1 - ramp(.039, .272, p)
    const offer = closeUp * (.5 - .5 * cos(1.38 * t + .35 * sin(1.38 * t)))
    arm.rotation.z = -.18 * closeUp + .45 * offer
    elbow.rotation.z = -.36 * closeUp + .16 * offer
    lantern.rotation.set(-.034 * offer, .174 * closeUp - .34 * offer, .38 * closeUp - .29 * offer)
    lantern.scale.setScalar(1 - .12 * closeUp + .166 * offer)
    ember.material.opacity = .12 + .35 * offer
    glowA.material.opacity = (.071 + .076 * offer + .037 * sin(t * 1.7)) * (1 - retreat)
    glowA.position.set(.138 * closeUp - .16 * offer, .073 * offer, .162)
    glowA.scale.setScalar(1 - .25 * closeUp + .26 * offer)
    reflection.position.x = .112 - .124 * offer
    reflection.material.opacity = .084 * closeUp + .209 * offer
    glowB.material.opacity = .24 * ramp(.22, .72, p)
    for (let i = 0; i < grains.length; i++) {
      const [x, y, z] = grains[i]
      const f = (y + p * .41 + t * .053) % 1
      dummy.position.set(x + sin(t * .74 + z) * .17, 2.73 - f * 5.26, z)
      dummy.scale.setScalar(.23 + .66 * sin(f * PI))
      dummy.updateMatrix(); snow.setMatrixAt(i, dummy.matrix)
    }
    snow.instanceMatrix.needsUpdate = true
    near.visible = closeUp > 0
    if (near.visible) {
      for (let i = 0; i < flakes.length; i++) {
        const [x, y, z] = flakes[i]
        const f = (y + t * (.084 + .117 * z)) % 1
        dummy.position.set(x + sin(t * 1.3 + i) * .026 - .021 * f, .353 - .562 * f, .034 + z * .059)
        const radius = closeUp * (.221 + .348 * z) * sin(PI * f)
        dummy.scale.set(radius * (.29 + .71 * abs(sin(2.45 * t + i))), radius, radius * .57)
        dummy.updateMatrix(); near.setMatrixAt(i, dummy.matrix)
      }
      near.instanceMatrix.needsUpdate = true
    }
  }
}

/** A load test, first from the deck and then in elevation. The moving axle,
 * deflected span and staggered test lights all share the same abscissa. */
worlds.projects = stage => {
  const rand = rng(973)
  const g = node(stage)
  const steel = coat(0xc73520, .317, .286), edge = coat(0xff8a43, .23, .374)
  const black = coat(0x171929, .32, .41), amber = unlit(0xffb948)
  const fog = coat(0x456473, .269, .44), silver = coat(0x9ca99e, .589, .317)
  const road = node(g)
  const towers = node(g)
  const wires = node(g)
  const L = 1.81, ground = -.415
  const deckLength = 9.6
  const hangers: V[] = []
  // Subdivide every longitudinal member, including the asphalt. Otherwise the
  // hangers deflect but a four-corner deck stays perfectly rigid.
  function span(mat: THREE.Material, h: number, depth: number, y: number, z: number) {
    // Keep the vertex elevations in bridge coordinates even for a finish
    // used just once (those parts are not transformed by the batch pass).
    form(road, new THREE.BoxGeometry(deckLength, h, depth, 84).translate(0, y, z), mat)
  }
  // Fine aggregate and flush construction seams give the inspection beam
  // something to rake across even at deck level.
  const asphalt = coat(0x48445a, .09, .78)
  const aggregate = rng(187)
  asphalt.map = paper(1024, 144, c => {
    const fall = c.createLinearGradient(0, 0, 0, 144)
    fall.addColorStop(0, '#807d80'); fall.addColorStop(.24, '#eeeef7')
    fall.addColorStop(.70, '#dddce2'); fall.addColorStop(1, '#9897ae')
    c.fillStyle = fall; c.fillRect(0, 0, 1024, 144)
    for (let k = 0; k < 7800; k++) {
      c.fillStyle = aggregate() > .5 ? '#0b08144d' : '#ffffff79'
      c.fillRect(aggregate() * 1024, aggregate() * 144, .4 + 1.2 * aggregate(), .8)
    }
    for (let k = 0; k < 11; k++) {
      c.fillStyle = '#14112773'; c.fillRect(47 + k * 93, 0, 1.1, 144)
      c.fillStyle = '#ffffff6b'; c.fillRect(48 + k * 93, 0, 1, 144)
    }
  })
  span(asphalt, .149, 1.23, ground - .074, 0)
  for (let i = -16; i <= 16; i++) box(road, amber, [.153, .0076, .024], [i * .285, ground + .007, 0])
  const cableHeight = (x: number) => abs(x) <= L ? .173 + 1.588 * (x / L) ** 2 : -.25 + 2.011 * ((4.37 - abs(x)) / (4.37 - L)) ** 1.66
  for (const side of [-1, 1]) {
    const z = .596 * side
    span(steel, .15, .076, ground - .081, z)
    span(edge, .029, .091, ground - .015, z)
    span(amber, .013, .018, ground + .136, z)
    span(silver, .024, .023, ground + .118, z)
    for (let i = -24; i <= 24; i++) box(road, steel, [.026, .184, .024], [i * .196, ground + .04, z])
    for (let i = -20; i <= 20; i++) {
      const x = i * .205, y = cableHeight(x)
      if (abs(abs(x) - L) > .106) {
        line(wires, silver, [[x, ground, z], [x, y, z]], .014)
        hangers.push([x, y, z])
      }
    }
    for (const [a, b] of [[-4.37, -L], [-L, L], [L, 4.37]]) {
      const pts: V[] = []
      for (let i = 0; i <= 28; i++) {
        const x = mix(a, b, i / 28)
        pts.push([x, cableHeight(x), z])
      }
      line(wires, edge, pts, .049, 45)
      line(wires, amber, pts.map(([x, y, d]) => [x, y + .031, d]), .008, 45)
    }
    const x = side * L
    for (const sign of [-1, 1]) {
      const depth = sign * .596
      box(towers, steel, [.199, 3.92, .212], [x, -.054, depth], .024)
      box(towers, edge, [.09, 3.91, .016], [x, -.055, depth + sign * .104])
      box(towers, black, [.098, 2.35, .014], [x, .614, depth - sign * .105])
      for (let k = 0; k < 6; k++) {
        const y = 1.657 - k * .37
        box(towers, edge, [.222, .042, .235], [x, y, depth], .008)
        orb(towers, silver, .017, [x, y, depth + .126], 8)
      }
      box(towers, steel, [.228, .065, .223], [x, 1.883, depth])
      orb(towers, amber, .045, [x, 1.936, depth])
    }
    for (const y of [-.885, .886, 1.496]) box(towers, steel, [.136, .14, 1.29], [x, y, 0], .013)
    for (const sign of [-1, 1]) line(towers, edge, [[x, .94, sign * .51], [x, 1.432, -sign * .51]], .045)
    box(towers, fog, [.48, .51, 1.946], [x, -1.669, 0], .045)
    box(towers, black, [.501, .062, 1.97], [x, -1.411, 0], .012)
  }
  batch(towers); batch(road); batch(wires)
  const water = new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      varying vec3 local;
      void main() {
        local = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 local;
      uniform float seconds;
      float hash(float n){return fract(sin(n*12.379)*3918.273);}
      void main() {
        vec2 p = local.xy;
        float fade = 1.-smoothstep(.72,2.98,fwidth(p.y)*83.);
        float swell = sin(p.x*2.35+seconds*.68) + .64*cos(p.y*5.45+seconds*.42);
        float rip = sin(p.y*83.+seconds*1.1 + swell*2.8) * fade;
        float a = mix(.56, hash(floor(p.y*42. + seconds*.66 + swell*.42)), .28 + .72*fade);
        float x = abs(p.x + (a-.5)*.51 + rip*.086);
        float shade = exp(-abs(x-1.81)*4.7);
        float distance = exp(-abs(p.y)*.19);
        vec3 col = mix(vec3(.017,.244,.348), vec3(.067,.578,.584), distance*(.77+.22*rip+.192*a));
        float glitter=pow(.5+.5*cos(p.y*24.9+seconds*.94+swell*3.),8.);
        col+=vec3(.236,.476,.442)*glitter*max(0.,cos(p.x*7.+swell*5.+seconds*.637));
        col += vec3(.99,.31,.095) * (a*.79+.21*rip) * shade * distance;
        col += vec3(.27,.64,.76) * pow(max(0.,rip),13.) * a * .29;
        gl_FragColor = vec4(col,1.);
      }`,
  })
  // The model is cut from a finite inlet, with the vermilion suspension
  // seated in its two banks. A glossy surface sits above the enamel sides.
  const ocean = new THREE.Shape()
  const coast: V[] = []
  for (let i=0;i<=151;i++) {
    const a=turn*i/151
    const radius=1+.031*sin(7*a)+.014*cos(21*a)
    const x=4.986*cos(a)*radius
    const z=2.163*sin(a)*(1+.119*cos(3*a)+.051*sin(8*a))
    if (i===0) ocean.moveTo(x,z)
    else ocean.lineTo(x,z)
    coast.push([x,-1.893,-z])
  }
  ocean.closePath()
  const cliff = coat(0x0a5561,.328,.315)
  const crest = coat(0x75b6af,.222,.232)
  const stone = coat(0xb28158,.115,.592)
  const land = coat(0xddaa6d,.077,.584)
  const flora = coat(0x2d8363,.108,.41)
  const rim = coat(0xedb34c,.717,.262)
  form(g,new THREE.ShapeGeometry(ocean),water,[0,-1.843,0]).rotation.x=-PI/2
  form(g,new THREE.ExtrudeGeometry(ocean,{
    depth:.311,bevelSize:.038,bevelThickness:.039,bevelSegments:2,
  }),cliff,[0,-2.208,0]).rotation.x=-PI/2
  line(g,crest,coast,.022,197)
  line(g,rim,coast.map(([x,y,z])=>[x,y-.233,z] as V),.017,176)
  const banks=node(g)
  for(const side of [-1,1]) {
    const shelf=box(banks,stone,[1.026,1.467,1.35],[side*4.549,-1.301,0],.176)
    shelf.rotation.y=-.217*side
    box(banks,fog,[.671,.193,1.39],[side*4.504,-.638,0],.061)
    for(let i=0;i<24;i++) {
      const a=i/24*turn
      const x=side*(4.216+.531*cos(a)+rand()*.327)
      const z=1.167*sin(a)+rand()*.113
      const y=-1.477+rand()*.161
      const rock=form(banks,new THREE.DodecahedronGeometry(.251+rand()*.386),
        i%4===0 ? fog : i%2 ? stone : land,[x,y,z])
      rock.scale.set(.951,.923+rand()*.228,.81)
      rock.rotation.set(rand(),rand(),rand())
    }
    for(const z of [-.806,.842]) {
      const x=4.369*side
      for(let j=0;j<3;j++) {
        const bush=orb(banks,flora,.207+rand()*.185,[x+side*(j-1)*.233,-.937+rand()*.12,z],9)
        bush.scale.set(.806,1.294-rand()*.536,1)
      }
    }
  }
  batch(banks)
  const truck = node(g)
  const saffron = coat(0xffb51c, .1, .32)
  const glass = coat(0x102944, .52, .16)
  const enamel = coat(0x15576f, .29, .41)
  const glassTape = unlit(0xfff0a6)
  const warning = unlit(0xff4332)
  box(truck, black, [1.01, .094, .39], [0, .139, 0], .019)
  box(truck, saffron, [.311, .39, .419], [.349, .313, 0], .048)
  box(truck, glass, [.276, .153, .435], [.393, .384, 0], .033)
  box(truck, saffron, [.063, .183, .44], [.48, .385, 0], .009)
  box(truck, amber, [.315, .049, .417], [.346, .512, 0], .014)
  box(truck, enamel, [.684, .466, .409], [-.175, .394, 0], .024)
  box(truck, silver, [.688, .027, .418], [-.175, .628, 0], .009)
  box(truck, black, [.04, .083, .423], [.513, .157, 0], .011)
  for (let i = 0; i < 4; i++) box(truck, silver, [.014, .009, .167], [.526, .148 + i * .018, 0])
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) box(truck, silver, [.014, .361, .014], [-.465 + i * .064, .396, side * .205])
    box(truck, saffron, [.658, .062, .018], [-.173, .299, side * .216])
    box(truck, silver, [.031, .123, .052], [.46, .398, side * .238], .014)
    box(truck, warning, [.026, .042, .061], [-.51, .158, side * .16])
    box(truck, silver, [.022, .383, .013], [-.516, .386, side * .122])
    for (const x of [-.397, -.166, .34]) {
      const tire = form(truck, new THREE.CylinderGeometry(.104, .104, .089, 20), black, [x, .106, side * .18])
      tire.rotation.x = PI * .5
      const hub = form(truck, new THREE.CylinderGeometry(.048, .048, .095, 18), silver, [x, .106, side * .18])
      hub.rotation.x = PI * .5
    }
    box(truck, glassTape, [.021, .055, .074], [.505, .249, .133 * side])
  }
  box(truck, glassTape, [.019, .027, .391], [-.512, .571, 0])
  batch(truck)
  const test = copies(g, new THREE.BoxGeometry(.145, .056, .04), unlit(0x0c7463), 46)
  const dummy = new THREE.Object3D()
  const check = halo(g, 0x46ffff, 1.97, .87, [0, -.62, .7], .47)
  // A magnified trace just below the bridge compares the resting span with
  // its loaded profile. The two traces meet again when the truck is clear.
  const chart = node(g, [0, -.822, .776])
  const cyan = unlit(0x28cfc6)
  // Calibrate the suspension before the truck enters the span. Each hanger
  // takes the signal down to the deck; the axle takes over on scroll.
  const probes = copies(g, new THREE.CylinderGeometry(.019, .019, 1, 6), cyan, hangers.length)
  const echo = halo(g, 0x3cdadf, 1.22, 1.1, [0, ground + .013, 0], .52)
  echo.rotation.x = -PI / 2
  // A travelling survey carriage runs the unloaded deck before the test.
  // Its gauge slides across the bar while the flanged wheels roll lengthwise.
  const carriage = node(g)
  const ivory = coat(0xffebbd, .26, .32), bronze = coat(0xf9aa42, .62, .28)
  const wheels = copies(carriage, new THREE.BoxGeometry(.091, .009, .006), bronze, 4)
  const radius = .061
  for (const sign of [-1, 1]) {
    const z = .427 * sign
    box(carriage, enamel, [.384, .086, .104], [0, .118, z], .016)
    box(carriage, bronze, [.398, .028, .113], [0, .168, z], .007)
    box(carriage, ivory, [.074, .322, .063], [0, .302, z], .01)
    for (const end of [-1, 1]) {
      const x = .125 * end
      form(carriage, new THREE.CylinderGeometry(radius, radius, .084, 18), black, [x, radius, z + .032 * sign]).rotation.x = PI / 2
      form(carriage, new THREE.CylinderGeometry(.034, .034, .09, 16), silver, [x, radius, z + .032 * sign]).rotation.x = PI / 2
      line(carriage, bronze, [[x, .177, z], [0, .365, z]], .014)
      box(carriage, amber, [.017, .051, .059], [end * .19, .121, z], .006)
    }
    box(carriage, enamel, [.126, .116, .106], [0, .471, z], .016)
    orb(carriage, amber, .027, [0, .54, z], 10)
  }
  box(carriage, bronze, [.094, .096, .864], [0, .449, 0], .008)
  box(carriage, silver, [.037, .025, .831], [-.053, .415, 0])
  for (let k = -15; k <= 15; k++) {
    const height = k % 5 ? .023 : .058
    box(carriage, black, [.008, height, .008], [-.048, .497 - height * .5, k * .026])
  }
  const head = node(carriage)
  box(head, enamel, [.187, .204, .212], [0, .442, 0], .025)
  box(head, ivory, [.163, .04, .157], [0, .337, 0], .011)
  box(head, bronze, [.106, .052, .134], [0, .559, 0], .012)
  for (const [mat, r, x] of [[ivory, .078, -.098], [black, .064, -.113], [bronze, .049, -.126], [cyan, .036, -.137]] as const) {
    form(head, new THREE.CylinderGeometry(r, r, .019, 21), mat, [x, .448, 0]).rotation.z = PI / 2
  }
  box(head, cyan, [.032, .019, .112], [0, .309, 0], .004)
  batch(carriage); batch(head)
  const beam = new THREE.MeshBasicMaterial({
    map: paper(128, 128, c => {
      const light = c.createLinearGradient(0, 0, 0, 128)
      light.addColorStop(0, '#ffffffff'); light.addColorStop(.63, '#ffffff36'); light.addColorStop(1, '#ffffffa0')
      c.fillStyle = light; c.beginPath(); c.moveTo(50, 0); c.lineTo(78, 0)
      c.lineTo(128, 128); c.lineTo(0, 128); c.fill()
    }),
    color: 0x58ffef, transparent: true, depthWrite: false, opacity: .63,
    toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  })
  pane(head, beam, .353, .302, [0, .156, 0]).rotation.y = -PI / 2
  const scale = unlit(0x175968)
  const samples = 44
  // A fixed dotted edge records the unloaded deck, not the live one.
  // Sight it against the front girder to read the actual displacement.
  const reference = node(g)
  const chalk = unlit(0xffedb5)
  for (let i = -10; i <= 10; i++) {
    box(reference, chalk, [.095,.042,.021], [i*.161, ground-.103, .714])
  }
  batch(reference)
  const rest = node(chart)
  for (let i = 0; i <= samples; i++) {
    const x = L * (i * 2 / samples - 1)
    box(rest, scale, [.063, .011, .012], [x, 0, -.027])
    box(rest, scale, [.008, i % 4 ? .029 : .072, .011], [x, .039, -.028])
  }
  batch(rest)
  const columns = copies(chart, new THREE.BoxGeometry(.012, 1, .014), cyan, samples + 1)
  const trace = new THREE.PlaneGeometry(L * 2, .024, samples, 1)
  const waveform = form(chart, trace, amber)
  waveform.frustumCulled = false
  const pulse = orb(chart, glassTape, .049, [0, 0, .029])
  const force = node(g)
  const indicator = unlit(0xc47714)
  indicator.transparent = true
  indicator.depthWrite = false
  for (const x of [-.345, -.17, .005]) {
    line(force, indicator, [[x, .756, .201], [x, 1.271, .201]], .019)
    const tip = form(force, new THREE.ConeGeometry(.063, .121, 11), indicator, [x, .729, .201])
    tip.rotation.z = PI
  }
  line(force, indicator, [[-.39, 1.271, .201], [.045, 1.271, .201]], .023)
  batch(force)
  const flex = [road, wires].flatMap(parent => parent.children.map(piece => {
    const attr = (piece as THREE.Mesh).geometry.attributes.position
    return { attr, original: attr.array.slice() }
  }))
  let previous = -1
  return (t, p) => {
    water.uniforms.seconds.value = t + p * 3.8
    const calibration = 1 - ramp(.01, .245, p)
    probes.visible = carriage.visible = echo.visible = calibration > 0
    if (calibration) {
      const cursor = mix(4.54, .08 - 1.67 * cos(t * 1.32 + .23), calibration)
      const front = cursor + .56
      const signal = (1 - ramp(4.06, 4.54, cursor)) * (1 - ramp(.157, .239, p))
      // Withdraw into the far abutment before the load arrives. The cart
      // and the live sample share one coordinate, in either scroll direction.
      carriage.position.set(cursor, ground + .01 - .627 * ramp(.196, .245, p), 0)
      head.position.z = .276 * sin(t * 2.71 + cursor * .48)
      echo.position.set(cursor, ground + .018, head.position.z)
      echo.scale.set(.49, .62, 1)
      echo.material.opacity = signal
      beam.opacity = .63 * signal
      for (let i = 0; i < 4; i++) {
        dummy.position.set(i % 2 ? .125 : -.125, radius, (i < 2 ? -1 : 1) * .508)
        dummy.rotation.z = -cursor / radius
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        wheels.setMatrixAt(i, dummy.matrix)
      }
      dummy.rotation.z = 0
      wheels.instanceMatrix.needsUpdate = true
      let n = 0
      for (const [x, y, z] of hangers) {
        const delay = front - x
        if (delay < 0 || delay > 1.28) continue
        const top = mix(y, ground, ramp(.52, 1.28, delay))
        const bottom = mix(y, ground, ramp(0, .54, delay))
        dummy.position.set(x, (top + bottom) * .5, z)
        dummy.scale.set(signal, max(.0001, top - bottom), signal)
        dummy.updateMatrix()
        probes.setMatrixAt(n++, dummy.matrix)
      }
      probes.count = n
      probes.instanceMatrix.needsUpdate = true
    }
    // Finish turning before the second beat. Under load and after release
    // both piers then stay put; only the deck, gauges and truck move.
    const side = ramp(.01, .418, p)
    g.rotation.set(.248 + .022 * side + .019 * (1-side) * sin(t*.569),
      .753 - side * .774 + .034 * (1-side) * sin(t*.354), -.039 * sin(side * PI))
    if (previous === p) return
    previous = p
    const axle = mix(-3.39,3.73,ramp(.02,.99,p))
    const stress = .246 * max(0, 1 - (axle / L) ** 2)
    const bend = (x: number) => stress * max(0, 1 - (x / L) ** 2) * Math.exp(-.29 * (x - axle) ** 2)
    g.scale.setScalar(1.002-.035*side)
    g.position.set(.13-.138*side, .093+.19*side, .146-.174*side)
    truck.position.set(axle, ground - bend(axle), .239)
    truck.rotation.z = (bend(axle - .29) - bend(axle + .29)) / .58
    check.position.x = axle
    check.position.y = ground - .189 - bend(axle)
    const load = ramp(.21, .39, p) * (1 - ramp(.61, .8, p))
    indicator.opacity = load
    force.visible = load > 0
    force.position.copy(truck.position)
    force.scale.set(1, .95 + .05 * load, 1)
    reference.scale.y = .001 + .999 * ramp(.159, .385, p)
    reference.position.y = (ground - .103) * (1-reference.scale.y)
    chart.visible = p > .12
    chart.scale.y = ramp(.12, .35, p)
    const graph = trace.attributes.position
    for (let i = 0; i <= samples; i++) {
      const x = L * (i * 2 / samples - 1), d = 2.811 * bend(x)
      graph.setY(i, .018 - d)
      graph.setY(i + samples + 1, -.018 - d)
      dummy.position.set(x, -.5 * d, -.026)
      dummy.scale.set(1, max(.0001, d), 1)
      dummy.updateMatrix()
      columns.setMatrixAt(i, dummy.matrix)
    }
    graph.needsUpdate = true
    columns.instanceMatrix.needsUpdate = true
    pulse.visible = abs(axle) < L
    pulse.position.set(axle, -2.811 * bend(axle), .029)
    for (const { attr, original } of flex) {
      for (let i = 0; i < attr.count; i++) {
        const x = original[3 * i], y = original[i * 3 + 1]
        attr.setY(i, y - bend(x) * (1 - ramp(ground, .24, y)))
      }
      attr.needsUpdate = true
    }
    for (let i = 0; i < test.count; i++) {
      const x = (i - 22.5) * .184
      dummy.position.set(x, ground - .148 - bend(x), .644)
      dummy.scale.setScalar(ramp(x - .18, x + .1, axle))
      dummy.updateMatrix(); test.setMatrixAt(i, dummy.matrix)
    }
    test.instanceMatrix.needsUpdate = true
  }
}
