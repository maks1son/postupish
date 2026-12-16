import{r as N,p as F,A as L,u as U,H as D,v as H,w as k,M as z,x as P,y as O,z as q,J as W,K as j,N as R,n as G,Q as V,R as B,h as J,P as Q,U as X,a as Y,d as Z}from"./three.module-BK8rETvN.js";function se(e,n=.245){return new P({color:e,roughness:n,metalness:.12})}function ie(e=13091769,n=.265){return new P({color:e,roughness:n,metalness:.87})}function re(e=16183522){return new P({color:e,roughness:.81,metalness:0,side:G})}function le(e,n,s=.22){const t=new Uint8Array(16384);for(let c=0;c<64;c++)for(let d=0;d<64;d++){const f=(2*d+1)/64-1,g=(2*c+1)/64-1,x=Math.max(0,1-f*f-g*g),p=(c*64+d)*4;t[p]=t[p+1]=t[p+2]=255,t[p+3]=Math.round(255*x*x*x)}const o=new V(t,64,64);o.magFilter=o.minFilter=B,o.needsUpdate=!0;const i=new J({map:o,color:3549990,opacity:s,transparent:!0,depthWrite:!1,toneMapped:!1}),a=new z(new Q(e,n),i);return a.renderOrder=-10,a}function T(e,n,s,l,t){const o=e*e/(s+t),i=n*n/(l+t),a=o*o+i*i;return 1/(1+a*a)}function $(){const n=X.toHalfFloat,s=n(1);return Array.from({length:6},(l,t)=>{const o=[];for(let i=0;i<=4;i++){const a=64>>i,c=new Uint16Array(a*a*4),d=1-Math.sqrt(1-i/4),f=d**4*.85,g=1-d,x=4.7*g/(1+f*6),p=5.2*g/(1+f*17),m=2.4*g/(1+f*10);for(let r=0;r<a;r++){const u=(2*r+1)/a-1;for(let A=0;A<a;A++){const M=(2*A+1)/a-1,S=1/Math.sqrt(1+M*M+u*u),y=-(t===0?1:t===1?-1:t===5?-M:M)*S,h=(t===2?1:t===3?-1:-u)*S,v=(t===0?-M:t===1?M:t===2?u:t===3?-u:t===4?1:-1)*S,b=-.67*y+.59*h+.45*v>0?x*T(.55*y+.835*v,-.493*y-.833*h+.324*v,.1024,.265,f):0,w=.84*y-.2*h+.5*v>0?p*T(.512*y-.86*v,.172*y+.976*h+.102*v,.0081,.34,f):0,_=h-v>0?m*T(y,.707*(h+v),.52,.026,f):0,E=.32*g/(1+(h+.12)**2/(.022+f)),I=.51+h*.21-E,C=(r*a+A)*4;c[C]=n(I*1.02+b+w*.78+_),c[C+1]=n(I+b*.96+w*.92+_*.98),c[C+2]=n(I*.975+b*.88+w+_*.95),c[C+3]=s}}o.push({width:a,height:a,data:c})}return{width:64,height:64,mipmaps:o}})}let ee;function ce(e,n){const s={background:e.background,environment:e.environment,intensity:e.environmentIntensity,toneMapping:n.toneMapping,exposure:n.toneMappingExposure,output:n.outputColorSpace,clear:n.getClearColor(new N),alpha:n.getClearAlpha()};n.setClearColor(0,0),n.outputColorSpace=F,n.toneMapping=L,n.toneMappingExposure=.98,e.background=null;const l=new U(ee??=$(),void 0,D);l.isPMREMTexture=!0,l.colorSpace=H,l.needsUpdate=!0,e.environment=l,e.environmentIntensity=.8;const t=new k(16773854,2.5),o=new k(13690879,1.07),i=new k(16775660,2.1);return t.position.set(-4.3,5.2,5.8),o.position.set(4.8,.9,2.5),i.position.set(1.6,4,-4.5),e.add(t,o,i),()=>{e.remove(t,o,i),e.environment=s.environment,e.environmentIntensity=s.intensity,e.background=s.background,l.dispose(),n.toneMapping=s.toneMapping,n.toneMappingExposure=s.exposure,n.outputColorSpace=s.output,n.setClearColor(s.clear,s.alpha)}}const te=`
  uniform vec3 pigment;
  uniform vec3 glow;
  uniform vec2 polish;
  varying vec3 lit;
  #include <color_pars_vertex>
  #if defined(INK_MAP) || defined(INK_ALPHA)
    varying vec2 stamp;
  #endif
  void main() {
    #include <color_vertex>
    vec4 point = vec4(position, 1.);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix);
      n /= vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
      n = im * n;
      point = instanceMatrix * point;
    #endif
    n = normalize(normalMatrix * n);
    float main = max(0., dot(n, vec3(-.486, .587, .648)));
    float fill = max(0., dot(n, vec3(.875, .163, .454)));
    float rim = max(0., dot(n, vec3(.255, .638, -.728)));
    float specular = pow(max(0., dot(n, vec3(-.259, .307, .915))), polish.y);
    vec3 diffuse = vec3(.54 + .127 * n.y)
      + vec3(1.,.959,.887) * (.77 * main)
      + vec3(.82,.914,1.) * (.34 * fill)
      + vec3(1.,.978,.923) * (.40 * rim);
    lit = pigment * diffuse
      + mix(vec3(1.,.961,.896), pigment, .63) * polish.x * (specular + .15 * rim)
      + glow;
    #if defined(INK_MAP) || defined(INK_ALPHA)
      stamp = uv;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * point;
  }
`,ne=`
  uniform float coverage, cutoff;
  varying vec3 lit;
  #include <color_pars_fragment>
  #if defined(INK_MAP) || defined(INK_ALPHA)
    varying vec2 stamp;
  #endif
  #ifdef INK_MAP
    uniform sampler2D inkMap;
    uniform mat3 inkTransform;
  #endif
  #ifdef INK_ALPHA
    uniform sampler2D alphaInk;
    uniform mat3 alphaTransform;
  #endif
  void main() {
    vec4 diffuseColor = vec4(lit, coverage);
    #ifdef INK_MAP
      diffuseColor *= texture2D(inkMap, (inkTransform * vec3(stamp, 1.)).xy);
    #endif
    #ifdef INK_ALPHA
      diffuseColor.a *= texture2D(alphaInk, (alphaTransform * vec3(stamp, 1.)).xy).g;
    #endif
    #include <color_fragment>
    if (diffuseColor.a < cutoff) discard;
    gl_FragColor = diffuseColor;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`;function oe(e){const n=!!e.map,s=!!e.alphaMap,l=new N,t=new N,o=new Z,i=new Y({vertexShader:te,fragmentShader:ne,defines:{...n&&{INK_MAP:1},...s&&{INK_ALPHA:1}},uniforms:{pigment:{value:l},glow:{value:t},polish:{value:o},coverage:{value:e.opacity},cutoff:{value:e.alphaTest},...n&&{inkMap:{value:e.map},inkTransform:{value:e.map.matrix}},...s&&{alphaInk:{value:e.alphaMap},alphaTransform:{value:e.alphaMap.matrix}}},side:e.side,depthTest:e.depthTest,depthWrite:e.depthWrite,depthFunc:e.depthFunc,colorWrite:e.colorWrite,transparent:e.transparent,toneMapped:e.toneMapped,forceSinglePass:e.forceSinglePass,blending:e.blending,blendSrc:e.blendSrc,blendDst:e.blendDst,blendEquation:e.blendEquation,blendSrcAlpha:e.blendSrcAlpha,blendDstAlpha:e.blendDstAlpha,blendEquationAlpha:e.blendEquationAlpha,premultipliedAlpha:e.premultipliedAlpha,vertexColors:e.vertexColors,polygonOffset:e.polygonOffset,polygonOffsetFactor:e.polygonOffsetFactor,polygonOffsetUnits:e.polygonOffsetUnits}),a=()=>{l.copy(e.color),t.copy(e.emissive).multiplyScalar(e.emissiveIntensity),o.set(.07+e.metalness*.42,6+38*(1-e.roughness)**2),i.uniforms.coverage.value=e.opacity,i.uniforms.cutoff.value=e.alphaTest,i.visible=e.visible,e.map?.matrixAutoUpdate&&e.map.updateMatrix(),e.alphaMap?.matrixAutoUpdate&&e.alphaMap.updateMatrix()};return a(),{material:i,sync:a}}function pe(e){const n=[],s=new Map,l=t=>{if(!(t instanceof P)||t instanceof O||t.map instanceof q||(t.map?.channel??0)!==0||(t.alphaMap?.channel??0)!==0||t.stencilWrite||t.clippingPlanes?.length)return t;let o=s.get(t);return o||(o=oe(t),s.set(t,o)),o.material};return e.traverse(t=>{if(!(t instanceof z))return;const o=t.material,i=Array.isArray(o)?o.map(l):l(o);(Array.isArray(o)?o.every((a,c)=>a===i[c]):o===i)||(n.push({mesh:t,original:o}),t.material=i)}),{sync(){for(const t of s.values())t.sync()},close(){for(const{mesh:t,original:o}of n)t.material=o;for(const t of s.values())t.material.dispose();n.length=0,s.clear()}}}const K=new WeakSet;function fe(e,n,s,l=n){const t=e.getContext(),o=t.getExtension("KHR_parallel_shader_compile"),i=new Set,a=[],c=[];let d=!1,f=0;function g(){if(o){c.push(l);return}const p=new Set;l.traverse(m=>{const r=m;if(!(m instanceof z||m instanceof W||m instanceof j||m instanceof R)||!r.geometry||!r.material)return;const{color:u,uv:A,uv1:M,uv2:S,uv3:y,normal:h,tangent:v}=r.geometry.attributes,b=Array.isArray(r.material)?r.material:[r.material],w=[r.type,b.map(_=>_.id).join("/"),!!r.isInstancedMesh,!!r.isSkinnedMesh,!!r.instanceColor,!!r.morphTexture,!!r.receiveShadow,u?.itemSize,!!A,!!M,!!S,!!y,!!h,!!v,r.geometry.morphAttributes.position?.length,r.geometry.morphAttributes.normal?.length,r.geometry.morphAttributes.color?.length].join(":");p.has(w)||(p.add(w),c.push(m))})}function x(p){for(const m of e.compile(p,s,n))e.properties.get(m).programs?.forEach(u=>{u.program&&!i.has(u)&&!K.has(u)&&(i.add(u),a.push(u))});o&&a.length&&t.flush()}return()=>{if(t.isContextLost())throw new Error("Графика недоступна");d||(d=!0,g());const p=a[0];if(p){if(o&&!t.getProgramParameter(p.program,o.COMPLETION_STATUS_KHR))return!1;p.getUniforms(),K.add(p),a.shift()}else{const m=performance.now();let r=0;for(;f<c.length&&!a.length&&r++<6&&performance.now()-m<7;)x(c[f++])}return f>=c.length&&a.length===0}}export{ie as a,le as b,se as e,pe as l,re as p,ce as s,fe as w};
