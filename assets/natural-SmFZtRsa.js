import{q as O,m as S,P as _,G as B,x as L,M as D,T as se,I as ie,f as ne,t as le,a as ce,a2 as re,a3 as ve,n as pe,ah as de,ai as fe,j as R,B as me,J as xe,F as J,b as ee}from"./three.module-BK8rETvN.js";const I=Math.PI*2,{sin:p,cos:j}=Math,M=(o,a,i)=>ee.smoothstep(o,a,i),C=ee.lerp;function T(o){return()=>(o=Math.imul(o,1664525)+1013904223>>>0,o/4294967296)}function U(){const o=new B,a={seconds:{value:0},cue:{value:0}};function i(e){const s=(l,g)=>{a.seconds.value=l,a.cue.value=g,e?.(l,g)};return s(0,0),{group:o,update:s}}return{group:o,ticks:a,run:i}}const Y=`
  uniform float seconds, cue;
  const float TAU = 6.28318530718;
  const float PI = 3.14159265359;
  float sat(float n) { return clamp(n, 0., 1.); }
  float ring(float n) { return abs(fract(n+.5)-.5); }
  float sq(float n) { return n*n; }
  mat2 rotate2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  float rand2(vec2 v) {
    vec3 n=fract(v.xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  float noise2(vec2 v) {
    vec2 grid=floor(v), d=fract(v);
    d=d*d*(3.-2.*d);
    return mix(mix(rand2(grid), rand2(grid+vec2(1.,0.)), d.x),
        mix(rand2(grid+vec2(0.,1.)), rand2(grid+1.), d.x), d.y);
  }
`;function u(o,a,i,e="solid"){return new ce({uniforms:o,vertexShader:Y+a,fragmentShader:Y+i,side:pe,forceSinglePass:!0,toneMapped:!1,transparent:e!=="solid",depthWrite:e==="solid",blending:e==="light"?re:ve})}function h(o,a,i,e=0){const s=new D(a,i);return s.frustumCulled=!1,s.renderOrder=e,o.add(s),s}function P(o,a){const i=new de;i.setIndex(o.index),Object.entries(o.attributes).forEach(([e,s])=>i.setAttribute(e,s));for(let e=0;e<a[0].length;e+=4){const s=a.flatMap(l=>l.slice(e,e+4));i.setAttribute(e===0?"pose":"detail",new fe(new Float32Array(s),4))}return i.instanceCount=a.length,i}function oe(o,a,i,e,s,l,g=2){const m=T(e),y=new R,c=Float32Array.from({length:i*3},()=>m());y.setAttribute("position",new me(c,3));const n=u(a,`
    varying float power, tint;
    void main() {
      float id = position.x, phase = position.y, size = position.z;
      vec3 pos;
      power = .45+.25*sin(47.*phase+seconds*1.1);
      tint = phase;
      ${l}
      vec4 view = modelViewMatrix * vec4(pos,1.);
      gl_Position = projectionMatrix * view;
      gl_PointSize = clamp((7.+58.*pow(size,5.))/max(.01,-view.z),1.,22.);
    }
  `,`
    varying float power,tint;
    void main() {
      vec2 p = gl_PointCoord-.5;
      float r = dot(p,p);
      float halo = .26*exp(-16.*r)+exp(-115.*r);
      gl_FragColor = vec4(${s}, sat(power*halo));
    }
  `,"light"),r=new xe(y,n);r.frustumCulled=!1,r.renderOrder=g,o.add(r)}function N(o,a,i,e,s,l){return h(o,new _(i,e),u(a,`
    varying vec2 radial;
    void main() {
      radial=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,`
    varying vec2 radial;
    void main() {
      float radius=dot(radial,radial);
      float falloff=sq(max(0.,1.-radius))*exp(-radius*3.);
      gl_FragColor=vec4(${s},sat(falloff*(${l})));
    }
  `,"light"),-6)}function ue(){const o=[],a=[];function i(s,l,g){const m=s*I/6,y=l===2?0:l===1?1:.82,c=l===2?1:l===1?.78+.042*p(m+1):0;o.push(y*j(m),c,y*p(m)),a.push(g,l===2?1:l===1?.76:0)}for(let s=0;s<6;s++)i(s,0,0),i(s,1,0),i(s+1,0,1),i(s+1,0,1),i(s,1,0),i(s+1,1,1),i(s,1,0),i(s,2,.5),i(s+1,1,1);const e=new R;return e.setAttribute("position",new J(o,3)),e.setAttribute("uv",new J(a,2)),e.computeVertexNormals(),e}function he(){const{group:o,ticks:a,run:i}=U(),e=T(543),s=[],l=[];function g(t,v,w){l.push([...s[t].slice(0,3),w,...s[v].slice(0,3),0])}for(let t=0;t<6;t++){const v=I*t/6;s.push([j(v),p(v),.017*j(v*3),.29,0,0,0,0]),s.push([1.66*j(v),1.66*p(v),.08*p(v*2),.163,1,0,0,0]),g(2*t,2*t+1,.049)}for(let t=0;t<6;t++){const v=2*t,w=2*((t+1)%6);if(g(v,w,.067),t%2===0){const z=[v,w].flatMap(b=>s[b].slice(0,3).map(A=>A*.79));l.push([...z.slice(0,3),.032,...z.slice(3),0])}}const m=P(new S(1,28,16),s),y=P(new O(1,1,1,12,1,!0),l),c=`
    varying vec3 vNormal, vEye;
    varying float vTint;
    void main() {
      vec3 n = normalize(vNormal), eye = normalize(vEye);
      vec3 ray = reflect(-eye,n);
      float rim = pow(1.-sat(dot(n,eye)),2.);
      float stripe=sin(7.*ray.x+3.*ray.z+.37*seconds);
      float strip = smoothstep(.91,1.,stripe)*smoothstep(-.8,.72,ray.y);
      float cut=sat(.75*ray.y-.22*ray.x+.14);
      vec3 base=mix(vec3(.015,.33,.41),vec3(.91,.27,.055),vTint);
      vec3 edge=mix(vec3(.44,1.,.94),vec3(1.,.83,.26),vTint);
      if(vTint<0.) { base=vec3(.071,.23,.27); edge=vec3(.77,.94,1.); }
      vec3 col=mix(base*.33,edge,.69*cut+.08);
      col+=base*max(0.,-ray.y)*.86;
      col+=.78*edge*rim+.32*strip;
      col+=vec3(.82,.99,1.)*pow(sat(dot(normalize(vec3(-.44,.68,.74)),ray)),22.);
      col+=vec3(1.,.69,.2)*pow(sat(dot(normalize(vec3(.32,-.7,.1)),ray)),22.);
      float haze = smoothstep(.08,3.8,vEye.z-cameraPosition.z);
      col = mix(col,vec3(.01,.14,.21),.89*haze);
      col += edge*.55*exp(-120.*sq(.55+n.y*.35-cue*1.24))*smoothstep(.15,.43,cue);
      gl_FragColor=vec4(col,1.);
    }
  `,n=u(a,`
    attribute vec4 pose, detail;
    varying vec3 vNormal,vEye;
    varying float vTint;
    void main() {
      vec3 pos=pose.xyz+position*pose.w;
      vec4 view=modelViewMatrix*vec4(pos,1.);
      vEye=-view.xyz; vNormal=normalMatrix*normal; vTint=detail.x;
      gl_Position=projectionMatrix*view;
    }
  `,c),r=u(a,`
    attribute vec4 pose,detail;
    varying vec3 vNormal,vEye;
    varying float vTint;
    void main() {
      vec3 axis=normalize(detail.xyz-pose.xyz);
      vec3 side=normalize(cross(axis,vec3(0.,0.,1.)));
      vec3 outer=cross(axis,side);
      vec3 pos=mix(pose.xyz,detail.xyz,position.y+.5)
               +pose.w*(side*position.x+outer*position.z);
      vec4 view=modelViewMatrix*vec4(pos,1.);
      vEye=-view.xyz; vNormal=normalMatrix*(side*normal.x+outer*normal.z); vTint=-1.;
      gl_Position=projectionMatrix*view;
    }
  `,c),d=[[.09,.12,.48,.98],[-1.668,1.233,-1.413,.843],[1.54,-1.457,-1.62,.891],[1.9,1.7,-2.65,.71],[-1.52,-1.672,-2.74,.82],[0,.4,-4.2,1.37],[2.923,.261,-.198,.761],[-2.982,-.566,-.265,.716]],x=d.map(()=>{const t=new B;return h(t,m,n),h(t,y,r),o.add(t),t}),f=[[0,-2.203,0,0,1.17,4.805,0,0]];N(o,a,8,7,"vec3(.05,.71,.83)",".2+.476*sin(PI*cue)").position.set(.13,.46,-2.5);const F=N(o,a,5,1.95,"vec3(.11,.9,.98)",".6*smoothstep(.2,.48,cue)");F.position.set(0,-1.72,.6),F.renderOrder=3;for(let t=0;t<21;t++){const v=t%2?1:-1,w=e(),z=e()*2.8-1.8;f.push([v*(.18+.77*w),-2.312-e()*.241,z,e()*.91+.09,.19+e()*.43,1.99+2.24*e()-.22*z,-v*(.2+.76*w),.14*z+(e()-.5)*.32])}for(let t=0;t<13;t++)f.push([(e()-.5)*2.17,-2.54,.876+e()*.581,.13+e()*.44,.16+e()*.34,1.12+e()*.84,(e()-.5)*1.9,e()*.37-.21]);return h(o,P(ue(),f),u(a,`
    attribute vec4 pose,detail;
    varying vec2 st;
    varying vec3 vEye, vNormal;
    varying float born, code;
    void main() {
      float delay=pose.w*.34;
      float grow=smoothstep(.183+delay*.733,.73+delay*.744,cue);
      vec3 p=position*vec3(detail.x*sqrt(grow),detail.y*grow,detail.x*sqrt(grow));
      vec3 n=normal;
      n.y*=detail.x/detail.y;
      p.xz=rotate2(.21+pose.w*9.)*p.xz; n.xz=rotate2(.21+pose.w*9.)*n.xz;
      p.xy=rotate2(detail.z)*p.xy; n.xy=rotate2(detail.z)*n.xy;
      p.yz=rotate2(detail.w)*p.yz; n.yz=rotate2(detail.w)*n.yz;
      vec4 view=modelViewMatrix*vec4(p+pose.xyz,1.);
      st=uv; vEye=-view.xyz; vNormal=normalMatrix*n; born=grow; code=pose.w;
      gl_Position=projectionMatrix*view;
    }
  `,`
    varying vec2 st;
    varying vec3 vEye, vNormal;
    varying float born, code;
    void main() {
      vec3 n=normalize(vNormal), v=normalize(vEye);
      vec3 r=reflect(-v,n);
      float cap=step(.76,st.y);
      float side=.5-abs(st.x-.5)-.5*max(0.,st.y-.76)/.24;
      float d=min(side,abs(.76-st.y));
      float edge=1.-smoothstep(.0,.001+.83*fwidth(d),d);
      float foil=sin(r.x*13.+r.y*8.+st.x*1.1+st.y*2.+seconds*.32);
      float sparkle=smoothstep(.54,.99,foil);
      float flash=exp(-190.*sq(st.y+st.x*.11-born*1.42+.2));
      float fibre=noise2(vec2(st.x*134.,st.y*1.8+code*15.));
      float striation=pow(noise2(vec2(st.x*2.,st.y*170.)),6.);
      float tilt=sat(.54+.5*r.y);
      vec3 dark=vec3(.025,.055,.19);
      vec3 jewel=mix(vec3(.015,.51,.53),vec3(.55,.32,1.),smoothstep(.48,.99,r.x));
      vec3 bright=mix(vec3(.6,1.,.95),vec3(1.,.71,.32),step(.74,code));
      vec3 col=mix(dark,jewel,.24+.53*tilt+.12*fibre);
      col=mix(col,bright,(.39*tilt+.22*cap)*sparkle);
      col+=bright*(.08*fibre+.18*striation+.7*edge+.6*flash);
      col+=.22*exp(-50.*d);
      float gloss=pow(sat(.47+.53*sin(r.x*7.+st.x*5.-3.*st.y+.4*seconds)),14.);
      col+=bright*(.43+.4*tilt)*gloss;
      col+=cap*mix(jewel,bright,sparkle)*.43;
      col*=1.-.75*smoothstep(.0,2.4,vEye.z-cameraPosition.z);
      float opacity=mix(.247,.773,step(.05,code))+.24*cap+.12*sparkle+.5*edge+.16*flash;
      if(!gl_FrontFacing){opacity*=.53;col*=.72;}
      gl_FragColor=vec4(col,sat(opacity)*smoothstep(.01,.17,born));
    }
  `,"glass"),1),oe(o,a,780,258,"mix(vec3(.2,.87,1.),vec3(1.,.77,.27),step(.81,tint))",`
    float a=phase*TAU+cue*4.+.08*seconds;
    float wave=sin(PI*smoothstep(.07,.7,cue));
    float radius=(.32+4.4*id)*(1.-wave*.65);
    pos=vec3(radius*cos(a), (fract(size*4.+.025*seconds+cue*.43)-.5)*7., radius*sin(a)-1.);
    power=(power+.244*wave)*(1.-smoothstep(2.149,3.126,abs(pos.y)))*(1.-smoothstep(2.459,4.089,length(pos.xz)));
  `),i((t,v)=>{const w=M(v,.02,.62),z=M(v,.23,.95),b=M(v,.226,.477)*(1-M(v,.521,.783));x.forEach((A,q)=>{const[V,E,te,ae]=d[q],W=q===0?0:q%2===1?Math.ceil(q/2):-q/2,X=Math.sin(w*Math.PI);A.position.set(C(V,0,w)+.36*X*p(q*3),C(E+.11*p(q+t*.64),-.19+W*(.43+.054*b),w),C(te,0,w)+.44*X*j(q*3)),A.scale.setScalar(C(ae,.54+.309*b,w)),A.rotation.set(C(.32+p(q*3.14+t*.33)*.2+.18*q,1.57-.238*b,w),C(.34+.48*p(q*1.6)+.15*j(t*.3),0,w),C(.18+q*.86+.1*p(t*.47),.18+.28*W+.117*b*p(t*.814),w))}),o.rotation.set(.07*p(.27*t)+.08*z,.04*p(t*.23)-.34*z,-.09-z*.19),o.position.x=-.197*z,o.position.y=.242*z+.109*p(Math.PI*z),o.scale.setScalar(1+.1*z)})}function Fe(o){switch(o){case"chemistry":return he();case"biology":return we();case"medicine":return ze();case"geography":return be();case"ecology":return Pe();default:throw new Error("Неизвестная сцена: "+o)}}const Z=`
  float dawn(){return smoothstep(.53,.97,cue);}
  uniform float age, distanceFade;
  float impact(){ return sin(PI*smoothstep(.07,.61,cue)); }
  float beat() {
    return .57*sq(.5+.5*cos(seconds*1.7+age+cue*6.2))+.54*impact();
  }
  vec3 bell(float a,float v) {
    float contraction=beat();
    float arc=1.89+.17*contraction;
    float flute=sin(a*20.+.2*sin(v*6.));
    float radius=sin(v*arc)*(1.-.2*contraction*v)*(1.+.026*flute*v*v);
    float y=(cos(v*arc)-cos(arc))*(.71+.125*contraction);
    y+=sq(v*v)*(.044*flute+.044*cos(a*3.+age+seconds));
    return vec3(radius*cos(a),y,radius*sin(a));
  }
`,ge=Z+`
  varying vec2 st;
  varying vec3 vEye;
  void main(){
    vec3 p=bell(uv.x*TAU,uv.y);
    st=uv;
    vec4 view=modelViewMatrix*vec4(p,1.);
    vEye=-view.xyz; gl_Position=projectionMatrix*view;
  }
`,ye=Z+`
  varying vec2 st;
  varying vec3 vEye;
  void main() {
    vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye)));
    vec3 view=normalize(vEye);
    float fresnel=pow(1.-abs(dot(n,view)),1.6);
    float a=st.x*TAU,v=st.y;
    float lobe=cos(4.*a+v*.78);
    float polar=st.x*20.+.022*sin(v*11.+2.*a);
    float channel=ring(polar);
    float comb=ring(5.*polar+sin(v*17.+3.*a)*.074);
    float split=abs(channel-.37*smoothstep(.37,.84,v));
    float branch=exp(-710.*sq(split));
    float vein=exp(-490.*sq(channel));
    float hair=exp(-120.*sq(comb))*.24;
    float glow=exp(-63.*sq(v-fract(.19*seconds+.95*cue+age)*1.5+.25));
    float rim=exp(-3000.*sq(v-.975))+.45*exp(-1400.*sq(v-.922));
    float skirt=smoothstep(.76,1.,v);
    // Four paired crescents and the tiny bright inclusions in the tissue.
    vec2 l=vec2(1.63*(fract(st.x*4.+.08*v)-.5),(v-.36)*2.34);
    float core=length(l*(1.+.16*lobe));
    float crescent=exp(-310.*sq(core-.32))*(1.-smoothstep(.42,.64,v));
    vec2 tile=vec2(st.x*186.+.21*sin(22.*v),v*58.);
    float seed=rand2(floor(tile));
    float fleck=smoothstep(.71,.95,seed)*exp(-23.*dot(fract(tile)-.5,fract(tile)-.5));
    float rays=(vein+.61*branch+hair)*smoothstep(.02,.54,v);
    vec3 pearl=vec3(.79,1.,.959);
    vec3 warm=mix(vec3(.996,.369,.113),vec3(.896,.179,.217),.5+.5*sin(age));
    vec3 shade=mix(vec3(.025,.146,.264),vec3(.011,.494,.533),.46+.42*lobe+.12*sin(14.*a));
    shade=mix(shade,warm,smoothstep(.8,.99,v)*.43);
    shade=mix(shade,mix(vec3(.433,.033,.154),vec3(.988,.34,.061),.5+.47*lobe),.92*dawn());
    warm=mix(warm,vec3(1.,.69,.048),dawn());
    pearl=mix(pearl,vec3(1.,.73,.44),dawn());
    // A blown-glass bell: dark teal on the thin outer lip, amber points
    // caught just inside the rim. Avoid white-on-white additive lighting.
    float outline=smoothstep(.11,.87,fresnel);
    float sheen=pow(max(0.,dot(n,normalize(vec3(-.6,.8,.67)))),36.);
    shade+=warm*(.62*crescent+.21*exp(-5.*sq(core)));
    shade+=pearl*(.49*rays+.24*glow+.72*fleck+.79*sheen);
    shade+=.047*vec3(.52,.67,1.)*noise2(st*vec2(51.,160.));
    shade=mix(shade,vec3(.016,.107,.223),.63*outline);
    shade=mix(shade,mix(vec3(1.,.651,.27),vec3(.995,.832,.242),dawn()),.86*rim);
    float alpha=.69+.08*dawn()+.135*skirt+.164*rays+.19*glow+.42*rim+.39*fresnel+.33*fleck+.35*crescent;
    alpha+=sheen*.41;
    gl_FragColor=vec4(shade,sat(alpha)*distanceFade);
  }
`,H=Z+`
  attribute vec4 pose;
  varying vec2 st;
  varying float filament, phase, facing;
  void main() {
    float a=pose.x;
    float v=uv.y, u=uv.x*2.-1.;
    float lace=pose.w;
    float t=.94*seconds+age+5.1*cue;
    float curl=sin(5.*v-t+1.6*a);
    vec3 rim=bell(a,1.);
    vec3 p=rim*mix(1.,.28,lace);
    p.y-=v*pose.y*(.846+.079*beat());
    p.xz*=1.-(.37-.15*lace)*sin(2.6*v);
    p.xz=rotate2(v*(.53+lace*1.7)+.39*curl*v)*p.xz;
    p.x+=v*(.18*sin(a+8.*v-t)+.37*sin(5.*v-t*.67)+.46*v);
    p.z+=v*(.22*cos(6.*v-t+a)+.2*cos(a+5.*v+t));
    // Wide frilled oral arms, surrounded by long translucent hairs.
    float fold=7.*v+.45*curl+lace*a;
    float width=pose.z*(1.-.93*pow(v,2.4));
    float ruffle=sin(v*38.+a+u*3.1+t);
    vec3 wing=vec3(cos(fold*lace),lace*.35*ruffle,sin(fold*lace));
    p+=wing*(u*width*(1.+lace*.21*ruffle));
    p.x+=lace*.042*sin(v*36.+a+u*2.7+t);
    p.z+=lace*.05*cos(v*21.+a+u*4.-t);
    p.x+=.12*lace*sin(10.*v+3.*a+t);
    st=uv; phase=a; filament=1.-lace; facing=.68+.22*sin(a)+.11*ruffle;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`,K=Z+`
  varying vec2 st;
  varying float filament,phase,facing;
  void main() {
    float edge=pow(abs(st.x*2.-1.),3.);
    float v=st.y;
    float pearl=pow(.5+.5*cos(v*87.-seconds*2.7+phase*9.-cue*15.),9.);
    float glow=exp(-176.*sq(v-fract(seconds*.16+phase+cue)*1.36+.2));
    float ruffle=sq(sin(29.*v+phase+st.x*3.+seconds));
    float trace=pow(.5+.5*sin(57.*st.x+v*15.),8.);
    vec3 cool=vec3(.017,.218,.314);
    vec3 hot=vec3(.881,.034+.183*facing,.072);
    vec3 color=mix(cool,hot,sat(.72+.36*sin(phase*6.)-.48*filament));
    color+=.11*ruffle+.23*edge+.27*glow+.091*trace;
    color=mix(color,vec3(1.,.29,.21)+.38*edge,.65*dawn());
    float alpha=mix(.474+.215*edge+.18*ruffle+.156*trace,.668+.217*pearl,filament);
    alpha*=1.-smoothstep(.59,1.,v);
    gl_FragColor=vec4(color,sat(alpha+.21*glow)*distanceFade*facing);
  }
`;function we(){const{group:o,ticks:a,run:i}=U(),e=T(9467),s=[[0,.42,.3,1.4,-.21,1],[-2.76,1.56,-2.1,.786,.232,.88],[2.326,-.174,-.8,.79,-.33,.89],[-2.341,-.298,-4.1,.544,.38,.547],[1.73,2.263,-3.4,.47,-.28,.576],[-4.3,.15,-3.1,1.07,.12,.72],[3.941,1.26,-3.2,.853,-.42,.766],[.48,-.92,-5.8,.699,-.07,.482]],l=s.map((c,n)=>{const r=new B;o.add(r);const d={...a,age:{value:n*1.67},distanceFade:{value:c[5]}},x=[],f=n===0?44:15;for(let t=0;t<f;t++)x.push([I*t/f,1.271+e()*1.615,(n?.013:.009)+e()*.009,0]);const k=Array.from({length:5},(t,v)=>[v*I/5,1.35+e()*.92,.16+e()*.14,1]),F=-4-n*3;return h(r,P(new _(1,1,1,n?23:55),x),u(d,H,K,"glass"),F),h(r,P(new _(1,1,n?5:15,n?39:113),k),u(d,H,K,"glass"),F+1),h(r,new _(1,1,n?70:168,n?19:38),u(d,ge,ye,"glass"),F+2),r}),g=N(o,a,6,5,"vec3(.04,.63,.94)","(.175+.074*sq(sin(seconds+.43*cue)))*(1.-smoothstep(.57,.91,cue))");g.renderOrder=-7;const m=N(o,a,2.34,1.67,"vec3(1.,.27,.45)",".21+.13*sin(seconds+cue)");m.renderOrder=-5;const y=Array.from({length:19},(c,n)=>[e(),e(),e(),n%2?1:-1]);return h(o,P(new _(1,1),y),u(a,`
    attribute vec4 pose;
    varying vec2 uvp;
    varying float dissolve;
    void main() {
      float t=fract(seconds*(.053+.033*pose.x)+.61*cue+pose.y);
      dissolve=smoothstep(.0,.21,t)*(1.-smoothstep(.74,1.,t));
      float x=(1.34+2.581*pose.z)*pose.w+.197*sin(32.*pose.x+6.283*t);
      uvp=uv*2.-1.;
      vec3 p=vec3(x,(t-.5)*5.679,-.326-1.583*pose.y);
      p.xy+=uvp*(.046+.079*pose.x*pose.x);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec2 uvp;
    varying float dissolve;
    void main(){
      float r=length(uvp);
      float rim=exp(-58.*sq(r-.752));
      float twinkle=exp(-17.*sq(length(uvp-vec2(-.327,.357))));
      vec3 shade=mix(vec3(.037,.418,.423),vec3(.869,.273,.074),smoothstep(.53,.97,cue));
      gl_FragColor=vec4(mix(shade,vec3(1.,1.,.96),.96*twinkle),
        dissolve*(1.-smoothstep(.78,1.,r))*(.14+.516*rim+.72*twinkle));
    }
  `,"glass"),2),i((c,n)=>{const r=M(n,.13,.72),d=p(Math.PI*r),x=M(n,.53,1);l.forEach((f,k)=>{const[F,t,v,w,z]=s[k],b=k*3.1+c*.63+n*3.1,A=.13*p(b)+.08*p(b*1.72);if(k===0)f.position.set(F+.27*p(c*.27+n*4.1)-.1,t+A+.079*d-.121*(1-r),v+.24*(1-r)),f.scale.setScalar(w+(1-r)*.235+.067*d-.107*x),f.position.x*=1-x,f.position.y*=1-x,f.position.z-=x*.39,f.rotation.set(-.27+.17*j(b)-.18*d+x*1.71,.16*p(c*.41),z+.46*(1-r)+.73*x),g.position.copy(f.position),g.position.y+=.76,g.position.z-=.63,m.position.copy(f.position),m.position.y+=.17,m.position.z-=.08;else{const q=M(n,k*.025,.86+.02*k);f.position.set(F+.25*p(b)-z*(1-q)*1.634,t+A-(1-q)*(k%3?.884:1.21),v+.33*p(b));const V=(k-1)*I/7+.28+.08*p(.34*c)+.54*(1-x),E=2.928+.213*p(b);f.position.x=C(f.position.x,E*j(V),x),f.position.y=C(f.position.y,E*p(V)-.23,x),f.position.z+=1.18*x,f.scale.setScalar(C(w,.54+.25*(k%3),x)),f.rotation.set(-.27+.13*j(b)+x*1.46,.04*k,z+.11*p(b)+V*x*.16)}})})}const $=`
  float travel(){return 13.8*cue+.47*seconds;}
  vec2 route(float z) {
    float q=.34*z-.21*travel();
    return vec2(.41*sin(q), .33*cos(q*1.35))*(.42+.58*smoothstep(0.,12.,-z));
  }
  float surge(float z) {
    return exp(-50.*sq(ring(.087*z-.37*seconds-.81*cue)));
  }
`;function ze(){const{group:o,ticks:a,run:i}=U(),e=T(2481),s=new B;o.add(s);const l=new L({color:1590867,metalness:.48,roughness:.26}),g=new L({color:15773519,metalness:.77,roughness:.24}),m=new L({color:16771261,metalness:.23,roughness:.4}),y=new D(new O(3.094,2.875,.973,128,1,!0),l);y.rotation.x=Math.PI/2,y.position.z=1.811,s.add(y);for(const[t,v,w,z]of[[2.865,.265,2.34,l],[2.625,.069,2.438,g],[3.077,.042,2.501,g],[2.944,.033,1.458,g],[2.868,.051,1.386,l]]){const b=new D(new se(t,v,12,144),z);b.position.z=w,s.add(b)}const c=new ie(new ne,m,72),n=new le;for(let t=0;t<c.count;t++){const v=I*t/c.count;n.position.set(2.862*j(v),2.862*p(v),2.602),n.rotation.z=v,n.scale.set(t%6?.076:.194,t%6?.023:.047,.024),n.updateMatrix(),c.setMatrixAt(t,n.matrix)}s.add(c),h(o,new _(1,1,98,102),u(a,$+`
    varying vec3 wall;
    varying float pulse;
    void main() {
      float a=uv.x*TAU,z=2.37-uv.y*39.4;
      float q=z-travel();
      pulse=surge(z);
      float r=2.69+.17*sin(a*3.+q*.89)+.18*cos(5.*a-.41*q)+.07*sin(8.*a+q*2.)+.19*pulse;
      r*=1.-smoothstep(.934,1.,uv.y);
      vec2 radial=vec2(cos(a),sin(a));
      vec3 p=vec3(mix(radial*2.675,route(z)+radial*r,smoothstep(.013,.149,uv.y)),z);
      wall=vec3(radial,q);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,$+`
    varying vec3 wall;
    varying float pulse;
    void main() {
      float z=wall.z+travel();
      vec2 radial=normalize(wall.xy);
      vec2 v=radial*5.+wall.z*.3;
      float flow=noise2(v*2.7+.3*noise2(v));
      float skin=noise2(v*6.+.42*flow);
      float filament=pow(.5+.5*sin(dot(radial,vec2(79.,-67.))+flow*3.+wall.z*.69),6.);
      float reflection=pow(sat(.48*flow+.58*skin),6.);
      float warm=.5+.5*radial.y;
      float fade=1.-smoothstep(4.,39.,-z);
      vec3 col=mix(vec3(.052,.006,.056),vec3(.34,.026,.072),sat(.14+warm*.54+flow*.47-.22*skin));
      col+=vec3(.81,.17,.13)*(.25*pulse+.51*reflection+.14*filament*skin);
      col+=vec3(.51,.21,.23)*pow(sat(-radial.x),2.)*reflection;
      float scan=smoothstep(.103,.469,cue)*(1.-smoothstep(.54,.824,cue));
      col=mix(vec3(.08,.003,.035),col,fade);
      col=mix(col,vec3(.009,.117,.15)+vec3(.082,.31,.296)*reflection,scan*.977);
      float opacity=.94+.06*fade;
      gl_FragColor=vec4(col,opacity);
    }
  `),-9);const r=[[.19,.084,.562,1.06,.466,-.181,.23,2],[2.4,1.21,-2.91,.86,-.32,.91,1.7,1],[4.1,1.19,-6.82,.83,.91,-.39,-.22,1],[.76,1.46,-12.4,.94,.36,.51,.19,1],[3.4,1.51,-14.73,.85,-.31,.76,.72,1],[2.83,1.82,.8,.52,.9,.18,.4,1],[5.06,1.73,-.2,.58,.77,-.16,.7,1],[.3,1.74,-3.4,.45,.35,-.28,.4,1],[2.13,1.79,-6.94,.61,.8,.3,.11,1],[5.28,1.72,-10.47,.54,-.58,.84,.32,1],[2.46,1.81,-12.68,.47,.22,-.43,.14,1],[5.61,1.71,-14.32,.51,.42,-.14,.21,1]];for(let t=0;t<27;t++)r.push([t*2.39996,1.21+.79*e(),-2.1-t*.75,.23+e()*.31,(e()-.5)*2.9,(e()-.5)*2.6,e()*I,0]);for(let t=0;t<21;t++)r.push([t*2.407,1.215+.943*e(),-t*.831,.413+.29*e(),(e()-.5)*2.57,(e()-.5)*1.9,e()*I,3]);h(o,P(new _(1,1,36,18),r),u(a,$+`
    attribute vec4 pose, detail;
    varying vec3 vNormal, vEye, local;
    varying float echo, routeZ;
    void main() {
      float a=TAU*uv.x,theta=PI*uv.y;
      float r=sin(theta), k=cos(theta);
      vec2 radial=vec2(cos(a),sin(a));
      float primary=1.-step(.25,abs(detail.w-2.));
      float rack=smoothstep(.061,.494,cue);
      float flow=smoothstep(.48,.868,cue);
      float z=pose.z+cue*13.8;
      if(detail.w<.5) z=-1.86-mod(-1.86-z-seconds*.47,25.08);
      if(detail.w>2.5) z=1.866-mod(-pose.z-seconds*.837-7.579*cue,17.451);
      if(primary>.5) z=pose.z-.46*rack-8.477*rack*rack;
      float t=seconds*.39+pose.x*.43;
      float angle=pose.x+.24*sin(t)+1.87*cue;
      float axis=.895*pose.y+.085*cos(t*1.1)+.247*smoothstep(1.52,3.54,z);
      if(detail.w>2.5) {
        angle+=.216*seconds+.35*z;
        axis+=.172*sin(.57*t+.255*z);
      }
      vec2 center=route(z)+axis*vec2(cos(angle),sin(angle));
      float pass=mix(1.-smoothstep(-3.7,-1.86,z),1.-smoothstep(2.431,3.773,z),step(.5,detail.w));
      float size=pose.w*pass*smoothstep(-26.9,-22.,z)*(.083+.917*rack);
      if(detail.w>2.5) size*=flow*(1.-smoothstep(.352,1.861,z))*smoothstep(-15.582,-11.902,z);
      if(primary>.5) size=mix(2.242,.526,rack);
      float thickness=.45*(.265+1.38*r*r);
      float dz=1.242*r*k*k-r*thickness;
      vec3 p=vec3(r*radial,thickness*k);
      local=p;
      vec3 n=normalize(vec3(-dz*radial,k));
      float tilt=detail.x+(.34-.179*primary)*sin(t+.6)+cue*2.3;
      float pitch=detail.y+(.46-.311*primary)*sin(t*.71)-1.57*cue;
      float spin=detail.z+.48*cos(t)+2.82*cue;
      p.yz=rotate2(tilt)*p.yz; n.yz=rotate2(tilt)*n.yz;
      p.xz=rotate2(pitch)*p.xz; n.xz=rotate2(pitch)*n.xz;
      p.xy=rotate2(spin)*p.xy; n.xy=rotate2(spin)*n.xy;
      echo=surge(z); routeZ=z;
      vec4 view=modelViewMatrix*vec4(p*size+vec3(center,z),1.);
      vNormal=normalMatrix*n; vEye=-view.xyz; gl_Position=projectionMatrix*view;
    }
  `,`
    varying vec3 vNormal,vEye,local;
    varying float echo,routeZ;
    void main() {
      vec3 n=normalize(vNormal), eye=normalize(vEye);
      vec3 r=reflect(-eye,n);
      float grain=noise2(local.xy*72.+local.z*15.);
      float pore=noise2(local.xy*178.+local.z*25.);
      float diffuse=sat(.49+.52*dot(n,normalize(vec3(-.2,.83,.5))));
      float soft=pow(sat(dot(normalize(vec3(-.48,.61,.52)),r)),7.);
      float shine=pow(sat(dot(normalize(vec3(.43,.58,.21)),r)),22.);
      float rim=pow(1.-sat(dot(n,eye)),2.1);
      float sink=smoothstep(.05,.81,length(local.xy));
      vec3 body=mix(vec3(.137,.011,.078),vec3(.92,.065,.132),.28*sink+.67*diffuse);
      body*=.46+.48*sink;
      body+=vec3(.63,.18,.11)*(.87*soft+.74*rim+.22*echo);
      body+=vec3(1.,.7,.53)*(.68*shine+.4*pow(soft,5.));
      body+=vec3(1.,.25,.25)*(.056*grain+.044*pore-.05);
      body+=vec3(.17,.41,.49)*pow(sat(-n.y*.86+.27*n.z),8.)*(echo+.18);
      body+=vec3(.5,.63,.95)*pow(sat(dot(normalize(vec3(.48,-.57,-.46)),r)),28.)*.33;
      float current=smoothstep(.484,.856,cue);
      float basin=length(local.xy);
      float inner=exp(-19.*sq(basin-.536))*sat(-.896*local.y+.572*local.x);
      float rimLight=exp(-83.*sq(basin-.814))*sat(.885*local.y-.412*local.x);
      body+=vec3(.72,.195,.112)*inner+vec3(.284,.177,.167)*rimLight;
      body+=vec3(.397,.207,.181)*(.45+.48*current)*rim;
      body=mix(body,vec3(.19,.012,.042),(.821-.316*current)*smoothstep(-.48,16.,-routeZ));
      gl_FragColor=vec4(body,1.);
    }
  `));const d=`
    float sense(){return smoothstep(.094,.47,cue);}
    float scan(){return sense()*(1.-smoothstep(.535,.869,cue));}
    float baseline(){return -1.447+1.421*scan()+.417*sense();}
    float depth(){return 2.712+.179*sense();}
  `,x=h(o,new _(1,1),u(a,d+`
    varying vec2 st;
    void main() {
      st=(uv-.5)*vec2(8.9,3.8);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(st.x,st.y+baseline(),depth(),1.);
    }
  `,d+`
    varying vec2 st;
    float segment(vec2 q,vec2 a,vec2 b) {
      vec2 axis=b-a;
      return length(q-a-axis*sat(dot(q-a,axis)/dot(axis,axis)));
    }
    void main() {
      float x=st.x,y=st.y;
      float head=fract(.37*seconds+.79*cue);
      float q=mod(x+1.37,2.74)-1.37;
      float height=(.387+.296*sense()+.391*scan()+.14*exp(-710.*sq(head-.5)))*(1.-.44*smoothstep(.42,1.72,abs(x)));
      float amplitude=.15*exp(-86.*sq(q+.52))+.26*exp(-38.*sq(q-.49));
      float dy=y-height*amplitude;
      float d=abs(dy)/sqrt(1.+sq(dFdx(dy)/max(.0001,fwidth(x))));
      vec2 p=vec2(q,y);
      vec2 a=vec2(-.246,0.), b=vec2(-.15,-.28*height), c=vec2(.0,1.35*height);
      vec2 e=vec2(.16,-.51*height), f=vec2(.26,.0);
      float distanceToSpike=min(min(segment(p,a,b),segment(p,b,c)),min(segment(p,c,e),segment(p,e,f)));
      d=abs(q)<.25?distanceToSpike:min(d,distanceToSpike);
      float pixel=max(.005,fwidth(x));
      float tube=1.-smoothstep(.019+.022*scan(),.026+.82*pixel+.022*scan(),d);
      float contour=1.-smoothstep(.044+.031*scan(),.055+.83*pixel+.031*scan(),d);
      float shine=exp(-1060.*d*d)+.43*exp(-203.*d*d);
      float spot=exp(-54.*sq(x-(head-.5)*8.9));
      float tail=exp(-5.*fract(head-x/8.9-.5));
      float alpha=(.732+.268*scan()+tail*.189)*(1.-smoothstep(3.451,4.41,abs(x)));
      vec3 highlight=mix(vec3(.018,.863,.771),vec3(.966,1.,.925),tube*.832+spot*.44);
      vec3 ink=mix(vec3(.012,.153,.175),highlight,tube);
      gl_FragColor=vec4(ink,sat(alpha*(contour+.45*shine+spot*.8*shine)));
    }
  `,"glass"),3);x.material.depthTest=!1;const f=h(o,new _(1,1),u(a,d+`
    varying vec2 st;
    void main() {
      st=(uv-.5)*vec2(7.5,4.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(st.x,baseline()+st.y,depth()-.37,1.);
    }
  `,`
    varying vec2 st;
    void main() {
      vec2 s=st/.23;
      float x=ring(s.x), y=ring(s.y);
      float grid=exp(-588.*sq(min(x,y)))+.54*exp(-133.*(x*x+y*y));
      float fade=1.-smoothstep(.38,1.,length(st/vec2(3.75,2.25)));
      float gate=smoothstep(.153,.451,cue)*(1.-smoothstep(.593,.819,cue));
      float sweep=exp(-7.23*sq(st.x-6.64*(fract(.37*seconds+.79*cue)-.5)));
      gl_FragColor=vec4(.19,.85,.82,(.437*grid+.283*sweep)*gate*fade);
    }
  `,"light"),2);f.material.depthTest=!1;const k=N(o,a,9.4,9.4,"vec3(.86,.11,.08)",".32+.17*sq(sin(seconds*2.1+cue*5.))");return k.position.z=-11,oe(o,a,780,75,"mix(vec3(1.,.28,.14),vec3(1.,.77,.57),tint)",`
    float a=phase*TAU+.14*seconds+cue;
    float z=3.-mod(17.*size-.46*seconds-13.8*cue,17.);
    pos=vec3((.46+2.06*id)*vec2(cos(a),sin(a)),z);
    power*=.83*(1.-smoothstep(2.,3.,z));
  `),{...i((t,v)=>{s.rotation.z=.735*M(v,.032,.852)+.014*p(.641*t),o.rotation.y=-.194+.324*M(v,0,.972)+.023*p(.736*t),o.rotation.x=-.062+.081*M(v,.16,.892)+.013*j(.61*t)}),dispose(){c.dispose()}}}const Q=`
  float course(float z) {
    return .42*sin(1.8*z-.64)+.11*sin(z*4.1+.44)+.12*cos(z*2.4)+.05*sin(z*7.3);
  }
  vec2 river(vec2 q) {
    float x=q.x,z=q.y;
    float main=course(z), width=.045+.04*smoothstep(-2.,1.,z);
    float delta=smoothstep(.53,1.94,z);
    float d=abs(x-main)-width-.29*delta*delta;
    float west=main+.82*(z+.43)+.13*sin(3.2*(z+.43));
    float east=main-.91*(z-.37)+.19*sin(2.6*(z-.37));
    d=min(d,max(z+.43,abs(x-west)-width*.52));
    d=min(d,max(z-.37,abs(x-east)-width*.62));
    float shore=2.23+.46*sin(x*1.7)+.22*cos(x*4.67)+.13*sin(x*8.3)-z;
    shore-=.69*exp(-1.56*sq(x-main));
    return vec2(d,shore);
  }
`;function be(){const{group:o,ticks:a,run:i}=U(),e=h(o,new _(24,15),u(a,`
    varying vec2 st;
    void main() {
      st=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,`
    varying vec2 st;
    void main() {
      vec2 p=st-vec2(1.25,2.241+.18*sin(.36*seconds));
      float r=length(p);
      float haze=noise2(st*vec2(.38,2.7)-seconds*.023);
      float limb=1.-smoothstep(1.66,1.7,r);
      float thin=exp(-19.*abs(r-2.09))+.53*exp(-23.*abs(r-2.27));
      float tick=step(.73,cos(96.*atan(p.y,p.x)))*step(2.08,r)*step(r,2.18);
      vec3 dusk=mix(vec3(.21,.56,.67),vec3(.95,.39,.2),.49+.43*haze);
      dusk=mix(dusk,vec3(1.,.51,.19),exp(-.14*r*r));
      vec3 sun=mix(vec3(1.,.46,.17),vec3(1.,.97,.65),sat(.51+p.y*.4+.1*haze));
      vec3 color=mix(dusk,sun,limb)+vec3(1.,.78,.44)*(.36*thin+.48*tick);
      float alpha=.61*exp(-.117*r*r)+limb+.48*tick+.54*thin;
      float ridge=.94*noise2(vec2(st.x*.68,2.4))+.33*noise2(vec2(st.x*2.7,.1))+.13*noise2(vec2(st.x*9.1,3.8));
      float range=1.-smoothstep(.0,.04,st.y-ridge+.45);
      color=mix(color,mix(vec3(.29,.29,.45),vec3(.94,.59,.36),exp(-.11*p.x*p.x)),range*.88);
      alpha=(alpha+.71*range)*(1.-smoothstep(2.06,2.727,r));
      gl_FragColor=vec4(color,sat(alpha)*(1.-smoothstep(.2,.6,cue)));
    }
  `,"glass"),-5);e.position.z=-5.71;const s=h(o,new _(1,1,254,192),u(a,Q+`
    varying vec3 local,view;
    varying float altitude, wallAmount;
    float mountain(vec2 q,vec2 origin,vec2 spread) {
      vec2 d=(q-origin)/spread;
      return exp(-1.39*length(d));
    }
    void main() {
      // A geological section, including the cut edge and the last stratum.
      // Duplicate the outer row in XZ and put it below sea level. The same
      // shoreline thus meets both the map and its exposed mineral edge.
      vec2 sheet=(uv-.5)*2.;
      float wall=max(step(.999,abs(sheet.x)),step(.999,abs(sheet.y)));
      wallAmount=wall;
      vec2 grid=clamp(sheet*vec2(127./126.,96./95.),-1.,1.);
      vec2 q=grid*sqrt(1.-.218*grid.yx*grid.yx)*vec2(4.209,3.349);
      q+=pow(abs(grid),vec2(6.))*vec2(.12*sin(q.y*4.3),.062*sin(q.x*4.041));
      float z=q.y;
      vec2 d=river(q);
      vec2 u=q+vec2(.45*noise2(q*1.29),.39*noise2(q*1.3+6.))-.16;
      float heights=2.77*mountain(u,vec2(1.02,-1.47),vec2(.94,1.35));
      heights+=2.32*mountain(u,vec2(-1.71,-.81),vec2(1.18,1.47));
      heights+=1.72*mountain(u,vec2(2.82,-.26),vec2(1.69,1.18));
      heights+=1.58*mountain(u,vec2(-2.87,.76),vec2(1.72,1.23));
      heights+=1.23*mountain(u,vec2(1.16,.63),vec2(1.1,.65));
      heights+=1.5*mountain(u,vec2(-.81,-3.96),vec2(1.2,1.1));
      float ridge=1.-abs(noise2(u*2.)*2.-1.);
      float scree=noise2(q*4.6)+.52*noise2(q*9.3)+.23*noise2(q*19.);
      float base=.14+.26*noise2(u*1.53)+.05*scree;
      float h=base+heights*(.58+.21*ridge+.12*scree);
      h*=smoothstep(.0,.92,d.y)*smoothstep(.0,.89,d.x);
      h+=max(.0,.13-z*.089)*smoothstep(.0,.65,d.y);
      h+=smoothstep(3.6,7.93,-z)*(.42*ridge+.47*scree+.81*noise2(q*.91));
      altitude=h;
      float front=-4.1+cue*7.36;
      float lift=exp(-1.66*sq(z-front));
      h*=.859+.117*lift-.437*smoothstep(.24,.86,cue);
      h=mix(h,-.695,wall);
      local=vec3(q.x,h,z);
      vec4 v=modelViewMatrix*vec4(local,1.);
      view=v.xyz;
      gl_Position=projectionMatrix*v;
    }
  `,Q+`
    varying vec3 local,view;
    varying float altitude, wallAmount;
    float level(float v,float width){
      float change=max(.0004,fwidth(v));
      return (1.-smoothstep(.0,width,ring(v)/change))*(1.-smoothstep(.29,.83,change));
    }
    vec2 brass(vec2 q) {
      float r=length(q);
      float a=atan(q.y,q.x);
      float tick=step(.69,cos(a*72.))*step(.42,r)*(1.-step(.46,r));
      float ringLine=exp(-113.*abs(r-.47))+.6*exp(-136.*abs(r-.37));
      vec2 s=rotate2(.31-.66*smoothstep(.51,1.,cue))*q;
      float point=abs(s.x)*6.31+abs(s.y);
      float crossbar=abs(s.y)*5.62+abs(s.x);
      float needle=1.-smoothstep(.42,.46,point);
      float secondary=1.-smoothstep(.3,.34,crossbar);
      return vec2(sat(.9*ringLine+tick+needle+secondary),sat(.9*needle*step(.0,s.x*s.y)+.65*secondary*step(s.x*s.y,.0)));
    }
    void main(){
      vec2 q=local.xz;
      vec3 n=normalize(cross(dFdx(view),dFdy(view)));
      float dotSun=dot(n,normalize(vec3(-.72,.69,.45)));
      float slope=sat(.49+dotSun*.63);
      float scree=noise2(q*29.)+.51*noise2(q*93.);
      float h=altitude;
      float snow=smoothstep(1.69,2.394,h+.19*scree);
      float dusk=smoothstep(.13,1.94,h);
      vec3 valley=mix(vec3(.017,.119,.182),vec3(.188,.58,.444),slope);
      vec3 cliffs=mix(vec3(.081,.123,.212),vec3(.857,.496,.217),slope);
      vec3 peak=mix(vec3(.22,.43,.61),vec3(1.,.87,.64),slope);
      vec3 land=mix(mix(valley,cliffs,dusk),peak,snow);
      land*=.76+.18*scree;
      float incoming=smoothstep(-.66,.35,7.36*cue-4.1-q.y)*(1.-smoothstep(3.,4.7,q.y));
      float crest=exp(-13.*sq(7.36*cue-4.1-q.y))*(1.-smoothstep(.88,.996,cue));
      float contour=level(h*8.6,.79);
      float major=level(h*2.15,1.28);
      vec3 ink=mix(vec3(.66,1.,.88),vec3(1.,.87,.57),dusk);
      land=mix(land,ink,sat(.17+.68*incoming+.57*crest)*(.36*contour+.57*major));
      vec2 d=river(q);
      float shore=min(d.x,d.y);
      float aa=max(fwidth(shore),.003);
      float water=1.-smoothstep(-aa,aa,shore);
      float coast=exp(-9.*abs(shore));
      float wave=sin(14.*q.y+q.x*3.-3.8*seconds-31.*cue+4.*noise2(q*4.));
      float current=pow(.5+.5*wave,5.);
      vec3 glacial=mix(vec3(.02,.17,.28),vec3(.045,.63,.74),coast+.15*current);
      glacial+=vec3(.12,.67,.67)*(.14*level(d.y*6.,1.4)+.39*current);
      glacial+=vec3(.49,1.,.94)*(.44*crest+.12*incoming);
      vec3 color=mix(land,glacial,water);
      color+=vec3(.05,.46,.54)*exp(-64.*abs(shore))*(.36+incoming);
      color+=vec3(.63,.34,.06)*crest*.24;
      float grid=max(level(q.x,.76),level(q.y,.76));
      vec2 marks=abs(fract(q+.5)-.5);
      float crosshair=1.-smoothstep(.038,.05,max(marks.x,marks.y));
      color+=vec3(1.,.85,.64)*grid*(.22+.57*crosshair)*incoming;
      vec2 rose=brass(q-vec2(1.05,1.27));
      color=mix(color,mix(vec3(.98,.85,.53),vec3(.09,.13,.26),rose.y),rose.x*smoothstep(.32,.68,cue));
      float fog=smoothstep(1.23,7.89,-local.z)*(1.-smoothstep(.29,.76,cue));
      color=mix(color,vec3(.52,.36,.39),.72*fog);
      float exposed=smoothstep(.0,.015,wallAmount);
      float layer=local.y+.054*sin(q.x*2.7+q.y*2.601)+.027*scree;
      float seam=level(layer*4.439,1.3);
      float amber=smoothstep(-.63,-.23,layer);
      vec3 mineral=mix(vec3(.042,.109,.166),vec3(.627,.353,.148),amber);
      mineral+=vec3(.396,.32,.201)*seam*.67;
      mineral*=.66+.384*slope;
      mineral=mix(mineral,vec3(.938,.716,.327),exp(-47.*abs(local.y+.612)));
      color=mix(color,mix(mineral,glacial*.68,water*step(-.305,local.y)),exposed);
      gl_FragColor=vec4(color,1.);
    }
  `));return i((l,g)=>{const m=M(g,.02,.91),y=p(Math.PI*m);s.rotation.set(.351+1.016*m,.053*j(.295*l)+.176*y-.173,.061-.162*y,"YXZ"),s.position.set(-.128*y,-.548+m*.443,.421*(1-m)+.137*y)})}const G=`
  uniform float delay, variety;
  float bloom(float extra){
    return smoothstep(.08+delay+extra,.59+delay+extra,cue);
  }
  vec3 golden(float index) {
    return mix(vec3(1.,.33,.012),vec3(1.,.93,.36),index);
  }
`;function qe(o,a,i,e){const s=new B,l={...o,delay:{value:a},variety:{value:i}},g=[],m=T(1043+24*i);for(let r=0;r<2;r++){const d=r===0?13:10;for(let x=0;x<d;x++)g.push([(x+.34*r)*I/d,1.79-.41*r+.32*m(),r,m()])}h(s,P(new _(1,1,e?17:8,e?25:11),g),u(l,G+`
    attribute vec4 pose;
    varying vec2 st;
    varying vec3 view;
    varying float seed, layer, opening;
    void main() {
      float u=uv.x*2.-1., v=uv.y, a=pose.x;
      layer=pose.z; seed=pose.w;
      opening=bloom(.08*seed-.06*layer);
      float t=seconds+seed*3.;
      float arc=sin(PI*v);
      float r=.098+pose.y*(v*(.47+.48*opening-.12*layer)+arc*(.26-.16*opening));
      float width=pow(max(0.,arc),.56)*(.24+.27*v)*pose.y*(.77+.23*opening);
      float h=pose.y*(.12*layer+(.73-.07*layer)*v*(1.-opening)+.12*sin(4.1*v)*opening);
      float ripple=.04*sin(v*6.+t)+.026*sin(14.*u+seed*13.+v*6.);
      h+=(.22*sq(u)+.045*cos(u*9.)+ripple)*arc;
      h+=(.11*sin(t*.78)+seed*.19-.04)*v*v;
      h+=.17*v*v*(.59+seed)*layer;
      r+=pow(v,5.)*(.018*sin(u*16.+a)-.15*u*u);
      vec2 p=rotate2(a+.071*v*sin(4.*a)) * vec2(r,u*width);
      vec4 mv=modelViewMatrix*vec4(p,h,1.);
      st=uv; view=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }
  `,G+`
    varying vec2 st;
    varying vec3 view;
    varying float seed, layer, opening;
    void main(){
      vec3 n=normalize(cross(dFdx(view),dFdy(view)));
      float v=st.y;
      float u=abs(st.x*2.-1.);
      float fold=sat(.53+.48*dot(n,normalize(vec3(-.69,.75,.32))));
      float rim=pow(1.-abs(n.z),2.);
      float grain=noise2(st*vec2(98.,27.));
      float lines=st.x*28.+.13*sin(v*6.+seed)+.16*grain;
      float vein=exp(-92.*sq(ring(lines)))*smoothstep(.15,.83,v);
      float tip=pow(v,2.)+.54*pow(u,7.);
      float pollen=pow(noise2(st*vec2(38.,32.)),9.)*(1.-smoothstep(.1,.55,v));
      vec3 base=mix(vec3(.64,.028,.074),vec3(.86,.25,.061),variety);
      vec3 coral=mix(vec3(1.,.26,.19),vec3(1.,.58,.08),variety);
      vec3 light=mix(vec3(1.,.79,.61),vec3(1.,.95,.43),variety);
      vec3 color=mix(base,coral,sat(.19*layer+.84*v+.22*seed-.15));
      color=mix(color,light,sat(.81*tip+.24*rim-.11*layer));
      color=mix(color,golden(.28),.38*exp(-16.*sq(v-.26)));
      color*=.54+.53*fold+.09*grain;
      color+=light*(.12*vein+.28*rim+.18*pow(u,17.)+.34*pollen);
      color*=.57+.43*sat(v*2.7+.23*opening);
      color*=1.-.79*smoothstep(.35,4.35,-view.z-cameraPosition.z);
      gl_FragColor=vec4(color,1.);
    }
  `));const y=Array.from({length:e?138:42},(r,d)=>[d*2.399963,Math.sqrt(d/(e?138:42)),m(),m()]),c=G+`
    attribute vec4 pose;
    varying float fleck, head, shade;
    vec3 stigma(float v) {
      float a=pose.x;
      float r=pose.y*(.25+.124*bloom(.0))*(.62+v*.45);
      float h=.22+(.36-.17*pose.y+.09*pose.z)*v;
      return vec3(r*cos(a),r*sin(a),h);
    }
  `,n=`
    varying float fleck, head, shade;
    void main(){
      vec3 color=mix(vec3(.37,.064,.03),vec3(1.,.65,.043),shade);
      color+=vec3(.47,.35,.32)*head*sat(fleck*1.4);
      color*=1.-.77*smoothstep(.26,3.8,delay*11.);
      gl_FragColor=vec4(color,1.);
    }
  `;return h(s,P(new O(.013,.018,1,5,1,!0),y),u(l,c+`
    void main(){
      vec3 p=stigma(position.y+.5)+vec3(position.x,position.z,0.);
      head=0.; fleck=pose.z; shade=.29+.35*pose.w+.26*position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,G+n)),h(s,P(new S(1,e?8:5,e?5:3),y),u(l,c+`
    void main() {
      vec3 p=stigma(1.)+position*vec3(.033,.033,.052)*(.77+.64*pose.w);
      head=1.; fleck=pose.z;
      shade=.64+.45*dot(normalize(normalMatrix*normal),normalize(vec3(-.31,.53,1.)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,G+n)),s}function Me(o,a){const i=T(8294),e=[];for(let s=0;s<19;s++){const l=(i()-.5)*2.491;e.push([-.677*l,-1.75,-.494-i()*.942,l,1.694+i()*2.419,.354+i()*.386,i(),i()])}e.push([-.807,-1.754,-.16,.898,3.09,.61,.774,.319],[.681,-1.758,-.172,-.779,3.242,.697,.341,.27],[-.231,-1.642,.302,.831,1.514,.422,.914,.815],[.218,-1.642,.378,-.924,1.578,.477,.672,.173]),h(o,P(new _(1,1,12,24),e),u(a,`
    attribute vec4 pose,detail;
    varying vec2 st;
    varying vec3 view;
    varying float seed;
    void main() {
      float u=uv.x*2.-1.,v=uv.y;
      float t=seconds*.48+detail.w*9.+cue*1.71;
      float span=pow(max(0.,sin(PI*v)),.92);
      float x=u*detail.y*span+.204*v*v*sin(t);
      float y=detail.x*v;
      float z=span*(.32*abs(u)-.71*v+.06*sin(21.*v+u*5.));
      vec3 p=vec3(x,y,z);
      p.xz=rotate2(detail.z-.5)*p.xz;
      p.xy=rotate2(pose.w+.19*(cue-.5)+.063*sin(t))*p.xy;
      vec4 mv=modelViewMatrix*vec4(p+pose.xyz,1.);
      st=uv; view=mv.xyz; seed=detail.z;
      gl_Position=projectionMatrix*mv;
    }
  `,`
    varying vec2 st;
    varying vec3 view;
    varying float seed;
    void main() {
      vec3 n=normalize(cross(dFdx(view),dFdy(view)));
      float facing=sat(.62+.52*dot(n,normalize(vec3(.56,.64,.34))));
      float x=abs(st.x*2.-1.);
      float spine=exp(-1664.*x*x);
      float ribs=exp(-136.*sq(ring(st.y*19.-sqrt(x+.03)*3.1)));
      float veins=.085*ribs+.19*spine+.25*pow(x,15.);
      float speck=noise2(st*vec2(71.,182.));
      vec3 color=mix(vec3(.006,.206,.177),vec3(.467,.692,.208),sat(facing*seed+.27*st.y));
      color+=vec3(.65,.94,.33)*(veins+.07*speck);
      color*=.974-.36*smoothstep(-.26,3.1,-view.z-cameraPosition.z);
      color*=.624+.391*st.y;
      gl_FragColor=vec4(color,1.);
    }
  `)),h(o,new S(1,91,29,0,I,.379*Math.PI,.621*Math.PI),u(a,`
      varying vec3 local, n;
      void main(){
        local=position;
        n=normalMatrix*normal;
        vec3 p=vec3(position.x*1.912,position.y*.91-1.914,position.z*1.525-.25);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,`
      varying vec3 local, n;
      void main() {
        vec2 st=vec2(atan(local.x,local.z)*1.57,local.y);
        float earth=noise2(st*vec2(11.,19.))+.51*noise2(st*vec2(31.,87.));
        float shelf=st.y+.131*sin(st.x*4.)+.18*earth;
        float soil=smoothstep(-.741,.187,shelf);
        float turf=smoothstep(.194,.293,shelf+.1*st.y);
        vec3 tone=mix(vec3(.132,.126,.112),vec3(.602,.251,.079),soil);
        tone=mix(tone,vec3(.194,.452,.147),turf);
        float vein=ring(st.x*1.68+.103*sin(st.y*13.+st.x*4.)+.053*earth);
        float root=1.-smoothstep(.013,.033+fwidth(vein),vein);
        root*=smoothstep(-.968,.244,st.y);
        float light=.702+.428*dot(normalize(n),normalize(vec3(-.62,.581,.453)));
        float wet=exp(-92.*sq(shelf+.563-.201*sin(.989*seconds+cue)));
        tone=mix(tone,vec3(.023,.508,.439),.61*wet);
        tone=mix(tone,vec3(.991,.741,.401),.85*root);
        gl_FragColor=vec4(tone*(.634+earth*.377)*light,1.);
      }
    `)),h(o,new S(1,62,18),u(a,`
    varying vec3 local;
    void main() {
      local=position;
      vec3 p=vec3(position.x*1.795,position.y*.167-1.583,position.z*1.427-.25);
      p.y+=.056*(noise2(position.xz*15.)-.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec3 local;
    void main() {
      float turf=noise2(local.xz*37.)*.57+noise2(local.xz*9.)*.43;
      float light=sat(.71*local.y-.37*local.x+.18);
      vec3 soil=mix(vec3(.12,.17,.07),vec3(.18,.34,.087),turf);
      gl_FragColor=vec4(soil+vec3(.34,.32,.052)*light*turf,1.);
    }
  `))}function ke(o){const a=new B,i=[[1,0,0,0],[-1,0,0,0],[1,1,0,0],[-1,1,0,0]];return h(a,P(new _(1,1,36,34),i),u(o,`
    attribute vec4 pose;
    varying vec2 st;
    varying float lower, flash;
    void main() {
      float u=uv.x,v=uv.y;
      lower=pose.y;
      float scallop=.015*cos(43.*v)*u*u;
      vec3 a=vec3(.04+u*(1.02+.074*sin(PI*v)-.29*v*v)+scallop,
        .07-.12*v+.74*sin(1.42*u)*(1.-v)-.116*u*v,.02);
      vec3 b=vec3(.036+u*(.82*cos(1.39*v)+.033)+scallop,
        -.07-u*(.65*sin(1.54*v)+.041)+scallop,-.02);
      vec3 p=mix(a,b,lower);
      float flap=seconds*7.9+cue*21.6;
      float contact=sin(PI*smoothstep(.14,.58,cue));
      float fold=.36+.43*sin(flap-.11*lower)+.24*contact;
      p.z+=.076*sin(v*PI)*sin(u*PI)+.028*u*sin(flap*.67);
      p.xz=rotate2(fold)*p.xz;
      p.x*=pose.x;
      st=uv;
      flash=.5+.5*cos(fold*3.1+pose.x*.63);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec2 st;
    varying float lower, flash;
    void main(){
      float u=st.x,v=st.y;
      float seed=noise2(st*vec2(132.,186.));
      float border=.75+.086*sin(PI*v)-.19*pow(1.-v,3.)+.026*cos(43.*v);
      float y=v*7.+.29*sin(4.21*u+v*1.2)+.32*u;
      float veins=1.-smoothstep(.01,.055,ring(y));
      float rib=abs(v-.59+.09*sin(u*4.6));
      veins+=1.-smoothstep(.003,.019,rib);
      veins+=smoothstep(.77,1.,u)+smoothstep(.89,.97,v)+(1.-smoothstep(.02,.13,v));
      float body=1.-smoothstep(border-.018,border+.018,u);
      float mask=body*(1.-sat(veins));
      float iridescence=sat(.43+.28*sin(v*2.7+u*4.7+flash*3.4)+.43*flash);
      vec3 ocean=mix(vec3(.086,.15,.65),vec3(.063,.92,1.),iridescence);
      ocean*=.7+.49*seed-.14*lower;
      ocean+=vec3(.19,.46,.39)*exp(-23.*sq(u-.48));
      vec3 black=vec3(.019,.026,.057)+.036*seed;
      vec3 plate=mix(black,ocean,mask*smoothstep(.0,.29,u));
      vec2 spot=vec2((u-.891-.014*sin(36.*v))*23.,ring(v*8.)*3.66);
      float ivory=1.-smoothstep(.49,1.,length(spot));
      ivory+=exp(-4700.*sq(u-.964))*exp(-44.*sq(ring(v*14.)));
      ivory+=exp(-896.*sq(v-.062))*exp(-28.*sq(ring(u*6.)));
      plate=mix(plate,vec3(1.,.9,.61),sat(ivory));
      gl_FragColor=vec4(plate,1.);
    }
  `)),h(a,P(new S(1,15,11),[[0,.026,.035,.27],[0,.25,.059,.082]]),u(o,`
    attribute vec4 pose;
    varying vec3 n;
    varying float v;
    void main() {
      vec3 p=position*vec3(.067,pose.w,.071)+pose.xyz;
      n=normalMatrix*normal; v=position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec3 n;
    varying float v;
    void main() {
      float gloss=pow(sat(dot(normalize(n),normalize(vec3(-.46,.63,.54)))),8.);
      float stripe=exp(-230.*sq(ring(v*3.7)));
      gl_FragColor=vec4(vec3(.017,.046,.069)+vec3(.69,.57,.37)*(.47*gloss+.39*stripe),1.);
    }
  `)),h(a,P(new _(1,1,1,23),i.slice(0,2)),u(o,`
    attribute vec4 pose;
    void main() {
      float v=uv.y;
      float x=(.034+.2*v*v+(uv.x-.5)*(.014+.023*smoothstep(.92,1.,v)))*pose.x;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(x,.24+.34*v,.07,1.);
    }
  `,"void main(){ gl_FragColor=vec4(.076,.056,.017,1.); }")),a}function Pe(){const{group:o,ticks:a,run:i}=U();Me(o,a);const e=[[0,.12,.08,.891,.06,0,.08],[-1.766,-.114,-.751,.631,-.42,.19,.78],[2.374,.338,-.27,.762,-.23,.296,.95],[-2.641,.878,-1.472,.638,-.58,.38,1],[-1.064,1.134,-1.526,.512,.37,.426,.26]],s=e.map(([,,,,,c,n],r)=>{const d=qe(a,c,n,r===0);return o.add(d),d});h(o,P(new O(.094,.145,1,10,23,!0),e.map((c,n)=>[...c.slice(0,4),n,c[5],0,0])),u(a,`
    attribute vec4 pose, detail;
    varying float light;
    void main() {
      float v=.5-position.y;
      float centered=1.-step(.1,abs(pose.x));
      vec3 base=vec3(pose.x*.331,-1.731,pose.z*.421-.114);
      vec3 p=mix(pose.xyz,base,v)+vec3(position.x*pose.w,0.,position.z*pose.w);
      float growth=smoothstep(.04+detail.y,.65+detail.y,cue);
      p.y+=(.14*growth-.46*centered*(1.-smoothstep(.0,.49,cue))+.24*pose.w)*(1.-v);
      p.x+=.07*sin(.83*seconds+cue*3.1+detail.x)*(1.-v);
      p.x+=(.166*sign(pose.x)+.067*sin(v*7.+pose.x))*sin(PI*v);
      light=.45-.4*normal.x+.062*sin(v*36.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying float light;
    void main() { gl_FragColor=vec4(mix(vec3(.016,.11,.08),vec3(.47,.66,.17),light),1.); }
  `));const l=ke(a);o.add(l),N(o,a,7.5,5,"vec3(.93,.73,.11)",".27+.18*sq(sin(.37*seconds+cue))").position.set(-.92,1.4,-3.4);const m=T(832),y=Array.from({length:44},(c,n)=>[(n+.4*m())/44,m(),m(),m()]);return h(o,P(new S(1,9,6),y),u(a,`
    attribute vec4 pose;
    varying vec3 n;
    varying float light;
    void main() {
      float leave=smoothstep(.454,.84,cue);
      float born=smoothstep(.36+.25*pose.x,.52+.24*pose.x,cue);
      float a=pose.y*TAU+.63*seconds;
      float lead=step(.78,pose.x);
      float u=leave*mix(pose.x/.79,.96,lead);
      float arc=sin(PI*u);
      vec3 center=vec3(2.42*u,.462+.244*u+.948*arc,1.044+.241*arc-.402*u);
      float r=(.084+.155*pose.z)*(.831+.37*arc);
      center+=vec3(r*cos(a),r*sin(a)+.082*cos(7.*u+seconds),.13*sin(3.*a));
      float size=(.029+.044*pose.w+.011*lead)*born;
      vec3 p=center+position*vec3(size,size*.853,size);
      n=normalMatrix*normal;
      light=pose.w;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec3 n;
    varying float light;
    void main(){
      vec3 N=normalize(n);
      float l=sat(.36+.74*dot(N,normalize(vec3(-.72,.71,.67))));
      vec3 gold=mix(vec3(.786,.321,.026),vec3(1.,.809,.095),l);
      gold+=vec3(.11,.18,.47)*smoothstep(.72,.94,l);
      gold*=.519+.48*smoothstep(.12,.6,N.z);
      gl_FragColor=vec4(gold*(.87+.16*light),1.);
    }
  `)),i((c,n)=>{const r=M(n,.124,.437),d=M(n,.454,.84),x=r*(1-d),f=p(Math.PI*d),k=M(n,0,.83);s.forEach((F,t)=>{const[v,w,z,b,A,q]=e[t],V=M(n,.04+q,.65+q),E=.07*p(.83*c+t+n*3.1);F.position.set(v+E,w+.14*V-(t?0:.46*(1-M(n,0,.49))),z),F.rotation.set(-1.04+.71*V+E,A-.07*V,.16*A+E),F.scale.setScalar(b+(t===0?.19*(1-k):0))}),l.visible=n>.103,l.position.set(-2.31*(1-r)+2.524*d+.083*p(1.71*c+n*3.2),.564+.652*(1-r)+.467*d+1.079*f+.092*p(c*1.41+n*4.1),1.507-.377*d+.143*f+.08*p(.81*c)),l.rotation.set(.16*j(.74*c)+.21*x,.21*p(c+n*5),-.68-1.82*r+1.366*f+.621*d+.19*j(.73*c+n*4.4)),l.scale.setScalar(M(n,.103,.296)*(.79-.129*x+.054*f))})}export{Fe as createWorld};
