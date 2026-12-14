import * as THREE from 'three'

/** One shared finish library for all of the small working sculptures. */
export function enamel(color: THREE.ColorRepresentation, roughness = .245): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: .12 })
}

export function alloy(
  color: THREE.ColorRepresentation = 0xc7c3b9, roughness = .265,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: .87 })
}

export function paper(color: THREE.ColorRepresentation = 0xf6f0e2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: .81, metalness: 0, side: THREE.DoubleSide })
}

/** Only an occlusion stain, not a ground plane. Place on XY behind the contact. */
export function shadow(width: number, height: number, opacity = .22): THREE.Mesh {
  const size = 64
  const pixels = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (2 * i + 1) / size - 1
      const y = (2 * j + 1) / size - 1
      const weight = Math.max(0, 1 - x * x - y * y)
      const n = (j * size + i) * 4
      pixels[n] = pixels[n + 1] = pixels[n + 2] = 255
      pixels[n + 3] = Math.round(255 * weight * weight * weight)
    }
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const material = new THREE.MeshBasicMaterial({
    map, color: 0x362b26, opacity, transparent: true, depthWrite: false, toneMapped: false,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  mesh.renderOrder = -10
  return mesh
}

// Directional, soft-edged windows with analytically widening specular footprints.
// No image download, RoomEnvironment pass or convolution shaders on route changes.
// Keep only the CPU faces across mounts. Each GPU texture belongs to its studio.
function windowLight(u: number, v: number, width2: number, height2: number, spread: number) {
  const a = u * u / (width2 + spread)
  const b = v * v / (height2 + spread)
  const r = a * a + b * b
  return 1 / (1 + r * r)
}
function makeFaces() {
  const side = 64
  const half = THREE.DataUtils.toHalfFloat
  const one = half(1)
  return Array.from({ length: 6 }, (_, face) => {
    const mipmaps = []
    // Invert Three's mip = maxLod * r * (2 - r). The last level is diffuse.
    for (let lod = 0; lod <= 4; lod++) {
      const size = side >> lod
      const data = new Uint16Array(size * size * 4)
      const rough = 1 - Math.sqrt(1 - lod / 4)
      const spread = rough ** 4 * .85
      const visibility = 1 - rough
      const left = 4.7 * visibility / (1 + spread * 6)
      const right = 5.2 * visibility / (1 + spread * 17)
      const edge = 2.4 * visibility / (1 + spread * 10)
      for (let j = 0; j < size; j++) {
        const v = (2 * j + 1) / size - 1
        for (let i = 0; i < size; i++) {
          const u = (2 * i + 1) / size - 1
          // GL cubemap convention, X mirrored for CubeReflectionMapping.
          const k = 1 / Math.sqrt(1 + u * u + v * v)
          const x = -(face === 0 ? 1 : face === 1 ? -1 : face === 5 ? -u : u) * k
          const y = (face === 2 ? 1 : face === 3 ? -1 : -v) * k
          const z = (face === 0 ? -u : face === 1 ? u : face === 2 ? v : face === 3 ? -v : face === 4 ? 1 : -1) * k
          const key = -.67 * x + .59 * y + .45 * z > 0
            ? left * windowLight(.55 * x + .835 * z, -.493 * x - .833 * y + .324 * z, .1024, .265, spread)
            : 0
          const fill = .84 * x - .20 * y + .50 * z > 0
            ? right * windowLight(.512 * x - .86 * z, .172 * x + .976 * y + .102 * z, .0081, .34, spread)
            : 0
          const rim = y - z > 0 ? edge * windowLight(x, .707 * (y + z), .52, .026, spread) : 0
          const flag = .32 * visibility / (1 + (y + .12) ** 2 / (.022 + spread))
          const base = .51 + y * .21 - flag
          const n = (j * size + i) * 4
          data[n] = half(base * 1.02 + key + fill * .78 + rim)
          data[n + 1] = half(base + key * .96 + fill * .92 + rim * .98)
          data[n + 2] = half(base * .975 + key * .88 + fill + rim * .95)
          data[n + 3] = one
        }
      }
      mipmaps.push({ width: size, height: size, data })
    }
    return { width: side, height: side, mipmaps }
  })
}
let faces: ReturnType<typeof makeFaces> | undefined

/** A warm, raking key and the cool reflection of a narrow window at camera right. */
export function setupStudio(scene: THREE.Scene, renderer: THREE.WebGLRenderer): () => void {
  const previous = {
    background: scene.background, environment: scene.environment, intensity: scene.environmentIntensity,
    toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure,
    output: renderer.outputColorSpace, clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
  }
  renderer.setClearColor(0, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = .98
  scene.background = null
  const env = new THREE.CompressedCubeTexture(faces ??= makeFaces(), undefined, THREE.HalfFloatType)
  env.isPMREMTexture = true
  env.colorSpace = THREE.LinearSRGBColorSpace
  env.needsUpdate = true
  scene.environment = env
  scene.environmentIntensity = .8
  const key = new THREE.DirectionalLight(0xfff2de, 2.5)
  const fill = new THREE.DirectionalLight(0xd0e7ff, 1.07)
  const rim = new THREE.DirectionalLight(0xfff9ec, 2.1)
  key.position.set(-4.3, 5.2, 5.8)
  fill.position.set(4.8, .9, 2.5)
  rim.position.set(1.6, 4, -4.5)
  scene.add(key, fill, rim)
  return () => {
    scene.remove(key, fill, rim)
    scene.environment = previous.environment
    scene.environmentIntensity = previous.intensity
    scene.background = previous.background
    env.dispose()
    renderer.toneMapping = previous.toneMapping
    renderer.toneMappingExposure = previous.exposure
    renderer.outputColorSpace = previous.output
    renderer.setClearColor(previous.clear, previous.alpha)
  }
}
