import{b as Z}from"./studio-DWmJs-Up.js";import{a as $}from"./atelier-iilNqFe0.js";import{p as T}from"./porcelain-BRmjHRbs.js";import{T as ee,s as I}from"./timeline-byPL3sGL.js";import{s as H,t as oe,a as te}from"./strategy-R_jplcBX.js";import{G as ae,s as re,T as ie,P as ne,e as se,a as J,g as le,Y as fe,E as pe,o as ce,p as de,V as me,n as ue}from"./three.module-BK8rETvN.js";import"./RoundedBoxGeometry-Evftcc8u.js";import"./brand-tMenolfM.js";import"./desk-BmjkhnGS.js";import"./product-app-BsSwREMD.js";import"./credits-xVfYJFVF.js";import"./upload-CKLJjcPJ.js";import"./use-stage-DmJZUP1W.js";import"./event-CE4VVfSD.js";import"./versions-Dak1U1_M.js";import"./mathematics-B7HCEmU-.js";import"./tracks-JMCjlYLd.js";import"./index-CREeU6o5.js";import"./model-wve1O3uf.js";import"./settings-C0IJAP44.js";import"./editions-D7nK4Q8Q.js";const A=4,ve=2.414,he=.149,ge=.333,E=2.54,be=.237,V=[49,72,177,200,284,307,412,435].map(e=>A*(e/484-.5));function ye(){const e=new le,i=A/2,r=he,n=-2.265,o=.062;e.moveTo(-i+o,r),e.lineTo(i-o,r),e.quadraticCurveTo(i,r,i,r-o),e.lineTo(i,n+o),e.quadraticCurveTo(i,n,i-o,n),e.lineTo(-i+o,n),e.quadraticCurveTo(-i,n,-i,n+o),e.lineTo(-i,r-o),e.quadraticCurveTo(-i,r,-i+o,r);for(const a of V){const s=new fe;s.absarc(a,0,.063,0,Math.PI*2,!1),e.holes.push(s)}return new pe(e,{depth:.115,bevelEnabled:!1,steps:1,curveSegments:8})}function we(){return new J({uniforms:{time:{value:0}},toneMapped:!1,vertexShader:`
      uniform float time;
      varying vec3 colour;
      void main() {
        vec3 n=normalize(normalMatrix * mat3(instanceMatrix) * normal);
        float fresnel=pow(1.-abs(n.z),2.);
        vec3 key=normalize(vec3(-.48+.07*sin(time*.89),.53,.81));
        float a=pow(max(0.,dot(n,key)),12.);
        float b=pow(max(0.,dot(n,normalize(vec3(.71,.2,.77)))),22.);
        float flag=pow(max(0.,1.-abs(n.y+.18)),11.);
        colour=vec3(.39,.405,.42)*(.51+.30*n.y+.20*n.z)
          + vec3(1.,.945,.84)*(.88*a) + vec3(.79,.85,1.)*(.92*b)
          - vec3(.19)*flag + .27*fresnel;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,fragmentShader:`
      varying vec3 colour;
      void main() {
        gl_FragColor=vec4(clamp(colour,.03,1.),1.);
        #include <colorspace_fragment>
      }
    `})}function U(e,i){e.clearRect(0,0,484,292),e.save();const r=e.createLinearGradient(0,0,350,380);r.addColorStop(0,"#fffefa"),r.addColorStop(.55,"#faf9f4"),r.addColorStop(1,"#eeeae1"),e.beginPath(),e.roundRect(0,0,484,292,8),e.clip(),e.fillStyle=r,e.fillRect(0,0,484,292);const n=e.createLinearGradient(0,0,0,55);n.addColorStop(0,"rgba(63,47,38,.22)"),n.addColorStop(.22,"rgba(63,47,38,.105)"),n.addColorStop(1,"rgba(63,47,38,0)"),e.fillStyle=n,e.fillRect(0,0,484,55);for(const o of V){const a=(o/A+.5)*484,s=e.createRadialGradient(a,18,3,a+2.5,23,17);s.addColorStop(0,"rgba(49,39,30,.59)"),s.addColorStop(.39,"rgba(60,48,35,.18)"),s.addColorStop(1,"rgba(60,48,35,0)"),e.fillStyle=s,e.fillRect(a-18,0,39,41),e.save(),e.globalCompositeOperation="destination-out",e.beginPath(),e.arc(a,18,7.5,0,Math.PI*2),e.fillStyle="#000",e.fill(),e.restore()}e.textBaseline="alphabetic",e.textAlign="left",e.fillStyle="#1e2128",e.font='800 79px "Orbit Manrope", sans-serif',e.letterSpacing="-5px",e.fillText(i.span,30,123,246),e.textAlign="right",e.letterSpacing="-.8px",e.fillStyle="#c13b27",e.font='700 31px "Orbit Manrope", sans-serif',e.fillText(i.monthName,452,88,166),e.fillStyle="#272830",e.font='700 23px "Orbit Manrope", sans-serif',e.fillText(i.yearLabel,451,122),e.fillStyle="#cdcbc5",e.fillRect(33,144,417,1.3),e.textAlign="center";for(const[o,a]of i.week.entries())e.fillStyle=a.weekend?"#bd3827":"#292a30",e.font='600 17px "Orbit Manrope", sans-serif',e.fillText(a.name,49+o*64,171),e.font='750 25px "Orbit Manrope", sans-serif',e.fillText(String(a.day),49+o*64,205);e.textAlign="left",e.fillStyle=i.deficit?"#b13120":"#25262c",e.font='700 21px "Orbit Manrope", sans-serif',e.letterSpacing="-.42px",e.fillText(i.scale,34,246,414),e.restore()}function W(e,i){const r=document.createElement("canvas");r.width=968,r.height=584;const n=r.getContext("2d");if(!n)throw new Error("Печать недоступна");n.scale(2,2),U(n,e);const o=new ce(r);o.colorSpace=de,o.anisotropy=2;const a=new J({side:ue,toneMapped:!1,uniforms:{ink:{value:o},arc:{value:new me},light:{value:0},shade:{value:0},ratio:{value:i},over:{value:e.deficit?1:0}},vertexShader:`
      varying vec2 paper;
      varying float wash;
      uniform vec4 arc;
      uniform float light;
      void main(){
        float s=(1.-uv.y)*2.414-.149;
        float a=arc.z, k=arc.w;
        float theta=a-k*s;
        float mid=(a+theta)*.5;
        float halfArc=k*s*.5;
        float travel=abs(halfArc)<.001?s:s*(sin(halfArc)/halfArc);
        vec3 warped=vec3(position.x,arc.x-travel*cos(mid),arc.y+travel*sin(mid));
        vec3 n=normalize(normalMatrix * vec3(0.,sin(theta),cos(theta)));
        wash=.80+.25*max(0.,dot(n,normalize(vec3(-.48+.08*sin(light*.82),.54,.8))));
        paper=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(warped,1.);
      }
    `,fragmentShader:`
      varying vec2 paper;
      varying float wash;
      uniform sampler2D ink;
      uniform float ratio, over, shade;
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec4 printed=texture2D(ink,paper);
        if(printed.a<.47)discard;
        vec2 point=vec2(paper.x,1.-paper.y)*vec2(484.,292.);
        vec2 d=vec2(point.x-242.,point.y-262.);
        float rail=length(d-vec2(clamp(d.x,-204.,204.),0.));
        if(rail<5.){
          float width=max(fwidth(point.x),.65);
          float fraction=ratio>0.?1.-smoothstep(34.+416.*ratio-width,34.+416.*ratio+width,point.x):0.;
          vec3 tone=mix(vec3(.87,.098,.047),vec3(.52,.037,.012),over);
          vec3 marker=mix(vec3(.715,.687,.64),tone,fraction);
          printed.rgb=mix(printed.rgb,marker,1.-smoothstep(3.,4.7,rail));
        }
        vec3 pigment=gl_FrontFacing?printed.rgb:vec3(.946,.926,.867);
        float fibre=(grain(floor(paper*vec2(968.,584.)))-.5)*.021;
        float falloff=shade*(.46+.54*paper.y);
        gl_FragColor=vec4(pigment*(wash+fibre-falloff),1.);
        #include <colorspace_fragment>
      }
    `});let s=e;const m=new ee(i);function h(){U(n,s),o.needsUpdate=!0}return{mat:a,reprint:h,set(f,g){H(s,f)||(s=f,h(),a.uniforms.over.value=f.deficit?1:0),g||f.fill==null?m.jump(f.fill??0):m.to(f.fill,.34)},pose(f,g,S,q,z,x){const p=te(f);return a.uniforms.arc.value.set(E+p.y,p.z+x,p.alpha,p.bend),a.uniforms.shade.value=z,a.uniforms.ratio.value=m.tick(g,q),a.uniforms.light.value=S,m.moving},dispose(){o.dispose(),r.width=r.height=1}}}function Me(e){return(i,r,n)=>{const o=$(),a=new ae,s=T(3158329,.11,24),m=T(4737361,.22,29),h=T(16447729),f=T(14736079),g=T(16366935),S=we(),q=ye(),z=new re().makeRotationY(Math.PI/2),x=new ie(be,.032,11,48).applyMatrix4(z).scale(1,1.3,1);o.copies(a,x,S,V.map(t=>[t,E,0])),o.box(a,s,[4.17,.071,1.906],[0,.056,0],.028),o.box(a,m,[4.12,.015,1.756],[0,.1,0],.007);for(const t of[-1,1]){const l=o.group(a,0,E,0);l.rotation.x=-t*ge,o.box(l,s,[4.17,2.733,.084],[0,-1.245,.054*t],.032);const R=o.mesh(l,q,f,0,0,t*.109);t===-1&&(R.rotation.y=Math.PI);const k=o.block([3.97,.003,.012],.001);o.copies(l,k,h,Array.from({length:3},(d,M)=>[0,-2.265-.001,(.128+M*.035)*t]));const C=o.block([.004,2.27,.011],.002);if(o.copies(l,C,h,[-1,1].flatMap(d=>Array.from({length:4},(M,v)=>[d*2.002,-1.057,(.12+v*.027)*t]))),t>0)for(const[d,M]of[o.red,g,o.blue].entries())o.box(l,M,[.416,.206,.032],[1.974,-.51-.32*d,.174-.011*d],.016)}const p=Z(5.58,3.8,.32);p.position.set(.085,.003,.085),p.rotation.x=-Math.PI*.5,a.add(p);for(const t of[-1,1]){const l=p.clone();l.position.set(.02,.009,.9*t),l.scale.set(.958,.16,1),a.add(l)}const j=new ne(A,ve,1,44),u=W(r,r.fill??0),b=W(r,r.fill??0),K=o.mesh(a,j,u.mat),_=o.mesh(a,j,b.mat);K.frustumCulled=_.frustumCulled=!1,_.visible=!1;let y=r,w=0,c=1,D=!0;const F=new se,L=.384,G=.16;return document.fonts?.status==="loading"&&document.fonts.ready.then(()=>{D&&(u.reprint(),b.reprint(),n())}),{root:a,materials:[...o.materials,s,m,h,f,g,S],set(t){if(H(y,t))return!1;const l=oe(y,t);l?(w=l,c=0,u.set(w>0?t:y,!0),b.set(w>0?y:t,!0)):(c<1&&w<0?b:u).set(t,!1),y=t},pose({camera:t,width:l,height:R,dt:k,seconds:C,still:d}){const M=c;c=d?1:Math.min(1,c+k/.74),M<1&&c===1&&w<0&&u.set(y,!0);const v=c<1,P=w<0?1-c:c;_.visible=v;const Q=v?Math.sin(Math.PI*I(P)):0,X=u.pose(0,k,C,d,.18*Q,0);v&&b.pose(P,k,C,d,0,.009),S.uniforms.time.value=C;const B=v?I((P-.18)/.4)*I((.965-P)/.33):0,Y=1.36+.79*B,N=l/R,O=Math.max(1.785+.84*B,2.64/N);return t.top=O,t.bottom=-O,t.right=N*O,t.left=-t.right,F.set(Math.sin(L)*Math.cos(G),Math.sin(G),Math.cos(L)*Math.cos(G)),t.position.copy(F).multiplyScalar(12),t.position.y+=Y,t.lookAt(0,Y,0),t.updateProjectionMatrix(),v||X},dispose(){D=!1,u.dispose(),b.dispose()}}}}const Ye=Me();export{Ye as calendar,Me as calendarAt};
