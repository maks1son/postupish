import * as THREE from 'three'
import type { ArtId } from '../art'

/**
 * A spread, not a crop. Coordinates are fractions of a sheet 3:2, not the
 * screen. Camera and shadow follow the dramatic beats independently: a
 * spreading map has very different weight from a suspended prism.
 *
 * Each stop: progress, eye Z, horizontal & vertical print offsets (positive
 * down/right), foot Y, footprint radius. The values between stops are smooth
 * and reversible; neither the object nor its cast shadow chases a scroll.
 */
type Stop = readonly [number, number, number, number, number, number]
type Setting = {
  stops: readonly Stop[]
  // Vertical softness and opacity of the two lobes in the contact print.
  softness?: number
  density?: number
  tilt?: number
  bias?: number
}
const setups: Record<ArtId, Setting> = {
  math:          { stops: [[0, 6.189, -.051, -.017, .838, .418], [.245, 5.924, -.016, -.019, .84, .417], [.49, 6.525, .047, -.014, .861, .436], [1, 7.397, -.016, -.009, .878, .43]], tilt: -.036 },
  informatics:   { stops: [[0, 6.461, .012, -.047, .859, .373], [.423, 6.779, -.002, -.01, .844, .328], [1, 6.638, -.009, .023, .862, .321]], softness: .102, density: .791 },
  physics:       { stops: [[0, 6.303, .023, -.042, .809, .304], [.24, 6.381, .018, -.023, .783, .314], [.604, 6.936, .037, -.027, .778, .317], [1, 6.896, .019, -.014, .779, .319]], tilt: -.028 },
  engineering:   { stops: [[0, 7.393, .004, .011, .88, .37], [.46, 7.88, -.01, .033, .893, .418], [1, 8.217, -.026, -.008, .863, .36]], tilt: .042 },
  astronomy:     { stops: [[0, 7.34, -.026, -.009, .849, .374], [.62, 6.43, 0, -.012, .825, .318], [1, 6.715, 0, -.002, .85, .312]], softness: .13, density: .724 },
  chemistry:     { stops: [[0, 8.53, -.012, -.041, .849, .369], [.264, 8.49, -.008, -.069, .868, .344], [.489, 8.671, .009, -.064, .901, .372], [.748, 10.959, 0, -.028, .887, .385], [1, 11.1, 0, -.011, .871, .354]], softness: .099 },
  biology:       { stops: [[0, 9.02, -.012, -.021, .876, .296], [.48, 9.61, -.012, -.017, .862, .37], [1, 11.74, 0, -.024, .881, .386]], softness: .141, density: .56 },
  medicine:      { stops: [[0, 12.26, .043, .008, .93, .285], [.51, 11.83, .009, -.021, .927, .284], [1, 12.16, -.031, -.004, .915, .27]], softness: .101 },
  geography:     { stops: [[0, 11.26, -.022, -.065, .855, .432], [.51, 11.864, .008, -.041, .887, .424], [1, 11.77, .013, -.037, .913, .421]], softness: .125 },
  ecology:       { stops: [[0, 9.49, 0, -.051, .859, .334], [.47, 9.73, 0, -.035, .857, .349], [.721, 10.37, -.026, -.001, .865, .353], [1, 9.83, -.023, -.017, .866, .356]], softness: .11 },
  economics:     { stops: [[0, 7.07, .018, -.012, .882, .425], [.47, 6.61, .043, -.008, .888, .428], [1, 6.51, .054, -.012, .887, .444]], bias: .103, tilt: .034, softness: .112 },
  society:       { stops: [[0, 7.03, -.02, -.103, .865, .4], [.3, 5.83, -.026, -.142, .885, .421], [.43, 5.95, -.029, -.143, .808, .435], [.7, 6.27, -.034, -.021, .876, .452], [1, 6.42, -.032, -.021, .88, .43]], softness: .125 },
  law:           { stops: [[0, 4.28, -.02, -.027, .829, .256], [.23, 6.59, -.063, -.039, .816, .298], [.333, 8.988, -.033, -.048, .852, .348], [.4, 9.46, -.017, -.042, .879, .371], [.53, 8.86, -.01, -.09, .858, .385], [.655, 8.44, -.013, -.019, .883, .371], [.774, 7.96, -.015, -.014, .867, .358], [1, 7.61, -.015, -.019, .886, .371]] },
  history:       { stops: [[0, 7.58, -.084, -.085, .861, .347], [.4, 9.1, .011, -.002, .883, .346], [.65, 8.35, -.013, -.01, .834, .342], [1, 6.74, -.025, -.044, .875, .364]], tilt: .044 },
  psychology:    { stops: [[0, 10.64, -.018, -.052, .745, .414], [.218, 10.11, -.018, -.036, .756, .439], [.411, 9.03, -.023, -.056, .795, .451], [.64, 6.58, -.004, -.048, .822, .41], [1, 5.34, .004, -.019, .852, .364]], density: .86 },
  pedagogy:      { stops: [[0, 5.11, -.021, -.036, .862, .36], [.21, 6.06, .016, -.058, .82, .33], [.45, 6.53, .016, -.041, .831, .335], [1, 6.42, -.024, -.015, .866, .322]], tilt: .04 },
  russian:       { stops: [[0, 9.345, -.04, -.019, .857, .387], [.529, 9.28, .012, -.018, .874, .403], [1, 10.82, -.002, -.012, .882, .439]], tilt: .016 },
  languages:     { stops: [[0, 10.38, .002, .004, .901, .461], [.316, 10.522, .004, -.006, .87, .431], [.481, 10.769, .002, .008, .896, .459], [.715, 10.574, .009, -.011, .871, .437], [1, 10.179, -.006, -.009, .893, .467]], tilt: -.01, softness: .094 },
  literature:    { stops: [[0, 6.61, .016, -.027, .845, .362], [.119, 7.293, -.009, -.061, .861, .368], [.316, 8.67, -.007, -.079, .878, .409], [.51, 9.37, -.007, -.035, .881, .435], [1, 9.947, .006, -.023, .892, .431]], tilt: .02 },
  art:           { stops: [[0, 9.851, -.059, -.052, .856, .425], [.58, 9.345, -.05, -.031, .876, .413], [1, 8.856, -.041, -.028, .87, .369]], bias: -.041, tilt: .002, softness: .113 },
  design:        { stops: [[0, 9.545, -.018, -.009, .854, .328], [.236, 9.995, -.013, .018, .881, .307], [.64, 7.763, -.011, -.029, .864, .311], [1, 7.326, .009, -.007, .897, .288]], tilt: .024, softness: .113 },
  media:         { stops: [[0, 11.79, -.057, -.012, .843, .442], [.413, 11.572, -.063, -.018, .846, .437], [.692, 9.812, -.004, -.018, .81, .417], [1, 7.728, .046, -.027, .869, .379]], softness: .115, tilt: .012 },
  music:         { stops: [[0, 10.553, -.066, -.018, .771, .436], [.225, 10.681, -.042, -.012, .779, .424], [.56, 10.225, .004, -.013, .825, .433], [1, 10.172, .043, .025, .823, .393]], softness: .132, density: .74 },
  theatre:       { stops: [[0, 10.016, -.026, -.009, .895, .439], [.48, 9.606, -.013, .013, .897, .452], [1, 9.523, .001, .026, .881, .448]], tilt: .016, softness: .127 },
  sport:         { stops: [[0, 21.529, .002, -.059, .882, .429], [.55, 18.875, -.004, -.038, .831, .418], [1, 21.845, -.012, -.064, .82, .437]], softness: .141 },
  volunteering:  { stops: [[0, 9.859, -.013, -.017, .876, .326], [.178, 8.263, -.003, -.012, .786, .348], [.335, 10.621, 0, -.017, .84, .399], [1, 10.719, .008, -.015, .848, .412]], softness: .12 },
  projects:      { stops: [[0, 12.086, .071, -.107, .878, .366], [.241, 11.74, .061, -.095, .853, .397], [.419, 11.446, .006, -.053, .808, .435], [1, 11.446, .006, -.053, .808, .435]], softness: .132, tilt: -.047 },
}

/**
 * A contact and a cast, in one small quad, behind the object. Characteristic
 * down-right falloff of the window in orbit/studio, tighter at the point of
 * contact. Parameters are attached to the sculpture (not the whole hero), so
 * the sheet can grow, rotate or change its crop without moving the shadow.
 * No post-processing buffer, shadow map, animated DOM or time integration.
 */
export function tableLens(subject: string, group: THREE.Group) {
  const {stops, softness = .092, density = 1, tilt = 0, bias = 0} = setups[subject as ArtId] ?? setups.projects
  const placement = new THREE.Vector4()
  const footprint = new THREE.Vector4(0, 0, tilt, density)
  const ink = new THREE.ShaderMaterial({
    uniforms: { placement: { value: placement }, footprint: { value: footprint } },
    vertexShader: `
      varying vec2 uvp;
      uniform vec4 placement, footprint;
      void main() {
        uvp = position.xy * 2.;
        vec2 point = placement.xy + footprint.xy * uvp;
        point.y -= footprint.z * uvp.x;
        gl_Position = vec4(point * placement.zw, .99999, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 uvp;
      uniform vec4 footprint;
      float falloff(vec2 q){
        float v = max(0., 1. - dot(q, q));
        return v * v * v;
      }
      void main() {
        float spill = falloff((uvp - vec2(.09, -.12))*vec2(1.13, 1.2));
        float touch = falloff((uvp + vec2(.04, .015))*vec2(1.61, 3.74));
        gl_FragColor = vec4(.19, .145, .114, (.152*spill + .197*touch)*footprint.w);
      }
    `,
    transparent: true, depthWrite: false, toneMapped: false,
  })
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ink)
  contact.frustumCulled = false
  contact.renderOrder = -99
  group.add(contact)

  return (camera: THREE.PerspectiveCamera, p: number, width: number, height: number, steer: number) => {
    let i = 1
    while (i < stops.length - 1 && stops[i][0] < p) i++
    const a = stops[i - 1], b = stops[i]
    const t = THREE.MathUtils.smoothstep(p, a[0], b[0])
    const z = THREE.MathUtils.lerp(a[1], b[1], t)
    const x = THREE.MathUtils.lerp(a[2], b[2], t)
    const y = THREE.MathUtils.lerp(a[3], b[3], t)
    const foot = THREE.MathUtils.lerp(a[4], b[4], t)
    const extent = THREE.MathUtils.lerp(a[5], b[5], t)
    // The asymmetric framing is optical, not baked into the models. The same
    // aperture also produces the exact first frame and fully still fallback.
    const printWidth = Math.min(width, 1.5 * height)
    const printHeight = printWidth / 1.5
    camera.position.set(steer * .27 + (p - .4) * .17, .15 - p * .22, z)
    camera.lookAt(0, 0, 0)
    camera.zoom = printHeight / height
    camera.setViewOffset(width, height, -x * printWidth, -y * printHeight, width, height)
    placement.set(bias, .5 - foot, 2 * printWidth / width, 2 * printHeight / height)
    footprint.set(extent, softness, tilt, density)
  }
}
