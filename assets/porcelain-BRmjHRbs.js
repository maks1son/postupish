import{Z as c,r as l,a as m,d as s,e as v}from"./three.module-BK8rETvN.js";const i=new c(new v(-.57,.68,.58).normalize());function d(e){i.value.set(-.57+.095*Math.sin(e*.62),.68,.58).normalize()}const p=`
  uniform vec3 pigment;
  uniform vec3 key;
  uniform vec2 polish;
  varying vec3 colour;
  void main() {
    vec4 p = vec4(position, 1.);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    n = normalize(normalMatrix * n);
    float main = max(0., dot(n, key));
    float bounce = max(0., dot(n, vec3(.79, .29, .536)));
    float rim = max(0., dot(n, vec3(.18, .64, -.747)));
    float glint = max(0., dot(n, normalize(key + vec3(0., 0., 1.))));
    float edge = pow(max(0., 1. - abs(n.z)), 3.);
    vec3 light = vec3(.439 + .131 * n.y)
      + vec3(1.,.98,.93) * (.523 * main)
      + vec3(.83,.91,1.) * (.221 * bounce)
      + vec3(1., .974, .936) * (.278 * rim);
    float shine = pow(glint, polish.y) + edge * .12;
    vec3 lit = pigment * light + vec3(1.,.959,.86) * (shine * polish.x);
    // Keep an enamel edge luminous while preserving the ink's dark face.
    colour = min(vec3(1.), lit);
    gl_Position = projectionMatrix * modelViewMatrix * p;
  }
`,f=`
  varying vec3 colour;
  uniform float coverage;
  void main() {
    gl_FragColor = vec4(colour, coverage);
    #include <colorspace_fragment>
  }
`;function u(e,a=.02,t=12,n=1){const o=new l(e),r=new m({uniforms:{pigment:{value:o},key:i,polish:{value:new s(a,t)},coverage:{value:n}},vertexShader:p,fragmentShader:f,transparent:n<1,depthWrite:n===1,toneMapped:!1});return Object.assign(r,{color:o})}export{u as p,d as w};
