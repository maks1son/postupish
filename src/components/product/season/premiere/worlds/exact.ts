import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// All five constructions use the same units as the premiere camera. The
// scroll position is the independent variable, never a playback trigger.
const { PI, sin, cos, sqrt } = Math
const tau = PI * 2
const ramp = (a: number, b: number, p: number) => THREE.MathUtils.smoothstep(p, a, b)
type Parent = THREE.Object3D

function random(seed: number) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

function add<T extends Parent>(parent: Parent, node: T, x = 0, y = 0, z = 0) {
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function mesh<T extends THREE.Material>(parent: Parent, geometry: THREE.BufferGeometry, material: T, x = 0, y = 0, z = 0) {
  return add(parent, new THREE.Mesh(geometry, material), x, y, z)
}

function scene(group: THREE.Group, update: (seconds: number, progress: number) => void, textures: THREE.Texture[] = []) {
  update(0, 0)
  return {
    group, update,
    dispose() {
      textures.forEach(texture => texture.dispose())
      group.traverse(part => {
        if (part instanceof THREE.InstancedMesh) part.dispose()
      })
    },
  }
}

function lines(parent: Parent, coords: number[], color: number, opacity: number) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  const mat = new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false, fog: false })
  return add(parent, new THREE.LineSegments(geo, mat))
}

// Small point sources with two anamorphic spikes. Custom passes paint
// directly in display space, independently of the studio exposure.
const planeVertex = `
  varying vec2 v;
  void main() {
    v = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`

function spark(parent: Parent, color: number, width: number, streak: number) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color).convertLinearToSRGB() }, streak: { value: streak } },
    vertexShader: planeVertex,
    fragmentShader: `
      varying vec2 v;
      uniform vec3 tint;
      uniform float streak;
      void main() {
        vec2 p = abs(v);
        float r = length(p);
        float rays = exp(-p.y*150.-p.x*4.) + .42*exp(-p.x*95.-p.y*6.);
        float glow = .42*exp(-r*4.8) + .75*exp(-r*13.) + rays*streak;
        gl_FragColor = vec4(tint + exp(-r*18.), glow * (1.-smoothstep(.72, 1., r)));
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const flare = mesh(parent, new THREE.PlaneGeometry(width, width), mat)
  flare.renderOrder = 5
  return flare
}

/* 01 · Dispersion. Seven colours emerge from one white beam, then resolve
 * into individual waveforms. The interior rays meet the two facets exactly. */
function optics() {
  const group = new THREE.Group()
  const bench = add(group, new THREE.Group())
  const wave = { value: 0 }, time = { value: 0 }, split = { value: 0 }
  const silhouette = new THREE.Shape()
  silhouette.moveTo(0, 1.44).lineTo(-1.38, -.96).lineTo(1.38, -.96).closePath()
  const crystal = new THREE.ExtrudeGeometry(silhouette, {
    depth: .99, bevelSize: .052, bevelThickness: .055, bevelSegments: 3, steps: 1,
  }).translate(0, 0, -.495)
  const glass = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 n, view, local;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        view = -mv.xyz;
        n = normalMatrix * normal;
        local = position;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 n, view, local;
      float strip(float c, float w) {
        return 1. - smoothstep(w*.13, w, abs(c));
      }
      void main() {
        vec3 N = normalize(n);
        vec3 V = normalize(view);
        vec3 R = reflect(-V, N);
        float f = pow(1. - abs(dot(N, V)), 2.);
        float pane = .466 + .392*f + .069*R.y;
        float panel = strip(R.x + R.y*.46 - .35, .29) + strip(R.y - .49, .13);
        float cut = dot(local.xy, vec2(.875,.49)) - .18*local.z;
        float sheen = strip(cut + .19, .27) * .32 + strip(cut + .35, .033) * .12;
        float reflected = strip(local.y + .05 - local.x*.16 + local.z*.42, .07);
        vec3 glass = mix(vec3(.032,.169,.301), vec3(.033,.572,.639), abs(N.x)*.73);
        glass += vec3(.4,.69,.97)*sheen + vec3(.12,.23,.45)*reflected;
        glass += vec3(.85,.89,1.)*panel*(.16+.63*f);
        glass += f * vec3(.47,.37,.31);
        // Narrow violet and amber reflections caught in the polished bevels.
        glass += vec3(.84,.24,.31)*strip(R.x+R.y*.35+.49, .06);
        glass += vec3(.05,.46,.74)*strip(R.x+R.y*.35+.44, .056);
        float side = sign(local.x);
        float bevel = abs(local.x)*.866 + local.y*.5;
        float internal = bevel - .55 + R.y*.3 - R.x*.14*side;
        vec3 hue = .56 + .4*cos(vec3(0.,2.1,4.2) + internal*50.);
        glass += hue * (.62*strip(internal, .14) + .28*strip(internal+.22, .028));
        float bottom = .9 + local.y - abs(local.x)*.16 + R.y*.19;
        glass += vec3(.51,.76,.98)*(strip(bottom,.058) + .42*strip(bottom+.035,.18));
        glass -= vec3(.11,.12,.17) * strip(bottom-.09,.06);
        pane += .3*strip(internal,.16) + .22*strip(bottom,.27);
        gl_FragColor = vec4(glass, min(.94,pane + .25*panel + sheen + .052));
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  })
  mesh(bench, crystal, glass).renderOrder = 2
  const edges = new THREE.EdgesGeometry(crystal, 25)
  add(bench, new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
    color: 0xf3cb82, opacity: .75, transparent: true, depthWrite: false, toneMapped: false,
  }))).renderOrder = 3

  // Each ribbon has a white-hot core, a broad bloom, and its own phase.
  const beams = new THREE.BufferGeometry()
  const positions: number[] = [], colors: number[] = [], paths: number[] = [], indices: number[] = []
  function beam(section: number, k: number, tint: number) {
    const color = new THREE.Color(tint).convertLinearToSRGB()
    const n = section === 2 ? 136 : 48
    for (let i = 0; i <= n; i++) {
      const first = positions.length / 3
      for (const sign of [-1, 1]) {
        positions.push(i/n, sign, k)
        colors.push(color.r, color.g, color.b)
        paths.push(section)
      }
      if (i < n) indices.push(first, first+2, first+1, first+1, first+2, first+3)
    }
  }
  // A ridged brass collimator marks the source at the left of the beam.
  // Align it to the incident ray so its optics remain coherent in a turn.
  const source = add(bench, new THREE.Group(), -2.417, -.54, .102)
  const incident = new THREE.Vector3(1.629, .61, -.102).normalize()
  source.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), incident)
  const brass = new THREE.MeshStandardMaterial({ color: 0xf9b848, roughness: .254, metalness: .75 })
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x185259, roughness: .239, metalness: .296 })
  mesh(source, spool([[0,-.381],[.147,-.381],[.214,-.348],[.232,-.326],[.232,.189],
    [.212,.217],[.163,.223],[.154,.349],[0,.352]], 40), lacquer)
  const ferrule = casting()
  for (const [r,y] of [[.217,-.347],[.232,-.297],[.232,-.239],[.232,.118],[.231,.195],[.15,.269],[.15,.323]]) {
    ferrule.part(lip(r-.018,r+.015,.045,.009), 0xfbc56b, 0, y)
  }
  mesh(source, ferrule.finish(), new THREE.MeshStandardMaterial({ metalness: .67, roughness: .262, vertexColors: true }))
  mesh(source, new THREE.CylinderGeometry(.151,.151,.021,36), brass, 0,.36)
  mesh(source, new THREE.SphereGeometry(.112,24,16), new THREE.MeshStandardMaterial({
    color: 0xd8feff, emissive: 0x52caee, emissiveIntensity: 1.15,
  }), 0, .39)
  beam(0, 0, 0xdfebff)
  // Inside the prism a common white core gives way to seven wavelengths.
  // They first separate in space, then their distinct periods become visible.
  beam(1, 0, 0xecfeff)
  const hues = [0xe52611, 0xee7211, 0xffbd00, 0x01a87a, 0x1597bf, 0x1d51be, 0x942bb9]
  hues.forEach((hue, i) => { beam(1, 1 - i/3, hue); beam(2, 1 - i/3, hue) })
  beams.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  beams.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3))
  beams.setAttribute('section', new THREE.Float32BufferAttribute(paths, 1))
  beams.setIndex(indices)
  const spectrum = new THREE.ShaderMaterial({
    uniforms: { time, wave, split },
    vertexShader: `
      uniform float time, wave, split;
      attribute vec3 tint;
      attribute float section;
      varying vec3 ray;
      varying float widthAt, energy, pulseAt;
      void main() {
        float s = position.x, k = position.z;
        widthAt = position.y;
        ray = tint;
        vec3 entry = vec3(-.788,.07,0.);
        float fan = smoothstep(.128, .996, split);
        float y = .014 + .074*k*split;
        vec3 exitFace = vec3((1.44-y)*.575, y, 0.);
        float spread;
        vec3 p;
        if (section < .5) {
          p = entry + vec3(-1.255,-.47,.079)*(1.-s);
          spread = .142 - .027 * fan;
          energy = .99;
        } else if (section < 1.5) {
          p = mix(entry,exitFace,s);
          bool clear = tint.r > .88 && tint.g > .9;
          spread = clear ? .157 - .073 * fan : .092;
          energy = clear ? .891 - .785 * fan : .187 * fan;
        } else {
          float d = s*mix(.667,2.293,fan);
          float pulse = sin(d*(8.1-2.6*k)-time*2.15);
          float amplitude = wave*.114*smoothstep(.03,.93,d);
          p = exitFace + vec3(d,d*(-.195+k*.407*split) + pulse*amplitude, .124*d*wave);
          spread = mix(.052,.118,fan)+.031*d;
          energy = (.814+.105*fan-.274*s)*(1.-smoothstep(.637+.114*fan,1.,s));
        }
        float route = section < .5 ? 1.255*(s-1.) : (section < 1.5 ? 1.6*s : 1.6+mix(.667,2.293,fan)*s);
        pulseAt = route*.259 - time*.322;
        p.y += widthAt*spread*1.72;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      varying float widthAt, energy, pulseAt;
      void main() {
        float d = abs(widthAt);
        float core = 1.-smoothstep(.041,.114,d);
        float packet = 1.-smoothstep(.004,.075,abs(fract(pulseAt)-.5));
        float shine = core*.82 + .63*exp(-d*8.) + .28*exp(-d*d*4.6);
        float source=step(.803,ray.r)*step(.896,ray.g)*step(.871,ray.b);
        vec3 color=mix(ray+core*.19+.53*packet,
          mix(vec3(.034,.457,.619),vec3(.994,1.,1.),core),source);
        gl_FragColor=vec4(color,clamp(energy*shine*(.98+packet),0.,1.));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  })
  spectrum.forceSinglePass = true
  const rays = mesh(bench, beams, spectrum)
  rays.renderOrder = 3
  rays.frustumCulled = false
  // Seven neighbouring volumes of scattered light, not a texture overlay.
  const scatter = new THREE.BufferGeometry()
  const specks: number[] = [], rgb: number[] = []
  const jitter = random(31)
  for (let i = 0; i < 1400; i++) {
    const k = i % 7
    specks.push(jitter(), jitter()+jitter()-1, 1-k/3)
    const color = new THREE.Color(hues[k]).convertLinearToSRGB()
    rgb.push(color.r, color.g, color.b)
  }
  scatter.setAttribute('position', new THREE.Float32BufferAttribute(specks, 3))
  scatter.setAttribute('tint', new THREE.Float32BufferAttribute(rgb, 3))
  const motes = new THREE.ShaderMaterial({
    uniforms: { time, wave, split },
    vertexShader: `
      uniform float time, wave, split;
      attribute vec3 tint;
      varying vec4 light;
      void main() {
        float s = fract(position.x + time*.047), k = position.z, f = position.y;
        float fan = smoothstep(.128,.996,split);
        float d = s*mix(.661,2.301,fan);
        float rise = .014+.074*k*split + d*(-.195+k*.407*split) + f*(.057+.041*fan+.143*d);
        rise += wave*.114*smoothstep(.03,.93,d)*sin(d*(8.1-2.6*k)-time*2.15);
        vec3 p = vec3(.82+d,rise,.124*d*wave+.29*f);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp((8.+24.*f*f)/-mv.z,.75,5.);
        light = vec4(tint+.072, (.071+.258*fan-.16*s*fan)*(1.-abs(f))*smoothstep(0.,.04,s)*(1.-smoothstep(.754,1.,s)));
      }`,
    fragmentShader: `
      varying vec4 light;
      void main() {
        gl_FragColor = vec4(light.rgb,light.a*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  add(bench, new THREE.Points(scatter, motes)).frustumCulled = false
  const inlet = spark(bench, 0xbbefff, 2.1, 1.1), outlet = spark(bench, 0xeaf0ff, 2.25, .79)
  inlet.position.set(-.788, .07, .06)
  outlet.position.set(.82, .014, .06)

  // A ruled goniometer behind the prism, down to the half-degree.
  const scale: number[] = []
  for (let i = 0; i <= 460; i++) {
    const theta = (i-203)*PI/360
    const radius = 1.78
    const extent = i%20 === 0 ? .156 : i%5 === 0 ? .07 : .017
    scale.push(cos(theta)*radius, sin(theta)*radius, -1.02, cos(theta)*(radius+extent), sin(theta)*(radius+extent), -1.02)
  }
  const dial = lines(bench, scale, 0xa66425, .48)
  return scene(group, (t, p) => {
    const apex = ramp(.06,.68,p), resolve = ramp(.49,1,p)
    wave.value = ramp(.506,.926,p)
    time.value = t + p*5.2
    split.value = .162 + 1.044 * ramp(.053,.565,p) + .043 * (1 - apex) * sin(t*1.28)
    bench.position.set(.03 - resolve*.17, .03 + .087*resolve, .21*apex)
    bench.rotation.set(.172-.363*apex + .042*sin(t*.49), -.369+.815*apex-.312*resolve + .071*sin(t*.387), -.116 + .267*apex)
    bench.scale.setScalar(1.03 + .058*apex)
    dial.rotation.z = -.13 - p*1.28
    inlet.scale.setScalar(.81 + .09*sin(t*1.24))
    outlet.scale.setScalar(.441 + .624*sin(p*PI) + .04*sin(t*1.1))
  })
}

/* 02 · Totality. One procedural atlas: RG stores the slopes of the crater
 * field, B its elevation, A independent noise for the photosphere and wind. */
function lunarAtlas() {
  const size = 512, mask = size - 1
  const rng = random(5819)
  const height = new Float32Array(size * size)
  const index = (x: number, y: number) => (y & mask) * size + (x & mask)
  for (let i = 0; i < 1700; i++) {
    const cx = rng()*size, cy = rng()*size
    const radius = 1.6 + 43 / (1 + i*.019)
    const extent = Math.ceil(radius * 1.33)
    const strength = (.6 + .4*rng()) * sqrt(radius)
    for (let y = Math.floor(cy)-extent; y <= cy+extent; y++) {
      for (let x = Math.floor(cx)-extent; x <= cx+extent; x++) {
        const d = sqrt((x-cx)**2 + (y-cy)**2) / radius
        if (d >= 1.32) continue
        const bowl = Math.min(0, d*d - .78)
        const lip = Math.max(0, 1-Math.abs(d-.93)*3.2)
        const peak = Math.max(0, 1-d*4)
        height[index(x,y)] += strength*(bowl + .34*lip*lip + .36*peak)
      }
    }
  }
  const bytes = new Uint8ClampedArray(4 * size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = index(x,y)
      bytes[4*i] = 128 + (height[index(x-1,y)] - height[index(x+1,y)])*75
      bytes[4*i+1] = 128 + (height[index(x,y-1)] - height[index(x,y+1)])*75
      bytes[4*i+2] = 144 + height[i]*18
      bytes[4*i+3] = 255*rng()
    }
  }
  const atlas = new THREE.DataTexture(new Uint8Array(bytes.buffer), size, size)
  atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping
  atlas.minFilter = atlas.magFilter = THREE.LinearFilter
  atlas.needsUpdate = true
  return atlas
}

function eclipse() {
  const group = new THREE.Group()
  const orbit = add(group, new THREE.Group())
  const rng = random(7781)
  const atlas = lunarAtlas()
  const clock = { value: 0 }, darkness = { value: 0 }
  const sky: number[] = [], brightness: number[] = []
  for (let j = 0; j < 174; j++) {
    const a = rng()*tau
    const radius = 2.227 + rng()*1.584
    sky.push(radius*cos(a), radius*.541*sin(a) - .282*cos(a), -rng()*1.68-2.611)
    brightness.push(rng()**3)
  }
  const points = new THREE.BufferGeometry()
  points.setAttribute('position', new THREE.Float32BufferAttribute(sky, 3))
  points.setAttribute('luma', new THREE.Float32BufferAttribute(brightness, 1))
  const stars = add(group, new THREE.Points(points, new THREE.ShaderMaterial({
    uniforms: { clock, darkness },
    vertexShader: `
      uniform float clock, darkness;
      attribute float luma;
      varying float glint;
      void main() {
        vec4 mv = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp((10.+luma*27.)/-mv.z,1.,5.);
        glint = (.18 + .77*luma)*(.5+darkness*.44+.12*sin(clock*1.5+position.y*7.));
      }`,
    fragmentShader: `
      varying float glint;
      void main() {
        float d = length(gl_PointCoord-.5);
        gl_FragColor = vec4(.16,.29,.409,glint*(1.-smoothstep(.143,.5,d)));
      }`,
    transparent: true, depthWrite: false,
  })))
  // A pair of broken ecliptics, like the fine work on a brass orrery.
  // Both pass behind the shadow, leaving the diamond ring unobstructed.
  const ephemeris = add(group, new THREE.Group(), 0, -.047, -.916)
  const brass = new THREE.MeshStandardMaterial({ color: 0xe7a444, roughness: .272, metalness: .762 })
  const arcs = casting()
  for (const [d, r, start, span] of [[2.938, .436, -.348, .713*tau], [3.183, .411, .377*tau, .471*tau]]) {
    const plane = new THREE.TorusGeometry(d, .017, 8, 118, span)
    plane.rotateZ(start).scale(1,r,1)
    arcs.part(plane, 0xffc26e)
  }
  mesh(ephemeris, arcs.finish(), brass)
  const cursor = mesh(ephemeris, new THREE.SphereGeometry(.089, 20, 12), brass)
  const radius = 1.43
  const crown = { value: 0 }
  const uniforms = { atlas: { value: atlas }, clock, darkness, crown }
  const sun = mesh(orbit, new THREE.PlaneGeometry(5.4*radius, 5.4*radius), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: planeVertex,
    fragmentShader: `
      uniform float clock, darkness, crown;
      uniform sampler2D atlas;
      varying vec2 v;
      float noiseAt(vec2 p) { return texture2D(atlas,p).a; }
      void main() {
        vec2 q = v*2.7;
        float r = length(q);
        if (r > 2.7) discard;
        float t = clock*.006;
        if (r < 1.) {
          float h = sqrt(1.-r*r);
          vec2 uv = q*(.17+.115*(1.-h)) + vec2(t*.28,0.);
          float spot = noiseAt(uv*.11);
          float broad = noiseAt(uv*.23);
          vec2 churn = vec2(noiseAt(uv*.42),noiseAt(uv*.61+t))*.003;
          float cells = .34*noiseAt(uv+churn) + .42*noiseAt(uv*2.6+churn) + .24*noiseAt(uv*5.);
          float heat = .32*spot + .23*broad + .45*cells;
          vec3 colour = mix(vec3(1.,.2,.015),vec3(1.,.98,.67),smoothstep(.12,.88,heat));
          colour *= (.89+.18*h) * (1.-.49*smoothstep(.72,.93,spot*.74+broad*.26));
          colour += vec3(.31,.44,.47)*smoothstep(.84,1.,r);
          gl_FragColor = vec4(colour,1.);
        } else {
          float d = r-1.;
          float a = atan(q.y,q.x)/6.2831853;
          // Polar noise is displaced radially: the plumes curl as they cool.
          float drift = sin(17.*a+d*4.+t)*.008 + .022*sin(a*37.-t*3.);
          float w = a+d*drift;
          float filaments = noiseAt(vec2(w*3.,d*.036-t));
          float wind = noiseAt(vec2(w*.59,d*.014-t*.48));
          float fan = .4+.31*sin(a*12.566+.9)+.22*cos(a*31.416+.8);
          float flame = .23+.49*wind+.51*filaments+.2*fan;
          float near = exp(-d*43.)*1.07 + exp(-d*9.)*.46;
          float far = exp(-d*(5.6-2.65*fan))*flame*(.28+darkness*.74);
          vec3 tint = mix(vec3(1.,.33,.085),vec3(1.,.83,.56),darkness*.69+wind*.21);
          tint += vec3(.1,.26,.38)*exp(-d*15.);
          // A white additive glow disappears on ivory paper. At totality
          // individual coronal streamers emerge, their bases curling together
          // in pairs, their ochre tips combed out along the solar equator.
          float phi = 6.2831853*a;
          float lat = .5 + .5*cos(2.*phi+.68+.053*sin(clock*.28));
          float reach = .253+.51*lat+.046*sin(5.*phi+.27);
          float drifted = phi + .058*d*sin(phi*6.+t*40.)+.014*sin(3.*phi+t*18.);
          float comb = .5+.5*cos(drifted*15.+.76*sin(drifted*4.)+.24*cos(drifted*7.));
          float ray = pow(max(.0001,comb),2.1+d*11.);
          float stream = .5+.5*sin(drifted*38.+2.*sin(drifted*9.)-d*2.7);
          float veil = .49*ray+.24*pow(max(.0001,stream),5.)+.18*filaments+.08*wind;
          float fall = 1.-smoothstep(.028,reach*(.52+.58*ray+.24*wind),d);
          float fanout = crown*fall*(.236+.885*veil);
          vec3 amber = mix(vec3(.892,.343,.039),vec3(.997,.753,.15),clamp(.19*wind+.67*comb+.17*stream,0.,1.));
          amber += vec3(.136,.293,.48)*exp(-d*11.);
          tint = mix(tint,amber,crown*(.83+.162*stream));
          float corona = (near+far)*(1.-smoothstep(1.1,1.7,d));
          gl_FragColor = vec4(tint,min(1.,corona+fanout));
        }
      }`,
    transparent: true, depthWrite: false,
  }))
  sun.renderOrder = -3

  // Individual magnetic loops sit at different depths above the limb.
  const plasma: number[] = []
  for (let j = 0; j < 115; j++) {
    const a = Math.floor(rng()*12)*tau/12 + rng()*.22
    const span = .035 + rng()*.22, h = .018 + rng()**3*.25
    let x = cos(a)*radius, y = sin(a)*radius, z = 0
    for (let i = 1; i <= 21; i++) {
      const u = i/21
      const angle = a + span*u + .026*sin(PI*u)
      const r = radius + h*sin(u*PI)*(.94 + rng()*.12)
      const next = [cos(angle)*r, sin(angle)*r, .016*sin(u*PI)]
      plasma.push(x,y,z,...next)
      ;[x,y,z] = next
    }
  }
  const loops = lines(orbit, plasma, 0xffc867, .39)
  loops.material.blending = THREE.AdditiveBlending
  loops.renderOrder = -2
  const moon = mesh(orbit, new THREE.PlaneGeometry(radius*2.014, radius*2.014), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: planeVertex,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float darkness, clock;
      varying vec2 v;
      void main() {
        float r2 = dot(v,v);
        if (r2>1.) discard;
        float h = sqrt(1.-r2);
        vec2 uv = .5 + v*(.315+.18*(1.-h)) + vec2(clock*.002,0.);
        vec4 relief = texture2D(atlas,uv);
        vec3 N = normalize(vec3(v,h)+(relief.rgb-vec3(.5,.5,.56))*vec3(1.047,1.047,.139));
        float sea = .54*texture2D(atlas,uv*.017).a + .31*texture2D(atlas,uv*.07).a + .15*relief.a;
        float ground = (.249+.962*sea)*(.316+1.113*relief.b);
        float fill = pow(max(0.,dot(N,vec3(-.69,.55,.49))),1.45);
        vec3 cold = vec3(.219,.323,.432)*fill*ground;
        vec3 rim = vec3(1.,.54,.18)*pow(1.-h,15.)*max(0.,dot(v,vec2(-.87,.49)));
        vec3 colour = vec3(.019,.046,.096) + cold*(1.285-.418*darkness) + rim;
        colour += vec3(.087,.139,.258)*pow(1.-h,3.)*ground;
        colour += vec3(.224,.106,.056)*smoothstep(.741,.978,r2)*darkness;
        gl_FragColor = vec4(colour,1.);
      }`,
  }))
  const diamond = spark(orbit, 0xffc876, 3.9, 1.66)
  diamond.position.set(-1.22, .75, .185)
  diamond.rotation.z = .19
  const glint = spark(orbit, 0xfffaeb, 1.66, 1.95)
  glint.position.copy(diamond.position)
  glint.rotation.z = -.79
  return scene(group, (t,p) => {
    const transit = ramp(.01,.65,p)
    const total = ramp(.27,.75,p)
    const flash = Math.exp(-(((p-.566)/.065)**2))
    clock.value = t+p*11
    darkness.value = total
    crown.value = ramp(.537,.88,p)
    moon.position.set((1-transit)*1.41, (transit-1)*.84, .026)
    orbit.position.set(-.42*(1-transit), .24*(1-transit), -.16*total)
    orbit.scale.setScalar(1+.12*total)
    orbit.rotation.z = -.11 + p*.19
    ephemeris.rotation.z = -.352 + .618*p + .027*sin(t*.273)
    const transitAngle = -.298+3.99*ramp(.071,.928,p)+.039*sin(t*.88)
    cursor.position.set(2.938*cos(transitAngle),1.281*sin(transitAngle),0)
    diamond.scale.setScalar(.016+flash*1.4)
    glint.scale.setScalar(.016+flash*1.05)
    loops.rotation.z = t*.009 + p*.12
    loops.scale.setScalar(1+.003*sin(t*1.4))
    stars.rotation.z = p*.123
    stars.position.z = p*.72
  }, [atlas])
}

/* 03 · Inline three. Each rigid part is a single indexed mesh, including
 * all its machining, inlays and screw heads. The three cylinders share it. */
function casting() {
  const pos: number[] = [], normals: number[] = [], colors: number[] = [], faces: number[] = []
  function part(geometry: THREE.BufferGeometry, alloy: number, x = 0, y = 0, z = 0) {
    const first = pos.length / 3, tint = new THREE.Color(alloy)
    const coords = geometry.getAttribute('position'), ns = geometry.getAttribute('normal')
    const index = geometry.getIndex()
    for (let j = 0; j < coords.count; j++) {
      pos.push(coords.getX(j)+x, coords.getY(j)+y, coords.getZ(j)+z)
      normals.push(ns.getX(j), ns.getY(j), ns.getZ(j))
      colors.push(tint.r, tint.g, tint.b)
    }
    const count = index?.count ?? coords.count
    for (let j = 0; j < count; j++) faces.push(first+(index ? index.getX(j) : j))
    geometry.dispose()
  }
  function finish() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setIndex(faces)
    return geo
  }
  return { part, finish }
}

const spool = (profile: [number, number][], n = 48, gap = 0) =>
  new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), n, gap, tau-2*gap)

function journal(radius: number, depth: number, segments = 28) {
  return new THREE.CylinderGeometry(radius, radius, depth, segments).rotateZ(-PI/2)
}

function lip(inner: number, outer: number, depth: number, bevel = .012) {
  const d = depth/2
  return spool([
    [inner,-d], [outer-bevel,-d], [outer,-d+bevel], [outer,d-bevel],
    [outer-bevel,d], [inner,d], [inner,-d],
  ])
}

function plate(outline: [number,number][], depth: number, radius: number) {
  const shape = new THREE.Shape(outline.map(([x,y]) => new THREE.Vector2(x,y)))
  return new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, bevelSize: radius, bevelThickness: radius, bevelSegments: 2,
  }).translate(0,0,-depth/2).rotateY(PI/2)
}

function pistons() {
  const group = new THREE.Group()
  const engine = add(group, new THREE.Group())
  const steel = 0x97abb2, light = 0xefe7db, charcoal = 0x12202b, cast = 0x205261
  const orange = 0xee4322, bronze = 0xffbc5c
  const finish = new THREE.MeshStandardMaterial({ metalness: .714, roughness: .249, vertexColors: true })
  const pitch = 1.27, throwR = .466, rodLength = 1.84, shaftY = -1.02

  // Hollow skirt, a turned crown with a combustion bowl, and three split
  // compression rings. Their gaps are offset, as on a real piston.
  const slug = casting()
  slug.part(spool([
    [.396,.126], [.396,-.335], [.421,-.365], [.46,-.365], [.486,-.34], [.49,.14],
  ], 56, .77), steel)
  slug.part(spool([
    [0,.086], [.448,.086], [.488,.112], [.493,.13], [.493,.173], [.469,.176],
    [.469,.232], [.497,.235], [.497,.264], [.47,.267], [.47,.317], [.497,.32],
    [.497,.353], [.468,.357], [.468,.407], [.497,.41], [.497,.465],
    [.481,.483], [.331,.483], [.309,.458], [.309,.414], [.288,.399], [0,.399],
  ]), light)
  slug.part(new THREE.CylinderGeometry(.281,.281,.009,48), cast, 0,.4)
  slug.part(new THREE.CylinderGeometry(.215,.215,.008,48), steel, 0,.405)
  slug.part(journal(.163,1.001), charcoal, 0, -.048)
  slug.part(journal(.132,1.019), bronze, 0, -.048)
  slug.part(journal(.107,1.022), cast, 0, -.048)
  slug.part(journal(.076,1.026,6), light, 0, -.048)
  for (let i = 0; i < 21; i++) {
    const a = i*tau/21
    slug.part(new THREE.CylinderGeometry(.018,.018,.009,8).rotateX(PI/2).rotateY(a),
      charcoal, .491*sin(a),.145,.491*cos(a))
  }
  const rings = [.204,.292,.383].map((y,i) => {
    const pack = casting()
    pack.part(spool([
      [.469,-.022], [.504,-.022], [.511,-.016], [.511,.016],
      [.504,.022], [.469,.022], [.469,-.022],
    ], 56, .035).rotateY(i*2.15+.18), i===0 ? orange : charcoal)
    pack.part(lip(.491,.512,.008,.002), i===2 ? bronze : steel)
    return { y, geo: pack.finish() }
  })

  const bar = casting()
  bar.part(plate([
    [-.213,.12], [-.116,.48], [-.096,1.48], [-.151,1.77],
    [.151,1.77], [.096,1.48], [.116,.48], [.213,.12],
  ], .135,.022), steel)
  for (const sign of [-1,1]) {
    bar.part(plate([[-.089,.31],[-.053,1.54],[.053,1.54],[.089,.31]],.007,.006),
      cast, sign*.086)
    bar.part(plate([[-.046,.39],[-.021,1.44],[.021,1.44],[.046,.39]],.004,.003),
      orange, sign*.095)
    bar.part(new THREE.CylinderGeometry(.058,.058,.19,8), cast, 0,-.013,sign*.275)
    bar.part(new THREE.CylinderGeometry(.073,.073,.064,6), light, 0,.111,sign*.275)
  }
  bar.part(lip(.163,.308,.21).rotateZ(-PI/2), steel)
  bar.part(lip(.131,.206,.224).rotateZ(-PI/2), bronze)
  bar.part(lip(.119,.21,.176).rotateZ(-PI/2), steel, 0, rodLength)
  bar.part(lip(.096,.134,.19).rotateZ(-PI/2), bronze, 0, rodLength)

  const crank = casting()
  crank.part(journal(.135,.62), steel, 0,throwR)
  for (const side of [-1,1]) {
    const cx = side*.289
    crank.part(plate([
      [-.169,.59],[-.236,.368],[-.296,.036],[-.438,-.248],[-.401,-.426],
      [-.224,-.537],[.224,-.537],[.401,-.426],[.438,-.248],[.296,.036],
      [.236,.368],[.169,.59],
    ],.16,.038), cast,cx)
    crank.part(journal(.185,.23), steel,cx,throwR)
    crank.part(journal(.119,.245), charcoal,cx,throwR)
    for (const z of [-.22,.22]) {
      crank.part(journal(.085,.245), charcoal,cx,-.333,z)
      crank.part(journal(.061,.25,6), bronze,cx,-.333,z)
    }
    crank.part(journal(.196,.28), light, side*.495)
    crank.part(lip(.16,.27,.112).rotateZ(-PI/2), steel,side*.462)
    crank.part(lip(.18,.239,.038,.006).rotateZ(-PI/2), orange,side*.54)
  }
  const fly = casting()
  fly.part(journal(.58,.186,60), cast)
  fly.part(lip(.537,.742,.233,.026).rotateZ(-PI/2), orange)
  fly.part(lip(.704,.75,.104,.018).rotateZ(-PI/2), light)
  fly.part(lip(.415,.538,.225).rotateZ(-PI/2), steel)
  fly.part(journal(.325,.28), charcoal)
  fly.part(journal(.214,.39), light)
  fly.part(journal(.135,.405,6), charcoal)
  for (let i = 0; i < 12; i++) {
    const a = i*tau/12
    fly.part(journal(.046,.239,14), charcoal,0,.481*sin(a),.481*cos(a))
    fly.part(journal(.032,.256,6), light,0,.481*sin(a),.481*cos(a))
  }
  const wheel = mesh(engine, fly.finish(), finish, 2.094,shaftY)
  const pistonGeo = slug.finish(), barGeo = bar.finish(), crankGeo = crank.finish()

  // Rear halves of the bores remain in section. The light columns show
  // the changing volume above each crown and withdraw for the exploded view.
  const lining = new THREE.CylinderGeometry(.567, .567, 1, 44, 1, true, PI/2, PI)
  const glow = new THREE.ShaderMaterial({
    uniforms: { stroke: { value: 0 }, split: { value: 0 } },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float stroke, split;
      varying vec2 v;
      void main() {
        float side = abs(2.*v.x-1.);
        float ribs = .5+.5*cos(v.y*92.);
        float wall = .3 + .28*side + .065*ribs;
        float pressure = exp(-v.y*3.)*(.46+.45*stroke);
        float edge = smoothstep(.964,.995,side) + smoothstep(.953,.975,v.y);
        vec3 blue = vec3(.14,.28,.39) * wall;
        vec3 warm = mix(vec3(1.,.31,.08), vec3(1.,.73,.27),pressure);
        gl_FragColor = vec4(blue + edge*vec3(.39,.55,.73) + pressure*warm,
          min(1.,wall+edge+pressure)*(1.-split));
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  })
  glow.forceSinglePass = true
  const guide: number[] = [], throwMark: number[] = []
  const bank = [-1,0,1].map((lane,i) => {
    const x = pitch*lane
    const chamber = mesh(engine, lining, i ? glow.clone() : glow, x)
    const piston = mesh(engine, pistonGeo, finish, x)
    const rod = mesh(engine, barGeo, finish, x)
    const counter = mesh(engine, crankGeo, finish, x,shaftY)
    const pack = rings.map(({geo,y}) => ({ y, ring: mesh(engine, geo, finish, x) }))
    for (const side of [-1,1]) {
      const rail = x+side*.554
      guide.push(rail,-.31,-.316,rail,2.193,-.316)
      for (let m = 0; m <= 25; m++) {
        const y = .09 + m*.084
        guide.push(rail,y,-.316,rail+side*(m%5 ? .031 : .075),y,-.316)
      }
    }
    for (let m = 0; m < 68; m++) {
      const angle = m*tau/68
      const r = .517
      throwMark.push(x,shaftY+cos(angle)*r,sin(angle)*r, x,shaftY+cos(angle+.048)*r,sin(angle+.048)*r)
    }
    return { piston, rod, counter, chamber, pack, phase: i*tau/3 }
  })
  const scale = lines(engine, guide, 0x985e3a, .37)
  lines(engine, throwMark, 0xff985b, .8)
  return scene(group, (t,p) => {
    const open = ramp(.06,.43,p)*(1-ramp(.56,.85,p))
    const spin = t*.61 + p*10.77 + .12
    const turn = ramp(.21,.98,p)
    engine.rotation.set(.294 + .164*open - .108*turn, -.698 + .313*open - .14*turn + .043*sin(t*.48), .097 - .235*turn, 'YXZ')
    engine.scale.setScalar(.94 + .15*turn - .05*open)
    engine.position.set(-.26,-.036 - .269*open,.15)
    scale.material.opacity = .147 + open*.42
    wheel.rotation.x = spin
    wheel.position.x = 2.094+.34*open
    for (const { piston, rod, counter, chamber, pack, phase } of bank) {
      // The wrist pin is constrained to its bore. The big end follows the
      // crankpin; Pythagoras keeps the connecting rod length invariant.
      const a = spin + phase
      const z = throwR*sin(a), y = shaftY + throwR*cos(a)
      const wristY = y + sqrt(rodLength**2 - z*z)
      piston.position.y = wristY+.048
      const top = piston.position.y+.446
      chamber.scale.y = 2.08-top
      chamber.position.y = top + chamber.scale.y*.5
      chamber.material.uniforms.stroke.value = (cos(a)+1)*.5
      chamber.material.uniforms.split.value = open
      rod.position.set(piston.position.x, y, z)
      rod.rotation.x = -Math.asin(z/rodLength)
      counter.rotation.x = a
      pack.forEach(({ring,y},i) => {
        ring.position.y = piston.position.y+y+open*(.48+i*.16)
        ring.rotation.y = open*(1.9+i*.73)
        ring.scale.setScalar(1+open*.06)
      })
    }
  })
}

/* 04 · Proof by construction. The perimeter of each new square is placed
 * against the previous rectangle. Its quarter circle begins exactly at the
 * previous one's endpoint. A ribbed vault rises from the finished drawing. */
function fibonacci() {
  const group = new THREE.Group()
  const proof = add(group, new THREE.Group())
  const values = [1,1]
  while (values.length < 8) values.push(values.at(-1)! + values.at(-2)!)
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 512
  const ink = sheet.getContext('2d', { willReadFrequently: true })!
  ink.fillStyle = '#fff'
  ink.textAlign = 'center'
  ink.textBaseline = 'middle'
  ink.font = 'italic 174px "Times New Roman", Georgia, serif'
  values.forEach((v,i) => ink.fillText(String(v), (i%4+.5)*256, (Math.floor(i/4)+.5)*256+8))
  const raster = ink.getImageData(0,0,sheet.width,sheet.height)
  const digits = new Uint8Array(sheet.width*sheet.height)
  for (let i = 0; i < digits.length; i++) digits[i] = raster.data[i*4+3]
  const numerals = new THREE.DataTexture(digits,sheet.width,sheet.height,THREE.RedFormat)
  numerals.generateMipmaps = true
  numerals.magFilter = THREE.LinearFilter
  numerals.minFilter = THREE.LinearMipMapLinearFilter
  numerals.flipY = true
  numerals.needsUpdate = true
  const slab = new RoundedBoxGeometry(.991,.991,.171,2,.017)
  const reveal = { value: 0 }
  const brass = new THREE.MeshStandardMaterial({
    color: 0xffb538, roughness: .18, metalness: .74, emissive: 0xd46708, emissiveIntensity: .48,
  })
  const scale = .116, ox = -8*scale, oy = 4.5*scale
  const ribs: number[] = [], verts: number[] = [], uv: number[] = [], tris: number[] = []
  let x = 1, y = 0, accumulated = 0, station = 0
  const rings = 18
  const plates = values.map((n,i) => {
    const theta = i*PI/2, c = cos(theta), s = sin(theta)
    const cx = x-n*c, cy = y-n*s
    const px = ox+cx*scale, py = oy+cy*scale, side = n*scale
    const pivot = add(proof, new THREE.Group(), px,py)
    pivot.rotation.z = theta
    const card = add(pivot, new THREE.Group())
    const face = new THREE.ShaderMaterial({
      uniforms: {
        tile: { value: new THREE.Vector4(c,s,i,n) },
        numerals: { value: numerals }, reveal,
      },
      vertexShader: `
        varying vec3 normalView, eye, local;
        void main() {
          vec4 mv = modelViewMatrix*vec4(position,1.);
          normalView = normalMatrix*normal;
          local = position;
          eye = -mv.xyz;
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `
        uniform sampler2D numerals;
        uniform float reveal;
        uniform vec4 tile;
        varying vec3 normalView, eye, local;
        float rule(float x, float width) {
          return 1.-smoothstep(width,width+max(.0001,fwidth(x)),abs(x));
        }
        void main() {
          vec3 N = normalize(normalView);
          vec3 R = reflect(-normalize(eye),N);
          float panel = 1.-smoothstep(.06,.68,abs(R.x + R.y*.64-.53));
          vec2 p = local.xy + .5;
          float d = length(p);
          float edge = .5-max(abs(local.x),abs(local.y));
          vec3 cobalt = mix(vec3(.014,.092,.183), vec3(.029,.265,.431), .5+.5*cos(tile.z*2.7));
          vec3 colour = cobalt*(.66+.48*d) + (.17*panel + .035)*vec3(.64,.83,1.);
          float stripe = .5+.5*cos(134.*local.z);
          if (local.z < .078) {
            colour *= .24+.34*stripe;
            colour += vec3(.38,.47,.63)*pow(1.-abs(dot(N,normalize(eye))),2.);
            colour += vec3(.82,.66,.41)*rule(local.z+.051,.0022);
          } else {
            // Ruled to the scale of the square, with engraved fillets.
            vec2 grid = abs(fract(p*tile.w+.5)-.5);
            float line = 1.-smoothstep(.018,.018+fwidth(p.x*tile.w),min(grid.x,grid.y));
            colour += vec3(.59,.893,1.)*(line*.064 + .39*rule(edge-.026,.002));
            colour += vec3(.84,.72,.44)*(.95*rule(d-1.,.003)+.31*rule(d-.955,.001));
            colour += vec3(.26,.64,1.)*rule(p.x-p.y,.0007)*.22;
            vec2 digit = mat2(tile.x,tile.y,-tile.y,tile.x)*(p-.393)*1.61+.5;
            if (all(greaterThan(digit,vec2(0.))) && all(lessThan(digit,vec2(1.)))) {
              vec2 atlas = (digit+vec2(mod(tile.z,4.),1.-floor(tile.z*.25)))/vec2(4.,2.);
              float legibility = tile.w>=8. ? .818+.182*reveal : 1.;
              colour = mix(colour,vec3(.98,.951,.86),legibility*texture2D(numerals,atlas).r);
            }
          }
          gl_FragColor = vec4(colour,1.);
        }`,
    })
    mesh(card, slab, face,.5*side,.5*side,-.088*side).scale.setScalar(side)
    const segments = 14 + n*2
    const previousSize = values[Math.max(i-1,0)]*scale
    const width = Math.min(.032,side*.075)
    const wire = new THREE.TorusGeometry(side,width,9,segments,PI/2)
    const { position: coords, normal, uv: chart } = wire.attributes
    for (let j = 0; j < coords.count; j++) {
      const delta = (Math.min(.032,previousSize*.075)-width)*(1-chart.getX(j))
      coords.setXYZ(j,coords.getX(j)+normal.getX(j)*delta,coords.getY(j)+normal.getY(j)*delta,coords.getZ(j)+normal.getZ(j)*delta)
    }
    const rail = mesh(card, wire,brass)
    rail.position.z = .028
    // TorusGeometry normally emits one entire longitude per row. Reorder
    // once to allow a progressive draw along the arc, not across the tube.
    const original = rail.geometry.getIndex()!
    const ordered: number[] = []
    for (let j = 0; j < segments; j++) {
      for (let k = 0; k < 9; k++) {
        const base = (k*segments+j)*6
        for (let l = 0; l < 6; l++) ordered.push(original.getX(base+l))
      }
    }
    rail.geometry.setIndex(ordered)
    // A continuous surface, parameterised by arc length. Diameter grows
    // along the chain instead of jumping where two different radii meet.
    for (let j = i ? 1 : 0; j <= segments; j++) {
      const t = j/segments, angle = theta + t*PI/2
      const thickness = .417*scale*THREE.MathUtils.lerp(values[Math.max(i-1,0)],n,t)
      for (let k = 0; k <= rings; k++) {
        const u = k/rings
        const reach = side - thickness*u*(.57 + .27*sin(angle*1.5))
        const here = [px + cos(angle)*reach, py + sin(angle)*reach, thickness*u]
        if (k && j%2 === 0) ribs.push(...verts.slice(-3), ...here)
        verts.push(...here)
        uv.push((accumulated+n*t)/54,k/rings)
        if (station && k) {
          const at = verts.length/3-1, prev = at-rings-1
          tris.push(prev-1,at-1,at,prev-1,at,prev)
        }
      }
      station++
    }
    x = cx-n*s
    y = cy+n*c
    accumulated += n
    return { card, rail, side, n, start: accumulated-n, segments }
  })
  const vault = new THREE.BufferGeometry()
  vault.setAttribute('position', new THREE.Float32BufferAttribute(verts,3))
  vault.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  vault.setIndex(tris)
  vault.computeVertexNormals()
  const shell = add(proof,new THREE.Group(),0,0,.026)
  const rise = { value: 0 }
  const nacre = new THREE.ShaderMaterial({
    uniforms: { rise },
    vertexShader: `
      varying vec2 v;
      varying vec3 normalView;
      void main() {
        v = uv;
        normalView = normalMatrix*normal;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float rise;
      varying vec2 v;
      varying vec3 normalView;
      void main() {
        float face = abs(normalize(normalView).x);
        float edge = smoothstep(.972,.99,v.y);
        float rows = 1.-smoothstep(.028,.05+fwidth(v.y)*8.,abs(fract(v.y*9.+.5)-.5));
        vec3 blue = mix(vec3(.033,.183,.327), vec3(.241,.68,.746),face);
        vec3 tint = mix(blue,vec3(1.,.79,.42),edge);
        gl_FragColor = vec4(tint+rows*.27, rise*(.46+.33*face+.41*edge));
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  })
  nacre.forceSinglePass = true
  mesh(shell,vault,nacre)
  const meridians = lines(shell,ribs,0xffd989,.76)
  meridians.renderOrder = 2
  const tracer = mesh(proof,new THREE.SphereGeometry(.103,26,14),brass)
  const glow = spark(proof,0xffab29,1.08,.82)
  const local = new THREE.Vector3()
  return scene(group,(t,p) => {
    const inside = 1-ramp(.0,.44,p)
    const lift = ramp(.57,.98,p)
    const position = (ramp(.01,.84,p)*.816+.184)*accumulated
    reveal.value = ramp(.16,.35,p)
    const settle = ramp(.03,.55,p)
    // A fan of staggered enamel tiles first levels into the proof.
    // The traced spiral can then rise off the page into its glass shell.
    proof.rotation.set(-.196-.079*settle-.326*lift-.318*inside,
      -.354+.593*settle-.48*lift+.052*sin(t*.46), .194-.32*settle+.24*lift+.026*inside)
    proof.scale.setScalar(1.137+.069*settle-.096*lift)
    proof.position.set(.044-.097*settle+.009*inside,.027-.561*lift+.074*inside,.085+.171*settle)
    plates.forEach(({card,rail,n,start,segments,side},i) => {
      const hinge = ramp(Math.max(0,i*.056-.17),i*.054+.14,p)
      const outer = Math.max(0,i-3)
      card.rotation.x = -.052*outer*(1-hinge)
      card.position.z = -.061*outer*(1-hinge)
      const portion = THREE.MathUtils.clamp((position-start)/n,0,1)
      rail.geometry.setDrawRange(0,Math.ceil(portion*segments)*9*6)
      if (portion > 0 && position <= start+n) {
        const a = portion*PI/2
        local.set(cos(a)*side, sin(a)*side, .046)
        local.applyQuaternion(card.quaternion).add(card.position)
        const pivot = card.parent!
        tracer.position.copy(local.applyQuaternion(pivot.quaternion)).add(pivot.position)
        glow.position.copy(tracer.position)
        glow.position.z += .06
      }
    })
    shell.scale.set(lift > 0 ? 1 : .001,lift > 0 ? 1 : .001,.03 + lift*1.65)
    rise.value = lift
    meridians.material.opacity = lift*.8
    glow.scale.setScalar(.92+.1*sin(t*2))
    tracer.scale.setScalar(.981-.24*inside+.061*sin(t*1.73))
  },[numerals])
}

/* 05 · A terminal prompt is re-addressed row by row to become a cursor.
 * One packet tunnel, one instanced pixel field, no fonts or DOM overlays. */
function terminal() {
  const group = new THREE.Group()
  const corridor = add(group, new THREE.Group())
  const rng = random(3799)
  const time = { value: 0 }, flight = { value: 0 }, click = { value: 0 }
  const glyphs = new THREE.BufferGeometry()
  const pos: number[] = [], uv: number[] = [], indices: number[] = []
  const circuit = casting()
  // Five pairs of copper paths feed the terminal. The pins and their
  // binary packets remain aligned as they turn into the cursor.
  for (let lane = 0; lane < 10; lane++) {
    const side = lane%2 ? 1 : -1
    const row = Math.floor(lane/2)-2
    const y = row*.504
    const x = side*(3.25-.212*Math.abs(row))
    const z = -.483 + .072*row
    const terminal = new THREE.Vector3(x,y,z)
    const corner = new THREE.Vector3(side*2.503,y,z)
    const entry = new THREE.Vector3(side*1.78,y*.487,z)
    const cpu = new THREE.Vector3(side*.07,y*.467,z-.51)
    const path = new THREE.CatmullRomCurve3([terminal,corner,entry,cpu])
    circuit.part(new THREE.TubeGeometry(path,27,.013,6,false), 0xd49141)
    circuit.part(new THREE.TorusGeometry(.082,.019,7,22),0xecc675,x,y,z)
    circuit.part(new THREE.CylinderGeometry(.065,.065,.043,18).rotateX(PI/2),
      row === 0 ? 0xfb6a23 : 0x12665c,x,y,z)
    const phase=rng()
    for (let i=0; i<9; i++) {
      const first=pos.length/3
      for (let q=0; q<4; q++) {
        pos.push(x,y,(i+phase)/9)
        uv.push(q%2,Math.floor(q/2))
      }
      indices.push(first,first+1,first+2,first+1,first+3,first+2)
    }
  }
  mesh(corridor, circuit.finish(), new THREE.MeshStandardMaterial({
    roughness: .291, metalness: .598, vertexColors: true,
  }))
  glyphs.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  glyphs.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  glyphs.setIndex(indices)
  // Same seven-segment engraving on the packets and the face of each voxel.
  const binary = `
    float bit(vec2 q,float digit) {
      vec2 p = abs(q);
      float zero = abs(max(p.x-.32,p.y-.65))-.106;
      float one = min(max(p.x-.1,p.y-.76),max(p.x-.39,abs(q.y+.664)-.094));
      one = min(one,max(abs(q.x+.13)-.19,abs(q.y-.57-q.x*.4)-.12));
      float shape = mix(zero,one,digit);
      return 1.-smoothstep(-.02,.024+.51*fwidth(shape),shape);
    }`
  const packets = mesh(corridor,glyphs,new THREE.ShaderMaterial({
    uniforms: { time, flight },
    vertexShader: `
      uniform float time, flight;
      varying vec2 q;
      varying float digit, pulse, alpha;
      void main() {
        float s = fract(position.z + time*.073 + flight*.846);
        float lane=position.y;
        float z=-.483+.143*lane;
        vec2 point=vec2(mix(position.x,.071*sign(position.x),s),lane*mix(1.,.51,smoothstep(.22,.44,s)));
        point.y+=.154+.028*sin(3.14*s+time);
        vec4 mv = modelViewMatrix*vec4(point,z+.077,1.);
        q = (uv-.5)*2.;
        pulse = .5+.5*cos(s*22.-time*2.7+position.y);
        float extent = .101+.044*pulse;
        mv.xy += q*extent;
        gl_Position = projectionMatrix*mv;
        digit = step(0.,sin(position.x*37.+position.z*163.+floor(time*1.6)));
        alpha = (.375+.462*pulse)*smoothstep(.012,.091,s)*(1.-smoothstep(.381,.847,s));
      }`,
    fragmentShader: `
      varying vec2 q;
      varying float digit, pulse, alpha;
      ${binary}
      void main() {
        vec3 tint = mix(vec3(.042,.347,.288),vec3(.09,.493,.519),pulse);
        gl_FragColor = vec4(tint,alpha*bit(q,digit));
      }`,
    transparent: true, depthWrite: false,
  }))
  packets.frustumCulled = false

  const prompt: [number, number][] = [], cursor: [number, number][] = []
  for (let row = 0; row <= 16; row++) {
    for (let x = 0; x < 5; x++) prompt.push([8-Math.abs(8-row)+x, row])
    if (row >= 14) for (let x = 10; x < 20; x++) prompt.push([x, row])
  }
  for (let row = 0; row < 20; row++) {
    for (let x = 0; x < 13; x++) {
      const wedge = row <= 12 && x <= row
      const notch = row > 12 && x <= 16-row
      const shaft = row > 12 && Math.abs(x-5.4-(row-12)*.5) <= 1.94
      if (wedge || notch || shaft) cursor.push([x,row])
    }
  }
  const pixels = cursor.map(([x,y],i) => {
    const from = prompt[Math.min(i,prompt.length-1)]
    return {
      startX: (from[0]-9.5)*.177, startY: (8-from[1])*.177,
      endX: (x-5.8)*.181, endY: (9.5-y)*.181,
      delay: .9*y/19+.1*rng(), extra: i>=prompt.length,
      jumpX: (rng()-.5)*2.75, jumpY: (rng()-.5)*.93, distance: 1.4+rng()*2.9,
    }
  })
  const block = new RoundedBoxGeometry(1,1,1,1,.082)
  const surface = new THREE.ShaderMaterial({
    uniforms: { click, flight, time },
    vertexShader: `
      varying vec3 local, n, eye;
      varying vec3 center;
      void main() {
        vec4 world = instanceMatrix*vec4(position,1.);
        vec4 mv = modelViewMatrix*world;
        center = instanceMatrix[3].xyz;
        local = position;
        n = normalMatrix*mat3(instanceMatrix)*normal;
        eye = -mv.xyz;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float click, flight, time;
      varying vec3 local, n, eye;
      varying vec3 center;
      ${binary}
      void main() {
        vec3 N = normalize(n);
        vec3 R = reflect(-normalize(eye),N);
        float gradient = clamp(center.y*.24+.51,0.,1.);
        float charge = .5+.5*cos(center.x*.7+center.y*2.9+time*1.46+flight*14.);
        float front = smoothstep(.458,.499,local.z);
        float panel = 1.-smoothstep(.05,.42,abs(R.x+.69*R.y-.39));
        vec3 jade = mix(vec3(.015,.216,.254),vec3(.048,.697,.559),gradient);
        float amber=1.-smoothstep(.033,.298,abs(center.y+1.27)+max(.0,.132-center.x));
        jade=mix(jade,vec3(.999,.476,.084),amber*max(0.,1.-flight*2.431));
        jade += panel*vec3(.154,.197,.167);
        jade += vec3(.072,.079,.049)*pow(max(0.,gradient),2.);
        jade -= vec3(.085,.117,.087)*smoothstep(.4,.49,abs(local.y));
        vec3 colour = mix(vec3(.026,.092,.146)+abs(N.x)*vec3(.038,.136,.105),jade,front);
        float digit = step(0.,sin(dot(center.xy,vec2(29.,41.))));
        float glyph = bit(local.xy*2.5,digit);
        float internal = max(0.,-center.z);
        colour = mix(colour,vec3(.95,.493,.088),smoothstep(.2,2.,internal));
        colour += vec3(.24,.45,.51)*pow(1.-abs(dot(N,normalize(eye))),2.);
        colour += vec3(.21,.36,.33)*pow(abs(R.x),6.);
        colour *= .89+.18*charge;
        colour=mix(colour,vec3(1.,.893,.667),front*(.358+.439*charge)*glyph);
        colour += vec3(.29,.22,.46)*(1.-smoothstep(.02,.49,abs(click-.61)))*charge;
        gl_FragColor = vec4(colour,1.);
      }`,
  })
  const symbol = add(group,new THREE.InstancedMesh(block,surface,pixels.length))
  symbol.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  symbol.frustumCulled = false
  // Share the transforms with a single transparent pass behind the glass.
  const bloom = add(group,new THREE.InstancedMesh(new THREE.PlaneGeometry(5.5,5.5),new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv*2.-1.;
        vec4 mv = modelViewMatrix*instanceMatrix*vec4(position.xy,-.5,1.);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 v;
      void main() {
        gl_FragColor = vec4(.177,.687,.547,.038*exp(-dot(v,v)*4.));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }),pixels.length))
  bloom.instanceMatrix = symbol.instanceMatrix
  bloom.frustumCulled = false
  const voxel = new THREE.Object3D()
  const flash = spark(group,0x93ffd8,2.28,1.22)
  const ripple = mesh(group, new THREE.PlaneGeometry(3.14,3.14), new THREE.ShaderMaterial({
    uniforms: { click },
    vertexShader: planeVertex,
    fragmentShader: `
      varying vec2 v;
      uniform float click;
      void main() {
        vec2 quantised = floor(v*28.+.5)/28.;
        float d = length(quantised) - click;
        float mark = 1.-smoothstep(.011,.026,abs(d));
        float haze = exp(-abs(d)*10.)*.34;
        gl_FragColor = vec4(.98,.652,.123,(haze+mark*.701)*(1.-click)*smoothstep(0.,.04,click));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  const tip = new THREE.Vector3()
  return scene(group,(t,p) => {
    const press = ramp(.56,.68,p)*(1-ramp(.68,.81,p))
    const turn = ramp(.02,.56,p)
    click.value = ramp(.64,.99,p)
    time.value = t
    flight.value = p
    corridor.rotation.z = .067*sin(t*.35) + .186 - .373*p
    symbol.rotation.set(.16-.39*turn+.22*press,-.46+.76*turn-.56*click.value,.14-.23*turn+.12*click.value)
    symbol.position.set(.03+.11*turn,.02+.089*turn+.05*sin(t*.69),.17+.28*turn-.67*press)
    symbol.scale.setScalar(1-.115*press-.01*turn)
    pixels.forEach(({startX,startY,endX,endY,delay,extra,jumpX,jumpY,distance},i) => {
      const u = ramp(.055+delay*.31,.246+delay*.31,p)
      const burst = sin(u*PI)
      const size = .174*(1-.39*burst)*(extra ? .001+.999*u : 1)
      voxel.position.set(
        startX + (endX-startX)*u + jumpX*burst,
        startY + (endY-startY)*u + jumpY*burst,
        -distance*burst*burst,
      )
      voxel.rotation.set(burst*jumpX,burst*jumpY,burst*.71)
      voxel.scale.set(size,size,size*(2.76-.86*burst))
      voxel.updateMatrix()
      symbol.setMatrixAt(i,voxel.matrix)
    })
    symbol.instanceMatrix.needsUpdate = true
    bloom.position.copy(symbol.position)
    bloom.quaternion.copy(symbol.quaternion)
    bloom.scale.copy(symbol.scale)
    tip.set(pixels[0].endX,pixels[0].endY,.24).multiply(symbol.scale)
    tip.applyQuaternion(symbol.quaternion).add(symbol.position)
    flash.position.copy(tip)
    flash.position.z += .14
    flash.scale.setScalar(.016+.89*press)
    ripple.position.copy(tip)
    ripple.position.z = -1.11
    ripple.scale.setScalar(click.value>0 && click.value<1 ? 1 : .001)
  })
}

export function createWorld(subject: string) {
  switch (subject) {
    case 'physics': return optics()
    case 'astronomy': return eclipse()
    case 'engineering': return pistons()
    case 'math': return fibonacci()
    case 'informatics': return terminal()
    default: throw new Error('В этом наборе нет направления ' + subject)
  }
}
