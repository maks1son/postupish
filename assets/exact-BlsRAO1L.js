import{R as Ie}from"./RoundedBoxGeometry-Evftcc8u.js";import{G as O,j as fe,C as Ke,e as ie,l as et,T as Te,q as ne,x as ce,F as Q,a as H,I as je,D as tt,P as ye,a2 as be,t as ot,Q as Xe,aa as at,R as Ee,ab as st,V as nt,n as qe,m as Ze,J as Le,g as Ue,E as Be,ac as rt,ad as Oe,ae as Qe,r as Re,M as it,L as lt,d as $e,$ as ct,b as Pe}from"./three.module-BK8rETvN.js";const{PI:j,sin:b,cos:E,sqrt:Ge}=Math,oe=j*2,Z=(r,e,t)=>Pe.smoothstep(t,r,e);function Fe(r){return()=>(r=Math.imul(1664525,r)+1013904223>>>0)/4294967296}function L(r,e,t=0,s=0,n=0){return e.position.set(t,s,n),r.add(e),e}function T(r,e,t,s=0,n=0,u=0){return L(r,new it(e,t),s,n,u)}function Me(r,e,t=[]){return e(0,0),{group:r,update:e,dispose(){t.forEach(s=>s.dispose()),r.traverse(s=>{s instanceof je&&s.dispose()})}}}function ze(r,e,t,s){const n=new fe;n.setAttribute("position",new Q(e,3));const u=new Qe({color:t,opacity:s,transparent:!0,depthWrite:!1,toneMapped:!1,fog:!1});return L(r,new Oe(n,u))}const Ce=`
  varying vec2 v;
  void main() {
    v = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;function he(r,e,t,s){const n=new H({uniforms:{tint:{value:new Re(e).convertLinearToSRGB()},streak:{value:s}},vertexShader:Ce,fragmentShader:`
      varying vec2 v;
      uniform vec3 tint;
      uniform float streak;
      void main() {
        vec2 p = abs(v);
        float r = length(p);
        float rays = exp(-p.y*150.-p.x*4.) + .42*exp(-p.x*95.-p.y*6.);
        float glow = .42*exp(-r*4.8) + .75*exp(-r*13.) + rays*streak;
        gl_FragColor = vec4(tint + exp(-r*18.), glow * (1.-smoothstep(.72, 1., r)));
      }`,transparent:!0,blending:be,depthWrite:!1}),u=T(r,new ye(t,t),n);return u.renderOrder=5,u}function pt(){const r=new O,e=L(r,new O),t={value:0},s={value:0},n={value:0},u=new Ue;u.moveTo(0,1.44).lineTo(-1.38,-.96).lineTo(1.38,-.96).closePath();const h=new Be(u,{depth:.99,bevelSize:.052,bevelThickness:.055,bevelSegments:3,steps:1}).translate(0,0,-.495),d=new H({vertexShader:`
      varying vec3 n, view, local;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        view = -mv.xyz;
        n = normalMatrix * normal;
        local = position;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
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
      }`,side:qe,transparent:!0,depthWrite:!1});T(e,h,d).renderOrder=2;const k=new rt(h,25);L(e,new Oe(k,new Qe({color:15977346,opacity:.75,transparent:!0,depthWrite:!1,toneMapped:!1}))).renderOrder=3;const R=new fe,_=[],C=[],D=[],z=[];function q(o,l,v){const M=new Re(v).convertLinearToSRGB(),A=o===2?136:48;for(let g=0;g<=A;g++){const w=_.length/3;for(const G of[-1,1])_.push(g/A,G,l),C.push(M.r,M.g,M.b),D.push(o);g<A&&z.push(w,w+2,w+1,w+1,w+2,w+3)}}const m=L(e,new O,-2.417,-.54,.102),P=new ie(1.629,.61,-.102).normalize();m.quaternion.setFromUnitVectors(new ie(0,1,0),P);const x=new ce({color:16365640,roughness:.254,metalness:.75}),V=new ce({color:1593945,roughness:.239,metalness:.296});T(m,xe([[0,-.381],[.147,-.381],[.214,-.348],[.232,-.326],[.232,.189],[.212,.217],[.163,.223],[.154,.349],[0,.352]],40),V);const Y=le();for(const[o,l]of[[.217,-.347],[.232,-.297],[.232,-.239],[.232,.118],[.231,.195],[.15,.269],[.15,.323]])Y.part(te(o-.018,o+.015,.045,.009),16500075,0,l);T(m,Y.finish(),new ce({metalness:.67,roughness:.262,vertexColors:!0})),T(m,new ne(.151,.151,.021,36),x,0,.36),T(m,new Ze(.112,24,16),new ce({color:14221055,emissive:5425902,emissiveIntensity:1.15}),0,.39),q(0,0,14674943),q(1,0,15531775);const I=[15017489,15626769,16760064,108666,1415103,1921470,9710521];I.forEach((o,l)=>{q(1,1-l/3,o),q(2,1-l/3,o)}),R.setAttribute("position",new Q(_,3)),R.setAttribute("tint",new Q(C,3)),R.setAttribute("section",new Q(D,1)),R.setIndex(z);const U=new H({uniforms:{time:s,wave:t,split:n},vertexShader:`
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
      }`,fragmentShader:`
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
      }`,transparent:!0,depthWrite:!1,side:qe});U.forceSinglePass=!0;const X=T(e,R,U);X.renderOrder=3,X.frustumCulled=!1;const F=new fe,a=[],i=[],S=Fe(31);for(let o=0;o<1400;o++){const l=o%7;a.push(S(),S()+S()-1,1-l/3);const v=new Re(I[l]).convertLinearToSRGB();i.push(v.r,v.g,v.b)}F.setAttribute("position",new Q(a,3)),F.setAttribute("tint",new Q(i,3));const y=new H({uniforms:{time:s,wave:t,split:n},vertexShader:`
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
      }`,fragmentShader:`
      varying vec4 light;
      void main() {
        gl_FragColor = vec4(light.rgb,light.a*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
      }`,transparent:!0,depthWrite:!1,blending:be});L(e,new Le(F,y)).frustumCulled=!1;const c=he(e,12316671,2.1,1.1),p=he(e,15397119,2.25,.79);c.position.set(-.788,.07,.06),p.position.set(.82,.014,.06);const f=[];for(let o=0;o<=460;o++){const l=(o-203)*j/360,v=1.78,M=o%20===0?.156:o%5===0?.07:.017;f.push(E(l)*v,b(l)*v,-1.02,E(l)*(v+M),b(l)*(v+M),-1.02)}const N=ze(e,f,10904613,.48);return Me(r,(o,l)=>{const v=Z(.06,.68,l),M=Z(.49,1,l);t.value=Z(.506,.926,l),s.value=o+l*5.2,n.value=.162+1.044*Z(.053,.565,l)+.043*(1-v)*b(o*1.28),e.position.set(.03-M*.17,.03+.087*M,.21*v),e.rotation.set(.172-.363*v+.042*b(o*.49),-.369+.815*v-.312*M+.071*b(o*.387),-.116+.267*v),e.scale.setScalar(1.03+.058*v),N.rotation.z=-.13-l*1.28,c.scale.setScalar(.81+.09*b(o*1.24)),p.scale.setScalar(.441+.624*b(l*j)+.04*b(o*1.1))})}function ft(){const t=Fe(5819),s=new Float32Array(512*512),n=(d,k)=>(k&511)*512+(d&511);for(let d=0;d<1700;d++){const k=t()*512,R=t()*512,_=1.6+43/(1+d*.019),C=Math.ceil(_*1.33),D=(.6+.4*t())*Ge(_);for(let z=Math.floor(R)-C;z<=R+C;z++)for(let q=Math.floor(k)-C;q<=k+C;q++){const m=Ge((q-k)**2+(z-R)**2)/_;if(m>=1.32)continue;const P=Math.min(0,m*m-.78),x=Math.max(0,1-Math.abs(m-.93)*3.2),V=Math.max(0,1-m*4);s[n(q,z)]+=D*(P+.34*x*x+.36*V)}}const u=new Uint8ClampedArray(4*512*512);for(let d=0;d<512;d++)for(let k=0;k<512;k++){const R=n(k,d);u[4*R]=128+(s[n(k-1,d)]-s[n(k+1,d)])*75,u[4*R+1]=128+(s[n(k,d-1)]-s[n(k,d+1)])*75,u[4*R+2]=144+s[R]*18,u[4*R+3]=255*t()}const h=new Xe(new Uint8Array(u.buffer),512,512);return h.wrapS=h.wrapT=ct,h.minFilter=h.magFilter=Ee,h.needsUpdate=!0,h}function vt(){const r=new O,e=L(r,new O),t=Fe(7781),s=ft(),n={value:0},u={value:0},h=[],d=[];for(let F=0;F<174;F++){const a=t()*oe,i=2.227+t()*1.584;h.push(i*E(a),i*.541*b(a)-.282*E(a),-t()*1.68-2.611),d.push(t()**3)}const k=new fe;k.setAttribute("position",new Q(h,3)),k.setAttribute("luma",new Q(d,1));const R=L(r,new Le(k,new H({uniforms:{clock:n,darkness:u},vertexShader:`
      uniform float clock, darkness;
      attribute float luma;
      varying float glint;
      void main() {
        vec4 mv = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp((10.+luma*27.)/-mv.z,1.,5.);
        glint = (.18 + .77*luma)*(.5+darkness*.44+.12*sin(clock*1.5+position.y*7.));
      }`,fragmentShader:`
      varying float glint;
      void main() {
        float d = length(gl_PointCoord-.5);
        gl_FragColor = vec4(.16,.29,.409,glint*(1.-smoothstep(.143,.5,d)));
      }`,transparent:!0,depthWrite:!1}))),_=L(r,new O,0,-.047,-.916),C=new ce({color:15180868,roughness:.272,metalness:.762}),D=le();for(const[F,a,i,S]of[[2.938,.436,-.348,.713*oe],[3.183,.411,.377*oe,.471*oe]]){const y=new Te(F,.017,8,118,S);y.rotateZ(i).scale(1,a,1),D.part(y,16761454)}T(_,D.finish(),C);const z=T(_,new Ze(.089,20,12),C),q=1.43,m={value:0},P={atlas:{value:s},clock:n,darkness:u,crown:m},x=T(e,new ye(5.4*q,5.4*q),new H({uniforms:P,vertexShader:Ce,fragmentShader:`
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
      }`,transparent:!0,depthWrite:!1}));x.renderOrder=-3;const V=[];for(let F=0;F<115;F++){const a=Math.floor(t()*12)*oe/12+t()*.22,i=.035+t()*.22,S=.018+t()**3*.25;let y=E(a)*q,c=b(a)*q,p=0;for(let f=1;f<=21;f++){const N=f/21,o=a+i*N+.026*b(j*N),l=q+S*b(N*j)*(.94+t()*.12),v=[E(o)*l,b(o)*l,.016*b(N*j)];V.push(y,c,p,...v),[y,c,p]=v}}const Y=ze(e,V,16762983,.39);Y.material.blending=be,Y.renderOrder=-2;const I=T(e,new ye(q*2.014,q*2.014),new H({uniforms:P,vertexShader:Ce,fragmentShader:`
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
      }`})),U=he(e,16762998,3.9,1.66);U.position.set(-1.22,.75,.185),U.rotation.z=.19;const X=he(e,16775915,1.66,1.95);return X.position.copy(U.position),X.rotation.z=-.79,Me(r,(F,a)=>{const i=Z(.01,.65,a),S=Z(.27,.75,a),y=Math.exp(-(((a-.566)/.065)**2));n.value=F+a*11,u.value=S,m.value=Z(.537,.88,a),I.position.set((1-i)*1.41,(i-1)*.84,.026),e.position.set(-.42*(1-i),.24*(1-i),-.16*S),e.scale.setScalar(1+.12*S),e.rotation.z=-.11+a*.19,_.rotation.z=-.352+.618*a+.027*b(F*.273);const c=-.298+3.99*Z(.071,.928,a)+.039*b(F*.88);z.position.set(2.938*E(c),1.281*b(c),0),U.scale.setScalar(.016+y*1.4),X.scale.setScalar(.016+y*1.05),Y.rotation.z=F*.009+a*.12,Y.scale.setScalar(1+.003*b(F*1.4)),R.rotation.z=a*.123,R.position.z=a*.72},[s])}function le(){const r=[],e=[],t=[],s=[];function n(h,d,k=0,R=0,_=0){const C=r.length/3,D=new Re(d),z=h.getAttribute("position"),q=h.getAttribute("normal"),m=h.getIndex();for(let x=0;x<z.count;x++)r.push(z.getX(x)+k,z.getY(x)+R,z.getZ(x)+_),e.push(q.getX(x),q.getY(x),q.getZ(x)),t.push(D.r,D.g,D.b);const P=m?.count??z.count;for(let x=0;x<P;x++)s.push(C+(m?m.getX(x):x));h.dispose()}function u(){const h=new fe;return h.setAttribute("position",new Q(r,3)),h.setAttribute("normal",new Q(e,3)),h.setAttribute("color",new Q(t,3)),h.setIndex(s),h}return{part:n,finish:u}}const xe=(r,e=48,t=0)=>new lt(r.map(([s,n])=>new $e(s,n)),e,t,oe-2*t);function B(r,e,t=28){return new ne(r,r,e,t).rotateZ(-j/2)}function te(r,e,t,s=.012){const n=t/2;return xe([[r,-n],[e-s,-n],[e,-n+s],[e,n-s],[e-s,n],[r,n],[r,-n]])}function Ae(r,e,t){const s=new Ue(r.map(([n,u])=>new $e(n,u)));return new Be(s,{depth:e,steps:1,bevelSize:t,bevelThickness:t,bevelSegments:2}).translate(0,0,-e/2).rotateY(j/2)}function ut(){const r=new O,e=L(r,new O),t=9939890,s=15722459,n=1187883,u=2118241,h=15614754,d=16759900,k=new ce({metalness:.714,roughness:.249,vertexColors:!0}),R=1.27,_=.466,C=1.84,D=-1.02,z=le();z.part(xe([[.396,.126],[.396,-.335],[.421,-.365],[.46,-.365],[.486,-.34],[.49,.14]],56,.77),t),z.part(xe([[0,.086],[.448,.086],[.488,.112],[.493,.13],[.493,.173],[.469,.176],[.469,.232],[.497,.235],[.497,.264],[.47,.267],[.47,.317],[.497,.32],[.497,.353],[.468,.357],[.468,.407],[.497,.41],[.497,.465],[.481,.483],[.331,.483],[.309,.458],[.309,.414],[.288,.399],[0,.399]]),s),z.part(new ne(.281,.281,.009,48),u,0,.4),z.part(new ne(.215,.215,.008,48),t,0,.405),z.part(B(.163,1.001),n,0,-.048),z.part(B(.132,1.019),d,0,-.048),z.part(B(.107,1.022),u,0,-.048),z.part(B(.076,1.026,6),s,0,-.048);for(let c=0;c<21;c++){const p=c*oe/21;z.part(new ne(.018,.018,.009,8).rotateX(j/2).rotateY(p),n,.491*b(p),.145,.491*E(p))}const q=[.204,.292,.383].map((c,p)=>{const f=le();return f.part(xe([[.469,-.022],[.504,-.022],[.511,-.016],[.511,.016],[.504,.022],[.469,.022],[.469,-.022]],56,.035).rotateY(p*2.15+.18),p===0?h:n),f.part(te(.491,.512,.008,.002),p===2?d:t),{y:c,geo:f.finish()}}),m=le();m.part(Ae([[-.213,.12],[-.116,.48],[-.096,1.48],[-.151,1.77],[.151,1.77],[.096,1.48],[.116,.48],[.213,.12]],.135,.022),t);for(const c of[-1,1])m.part(Ae([[-.089,.31],[-.053,1.54],[.053,1.54],[.089,.31]],.007,.006),u,c*.086),m.part(Ae([[-.046,.39],[-.021,1.44],[.021,1.44],[.046,.39]],.004,.003),h,c*.095),m.part(new ne(.058,.058,.19,8),u,0,-.013,c*.275),m.part(new ne(.073,.073,.064,6),s,0,.111,c*.275);m.part(te(.163,.308,.21).rotateZ(-j/2),t),m.part(te(.131,.206,.224).rotateZ(-j/2),d),m.part(te(.119,.21,.176).rotateZ(-j/2),t,0,C),m.part(te(.096,.134,.19).rotateZ(-j/2),d,0,C);const P=le();P.part(B(.135,.62),t,0,_);for(const c of[-1,1]){const p=c*.289;P.part(Ae([[-.169,.59],[-.236,.368],[-.296,.036],[-.438,-.248],[-.401,-.426],[-.224,-.537],[.224,-.537],[.401,-.426],[.438,-.248],[.296,.036],[.236,.368],[.169,.59]],.16,.038),u,p),P.part(B(.185,.23),t,p,_),P.part(B(.119,.245),n,p,_);for(const f of[-.22,.22])P.part(B(.085,.245),n,p,-.333,f),P.part(B(.061,.25,6),d,p,-.333,f);P.part(B(.196,.28),s,c*.495),P.part(te(.16,.27,.112).rotateZ(-j/2),t,c*.462),P.part(te(.18,.239,.038,.006).rotateZ(-j/2),h,c*.54)}const x=le();x.part(B(.58,.186,60),u),x.part(te(.537,.742,.233,.026).rotateZ(-j/2),h),x.part(te(.704,.75,.104,.018).rotateZ(-j/2),s),x.part(te(.415,.538,.225).rotateZ(-j/2),t),x.part(B(.325,.28),n),x.part(B(.214,.39),s),x.part(B(.135,.405,6),n);for(let c=0;c<12;c++){const p=c*oe/12;x.part(B(.046,.239,14),n,0,.481*b(p),.481*E(p)),x.part(B(.032,.256,6),s,0,.481*b(p),.481*E(p))}const V=T(e,x.finish(),k,2.094,D),Y=z.finish(),I=m.finish(),U=P.finish(),X=new ne(.567,.567,1,44,1,!0,j/2,j),F=new H({uniforms:{stroke:{value:0},split:{value:0}},vertexShader:`
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`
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
      }`,side:qe,transparent:!0,depthWrite:!1});F.forceSinglePass=!0;const a=[],i=[],S=[-1,0,1].map((c,p)=>{const f=R*c,N=T(e,X,p?F.clone():F,f),o=T(e,Y,k,f),l=T(e,I,k,f),v=T(e,U,k,f,D),M=q.map(({geo:A,y:g})=>({y:g,ring:T(e,A,k,f)}));for(const A of[-1,1]){const g=f+A*.554;a.push(g,-.31,-.316,g,2.193,-.316);for(let w=0;w<=25;w++){const G=.09+w*.084;a.push(g,G,-.316,g+A*(w%5?.031:.075),G,-.316)}}for(let A=0;A<68;A++){const g=A*oe/68,w=.517;i.push(f,D+E(g)*w,b(g)*w,f,D+E(g+.048)*w,b(g+.048)*w)}return{piston:o,rod:l,counter:v,chamber:N,pack:M,phase:p*oe/3}}),y=ze(e,a,9985594,.37);return ze(e,i,16750683,.8),Me(r,(c,p)=>{const f=Z(.06,.43,p)*(1-Z(.56,.85,p)),N=c*.61+p*10.77+.12,o=Z(.21,.98,p);e.rotation.set(.294+.164*f-.108*o,-.698+.313*f-.14*o+.043*b(c*.48),.097-.235*o,"YXZ"),e.scale.setScalar(.94+.15*o-.05*f),e.position.set(-.26,-.036-.269*f,.15),y.material.opacity=.147+f*.42,V.rotation.x=N,V.position.x=2.094+.34*f;for(const{piston:l,rod:v,counter:M,chamber:A,pack:g,phase:w}of S){const G=N+w,$=_*b(G),J=D+_*E(G),ve=J+Ge(C**2-$*$);l.position.y=ve+.048;const ae=l.position.y+.446;A.scale.y=2.08-ae,A.position.y=ae+A.scale.y*.5,A.material.uniforms.stroke.value=(E(G)+1)*.5,A.material.uniforms.split.value=f,v.position.set(l.position.x,J,$),v.rotation.x=-Math.asin($/C),M.rotation.x=G,g.forEach(({ring:se,y:K},pe)=>{se.position.y=l.position.y+K+f*(.48+pe*.16),se.rotation.y=f*(1.9+pe*.73),se.scale.setScalar(1+f*.06)})}})}function mt(){const r=new O,e=L(r,new O),t=[1,1];for(;t.length<8;)t.push(t.at(-1)+t.at(-2));const s=document.createElement("canvas");s.width=1024,s.height=512;const n=s.getContext("2d",{willReadFrequently:!0});n.fillStyle="#fff",n.textAlign="center",n.textBaseline="middle",n.font='italic 174px "Times New Roman", Georgia, serif',t.forEach((o,l)=>n.fillText(String(o),(l%4+.5)*256,(Math.floor(l/4)+.5)*256+8));const u=n.getImageData(0,0,s.width,s.height),h=new Uint8Array(s.width*s.height);for(let o=0;o<h.length;o++)h[o]=u.data[o*4+3];const d=new Xe(h,s.width,s.height,at);d.generateMipmaps=!0,d.magFilter=Ee,d.minFilter=st,d.flipY=!0,d.needsUpdate=!0;const k=new Ie(.991,.991,.171,2,.017),R={value:0},_=new ce({color:16758072,roughness:.18,metalness:.74,emissive:13920008,emissiveIntensity:.48}),C=.116,D=-8*C,z=4.5*C,q=[],m=[],P=[],x=[];let V=1,Y=0,I=0,U=0;const X=18,F=t.map((o,l)=>{const v=l*j/2,M=E(v),A=b(v),g=V-o*M,w=Y-o*A,G=D+g*C,$=z+w*C,J=o*C,ve=L(e,new O,G,$);ve.rotation.z=v;const ae=L(ve,new O),se=new H({uniforms:{tile:{value:new nt(M,A,l,o)},numerals:{value:d},reveal:R},vertexShader:`
        varying vec3 normalView, eye, local;
        void main() {
          vec4 mv = modelViewMatrix*vec4(position,1.);
          normalView = normalMatrix*normal;
          local = position;
          eye = -mv.xyz;
          gl_Position = projectionMatrix*mv;
        }`,fragmentShader:`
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
        }`});T(ae,k,se,.5*J,.5*J,-.088*J).scale.setScalar(J);const K=14+o*2,pe=t[Math.max(l-1,0)]*C,ue=Math.min(.032,J*.075),ge=new Te(J,ue,9,K,j/2),{position:re,normal:_e,uv:Je}=ge.attributes;for(let W=0;W<re.count;W++){const ee=(Math.min(.032,pe*.075)-ue)*(1-Je.getX(W));re.setXYZ(W,re.getX(W)+_e.getX(W)*ee,re.getY(W)+_e.getY(W)*ee,re.getZ(W)+_e.getZ(W)*ee)}const ke=T(ae,ge,_);ke.position.z=.028;const He=ke.geometry.getIndex(),De=[];for(let W=0;W<K;W++)for(let ee=0;ee<9;ee++){const we=(ee*K+W)*6;for(let me=0;me<6;me++)De.push(He.getX(we+me))}ke.geometry.setIndex(De);for(let W=l?1:0;W<=K;W++){const ee=W/K,we=v+ee*j/2,me=.417*C*Pe.lerp(t[Math.max(l-1,0)],o,ee);for(let de=0;de<=X;de++){const Ne=de/X,We=J-me*Ne*(.57+.27*b(we*1.5)),Ye=[G+E(we)*We,$+b(we)*We,me*Ne];if(de&&W%2===0&&q.push(...m.slice(-3),...Ye),m.push(...Ye),P.push((I+o*ee)/54,de/X),U&&de){const Se=m.length/3-1,Ve=Se-X-1;x.push(Ve-1,Se-1,Se,Ve-1,Se,Ve)}}U++}return V=g-o*A,Y=w+o*M,I+=o,{card:ae,rail:ke,side:J,n:o,start:I-o,segments:K}}),a=new fe;a.setAttribute("position",new Q(m,3)),a.setAttribute("uv",new Q(P,2)),a.setIndex(x),a.computeVertexNormals();const i=L(e,new O,0,0,.026),S={value:0},y=new H({uniforms:{rise:S},vertexShader:`
      varying vec2 v;
      varying vec3 normalView;
      void main() {
        v = uv;
        normalView = normalMatrix*normal;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`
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
      }`,side:qe,transparent:!0,depthWrite:!1});y.forceSinglePass=!0,T(i,a,y);const c=ze(i,q,16767369,.76);c.renderOrder=2;const p=T(e,new Ze(.103,26,14),_),f=he(e,16755497,1.08,.82),N=new ie;return Me(r,(o,l)=>{const v=1-Z(0,.44,l),M=Z(.57,.98,l),A=(Z(.01,.84,l)*.816+.184)*I;R.value=Z(.16,.35,l);const g=Z(.03,.55,l);e.rotation.set(-.196-.079*g-.326*M-.318*v,-.354+.593*g-.48*M+.052*b(o*.46),.194-.32*g+.24*M+.026*v),e.scale.setScalar(1.137+.069*g-.096*M),e.position.set(.044-.097*g+.009*v,.027-.561*M+.074*v,.085+.171*g),F.forEach(({card:w,rail:G,n:$,start:J,segments:ve,side:ae},se)=>{const K=Z(Math.max(0,se*.056-.17),se*.054+.14,l),pe=Math.max(0,se-3);w.rotation.x=-.052*pe*(1-K),w.position.z=-.061*pe*(1-K);const ue=Pe.clamp((A-J)/$,0,1);if(G.geometry.setDrawRange(0,Math.ceil(ue*ve)*9*6),ue>0&&A<=J+$){const ge=ue*j/2;N.set(E(ge)*ae,b(ge)*ae,.046),N.applyQuaternion(w.quaternion).add(w.position);const re=w.parent;p.position.copy(N.applyQuaternion(re.quaternion)).add(re.position),f.position.copy(p.position),f.position.z+=.06}}),i.scale.set(M>0?1:.001,M>0?1:.001,.03+M*1.65),S.value=M,c.material.opacity=M*.8,f.scale.setScalar(.92+.1*b(o*2)),p.scale.setScalar(.981-.24*v+.061*b(o*1.73))},[d])}function dt(){const r=new O,e=L(r,new O),t=Fe(3799),s={value:0},n={value:0},u={value:0},h=new fe,d=[],k=[],R=[],_=le();for(let a=0;a<10;a++){const i=a%2?1:-1,S=Math.floor(a/2)-2,y=S*.504,c=i*(3.25-.212*Math.abs(S)),p=-.483+.072*S,f=new ie(c,y,p),N=new ie(i*2.503,y,p),o=new ie(i*1.78,y*.487,p),l=new ie(i*.07,y*.467,p-.51),v=new Ke([f,N,o,l]);_.part(new et(v,27,.013,6,!1),13930817),_.part(new Te(.082,.019,7,22),15517301,c,y,p),_.part(new ne(.065,.065,.043,18).rotateX(j/2),S===0?16476707:1205852,c,y,p);const M=t();for(let A=0;A<9;A++){const g=d.length/3;for(let w=0;w<4;w++)d.push(c,y,(A+M)/9),k.push(w%2,Math.floor(w/2));R.push(g,g+1,g+2,g+1,g+3,g+2)}}T(e,_.finish(),new ce({roughness:.291,metalness:.598,vertexColors:!0})),h.setAttribute("position",new Q(d,3)),h.setAttribute("uv",new Q(k,2)),h.setIndex(R);const C=`
    float bit(vec2 q,float digit) {
      vec2 p = abs(q);
      float zero = abs(max(p.x-.32,p.y-.65))-.106;
      float one = min(max(p.x-.1,p.y-.76),max(p.x-.39,abs(q.y+.664)-.094));
      one = min(one,max(abs(q.x+.13)-.19,abs(q.y-.57-q.x*.4)-.12));
      float shape = mix(zero,one,digit);
      return 1.-smoothstep(-.02,.024+.51*fwidth(shape),shape);
    }`,D=T(e,h,new H({uniforms:{time:s,flight:n},vertexShader:`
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
      }`,fragmentShader:`
      varying vec2 q;
      varying float digit, pulse, alpha;
      ${C}
      void main() {
        vec3 tint = mix(vec3(.042,.347,.288),vec3(.09,.493,.519),pulse);
        gl_FragColor = vec4(tint,alpha*bit(q,digit));
      }`,transparent:!0,depthWrite:!1}));D.frustumCulled=!1;const z=[],q=[];for(let a=0;a<=16;a++){for(let i=0;i<5;i++)z.push([8-Math.abs(8-a)+i,a]);if(a>=14)for(let i=10;i<20;i++)z.push([i,a])}for(let a=0;a<20;a++)for(let i=0;i<13;i++){const S=a<=12&&i<=a,y=a>12&&i<=16-a,c=a>12&&Math.abs(i-5.4-(a-12)*.5)<=1.94;(S||y||c)&&q.push([i,a])}const m=q.map(([a,i],S)=>{const y=z[Math.min(S,z.length-1)];return{startX:(y[0]-9.5)*.177,startY:(8-y[1])*.177,endX:(a-5.8)*.181,endY:(9.5-i)*.181,delay:.9*i/19+.1*t(),extra:S>=z.length,jumpX:(t()-.5)*2.75,jumpY:(t()-.5)*.93,distance:1.4+t()*2.9}}),P=new Ie(1,1,1,1,.082),x=new H({uniforms:{click:u,flight:n,time:s},vertexShader:`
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
      }`,fragmentShader:`
      uniform float click, flight, time;
      varying vec3 local, n, eye;
      varying vec3 center;
      ${C}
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
      }`}),V=L(r,new je(P,x,m.length));V.instanceMatrix.setUsage(tt),V.frustumCulled=!1;const Y=L(r,new je(new ye(5.5,5.5),new H({vertexShader:`
      varying vec2 v;
      void main() {
        v = uv*2.-1.;
        vec4 mv = modelViewMatrix*instanceMatrix*vec4(position.xy,-.5,1.);
        gl_Position = projectionMatrix*mv;
      }`,fragmentShader:`
      varying vec2 v;
      void main() {
        gl_FragColor = vec4(.177,.687,.547,.038*exp(-dot(v,v)*4.));
      }`,transparent:!0,depthWrite:!1,blending:be}),m.length));Y.instanceMatrix=V.instanceMatrix,Y.frustumCulled=!1;const I=new ot,U=he(r,9699288,2.28,1.22),X=T(r,new ye(3.14,3.14),new H({uniforms:{click:u},vertexShader:Ce,fragmentShader:`
      varying vec2 v;
      uniform float click;
      void main() {
        vec2 quantised = floor(v*28.+.5)/28.;
        float d = length(quantised) - click;
        float mark = 1.-smoothstep(.011,.026,abs(d));
        float haze = exp(-abs(d)*10.)*.34;
        gl_FragColor = vec4(.98,.652,.123,(haze+mark*.701)*(1.-click)*smoothstep(0.,.04,click));
      }`,transparent:!0,depthWrite:!1,blending:be})),F=new ie;return Me(r,(a,i)=>{const S=Z(.56,.68,i)*(1-Z(.68,.81,i)),y=Z(.02,.56,i);u.value=Z(.64,.99,i),s.value=a,n.value=i,e.rotation.z=.067*b(a*.35)+.186-.373*i,V.rotation.set(.16-.39*y+.22*S,-.46+.76*y-.56*u.value,.14-.23*y+.12*u.value),V.position.set(.03+.11*y,.02+.089*y+.05*b(a*.69),.17+.28*y-.67*S),V.scale.setScalar(1-.115*S-.01*y),m.forEach(({startX:c,startY:p,endX:f,endY:N,delay:o,extra:l,jumpX:v,jumpY:M,distance:A},g)=>{const w=Z(.055+o*.31,.246+o*.31,i),G=b(w*j),$=.174*(1-.39*G)*(l?.001+.999*w:1);I.position.set(c+(f-c)*w+v*G,p+(N-p)*w+M*G,-A*G*G),I.rotation.set(G*v,G*M,G*.71),I.scale.set($,$,$*(2.76-.86*G)),I.updateMatrix(),V.setMatrixAt(g,I.matrix)}),V.instanceMatrix.needsUpdate=!0,Y.position.copy(V.position),Y.quaternion.copy(V.quaternion),Y.scale.copy(V.scale),F.set(m[0].endX,m[0].endY,.24).multiply(V.scale),F.applyQuaternion(V.quaternion).add(V.position),U.position.copy(F),U.position.z+=.14,U.scale.setScalar(.016+.89*S),X.position.copy(F),X.position.z=-1.11,X.scale.setScalar(u.value>0&&u.value<1?1:.001)})}function wt(r){switch(r){case"physics":return pt();case"astronomy":return vt();case"engineering":return ut();case"math":return mt();case"informatics":return dt();default:throw new Error("В этом наборе нет направления "+r)}}export{wt as createWorld};
