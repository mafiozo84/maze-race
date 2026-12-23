/* The ten playable characters, built in code with three.js. No asset files.
   create(id) -> { id, info, root, head, neck, spine, body, AL, AR, LL, LR, update(state, dt) }
   state = { t: seconds, sp: speed in units/s, yaw, vy: turn speed, look: 0..1 (idle looking around) }
   The caller places root (position, rotation.y, scale). Each one is about 2 units tall and faces +z. */
import * as T from "three";
const {sin,cos,abs,max,min,PI,floor,sqrt,exp,hypot}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hash=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)};
const noise=(x,y)=>{const i=floor(x),j=floor(y),u=ss(0,1,x-i),v=ss(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)};
const n3=(q,k)=>(noise(q[0]*k+31,q[1]*k)+noise(q[2]*k-17,q[1]*k+9))/2;
const near=(c,t,k,dt)=>c+(t-c)*(1-exp(-k*dt));
const rgb=h=>[h>>16&255,h>>8&255,h&255],mc=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)],mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const css=(h,a=1)=>`rgba(${h>>16&255},${h>>8&255},${h&255},${a})`;

/* speed is the planned 1..5 rating; walk and run are units per second */
const V={1:[.7,1.45],2:[.92,1.9],3:[1.12,2.35],4:[1.38,2.85],5:[1.62,3.4]};
export const CAST=[["mummy","المومياء",4],["tut","توت عنخ آمون",2],["cleopatra","كليوباترا",3],["sphinx","أبو الهول",1],["bastet","باستت",5],["scribe","الكاتب",3],["thoth","تحوت",3],["anubis","أنوبيس",2],["horus","حورس",4],["sobek","سوبك",2]].map(([id,name,speed])=>({id,name,speed,walk:V[speed][0],run:V[speed][1]}));

/* ---------- bandages (the mummy) ---------- */
const band=(nx,ny,nz,d,w)=>{const l=hypot(nx,ny,nz);return{n:[nx/l,ny/l,nz/l],d:d/l,w,tone:.94+rnd()*.1,k:rnd()*50}};
function cover(p,B,sh,rim){let shade=1;
  for(let i=B.length-1;i>=0;i--){const b=B[i],s=b.n[0]*p[0]+b.n[1]*p[1]+b.n[2]*p[2]-b.d,a=abs(s);
    if(a<b.w){const e=b.w-a,al=p[0]*b.n[1]-p[1]*b.n[0]+p[2]*(1-abs(b.n[2]));
      const st=noise(s/b.w*5+b.k,al/b.w*.9)-.5;let c=b.tone*(1+.05*(s/b.w))+st*.09;
      if(e<rim)c*=mix(.8,1.1,ss(0,rim*.6,e));else c*=mix(1.1,1,ss(rim,rim*3,e));
      return{c:c*shade,h:ss(0,rim*1.2,e)}}
    if(a-b.w<sh)shade*=mix(.66,1,sqrt((a-b.w)/sh))}
  return{c:.72*shade,h:0}}
const LUT=c=>{c=clamp((c-.45)/.65,0,1);const A=[140,102,74],M=[236,211,173],H=[255,242,214];return c<.72?A.map((v,i)=>mix(v,M[i],c/.72)):M.map((v,i)=>mix(v,H[i],(c-.72)/.28))};
const canv=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
const tex=(cv,srgb=1)=>{const t=new T.CanvasTexture(cv);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=4;return t};

/* a surface from fn(u,v)->[x,y,z]; coloured by bandages (B) or by paint(q,u,v)->[r,g,b,height] */
function grid(fn,nu,nv,move,open){const P=[],U=[],I=[],n=new T.Vector3;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,q=fn(u,v);move?.(q,v);P.push(...q);U.push(u,v)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;I.push(a,a+1,b,b,a+1,b+1)}
  const g=new T.BufferGeometry;g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setAttribute("uv",new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  if(!open){const N=g.attributes.normal;for(let j=0;j<=nv;j++){const a=j*(nu+1),b=a+nu;n.set(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,n.x,n.y,n.z);N.setXYZ(b,n.x,n.y,n.z)}}
  return g}
function surf(fn,nu,nv,{B,paint,k=1,sh=.04,rim=.012,puff=.012,tw=256,th=256,face,open,rough=.82,metal=0,bump,glow}={}){
  const n=new T.Vector3,g=grid(fn,nu,nv,B&&((q,v)=>{const r=cover(q.map(x=>x*k),B,sh,rim).h*puff,f=face?face(q):-1,c=fn.c?fn.c(v):[0,q[1],0];
    n.set(q[0]-c[0],q[1]-c[1],q[2]-c[2]).normalize();const m=r-ss(-.015,.09,f)*.05;q[0]+=n.x*m;q[1]+=n.y*m;q[2]+=n.z*m}),open);
  const ca=canv(tw,th),cb=canv(tw,th),xa=ca.getContext("2d"),xb=cb.getContext("2d"),da=xa.createImageData(tw,th),db=xb.createImageData(tw,th);
  let em,ce,xe;if(face){ce=canv(tw,th);xe=ce.getContext("2d");em=xe.createImageData(tw,th)}
  for(let y=0;y<th;y++)for(let x=0;x<tw;x++){const u=(x+.5)/tw,v=1-(y+.5)/th,q=fn(u,v),o=(y*tw+x)*4;let c0,c1,c2,h;
    if(B){const r=cover(q.map(t=>t*k),B,sh,rim);[c0,c1,c2]=LUT(r.c);h=r.h}else [c0,c1,c2,h=.5]=paint(q,u,v);
    if(face){const f=face(q);let gl=0;const X=q[0]/.53,Y=(q[1]+.1)/.5,de=min(hypot((X-.32)/.8,Y),hypot((X+.32)/.8,Y));if(q[2]>0)gl=exp(-max(0,de-.11)*8.5);
      const inn=ss(-.004,.004,f),lip=f<0?ss(-.035,0,f):0,dk=.55+.45*ss(0,.07,f);
      c0=mix(mix(c0,150,lip*.22),72*dk,inn);c1=mix(mix(c1,235,lip*.25),56*dk,inn);c2=mix(mix(c2,220,lip*.3),50*dk,inn);h=mix(h,.2,inn);
      const G=gl*inn*.85+lip*.1;em.data.set([30*G,205*G,200*G,255],o)}
    da.data[o]=c0;da.data[o+1]=c1;da.data[o+2]=c2;da.data[o+3]=255;db.data[o]=db.data[o+1]=db.data[o+2]=h*255;db.data[o+3]=255}
  xa.putImageData(da,0,0);xb.putImageData(db,0,0);
  const m=new T.MeshStandardMaterial({map:tex(ca),bumpMap:tex(cb,0),bumpScale:bump??(face?3:1.6),roughness:rough,metalness:metal,side:open?T.DoubleSide:T.FrontSide});
  if(face){xe.putImageData(em,0,0);m.emissiveMap=tex(ce);m.emissive.set(0xffffff)}
  if(paint){m.emissiveMap=m.map;m.emissive.setScalar(.13)}
  return shad(new T.Mesh(g,m))}
const shad=m=>{m.castShadow=m.receiveShadow=true;return m};
/* smooth lathe through [radius,y] points, bottom to top; u=.5 is the front */
function lathe(pts,sx=1,sz=1){const C=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],0)),false,"centripetal"),L=[];for(let i=0;i<=200;i++)L.push(C.getPoint(i/200));
  const g=v=>L[Math.round(clamp(v,0,1)*200)],y0=pts[0][1],y1=pts.at(-1)[1];
  const f=(u,v)=>{const a=(u*2-1)*PI,p=g(v),r=max(.0005,p.x);return[r*sin(a)*sx,p.y,r*cos(a)*sz]};
  f.c=v=>{const p=g(v);return[0,mix(p.y,(y0+y1)/2,p.x<.03?1:.15),0]};return f}
function wraps(y0,y1,step,w,tilt){const B=[];for(let y=y0-step;y<=y1+step;y+=step)B.push(band((rnd()-.5)*tilt,1,(rnd()-.5)*tilt,y,w*(.9+rnd()*.25)));for(let i=B.length-1;i>0;i--)if(rnd()<.35){[B[i],B[i-1]]=[B[i-1],B[i]]}return B}
const Gr=(p,x=0,y=0,z=0)=>{const g=new T.Group;g.position.set(x,y,z);p.add(g);return g};
const add=(p,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);p.add(m);return m};

/* ---------- plain coloured pieces: merged per joint so each joint costs one draw per material ---------- */
const M={s:new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),m:new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.28,emissive:0x5a3200,emissiveIntensity:.35}),g:new T.MeshBasicMaterial({vertexColors:true}),b:new T.MeshStandardMaterial({vertexColors:true,roughness:.32})};
const GOLD=0xf0b545,BRONZE=0xb87840;
const _o=new T.Object3D,_c=new T.Color;
/* put(joint, geometry, colour, [x,y,z], [rx,ry,rz], scale, kind): kind s=matte m=metal g=glowing b=glossy */
function put(p,g,col,pos=[0,0,0],rot=[0,0,0],sc=1,kind="s"){_o.position.set(...pos);_o.rotation.set(...rot);typeof sc=="number"?_o.scale.setScalar(sc):_o.scale.set(...sc);_o.updateMatrix();
  g=g.clone().applyMatrix4(_o.matrix);const n=g.attributes.position.count;
  if(!g.attributes.color){_c.setHex(col);const a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([_c.r,_c.g,_c.b],i*3);g.setAttribute("color",new T.BufferAttribute(a,3))}
  if(!g.index){const ix=[];for(let i=0;i<n;i++)ix.push(i);g.setIndex(ix)}
  if(_o.matrix.determinant()<0){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}}
  ((p.userData.q??={})[kind]??=[]).push(g)}
function flush(root){const all=[];root.traverse(o=>o.userData.q&&all.push(o));
  for(const o of all){for(const k in o.userData.q){const L=o.userData.q[k];let n=0,m=0;for(const g of L){n+=g.attributes.position.count;m+=g.index.count}
    const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),I=new Uint32Array(m);let a=0,b=0;
    for(const g of L){P.set(g.attributes.position.array,a*3);N.set(g.attributes.normal.array,a*3);C.set(g.attributes.color.array,a*3);const ix=g.index.array;for(let i=0;i<ix.length;i++)I[b+i]=ix[i]+a;a+=g.attributes.position.count;b+=ix.length;g.dispose()}
    const g=new T.BufferGeometry;g.setAttribute("position",new T.BufferAttribute(P,3));g.setAttribute("normal",new T.BufferAttribute(N,3));g.setAttribute("color",new T.BufferAttribute(C,3));g.setIndex(new T.BufferAttribute(I,1));
    const e=new T.Mesh(g,M[k]);if(k!="g")shad(e);o.add(e)}delete o.userData.q}}
const SPH=new T.SphereGeometry(1,18,12),SPHs=new T.SphereGeometry(1,10,7),BALL=new T.SphereGeometry(1,28,18),CONE=new T.ConeGeometry(1,1,10).translate(0,.5,0),BOX=new T.BoxGeometry(1,1,1),CYL=new T.CylinderGeometry(1,1,1,16);
const FEA=grid(lathe([[0,0],[.42,.18],[.5,.45],[.34,.8],[0,1.05]],1,.22),12,8);
const cap=(r,l)=>new T.CapsuleGeometry(r,l,4,10);
/* tapered tube through points; rad(s) radius, col(s,angle) colour, flat squashes it */
function tube(pts,rad,col,n=24,m=12,flat=1){const C=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),F=C.computeFrenetFrames(n),P=[],K=[],S=[],I=[],q=new T.Vector3;
  for(let i=0;i<=n;i++){const s=i/n,c=C.getPointAt(s),r=max(.0008,rad(s));for(let j=0;j<=m;j++){const a=j/m*PI*2;q.copy(c).addScaledVector(F.normals[i],cos(a)*r).addScaledVector(F.binormals[i],sin(a)*r*flat);P.push(q.x,q.y,q.z);S.push(s);_c.setHex(typeof col=="number"?col:col(s,a,q));K.push(_c.r,_c.g,_c.b)}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;I.push(a,a+1,b,b,a+1,b+1)}
  const g=new T.BufferGeometry;g.setAttribute("position",new T.Float32BufferAttribute(P,3));g.setAttribute("color",new T.Float32BufferAttribute(K,3));g.setIndex(I);g.computeVertexNormals();
  const N=g.attributes.normal;for(let i=0;i<=n;i++){const a=i*(m+1),b=a+m;q.set(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,q.x,q.y,q.z);N.setXYZ(b,q.x,q.y,q.z)}
  g.userData.s=S;return g}
const ringG=(r,h=.06,t=.02,sz=1)=>grid(lathe([[r-t,-h*.43],[r,-h/2],[r+t*.8,-h*.36],[r+t,0],[r+t*.8,h*.36],[r,h/2],[r-t,h*.43]],1,sz),32,8);

/* ---------- paints ---------- */
const flatP=(hex,o={})=>{const c=rgb(hex),lo=o.lo?rgb(o.lo):mul(c,.8),[y0,y1]=o.y||[-1,1];return q=>{const s=(n3(q,o.k||9)-.5)*(o.n??.12)+(n3(q,38)-.5)*(o.f??.04),t=ss(y0,y1,q[1]);return[...mul(mc(lo,c,.45+.55*t),1+s),.5+s*.5]}};
const scaleP=(hex,belly)=>{const c=rgb(hex),b=belly&&rgb(belly);return(q,u,v)=>{const a=u*2*PI,k=22,X=a*k/PI*.5,Y=q[1]*k,r=floor(Y),X2=X+(r%2)*.5,dx=X2-floor(X2)-.5,dy=Y-r-.5,e=hypot(dx,dy)*.86,h=ss(.52,.34,e),t=.92+hash(floor(X2)%22,r)*.14;
  let o=mul(c,t*mix(.84,1,h)*(1+(n3(q,6)-.5)*.3));if(b){const f=ss(.52,.78,cos(a-PI)),s=q[1]*13,l=ss(.0,.12,abs(s-Math.round(s)));o=mc(o,mul(b,mix(.8,1,l)*(1+(n3(q,9)-.5)*.12)),f);return[...o,mix(h,l,f)]}return[...o,h]}};
const furP=(hex,o={})=>{const c=rgb(hex),lo=rgb(o.lo||hex),d=rgb(o.spot||0x5a3418);return(q,u)=>{const st=noise(q[0]*60+q[2]*40,q[1]*9)-.5;let k=mc(lo,c,ss(-.25,.2,q[1]+(o.up||0)));
  k=mul(k,1+st*.055+(n3(q,7)-.5)*.08);if(o.spot){const s=o.s||11,X=(q[0]+q[2]*.7)*s*1.25,Y=q[1]*s,i=floor(X),j=floor(Y+(i%2)*.5),dx=X-i-.5-(hash(i,j)-.5)*.4,dy=Y+(i%2)*.5-j-.5-(hash(j,i)-.5)*.4,r=.16+hash(i+7,j)*.2,e=hypot(dx,dy*.8)-r;k=mc(k,d,ss(.05,-.04,e)*(hash(i,j+3)<.8?.8:0))}return[...k,.5+st*.4]}};
const stoneP=(hex)=>{const c=rgb(hex);return q=>{const a=noise(q[0]*5+q[2]*3+3,q[1]*5+q[2]*2),b=noise(q[0]*11-q[2]*7,q[1]*10+40),cr=ss(.009,.0,abs(a-.5)*(b>.62?.6:9)),s=(n3(q,30)-.5)*.1+(n3(q,6)-.5)*.16;return[...mul(c,(1+s)*(1-cr*.42)*(.9+.12*ss(-.4,.4,q[1]))),.6+s-cr*.6]}};
const clothP=(hex,o={})=>{const c=rgb(hex),hem=o.hem&&rgb(o.hem);return(q,u,v)=>{const a=u*PI*2,f=sin(a*(o.n||14)+sin(q[1]*14+a*3)*.7)*.5+.5;let k=mul(c,mix(o.d||.84,1.02,f)*(1+(n3(q,16)-.5)*.06));let h=f;if(hem&&v<(o.w||.13)){const e=v/(o.w||.13);k=mul(hem,e<.12||e>.88?.75:1);h=.9}return[...k,h]}};

/* ---------- shared pieces ---------- */
function collar(ch,{n=14,cols=[[0x1d6670,0x4fc0b9]],base="#dd9f34",line="#8a5a1c",hi="#f7cf6e",y=0,s=1,rows=1}={}){const c=canv(1024,128),x=c.getContext("2d");x.fillStyle=base;x.fillRect(0,0,1024,128);const w=1024/n;
  for(let r=0;r<rows;r++)for(let i=0;i<n;i++){const X=i*w+7,H=(51-(rows-1)*3)/rows,Y=55+r*(H+3),co=cols[(i+r)%cols.length],g=x.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,css(co[0]));g.addColorStop(1,css(co[1]));x.fillStyle=line;x.beginPath();x.roundRect(X-3,Y,w-8,H,5);x.fill();x.fillStyle=g;x.beginPath();x.roundRect(X,Y+3,w-14,H-6,4);x.fill()}
  x.fillStyle=hi;x.fillRect(0,112,1024,6);x.fillRect(0,34,1024,9);
  const m=shad(new T.Mesh(grid(lathe([[.10,.485],[.13,.495],[.2,.455],[.262,.40],[.285,.372],[.28,.352],[.25,.36]],1,.93),72,30),new T.MeshStandardMaterial({map:tex(c),roughness:.4,metalness:.2,side:T.DoubleSide})));
  m.rotation.x=.16;m.scale.set(s,1,s);add(ch.spine,m,0,.02+y,0);return m}
/* cloth hanging from the hips; follows the legs when they swing */
function skirt(ch,{y0=.05,y1=-.2,r0=.232,r1=.3,sz=.88,a0=-PI,a1=PI,off=0,nu=60,nv=10,fold=.01,nf=11,hem,paint,tw=512,th=128,rough=.85,metal=0}){
  const fn=(u,v)=>{const a=mix(a0,a1,u),t=1-v,r=mix(r0,r1,t**.75)+off+fold*t*sin(a*nf);return[r*sin(a),mix(y0,y1+(hem?hem(a):0),t),r*cos(a)*sz]};
  const m=surf(fn,nu,nv,{paint:(q,u,v)=>paint(q,u,v),tw,th,open:1,rough,metal,bump:1.2});ch.body.add(m);m.frustumCulled=false;ch.cloth.push({m,b:m.geometry.attributes.position.array.slice(),y0});return m}
/* free-hanging pieces (tails, capes) that wave: way(s,t,state)->[dx,dy,dz] */
function wavy(ch,p,geo,mat,way){const m=shad(new T.Mesh(geo,mat));m.frustumCulled=false;p.add(m);ch.wave.push({m,b:geo.attributes.position.array.slice(),s:geo.userData.s,way});return m}
function cobra(p,pos,s,col=GOLD,kind="m",eye=0x2a1810,rx=0){const g=Gr(p,...pos);g.scale.setScalar(s);g.rotation.x=rx;
  put(g,tube([[0,-.1,.0],[0,.02,.03],[0,.12,.02],[0,.2,.03]],t=>mix(.032,.028,t),col,14,10),col,[0,0,0],[0,0,0],1,kind);
  put(g,grid(lathe([[0,-.09],[.03,-.08],[.07,.01],[.094,.085],[.07,.16],[0,.2]],1,.3),22,14),col,[0,.0,.025],[0,0,0],1,kind);
  put(g,SPH,col,[0,.2,.06],[.25,0,0],[.05,.038,.07],kind);for(const e of[-1,1])put(g,SPHs,eye,[e*.027,.215,.085],[0,0,0],.0105,"b");
  for(let i=0;i<4;i++)put(g,BOX,kind=="m"?0xb87a1c:0xb09468,[0,-.03+i*.035,.05+i*.0015],[0,0,0],[.036,.005,.012],kind)}

/* head: ellipsoid with a width profile, so the front can be found exactly and faces painted on it */
function headDef(R,w=()=>1){const f=(u,v)=>{const a=(u*2-1)*PI,t=v*PI,s=sin(t),y=-cos(t),k=w(y);return[s*sin(a)*R[0]*k,y*R[1],s*cos(a)*R[2]*k]};f.c=()=>[0,0,0];
  return{R,w,f,z(x,y){const Y=clamp(y/R[1],-.999,.999),k=w(Y),X=x/(R[0]*k);return sqrt(max(.0004,1-X*X-Y*Y))*R[2]*k}}}
const human=y=>1+.17*exp(-(((y+.62)/.34)**2));
/* flat drawing projected on the front of the head, in head units with y up; the eyes-closed copy is used for blinking */
function faceArt(ch,D,draw,{x=.44,y0=-.46,y1=.36,lift=.004,size=900}={}){const W=size,H=Math.round(size*(y1-y0)/(2*x)),mk=closed=>{const c=canv(W,H),g=c.getContext("2d"),k=W/(2*x);g.setTransform(k,0,0,-k,W/2,y1*k);g.lineCap=g.lineJoin="round";draw(g,closed);return tex(c)};
  const geo=grid((u,v)=>{const X=mix(-x,x,u),Y=mix(y0,y1,v),e=hypot(X/D.R[0],Y/D.R[1]),q=min(1,.965/max(.001,e));return[X*q,Y*q,D.z(X*q,Y*q)+lift]},44,40,null,1);
  const A=mk(0),B=mk(1),m=new T.Mesh(geo,new T.MeshStandardMaterial({map:A,transparent:true,depthWrite:false,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2}));m.receiveShadow=true;m.renderOrder=1;ch.head.add(m);ch.blink=c=>{m.material.map=c?B:A}}
const ell=(g,x,y,rx,ry,f,rot=0)=>{g.fillStyle=f;g.beginPath();g.ellipse(x,y,rx,ry,rot,0,PI*2);g.fill()};
const line=(g,p,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=4)g.quadraticCurveTo(p[i],p[i+1],p[i+2],p[i+3]);g.stroke()};
const poly=(g,p,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=4)g.quadraticCurveTo(p[i],p[i+1],p[i+2],p[i+3]);g.fill()};
function glowDot(g,x,y,r,c,a=.5){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,css(c,a));q.addColorStop(1,css(c,0));g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill()}
/* one eye, mirrored for the other side: outer corner is +x */
function eye(g,s,o,closed){const{x=.195,y=-.13,rx=.115,ry=.085,ir=.07,iris=[0x6b3f20,0x2e180c],pup=.036,slit,lid=0,skin=0xb9784c,ink=0x24140e,wing=0,lash=.02,tilt=.0,white="#fffaf2",low=.3}=o;
  g.save();g.translate(s*x,y);g.scale(s,1);g.rotate(tilt);
  if(closed){ell(g,0,0,rx*1.02,ry*1.02,css(skin));line(g,[-rx,.005,0,-ry*1.1,rx,.012],lash,css(ink))}
  else{ell(g,0,-.004,rx*1.05,ry*1.07,css(ink,.55));g.save();g.beginPath();g.ellipse(0,0,rx,ry,0,0,PI*2);g.clip();g.fillStyle=white;g.fillRect(-1,-1,2,2);
    const X=-rx*.1;const q=g.createRadialGradient(X,-ir*.35,ir*.1,X,0,ir);q.addColorStop(0,css(iris[0]));q.addColorStop(1,css(iris[1]));ell(g,X,0,ir*1.07,ir*1.07,css(ink));ell(g,X,0,ir,ir,q);
    ell(g,X,0,slit?pup*.62:pup,slit?pup*1.55:pup,"#120a08");ell(g,X-s*ir*.36,ir*.4,ir*.27,ir*.27,"#fff");ell(g,X+s*ir*.35,-ir*.42,ir*.13,ir*.13,"rgba(255,255,255,.75)");
    const sh=g.createLinearGradient(0,ry,0,ry*.2);sh.addColorStop(0,"rgba(40,20,20,.4)");sh.addColorStop(1,"rgba(40,20,20,0)");g.fillStyle=sh;g.fillRect(-1,0,2,1);
    if(lid){const L=ry*(1-2*lid);g.fillStyle=css(skin);g.beginPath();g.moveTo(-1,1);g.lineTo(-1,L);g.quadraticCurveTo(0,L+ry*.18,1,L);g.lineTo(1,1);g.fill();line(g,[-rx,L,0,L+ry*.18,rx,L],lash*.9,css(ink))}g.restore();
    if(!lid){g.strokeStyle=css(ink);g.lineWidth=lash;g.beginPath();g.ellipse(0,0,rx,ry,0,PI*.04,PI*.97);g.stroke()}
    if(low){g.strokeStyle=css(ink,low);g.lineWidth=lash*.5;g.beginPath();g.ellipse(0,0,rx,ry,0,PI,PI*2);g.stroke()}}
  if(wing){poly(g,[rx*.8,ry*.62,rx*1.2,ry*.62,rx*1.05+wing,ry*.75+wing*.35,rx*1.2,ry*.1,rx*.93,-ry*.3],css(ink))}
  g.restore()}
const brow=(g,s,p,c)=>{g.save();g.scale(s,1);poly(g,p,c);g.restore()};
function ears(ch,hex,D,{x=.535,y=-.13,s=1,z=.05}={}){const lo=new T.Color(hex).multiplyScalar(.62).getHex();for(const e of[-1,1]){put(ch.head,SPH,hex,[e*x,y,z],[0,e*-.35,e*-.12],[.045*s,.1*s,.075*s]);put(ch.head,SPH,lo,[e*(x+.022),y,z+.018],[0,e*-.35,e*-.12],[.03*s,.066*s,.046*s])}}
/* standing ear with a hollow front (cat, jackal) */
function bigEar(ch,s,{W=.15,H=.36,D=.07,pos,rot,out,inn,tip,pw=.8}){const fn=(u,v)=>{const a=(u*2-1)*PI,p=(1-v)**pw*(1+.55*v)*(v>.96?.9:1)+.012*(1-v),c=cos(a);return[sin(a)*W*p,v*H,-D*p*(c>0?.35*c:-c*-1)*(c>0?1:-1)*(c>0?-1:1)*(c>0?1:1)*1]};
  const f2=(u,v)=>{const q=fn(u,v),a=(u*2-1)*PI,c=cos(a),p=(1-v)**pw*(1+.55*v);q[2]=c>0?-D*p*.5*c:D*p*c;return q};
  const O=rgb(out),I=rgb(inn),Tt=rgb(tip??out),m=surf(f2,36,18,{paint:(q,u,v)=>{const a=(u*2-1)*PI,c=cos(a),e=ss(.42,.62,c*(1-ss(.72,.93,v)));let k=mc(O,Tt,ss(.55,.95,v));k=mc(k,mul(I,mix(.62,1.05,ss(0,.7,v))),e);return[...mul(k,1+(noise(q[0]*50,q[1]*8)-.5)*.1),mix(.6,.35,e)]},tw:128,th:128});
  m.scale.x=s;if(s<0){m.material.side=T.DoubleSide}m.position.set(s*pos[0],pos[1],pos[2]);m.rotation.set(rot[0],s*rot[1],s*rot[2],"ZYX");ch.head.add(m);return m}
/* striped royal headcloth; o.paint decides the stripes */
function nemes(ch,{A,B,edge=GOLD,worn=0,s=1,dome=.555,flare=.1,drop=-.4,openA=1.5,n=.075,front=.15,band=1}){const a=rgb(A),b=rgb(B),e=rgb(edge);
  const oa=y=>y<front-.004?openA-.25*ss(front-.02,front-.0,y):0,W=y=>{const Y=clamp(y/dome,0,.9999);return y>0?dome*sqrt(1-Y*Y):dome+flare*ss(0,-.27,y)-.05*ss(-.3,-.42,y)},Z=y=>y>0?W(y):mix(dome,dome-.025,ss(0,-.35,y));
  const fn=(u,v)=>{const y=v<.5?mix(drop,front-.006,v/.5):v<.54?mix(front-.006,front,(v-.5)/.04):mix(front,dome*.9995,sin((v-.54)/.46*PI/2)),o=oa(y),g=mix(o,2*PI-o,u);return[sin(g)*W(y)*-1,y,cos(g)*Z(y)]};
  const stripe=(k,q)=>{const t=k-floor(k),i=floor(k)&1,l=min(t,1-t);let c=mul(i?a:b,mix(.72,1,ss(0,.12,l)));if(worn){const w=ss(.5,.62,n3(q,5)+(n3(q,17)-.5)*.35);c=mc(c,mul(rgb(0xdcc08c),.9+n3(q,20)*.2),w)}return[...c,ss(0,.15,l)]};
  const m=surf(fn,84,54,{open:1,tw:768,th:512,rough:worn?.85:.5,metal:worn?0:.12,paint:(q,u,v)=>{const y=q[1],o=oa(y),d=min(u,1-u)*(2*PI-2*o)*W(y);if(y<front&&d<.028)return[...mul(e,.95),.9];const bend=.1*ss(0,.4,abs(q[0]));return y>-.0+bend*.0?(abs(y)<.012?[...mul(e,.8),.4]:stripe((q[0])/n+100.5,q)):stripe(y/(n*.86)+100,q)}});
  ch.head.add(m);
  for(const k of[-1,1]){const l=surf(lathe([[0,-.25],[.088,-.245],[.1,-.1],[.135,.08],[.15,.2],[0,.23]],1,.2),26,22,{tw:128,th:256,rough:worn?.85:.5,paint:(q,u,v)=>v<.09?[...e,.8]:stripe(q[1]/(n*.86)+100,q)});l.position.set(k*.41*s,-.36,.17);l.rotation.set(-.28,k*.5,k*-.3);ch.head.add(l)}
  /* forehead band */
  const f=(u,v)=>{const g=(u*2-1)*1.62,y=front+.0+v*.075-.13*ss(1.05,1.62,abs(g)),r=W(y)+.012+.012*sin(v*PI);return[sin(g)*r,y,cos(g)*(Z(y)+.012+.012*sin(v*PI))]};if(band)put(ch.head,grid(f,50,6,null,1),edge,[0,0,0],[0,0,0],1,worn?"s":"m")}

/* ---------- body shared by the nine new characters; same joints as the mummy so all walk with one animation ---------- */
function frame(cfg){const ch={cloth:[],wave:[],cfg},root=ch.root=new T.Group;ch.body=Gr(root,0,.44,0);ch.spine=Gr(ch.body);
  const{nY=.5,hY=.435,shX=.205,shY=.335,hipX=.118,ar=1,as=1,lr=1,hand,foot="human",footC,claw,torso,armP,legP,shin,torsoSz=.84,armRest}=cfg;ch.nY=nY;
  ch.neck=Gr(ch.spine,0,nY,0);ch.head=Gr(ch.neck,0,hY,0);
  if(torso)add(ch.spine,surf(lathe(torso,1,torsoSz),56,40,{paint:cfg.torsoP,tw:384,th:320,rough:cfg.torsoR??.8,metal:cfg.torsoM||0}));
  const R=(p,k)=>p.map(([r,y])=>[r*k,y]);
  const mk=(pts,k,paint)=>{const m=surf(lathe(R(pts,k)),30,22,{paint,tw:192,th:128});return m};
  const up=mk([[0,-.2],[.06,-.19],[.08,-.13],[.09,-.04],[.088,.03],[.05,.085],[0,.095]],ar,armP),lo=mk([[0,-.18],[.055,-.17],[.066,-.12],[.076,-.04],[.07,.03],[0,.06]],ar,armP);
  const inst=(m)=>shad(new T.Mesh(m.geometry,m.material));
  const arm=s=>{const sh=Gr(ch.spine,s*shX,shY,0);sh.scale.setScalar(as);sh.add(inst(up));const el=Gr(sh,0,-.15,0);el.add(inst(lo));const h=Gr(el,0,-.2,0);
    put(h,SPH,hand,[0,-.008,0],[0,0,0],[.056*ar,.07,.074*ar]);[-.045,0,.045].forEach(z=>{put(h,cap(.024,.045),hand,[-s*.006,-.082+abs(z)*.2,z*ar],[-z*3,0,-s*.25]);if(claw)put(h,CONE,claw,[-s*.02,-.118+abs(z)*.2,z*ar],[PI-z*3,0,-s*.25],[.014,.04,.014],"b")});
    put(h,cap(.024,.04),hand,[-s*.045,-.03,.06*ar],[-.6,0,-s*.5]);return{sh,el,h}};
  const th=mk([[0,-.25],[.07,-.24],[.094,-.17],[.11,-.07],[.116,.0],[.08,.07],[0,.09]],lr,legP),sn=shin?surf(lathe(shin.pts),18,14,{paint:shin.paint||legP,tw:96,th:96}):mk([[0,-.2],[.072,-.19],[.08,-.13],[.09,-.05],[.088,.02],[0,.06]],lr,legP);
  const leg=s=>{const hip=Gr(ch.body,s*hipX,-.01,0);hip.add(inst(th));const kn=Gr(hip,0,-.19,0);kn.add(inst(sn));const ft=Gr(kn,0,-.18,0),fc=footC??hand;
    if(foot=="bird"){for(const a of[-.55,0,.55]){put(ft,tube([[0,-.005,.01],[sin(a)*.07,.0,.02+cos(a)*.07],[sin(a)*.15,-.032,.02+cos(a)*.15]],t=>mix(.034,.024,t),fc,8,8),fc);put(ft,CONE,claw,[sin(a)*.155,-.03,.02+cos(a)*.155],[PI/2+.35,0,0,],[.018,.055,.018],"b")}
      put(ft,tube([[0,0,0],[0,-.02,-.05],[0,-.036,-.09]],t=>mix(.03,.02,t),fc,6,8),fc);put(ft,CONE,claw,[0,-.036,-.085],[-PI/2-.2,0,0],[.015,.045,.015],"b");put(ft,SPHs,fc,[0,.0,.005],[0,0,0],[.045,.045,.05])}
    else{const k=foot=="paw"?1.16:foot=="croc"?1.2:1,f=(u,v)=>{const a=(u*2-1)*PI,t=v*PI,r=sin(t),z=cos(a)*r,x=sin(a)*r,y=-cos(t);return[x*.088*k*(1+.16*z),max(-.052,y*.08*(1-.22*z)),z*.135*k+.045]};put(ft,grid(f,26,14),fc);
      const n=foot=="human"?5:3;for(let i=0;i<n;i++){const e=(i-(n-1)/2)/((n-1)/2),big=foot=="human"?(i==(s>0?0:n-1)?.029:.021):.04;put(ft,SPHs,fc,[e*.068*k,-.052+big*.8,.16*k-(foot=="human"?-.004:.012)-abs(e)*.03],[0,0,0],[big,big*.9,big*1.15]);if(claw&&foot!="human")put(ft,CONE,claw,[e*.074*k,-.03,.16*k+.035-abs(e)*.03],[PI/2+.3,0,0],[.015,.045,.015],"b")}
      if(foot=="human"&&cfg.sandal){put(ft,CYL,0xc08a2e,[0,-.056,.055],[0,0,0],[.102,.016,.17],"m");put(ft,new T.TorusGeometry(.078,.011,6,20,PI),GOLD,[0,-.03,.1],[0,0,0],[1,.92,1.6],"m");put(ft,ringG(.076,.03,.012),GOLD,[0,.05,-.005],[0,0,0],1,"m")}}
    return{hip,kn,ft}};
  ch.AL=arm(-1);ch.AR=arm(1);ch.LL=leg(-1);ch.LR=leg(1);ch.eyes=[];return ch}
const TORSO=[[0,-.12],[.13,-.105],[.212,-.02],[.218,.08],[.2,.18],[.212,.31],[.17,.41],[.085,.465],[.08,.54]];
const cuffs=(ch,col=GOLD,o={})=>{for(const A of[ch.AL,ch.AR]){put(A.el,ringG(.074*(o.k||1),o.h||.055,.018),col,[0,-.12,0],[0,0,0],1,"m");if(o.up)put(A.sh,ringG(.088*(o.k||1),.04,.014),col,[0,-.075,0],[0,0,0],1,"m")}};
const belt=(ch,col,y=.05,r=.228,h=.065,kind="m")=>put(ch.body,ringG(r,h,.018,.88),col,[0,y,0],[0,0,0],1,kind);

/* ---------- the cast ---------- */
const make={
mummy(){seed=7;const ch={cloth:[],wave:[],nY:.5,cfg:{armZ:.6,look:.42}},root=ch.root=new T.Group,body=ch.body=Gr(root,0,.44,0),spine=ch.spine=Gr(body);
  const gold=new T.MeshStandardMaterial({color:0xe0a030,roughness:.36,metalness:.45,emissive:0x5a3200,emissiveIntensity:.35});
  {const B=wraps(-.12,.5,.085,.075,.35);B.push(band(.75,1,0,.17,.075),band(-.6,1,.1,.24,.07),band(.05,1,0,.10,.062));
   add(spine,surf(lathe([[0,-.12],[.13,-.105],[.215,-.02],[.232,.08],[.222,.2],[.215,.32],[.17,.42],[.09,.475],[.085,.52]],1,.84),72,56,{B,tw:512,th:384,sh:.022,rim:.009}))}
  collar(ch);
  const neck=ch.neck=Gr(spine,0,.5,0),head=ch.head=Gr(neck,0,.49,0),R=[.53,.5,.52];
  const faceF=q=>{if(q[2]<0)return-1;const x=q[0]/R[0],y=q[1]/R[1],a=abs(x),top=.14-.36*a**3-.17*max(0,1-abs(x-.02)/.3)**1.25,bot=-.44+.25*x*x+.05*exp(-x*x*22);return min(top-y,y-bot,(.8-a)*.8)};
  {const B=[];for(let i=0;i<8;i++)B.push(band((rnd()-.5)*.5,1,(rnd()-.5)*.4,-.95+i*.27,.19));
   B.push(band(.35,1,.35,-.62,.15),band(-.4,1,.45,-.5,.15),band(.25,1,.5,-.27,.15),band(-.35,1,.1,.9,.17),band(.5,1,-.35,.78,.17),band(-.55,1,-.25,.62,.17),band(-.18,1,-.45,.36,.17),band(-.5,1,-.3,.4,.15),band(.12,1,-.38,-.02,.165));
   const f=(u,v)=>{const a=(u*2-1)*PI,t=v*PI,s=sin(t),y=-cos(t),w=1+.035*ss(-.2,.5,y)-.03*ss(-.2,-1,y);return[s*sin(a)*R[0]*w,y*R[1],s*cos(a)*R[2]*w]};f.c=()=>[0,0,0];
   add(head,surf(f,160,110,{B,k:1.92,tw:1024,th:640,sh:.075,rim:.022,puff:0,face:faceF}))}
  const eyeM=new T.MeshBasicMaterial({color:0x86fff2});ch.eyes=[-1,1].map(s=>{const e=add(head,new T.Mesh(new T.SphereGeometry(1,28,20),eyeM),s*.168,-.098,.452);e.scale.set(.062,.095,.02);e.rotation.y=s*.34;e.rotation.x=.2;e.userData.h=.095;return e});
  const armB=()=>wraps(-.3,.1,.062,.044,.6);
  const arm=s=>{const sh=Gr(spine,s*.205,.335,0);add(sh,surf(lathe([[0,-.2],[.06,-.19],[.082,-.13],[.092,-.04],[.088,.03],[.05,.085],[0,.095]]),36,28,{B:armB(),sh:.02,rim:.006,puff:.008}));
    const el=Gr(sh,0,-.15,0);add(el,surf(lathe([[0,-.18],[.055,-.17],[.07,-.12],[.078,-.04],[.07,.03],[0,.06]]),36,28,{B:armB(),sh:.02,rim:.006,puff:.008}));
    put(el,ringG(.09,.06,.012),GOLD,[0,-.115,0],[0,0,0],1,"m");
    const h=Gr(el,0,-.2,0);add(h,surf(lathe([[0,-.075],[.045,-.07],[.073,-.03],[.07,.02],[.045,.055],[0,.06]],.8,1.08),28,20,{B:wraps(-.08,.06,.042,.03,.7),sh:.014,rim:.005,puff:.005,tw:128,th:128}));
    const fg=lathe([[0,-.05],[.02,-.045],[.028,-.02],[.027,.02],[0,.045]]),fm=surf(fg,14,12,{B:wraps(-.05,.05,.028,.02,.4),sh:.01,rim:.004,puff:.002,tw:64,th:64});
    [-.045,0,.045].forEach((z,i)=>{const f=add(h,i?fm.clone():fm,-s*.006,-.082+abs(z)*.2,z);f.rotation.set(-z*3,0,-s*.25)});
    const th=add(h,fm.clone(),-s*.045,-.03,.06);th.rotation.set(-.6,0,-s*.5);return{sh,el,h}};
  const leg=s=>{const hip=Gr(body,s*.118,-.01,0);add(hip,surf(lathe([[0,-.25],[.075,-.24],[.1,-.17],[.114,-.07],[.118,.0],[.08,.07],[0,.09]]),40,30,{B:wraps(-.3,.1,.066,.047,.6),sh:.022,rim:.007,puff:.009}));
    const kn=Gr(hip,0,-.19,0);add(kn,surf(lathe([[0,-.2],[.08,-.19],[.094,-.13],[.098,-.05],[.09,.02],[0,.06]]),40,26,{B:wraps(-.22,.08,.066,.047,.6),sh:.022,rim:.007,puff:.009}));
    const ft=Gr(kn,0,-.18,0),f=(u,v)=>{const a=(u*2-1)*PI,t=v*PI,r=sin(t),z=cos(a)*r,x=sin(a)*r,y=-cos(t);return[x*.095*(1+.12*z),max(-.052,y*.088*(1-.18*z)),z*.145+.045]};f.c=()=>[0,0,.045];
    const B=[];for(let z=-.12;z<.2;z+=.055)B.push(band((rnd()-.5)*.6,.35,1,z,.042));add(ft,surf(f,36,24,{B,sh:.02,rim:.006,puff:.007}));return{hip,kn,ft}};
  ch.AL=arm(-1);ch.AR=arm(1);ch.LL=leg(-1);ch.LR=leg(1);
  const c=canv(256,64),x=c.getContext("2d"),d=x.createImageData(256,64);for(let j=0;j<64;j++)for(let i=0;i<256;i++){const e=min(j,63-j)/64,r=LUT((.93+(noise(j/7,i/60)-.5)*.13)*(e<.05?.82:e<.1?1.08:1));d.data.set([...r,255],(j*256+i)*4)}x.putImageData(d,0,0);
  const ribM=new T.MeshStandardMaterial({map:tex(c),roughness:.85,side:T.DoubleSide,emissive:0x8a6c4c,emissiveIntensity:.75}),NS=22;
  const tails=[[.74,.17,.12,0],[.62,.155,-.8,1.9]].map(([len,w,drop,ph])=>{const g=new T.BufferGeometry,p=new Float32Array((NS+1)*9),uv=[],ix=[];for(let i=0;i<=NS;i++){for(let k=0;k<3;k++)uv.push(i/NS,k/2);if(i<NS)for(let k=0;k<2;k++){const a=i*3+k;ix.push(a,a+3,a+1,a+1,a+3,a+4)}}
    g.setAttribute("position",new T.BufferAttribute(p,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(ix);const m=new T.Mesh(g,ribM);m.castShadow=true;m.frustumCulled=false;head.add(m);return{g,p,len,w,drop,ph}});
  add(head,surf(lathe([[0,-.07],[.05,-.055],[.066,0],[.05,.055],[0,.07]]),24,16,{B:wraps(-.07,.07,.05,.034,.8),sh:.014,rim:.005,puff:.004,tw:128,th:128}),-.17,-.24,-.40);
  ch.extra=(t,S,w)=>{const go=clamp(S.sp/2,0,1),turn=-clamp((S.vy||0)*.35,-1.1,1.1);for(const a of tails){let x=-.18,y=-.24,z=-.42,ds=a.len/NS;
    for(let i=0;i<=NS;i++){const s=i/NS,wv=sin(t*(2.6+go*5)-s*5.5+a.ph),pitch=mix(a.drop,.12+a.drop*.18,go)+wv*(.35+.35*s)*(.7+.3*go)-(1-go)*.12,yaw=PI+mix(.75,.12,go)+turn*s*1.3+sin(t*1.7+a.ph-s*2)*.12,cx=sin(yaw)*cos(pitch),cz=cos(yaw)*cos(pitch),W=a.w*(.75+.25*ss(0,.2,s))/2,tw=.75+.25*sin(t*1.3+s*3+a.ph);
      for(let k=0;k<3;k++){const q=(k-1)*W,o=(i*3+k)*3,cut=(i==NS&&k==1)?-.04:0;a.p[o]=x+cos(yaw)*q*tw*.7+cx*cut;a.p[o+1]=y+q*.9;a.p[o+2]=z-sin(yaw)*q*tw*.7+cz*cut}
      x+=cx*ds;y+=sin(pitch)*ds;z+=cz*ds}a.g.attributes.position.needsUpdate=true;a.g.computeVertexNormals()}};
  return ch},

tut(){const SK=0xdb9a6a,LO=0xc07c50,sk=flatP(SK,{lo:LO,y:[-.3,.3],n:.07});
  const ch=frame({hand:SK,armP:sk,legP:sk,sandal:1,torso:TORSO,armZ:.5,hips:1,gait:{arm:.75,bounce:1.1,lean:-.05,A:.92},
    torsoP:(q,u)=>{const c=sk(q);let k=1;const e=hypot(q[0],(q[1]-.12)*1);if(q[2]>0){k-=.35*ss(.014,.004,e);k-=.12*ss(.008,0,abs(q[1]-.265-abs(q[0])*.15))*ss(.15,.08,abs(q[0]))*ss(.02,.05,abs(q[0]))}return[c[0]*k,c[1]*k,c[2]*k,.5]}});
  const D=headDef([.5,.48,.485],human);add(ch.head,surf(D.f,64,44,{paint:flatP(SK,{lo:LO,y:[-.75,-.1],n:.05}),tw:512,th:384}));
  const S=0xcf8c5c;faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){glowDot(g,s*.27,-.25,.12,0xd9603c,.28);eye(g,s,{skin:S,wing:.085,iris:[0x6a3d1f,0x2c160b],x:.183,y:-.1,ry:.082,rx:.106,ir:.064,lash:.022},c);brow(g,s,[.075,.025,.19,.105,.31,.065,.19,.068,.085,-.005],"#2a160e")}
    line(g,[-.105,-.3,.0,-.36,.11,-.285],.013,"#6e3522");line(g,[.1,-.295,.118,-.285,.125,-.268],.01,"#6e3522");line(g,[-.03,-.375,0,-.385,.03,-.375],.009,"rgba(110,53,34,.5)")});
  put(ch.head,SPH,0xe0a072,[0,-.215,D.z(0,-.215)+.005],[0,0,0],[.045,.034,.042]);ears(ch,SK,D);
  nemes(ch,{A:0x2f58ad,B:0xe6ab3c});cobra(ch.head,[0,.27,.525],1.2,GOLD,"m",0x2a1810,-.12);
  collar(ch,{n:18,cols:[[0x24489a,0x4a78cf]]});cuffs(ch,GOLD,{up:1,h:.1});for(const A of[ch.AL,ch.AR])put(A.el,ringG(.0785,.045,.0165),0x2f58ad,[0,-.12,0],[0,0,0],1,"b");
  skirt(ch,{y1:-.175,r1:.295,paint:clothP(0xf6f4f2,{n:20,d:.84}),fold:.008});belt(ch,GOLD,.05,.234,.09);belt(ch,0x2f58ad,.05,.2375,.045,"b");
  skirt(ch,{a0:-.33,a1:.33,y0:.06,y1:-.235,off:.022,fold:0,nu:10,nv:12,tw:128,th:256,rough:.5,paint:(q,u,v)=>{const e=min(u,1-u);if(e<.13||v<.12)return[...rgb(0xe6ab3c),.9];const s=v*9;return(s-floor(s))<.62?[...rgb(0x2f58ad),.6]:[...rgb(0xe6ab3c),.8]}});
  put(ch.body,BOX,GOLD,[0,.05,.225],[-.05,0,0],[.12,.1,.03],"m");return ch},

cleopatra(){const SK=0xd99566,LO=0xbf794c,sk=flatP(SK,{lo:LO,y:[-.3,.3],n:.07}),W=rgb(0xf8f5f2);
  const ch=frame({hand:SK,armP:sk,legP:sk,sandal:1,torso:TORSO,armZ:.52,gait:{A:.72,sway:1.5,arm:.8,bounce:.7},
    torsoP:(q,u,v)=>{if(q[1]>.37)return sk(q);const f=sin((q[1]*3+q[0]*2.2)*16)*.5+.5,x=ss(.012,.0,abs(q[1]-.25-q[0]*.6))*(q[2]>0?1:0);return[...mul(W,(.86+.14*f)*(1-.2*x)*(.92+.08*ss(0,.3,q[1]))),f]}});
  const D=headDef([.485,.47,.475],human);add(ch.head,surf(D.f,56,40,{paint:flatP(SK,{lo:LO,y:[-.75,-.1],n:.05}),tw:384,th:256}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){glowDot(g,s*.27,-.26,.12,0xe0553c,.32);eye(g,s,{skin:0xc98690,wing:.1,iris:[0x9fe2f5,0x2f86ae],x:.183,y:-.1,ir:.07,pup:.033,ry:.09,rx:.106,lash:.027,ink:0x140c10},c)}
    brow(g,-1,[.075,.02,.19,.08,.305,.04,.19,.048,.085,-.004],"#1c1012");brow(g,1,[.075,.025,.18,.14,.31,.09,.19,.102,.085,.0],"#1c1012");
    poly(g,[-.075,-.315,-.03,-.285,0,-.3,.03,-.285,.08,-.305,.03,-.36,0,-.36,-.04,-.36,-.075,-.315],"#c4574c");line(g,[-.085,-.31,0,-.335,.09,-.298],.009,"#6e2520")});
  put(ch.head,SPH,0xe0a072,[0,-.22,D.z(0,-.22)+.004],[0,0,0],[.036,.028,.036]);
  /* bob hair: fringe above the eyes, open around the face, straight cut at the bottom */
  const hw=y=>y>0?.545*sqrt(1-min(.9999,(y/.545)**2)):.545+.035*ss(0,-.4,y),hz=y=>y>0?hw(y):mix(.545,.45,ss(0,-.5,y)),op=y=>ss(.075,.06,y)*(.98-.2*ss(-.2,-.5,y)),C1=rgb(0x15131c),C2=rgb(0x4a4a68);
  const hf=(u,v)=>{const y=v<.52?mix(-.57,.055,v/.52):v<.56?mix(.055,.085,(v-.52)/.04):mix(.085,.545,sin((v-.56)/.44*PI/2)),o=op(y),a=mix(o,2*PI-o,u);const r=1+.012*sin(a*26)*ss(.3,-.2,y);return[-sin(a)*hw(y)*r,y,cos(a)*hz(y)*r]};
  add(ch.head,surf(hf,110,54,{open:1,tw:1024,th:512,rough:.42,paint:(q,u,v)=>{const a=Math.atan2(q[0],q[2]),s=.35+(noise(a*22,q[1]*2)*.6+noise(a*50,4)*.4)*.35,h=exp(-(((q[1]-.3+sin(a*9)*.02)/.07)**2))*.55+exp(-(((q[1]+.1)/.12)**2))*.18;return[...mul(mc(C1,C2,clamp(s*.45+h*s*1.4,0,1)),1),s]}}));
  for(const s of[-1,1])for(let i=0;i<7;i++)for(let j=0;j<3;j++){const a=s*(1.05+i*.19),y=-.25-j*.058-(i%2)*.03;put(ch.head,SPHs,GOLD,[sin(a)*(hw(y)+.014),y,cos(a)*(hz(y)+.014)],[0,0,0],[.03,.026,.03],"m")}
  put(ch.head,grid((u,v)=>{const a=(u*2-1)*PI,y=.17+v*.05+.03*cos(a),r=hw(y)+.008+.012*sin(v*PI);return[sin(a)*r,y,cos(a)*r]},60,5),GOLD,[0,0,0],[0,0,0],1,"m");cobra(ch.head,[0,.24,.535],.95,GOLD,"m",0x7a1a14,-.1);
  collar(ch,{n:22,cols:[[0x9c2320,0xc8423a],[0x9c2320,0xc8423a],[0xc98a2a,0xeec05a]],rows:2});cuffs(ch,GOLD,{up:1,h:.075});
  skirt(ch,{y1:-.355,r1:.34,paint:clothP(0xf8f5f2,{n:13,d:.84}),fold:.016,nf:9,nv:16,th:192});belt(ch,0xb52f2a,.06,.23,.1,"s");belt(ch,GOLD,.108,.231,.016);belt(ch,GOLD,.012,.236,.016);
  skirt(ch,{a0:-.27,a1:.27,y0:.06,y1:-.24,off:.024,fold:0,nu:10,nv:12,tw:128,th:256,hem:a=>-.05*(1-abs(a)/.27),paint:(q,u,v)=>{const e=min(u,1-u);return e<.12||v<.1?[...rgb(0xe6ab3c),.9]:[...mul(rgb(0xb8302b),.85+.2*ss(.1,.5,e)),.5]}});
  put(ch.body,SPH,0xb52f2a,[0,.055,.222],[0,0,0],[.05,.055,.03]);return ch},

sphinx(){const ST=0xdcc293,st=stoneP(ST);
  const ch=frame({hand:0xd6ba8a,armP:st,legP:st,foot:"paw",claw:0xb89a68,ar:1.12,lr:1.16,hipX:.128,armZ:.5,gait:{A:.72,sway:2.4,arm:.7,bounce:.55,slow:1},look:.2,
    torso:[[0,-.13],[.15,-.12],[.245,-.03],[.272,.08],[.25,.2],[.21,.32],[.17,.41],[.09,.465],[.085,.54]],torsoSz:.92,torsoP:(q,u,v)=>{const c=st(q),e=q[2]>0?ss(.016,.004,hypot(q[0],q[1]-.06)):0;return[c[0]*(1-.35*e),c[1]*(1-.35*e),c[2]*(1-.35*e),c[3]-e*.4]}});
  const D=headDef([.485,.47,.475],human);add(ch.head,surf(D.f,64,44,{paint:st,tw:512,th:384}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){ell(g,s*.195,-.1,.135,.1,"rgba(120,88,50,.22)");eye(g,s,{skin:0xd2b684,ink:0x7a5a36,white:"#f3e3bd",iris:[0xffc04a,0xc9701a],ir:.068,pup:.026,lid:.52,ry:.078,rx:.115,lash:.017,low:.7},c);line(g,[s*.11,-.225,s*.2,-.245,s*.29,-.21],.008,"rgba(122,90,54,.55)");brow(g,s,[.075,.03,.2,.115,.335,.03,.2,.075,.09,-.0],"rgba(160,128,82,.95)")}
    line(g,[0,-.255,0,-.275,0,-.3],.011,"#80603a");line(g,[0,-.3,-.05,-.345,-.13,-.295],.012,"#80603a");line(g,[0,-.3,.05,-.345,.13,-.295],.012,"#80603a");line(g,[-.36,-.15,-.3,-.2,-.31,-.27],.007,"#957347");line(g,[-.31,-.2,-.28,-.24,-.24,-.25],.006,"#957347");line(g,[.09,.14,.14,.09,.12,.05],.006,"#957347")});
  put(ch.head,SPH,0xb08a5c,[0,-.21,D.z(0,-.21)+.008],[.2,0,0],[.062,.036,.042]);put(ch.head,SPH,0xdcc293,[0,-.15,D.z(0,-.15)-.012],[0,0,0],[.045,.08,.03]);ears(ch,0xd8bd8c,D,{s:1.05});
  nemes(ch,{A:0xcf7258,B:0x7da79a,edge:0xd9bd88,worn:1});cobra(ch.head,[0,.27,.52],1.25,0xd2b27a,"s",0x6b4c2a,-.12);
  collar(ch,{n:26,cols:[[0xb7604a,0xd08166],[0x5f8d84,0x86b0a4]],base:"#d6ba86",line:"#9c7c50",hi:"#e8d2a4",rows:2});
  const col=(s)=>s>.86?0xa9804c:0xd3b683,tg=tube([[0,.0,-.2],[0,-.13,-.36],[-.12,-.27,-.5],[-.34,-.26,-.55],[-.5,-.12,-.52],[-.54,.04,-.48]],s=>s>.8?.032*(1-(s-.8)/.2)+.06*sin((s-.8)/.2*PI)**.8:mix(.042,.03,s),col,30,10);
  wavy(ch,ch.body,tg,M.s,(s,t)=>[sin(t*1.6-s*2.4)*s*s*.1,0,0]);return ch},

bastet(){const F=0xdba560,LO=0xe9c48c,SP=0x5e381a,f=furP(F,{lo:0xd09a58,spot:SP,s:13}),TE=0x58b9ad;
  const ch=frame({hand:0xe2b272,armP:f,legP:f,foot:"paw",footC:0xe2b272,torso:TORSO,armZ:.5,ar:.94,lr:.95,hY:.39,gait:{A:1.16,bounce:1.5,sway:.8,arm:.95,lean:.05},
    torsoP:(q,u,v)=>{if(q[1]>.385)return f(q,u);const d=q[1]-.3-q[0]*.75,n=sin((q[1]*2+q[0]*1.4)*24)*.5+.5;let k=mul(rgb(TE),.82+.2*n);if(q[2]>0&&abs(d)<.014)k=rgb(0xe6ab3c);else if(q[2]>0&&d>0&&q[1]-.36+q[0]*.4>0)return f(q,u);return[...k,n]}});
  const D=headDef([.5,.425,.45],y=>1+.13*exp(-(((y+.5)/.35)**2))-.03*ss(.3,.9,y)),fh=furP(0xe6b26c,{lo:0xdca660}),dk=rgb(SP),cr=rgb(0xf3dcb2);
  add(ch.head,surf(D.f,72,48,{tw:768,th:512,paint:(q,u,v)=>{let[r,g,b,h]=fh(q,u),k=[r,g,b];const x=abs(q[0]),y=q[1],z=q[2],a=Math.atan2(q[0],q[2]);
    k=mc(k,cr,z>0?ss(.3,.12,hypot(q[0]*1.05,(y+.29)*1.15)):0);k=mc(k,cr,z>0?ss(.1,.03,hypot(x-.19,(y-.075)*1.5))*.5:0);
    let s=0;/* forehead stripes, cheek stripes, dots behind */ if(z>0&&y>.13)for(const c of[0,.075,.15,.22])s=max(s,ss(.017,.007,abs(x-c-(y-.13)*.12*(c?1:0)))*ss(.13,.17,y+hash(c*99,1)*.04)*ss(.36,.28,y-c*.35)*(hash(floor(y*13+c*40),c*50)<.72?1:0));
    if(x>.3)for(let i=0;i<3;i++)s=max(s,ss(.02,.008,abs(y+.02+i*.085+(x-.3)*.25))*ss(.35,.42,x+i*.005)*ss(-.25,-.05,z));
    if(z<.1){const X=a*7,Y=y*12,i=floor(X),j=floor(Y);s=max(s,ss(.3,.2,hypot(X-i-.5,Y-j-.5))*(hash(i,j)<.7?1:0)*ss(.12,.0,z))}
    return[...mc(k,dk,s*.8),h]}}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){eye(g,s,{x:.2,y:-.045,rx:.112,ry:.112,ir:.095,iris:[0xa8ee6a,0x1f9a5c],pup:.045,slit:1,skin:0xd49c58,wing:.07,lash:.026,ink:0x2a160c,tilt:.1},c);ell(g,s*.12,.13,.022,.034,"rgba(94,56,26,.85)",s*-.4);for(const[a,b]of[[.09,-.245],[.115,-.265],[.1,-.285]])ell(g,s*a,b,.006,.006,"#7a4a28")}
    line(g,[0,-.225,0,-.24,0,-.255],.01,"#6b3a22");line(g,[0,-.255,-.04,-.31,-.105,-.26],.011,"#6b3a22");line(g,[0,-.255,.05,-.315,.125,-.245],.011,"#6b3a22")});
  for(const s of[-1,1]){put(ch.head,SPH,0xf3dcb2,[s*.05,-.235,D.z(.05,-.235)-.012],[0,0,0],[.07,.05,.04]);
    for(const y of[-.2,-.235,-.27])put(ch.head,tube([[s*.13,y,D.z(.13,y)-.0],[s*.3,y+(y+.235)*.6,D.z(.3,y)+.05],[s*.5,y+(y+.235)*1.4-.02,D.z(.4,y)+.03]],t=>mix(.0045,.0015,t),0x6b4a2c,8,5),0x6b4a2c);
    bigEar(ch,s,{W:.21,H:.44,D:.1,pos:[.3,.2,-.02],rot:[-.05,.25,-.36],out:0xd6a05a,inn:0xf0a890,tip:0x5a3418})}
  put(ch.head,SPH,0xd9756a,[0,-.195,D.z(0,-.195)+.026],[.3,0,0],[.034,.022,.022],"b");
  put(ch.head,new T.TorusGeometry(.05,.011,8,24),GOLD,[.53,.33,.0],[0,.5,0],1,"m");
  put(ch.spine,ringG(.125,.045,.02,.95),GOLD,[0,.455,.01],[.12,0,0],1,"m");cuffs(ch,GOLD,{h:.04});
  const cp=clothP(TE,{n:15,d:.74,hem:0xe6ab3c,w:.09});skirt(ch,{y1:-.2,r1:.31,paint:cp,hem:a=>.03*cos(a*2+1),fold:.012});belt(ch,GOLD,.085,.226,.022);belt(ch,GOLD,.03,.231,.022);belt(ch,TE,.057,.225,.04,"s");
  skirt(ch,{a0:-.1,a1:.42,y0:.05,y1:-.25,off:.02,fold:.004,nu:10,tw:128,paint:clothP(TE,{n:9,d:.78,hem:0xe6ab3c,w:.08})});
  const tc=(s,a)=>s>.86?0x3d2412:(sin(s*46)>.35&&s>.2?0x6b4020:0xdba560);wavy(ch,ch.body,tube([[0,-.0,-.18],[-.03,-.14,-.36],[-.14,-.18,-.52],[-.28,-.02,-.58],[-.32,.24,-.56],[-.26,.46,-.54],[-.36,.62,-.54]],s=>.052*(1-.15*s)*(s>.96?sqrt(max(0,(1-s)/.04)):1),tc,46,11),M.s,(s,t,S)=>[sin(t*2.3-s*3)*s*s*.16,sin(t*1.7-s*2)*s*.03,-s*s*.05*S.sp]);
  return ch},

scribe(){const SK=0xdb966a,LO=0xc0784e,sk=flatP(SK,{lo:LO,y:[-.3,.3],n:.07});
  const ch=frame({hand:SK,armP:sk,legP:sk,torso:TORSO,armZ:.52,gait:{lean:.04,arm:.9},torsoP:(q)=>{const c=sk(q);let k=1;if(q[2]>0){k-=.35*ss(.014,.004,hypot(q[0],q[1]-.11));k-=.12*ss(.008,0,abs(q[1]-.265-abs(q[0])*.15))*ss(.15,.08,abs(q[0]))*ss(.02,.05,abs(q[0]))}return[c[0]*k,c[1]*k,c[2]*k,.5]}});
  const D=headDef([.5,.5,.485],human),hs=flatP(SK,{lo:LO,y:[-.75,-.1],n:.05}),hr=rgb(0x8a6048);
  add(ch.head,surf(D.f,72,50,{tw:640,th:448,paint:q=>{const c=hs(q),a=abs(Math.atan2(q[0],q[2])),y=q[1]+(n3(q,40)-.5)*.02,L=mix(.235,.02,ss(.55,1.05,a))-.28*ss(1.5,2.3,a)-(.03*exp(-((a/.22)**2))),h=ss(L-.012,L+.03,y);return[...mc(c,mul(hr,1+(n3(q,60)-.5)*.2+.18*ss(.2,.5,q[1])),h*.85),.5]}}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){glowDot(g,s*.27,-.26,.12,0xd9603c,.25);eye(g,s,{skin:0xcf8a5e,iris:[0x6a3d1f,0x2c160b],x:.183,y:-.1,rx:.1,ry:.08,ir:.063,lash:.019},c);brow(g,s,[.06,.01,.17,.11,.315,.065,.19,.05,.065,-.034],"#26140d")}
    line(g,[-.1,-.305,.0,-.355,.115,-.285],.012,"#6e3522");line(g,[.105,-.295,.122,-.283,.128,-.265],.01,"#6e3522")});
  put(ch.head,SPH,0xe0a072,[0,-.215,D.z(0,-.215)+.005],[0,0,0],[.045,.036,.042]);ears(ch,SK,D,{s:1.12});
  /* reed pen behind the ear (the character's right) */
  {const g=Gr(ch.head,-.54,.02,.12);g.rotation.set(.95,0,-.28);g.scale.setScalar(1.3);put(g,CYL,0xc99b52,[0,0,0],[0,0,0],[.017,.36,.017]);for(const y of[-.1,.06])put(g,CYL,0x8f6530,[0,y,0],[0,0,0],[.0195,.012,.0195]);put(g,CONE,0x3a2a20,[0,.18,0],[0,0,0],[.018,.075,.018])}
  /* papyrus roll on a strap */
  {const g=Gr(ch.spine,-.13,.3,-.27);g.scale.setScalar(1.25);g.rotation.set(.12,0,.62);put(g,CYL,0xe2cb96,[0,0,0],[0,0,0],[.075,.42,.075]);put(g,CYL,0xc7a868,[0,.0,0],[0,0,0],[.078,.035,.078]);for(const e of[-1,1]){put(g,CYL,0xb89455,[0,e*.212,0],[0,0,0],[.06,.006,.06]);put(g,CYL,0xeedcae,[0,e*.215,0],[0,0,0],[.042,.006,.042]);put(g,CYL,0x9a7840,[0,e*.217,0],[0,0,0],[.02,.006,.02])}put(g,BOX,0xd6bb82,[.07,0,.02],[0,.3,0],[.05,.41,.012])}
  put(ch.spine,new T.TorusGeometry(.262,.013,8,48),0x9a6c3a,[0,.23,0],[PI/2,-.72,0],[1,.8,1]);
  put(ch.spine,new T.TorusGeometry(.115,.008,6,30),0x8a5a30,[0,.425,.045],[PI/2-.75,0,0],[1,1,1]);put(ch.spine,CYL,0xc9a46a,[0,.335,.172],[PI/2-.1,0,0],[.028,.014,.028]);
  cuffs(ch,GOLD,{h:.045});
  /* linen kilt; the stain is blue-black ink so that it cannot be mistaken for a wound */
  const lin=clothP(0xf6f2ec,{n:13,d:.84}),blot=(x,y)=>{let e=hypot(x,y*1.15)-.034-.026*(noise(Math.atan2(y,x)*1.6+9,3)-.4);for(const[a,b,r]of[[.062,.03,.011],[.05,-.045,.014],[.058,-.075,.006],[-.012,-.07,.01],[-.012,-.092,.006]])e=min(e,hypot(x-a,y-b)-r);return e};
  skirt(ch,{y1:-.2,r1:.3,paint:(q,u,v)=>{const c=lin(q,u,v);if(q[2]>0){const e=blot(q[0]+.085,q[1]+.075),k=ss(.005,-.004,e);return[...mc(c,mc([58,72,128],[24,26,62],ss(0,-.03,e)),k),c[3]]}return c},tw:1024,th:256,fold:.012});
  belt(ch,0xf0e4cc,.05,.232,.05,"s");put(ch.body,SPH,0xf0e4cc,[.1,.035,.2],[0,.4,.4],[.06,.045,.035]);skirt(ch,{a0:.2,a1:.75,y0:.04,y1:-.215,off:.02,fold:.006,nu:10,tw:128,paint:clothP(0xefe4ce,{n:22,d:.82})});
  /* seal stamp in the right hand */
  {const g=Gr(ch.AL.h,.0,-.055,.03);g.rotation.set(1.25,0,.1);const G=0x8d8578;put(g,CYL,G,[0,.0,0],[0,0,0],[.026,.24,.026]);put(g,SPH,G,[0,-.13,0],[0,0,0],.042);put(g,CYL,0x9a9184,[0,.135,0],[0,0,0],[.09,.06,.09]);put(g,CYL,0x6f685e,[0,.168,0],[0,0,0],[.075,.008,.075]);for(const[x,z]of[[0,0],[.035,.02],[-.035,.02],[0,-.04]])put(g,BOX,0xb8b0a2,[x,.173,z],[0,x*20,0],[.012,.006,.035])}
  return ch},

thoth(){const WH=0xf6f6f8,f=furP(WH,{lo:0xe2e0e4}),IN=0x453f78;
  const ch=frame({hand:0xf1ede6,armP:f,legP:f,foot:"bird",footC:0x9a765a,claw:0x3a2c28,shin:{pts:[[0,-.19],[.038,-.18],[.04,-.1],[.044,-.02],[.03,.03],[0,.05]],paint:flatP(0x9a765a,{n:.25,k:24})},lr:.72,hipX:.108,torso:TORSO,armZ:.5,gait:{A:.92,arm:.7},hold:1,
    torsoP:(q,u,v)=>{const n=sin((q[1]*3+q[0]*(q[1]>.2?2:-1))*15)*.5+.5;return[...mul(rgb(0xf2eadb),.82+.18*n),n]}});
  const D=headDef([.475,.465,.465],y=>1+.1*exp(-(((y+.5)/.4)**2)));add(ch.head,surf(D.f,64,44,{paint:furP(0xfafafc,{lo:0xe6e4ea,up:.3}),tw:512,th:320}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){ell(g,s*.2,-.055,.135,.105,"rgba(150,138,140,.35)");eye(g,s,{x:.2,y:-.08,rx:.11,ry:.075,ir:.06,pup:.034,iris:[0x4a4048,0x1a1418],skin:0xd5ccca,ink:0x1c1518,lid:.4,lash:.024,wing:.045,tilt:.06},c)}
    brow(g,-1,[.07,-.02,.2,.09,.33,.075,.2,.05,.085,-.045],"#3a3034");brow(g,1,[.07,-.005,.2,.13,.33,.11,.2,.085,.085,-.03],"#3a3034")});
  /* long down-curved beak */
  put(ch.head,tube([[0,-.17,.38],[0,-.18,.56],[0,-.25,.76],[0,-.39,.93],[0,-.57,1.03]],s=>mix(.098,.012,s**.72)*(s>.97?.7:1),(s,a)=>s<.08?0x4a4346:0x37333a,34,16,.82),0,[0,0,0],[0,0,0],1,"b");
  for(const s of[-1,1]){put(ch.head,SPHs,0x17141a,[s*.045,-.135,.55],[0,0,0],[.012,.01,.028]);put(ch.head,tube([[s*.082,-.2,.4],[s*.14,-.185,.43],[s*.18,-.16,.41]],t=>mix(.01,.004,t),0x4a4346,8,6),0)}
  /* feather tufts */
  for(const[x,y,z,l,rx,rz]of[[0,.44,.05,.17,-.7,0],[-.09,.43,-.02,.16,-.8,.35],[.09,.43,-.02,.16,-.8,-.35],[-.03,.42,-.12,.18,-1.1,.15],[.05,.38,-.22,.17,-1.4,-.1],[-.3,.3,-.12,.13,-.9,.9],[.3,.3,-.12,.13,-.9,-.9],[-.4,-.12,-.12,.14,-1.9,.5],[.4,-.12,-.12,.14,-1.9,-.5],[-.38,-.26,-.08,.13,-2.2,.45],[.38,-.26,-.08,.13,-2.2,-.45],[0,.2,-.4,.17,-1.8,0],[-.15,.05,-.42,.15,-2,.2],[.15,.05,-.42,.15,-2,-.2]])put(ch.head,FEA,0xf4f4f7,[x*.93,y*.93,z*.93],[rx,0,rz],[.15,l*1.05,.15]);
  /* cloak: hood folds round the neck and a cape behind */
  for(const[r,t,y,z,rx]of[[.215,.07,.45,-.02,.16],[.24,.06,.385,-.02,.22],[.2,.055,.51,-.07,.05]])put(ch.spine,new T.TorusGeometry(r,t,12,40),IN,[0,y,z],[PI/2+rx,0,0],[1.08,1,.95]);
  const cv=clothP(IN,{n:9,d:.62}),cg=(u,v)=>{const a=mix(1.25,2*PI-1.25,u),t=1-v,r=mix(.27,.6,t**.8)+.022*t*sin(a*11);return[-sin(a)*r,mix(.43,-.36,t),cos(a)*r*.8-.03]},cm=surf(cg,46,16,{open:1,tw:384,th:128,paint:(q,u,v)=>cv(q,u*1.3,v)});
  cm.geometry.userData.s=[];for(let j=0;j<=16;j++)for(let i=0;i<=46;i++)cm.geometry.userData.s.push(1-j/16);wavy(ch,ch.spine,cm.geometry,cm.material,(s,t,S)=>[sin(t*1.8-s*3)*s*s*.02,s*s*.05*min(S.sp,2.4),-s*s*(.13*min(S.sp,2.4)+.02*sin(t*(2+S.sp*3)-s*4))]);
  put(ch.spine,new T.TorusGeometry(.062,.022,10,26,PI*1.35),0xb9c4cc,[0,.33,.275],[-.15,0,PI*.825],[1,1,.7],"b");put(ch.spine,new T.TorusGeometry(.042,.008,6,20,PI*1.1),0x63f0e4,[0,.33,.292],[-.15,0,PI*.95],1,"g");put(ch.spine,SPHs,0x63f0e4,[0,.325,.285],[0,0,0],[.022,.022,.012],"g");
  collar(ch,{n:16,cols:[[0x1d6670,0x4fc0b9]],y:-.035,s:.93});cuffs(ch,GOLD,{h:.085});for(const A of[ch.AL,ch.AR])put(A.el,ringG(.0785,.04,.0165),0x2f8f95,[0,-.12,0],[0,0,0],1,"b");
  skirt(ch,{y1:-.255,r1:.31,paint:clothP(0xf6f3ee,{n:16,d:.82}),fold:.014});skirt(ch,{y1:-.13,r1:.3,off:.03,paint:clothP(0xf8f5f0,{n:12,d:.82}),fold:.012,hem:a=>.05*cos(a*2)});belt(ch,IN,.055,.234,.095,"s");
  skirt(ch,{a0:-.2,a1:.2,y0:.05,y1:-.2,off:.06,fold:.004,nu:8,tw:96,paint:clothP(IN,{n:16,d:.72})});put(ch.body,SPH,0x4d4786,[0,.05,.235],[0,0,0],[.05,.05,.035]);
  /* glowing tablet held in the left hand */
  {const c=canv(256,340),x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,0,256,340);x.strokeStyle=x.fillStyle="#6ffaf0";x.lineWidth=11;x.lineCap="round";x.shadowColor="#2fd8d0";x.shadowBlur=16;const L=(...p)=>{x.beginPath();x.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)x.lineTo(p[i],p[i+1]);x.stroke()};
   x.beginPath();x.ellipse(72,62,15,21,0,0,7);x.stroke();L(72,84,72,128);L(48,98,96,98);L(160,120,166,70,186,52,204,62,190,82,200,120);L(40,176,58,160,76,176,94,160,112,176);x.strokeRect(150,152,20,44);L(196,152,196,196);L(50,280,56,236,74,222,90,232,78,248,86,280);x.beginPath();x.ellipse(176,234,30,13,0,0,7);x.stroke();L(150,272,206,272);L(178,256,178,290);
   const g=Gr(ch.AR.h,-.07,-.09,.07);ch.tab=g;put(g,BOX,0x8f877c,[0,0,0],[0,0,0],[.2,.28,.05]);put(g,CYL,0x8f877c,[0,.14,0],[PI/2,0,0],[.1,.05,.03]);put(g,CYL,0x8f877c,[0,-.14,0],[PI/2,0,0],[.1,.05,.03]);
   const m=new T.Mesh(new T.PlaneGeometry(.185,.27),new T.MeshBasicMaterial({map:tex(c),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));m.position.z=.027;g.add(m);ch.glow=m.material}
  return ch},

anubis(){const BK=0x45424c,sk=flatP(BK,{lo:0x28252c,y:[-.3,.3],n:.12}),PU=0x5e3f9c;
  const ch=frame({hand:0x3a373f,armP:sk,legP:sk,foot:"paw",footC:0x36333b,claw:0x1c1a20,torso:TORSO,armZ:.52,hY:.4,gait:{A:.88,bounce:.6,arm:.7,sway:.8},look:.25,torsoP:q=>{const c=sk(q);let k=1;if(q[2]>0){k-=.3*ss(.014,.004,hypot(q[0],q[1]-.11));k-=.18*ss(.01,0,abs(q[1]-.26-abs(q[0])*.15))*ss(.16,.08,abs(q[0]))*ss(.02,.05,abs(q[0]))}return[c[0]*k,c[1]*k,c[2]*k,.5]}});
  const D=headDef([.465,.43,.45],y=>1+.06*exp(-(((y+.4)/.35)**2)));add(ch.head,surf(D.f,60,42,{paint:flatP(0x4b4752,{lo:0x3a3640,y:[-.5,.2],n:.1}),tw:384,th:256}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){if(!c){glowDot(g,s*.195,-.06,.18,0xa050ff,.35)}g.save();g.translate(s*.195,-.06);g.scale(s,1);g.rotate(.16);if(c){line(g,[-.11,0,0,-.075,.11,.01],.022,"#0e0b12")}else{ell(g,0,0,.128,.092,"#120d18");poly(g,[.09,.05,.15,.05,.2,.09,.15,-.0,.1,-.04],"#120d18");const q=g.createRadialGradient(0,0,.01,0,0,.12);q.addColorStop(0,"#fff");q.addColorStop(.35,"#f3d2ff");q.addColorStop(1,"#b45cf5");ell(g,0,0,.112,.076,q)}g.restore();line(g,[s*.08,.03,s*.2,.105,s*.32,.06],.014,"rgba(18,14,22,.65)")}});
  if(1){/* light from the eyes even in the dark */const m=ch.head.children.at(-1).material;m.emissive=new T.Color(0x9a4ae0);m.emissiveMap=m.map;m.emissiveIntensity=.55;const bl=ch.blink;ch.blink=c=>{bl(c);m.emissiveMap=m.map}}
  put(ch.head,tube([[0,-.16,.3],[0,-.19,.46],[0,-.215,.6],[0,-.225,.655]],s=>s>.8?.082*sqrt(max(0,1-((s-.8)/.2)**2))+.001:mix(.17,.082,s/.8),0x49454f,20,18,.86),0);
  put(ch.head,SPH,0x15131a,[0,-.175,.652],[.2,0,0],[.05,.036,.034],"b");put(ch.head,SPHs,0x9a94a4,[-.014,-.158,.678],[0,0,0],[.014,.007,.008]);
  for(const s of[-1,1])put(ch.head,tube([[0,-.262,.645],[s*.05,-.272,.6],[s*.1,-.262,.5],[s*.135,-.25,.42]],t=>.0065,0x141118,12,5),0);
  for(const s of[-1,1]){bigEar(ch,s,{W:.15,H:.56,D:.1,pos:[.27,.24,.02],rot:[-.06,.3,-.16],out:0x34313a,inn:0x7a5560,pw:.62});put(ch.head,ringG(.05,.06,.012),GOLD,[s*.405,.44,-.0],[0,0,s*-.16],1,"m")}
  nemes(ch,{A:PU,B:0xe0a63c,dome:.476,flare:.16,front:.33,openA:1.62,n:.085,drop:-.42,band:0});
  {const g=(u,v)=>{const X=mix(-.085,.085,u),Y=mix(.17,.36,v)-.05*(1-v)*(1-abs(u*2-1))+0;return[X*(.6+.4*v),Y,D.z(X,Y)+.034]};put(ch.head,grid(g,8,8,null,1),GOLD,[0,0,0],[0,0,0],1,"m");put(ch.head,SPH,PU,[0,.27,D.z(0,.27)+.034],[-.5,0,0],[.036,.055,.018],"b")}
  collar(ch,{n:16,cols:[[0x201d26,0x34303c],[0x4b3183,0x7a57bd]]});cuffs(ch,GOLD,{up:1,h:.085});for(const L of[ch.LL,ch.LR])put(L.kn,ringG(.08,.03,.014),GOLD,[0,-.135,0],[0,0,0],1,"m");
  skirt(ch,{y1:-.17,r1:.295,paint:clothP(0x2a2730,{n:14,d:.7,hem:0xe0a63c,w:.13}),hem:a=>-.02*cos(a*2)});belt(ch,GOLD,.055,.233,.09);belt(ch,PU,.055,.2365,.045,"b");
  skirt(ch,{a0:-.28,a1:.28,y0:.06,y1:-.2,off:.024,fold:0,nu:10,nv:12,tw:128,th:256,hem:a=>-.055*(1-abs(a)/.28),paint:(q,u,v)=>{const e=min(u,1-u);if(e<.12||v<.1)return[...rgb(0xe0a63c),.9];const k=(v+abs(u-.5)*.5)*6;return(k-floor(k))<.3?[...rgb(0xe0a63c),.8]:[...rgb(PU),.5]}});put(ch.body,BOX,GOLD,[0,.055,.226],[-.05,0,0],[.11,.09,.03],"m");
  /* violet smoke round the hands */
  {const c=canv(64,64),x=c.getContext("2d");glowDot(x,32,32,31,0xffffff,.85);const mp=tex(c);ch.smoke=[];for(const A of[ch.AL,ch.AR])for(let i=0;i<6;i++){const s=new T.Sprite(new T.SpriteMaterial({map:mp,color:0xa468ee,transparent:true,depthWrite:false,opacity:.4}));A.h.add(s);ch.smoke.push([s,i/6+(A==ch.AR?.08:0)])}
   ch.extra=t=>{for(const[s,o]of ch.smoke){const k=(t*.55+o)%1,a=o*37;s.position.set(sin(a+k*3)*.07,-.06+k*.27,cos(a*1.7+k*2)*.07);s.scale.setScalar(mix(.17,.06,k));s.material.opacity=.6*sin(k*PI)}}}
  return ch},

horus(){const BR=0x9a6238,f=furP(BR,{lo:0x7f4d2a}),CR=0xf0dfc2,BL=0x3f93bd;
  const ch=frame({hand:0x8f5a34,armP:f,legP:(q,u,v)=>furP(CR,{lo:0xd9bf98})(q,u),foot:"bird",footC:0xe2a53a,claw:0x3a3030,shin:{pts:[[0,-.19],[.042,-.18],[.043,-.1],[.05,-.03],[.075,.02],[0,.06]],paint:(q)=>q[1]>-.04?[...rgb(0xe9d6b4),.5]:flatP(0xe2a53a,{n:.2,k:26})(q)},torso:TORSO,armZ:.56,hY:.39,gait:{bounce:1.25,lean:.05,arm:.95},
    torsoR:.45,torsoM:.2,torsoP:(q,u,v)=>{const y=q[1],x=abs(q[0]),z=q[2]>0;let k=mul(rgb(BL),.85+.3*n3(q,6)+.12*ss(.3,.05,x)),h=.5;const l=z?[abs(y-.2+x*.45),abs(y-.13+x*.3),abs(y-.295-x*.1)]:[abs(y-.2)];for(const d of l){if(d<.012)return[...rgb(0xe6ab3c),.95];if(d<.02)k=mul(k,.7),h=.2}return[...k,h]}});
  const D=headDef([.465,.43,.445],y=>1+.12*exp(-(((y+.5)/.36)**2))),fb=furP(0xa3683c,{lo:0x8a5530}),cr=rgb(0xfaf0dc),dk=rgb(0x3a2418);
  add(ch.head,surf(D.f,72,50,{tw:768,th:512,paint:(q,u,v)=>{const c=fb(q,u);let k=[c[0],c[1],c[2]];const x=abs(q[0]),y=q[1],z=q[2],n=(noise(q[0]*22+q[2]*13,y*7)-.5)*.05;if(z>-.05){
    const cheek=ss(.02,-.02,y+.055+n-(x>.3?(x-.3)*1.2:0))*ss(-.02,.12,z);k=mc(k,cr,cheek);const bw=ss(.028,.012,abs(y-.115-.1*ss(.05,.38,x)+n*.5)-.012)*ss(.03,.09,x)*ss(.44,.38,x);k=mc(k,cr,bw)}
    return[...mul(k,.95+.1*noise(q[0]*45+q[2]*30,y*12)),c[3]]}}));
  faceArt(ch,D,(g,c)=>{for(const s of[-1,1]){g.save();g.scale(s,1);poly(g,[.06,-.02,.12,.115,.34,.09,.36,-.02,.3,-.09,.2,-.125,.07,-.07],"#3a2418");poly(g,[.2,-.1,.17,-.2,.225,-.29,.25,-.2,.265,-.1],"#3a2418");poly(g,[.31,-.07,.335,-.14,.36,-.19,.365,-.1,.35,-.04],"#3a2418");g.restore();
      eye(g,s,{x:.205,y:-.012,rx:.105,ry:.09,ir:.076,pup:.036,iris:[0xffa53a,0xc84a10],skin:0x7f4d2a,ink:0x1e100a,lash:.02,white:"#fff3df"},c);brow(g,s,[.05,.0,.18,.1,.36,.125,.2,.17,.05,.065],"#5f3920")}});
  /* hooked beak */
  put(ch.head,tube([[0,-.075,.35],[0,-.07,.5],[0,-.125,.6],[0,-.235,.615]],s=>mix(.145,.014,s**1.15),(s,a)=>s>.62?0x4a4240:s>.5?0x8f7034:0xe9ac3a,26,16,.8),0,[0,0,0],[0,0,0],1,"b");
  put(ch.head,SPH,0xd89a34,[0,-.19,.47],[.35,0,0],[.075,.032,.075],"b");for(const s of[-1,1]){put(ch.head,SPHs,0x5a3a1c,[s*.05,-.045,.53],[0,s*.5,0],[.01,.013,.02]);put(ch.head,tube([[s*.05,-.165,.545],[s*.1,-.165,.47],[s*.13,-.14,.41]],t=>.0075,0x7a5220,8,6),0)}
  for(const[x,y,z,l,rx,rz]of[[-.36,.2,-.12,.17,-1.1,.8],[.36,.2,-.12,.17,-1.1,-.8],[-.4,.05,-.15,.15,-1.5,.7],[.4,.05,-.15,.15,-1.5,-.7],[-.4,-.12,-.12,.15,-2,.5],[.4,-.12,-.12,.15,-2,-.5],[0,.2,-.36,.18,-1.7,0],[.14,.08,-.4,.16,-1.9,-.15],[-.14,.08,-.4,.16,-1.9,.15],[-.36,-.26,-.06,.12,-2.4,.4],[.36,-.26,-.06,.12,-2.4,-.4]])put(ch.head,FEA,0x8f5a34,[x*.92,y*.92,z*.92],[rx,0,rz],[.16,l*1.05,.16]);
  /* double crown */
  {const g=Gr(ch.head,0,.36,.02);g.rotation.x=.06;g.scale.setScalar(.86);const RD=0xc9342b;put(g,grid(lathe([[.17,0],[.19,.02],[.2,.1],[.218,.2],[.2,.205],[.18,.1],[.1,.06]]),34,16),RD);put(g,ringG(.186,.05,.014),GOLD,[0,.022,0],[0,0,0],1,"m");put(g,grid(lathe([[0,.02],[.13,.04],[.15,.13],[.12,.26],[.07,.35],[.062,.38],[.075,.42],[.05,.465],[0,.475]]),28,30),0xf5efe4);
   put(g,grid((u,v)=>{const a=PI+(u*2-1)*mix(.75,.25,v),y=.14+v*.3,r=.208+v*.045;return[sin(a)*r,y,cos(a)*r]},14,10,null,1),RD);put(g,grid((u,v)=>{const a=PI-(u*2-1)*mix(.75,.25,v),y=.14+v*.3,r=.2+v*.045;return[sin(a)*r,y,cos(a)*r]},14,10,null,1),0xa52a24);
   put(g,tube([[.03,.12,.17],[.04,.26,.2],[.05,.37,.24],[.05,.41,.3],[.05,.37,.33],[.05,.345,.3]],s=>.012,GOLD,24,7),GOLD,[0,0,0],[0,0,0],1,"m");cobra(g,[0,.02,.2],.52)}
  collar(ch,{n:20,cols:[[0x1f6f9c,0x4fa6cf],[0xa82a24,0xd4483e]]});cuffs(ch,GOLD,{up:1,h:.08});
  skirt(ch,{y1:-.17,r1:.295,paint:clothP(0xf8f5f2,{n:15,d:.8,hem:BL,w:.17}),hem:a=>-.02*cos(a*2)});belt(ch,0xc23a30,.055,.234,.07,"s");belt(ch,GOLD,.095,.234,.018);belt(ch,GOLD,.015,.237,.018);
  skirt(ch,{a0:-.26,a1:.26,y0:.06,y1:-.2,off:.024,fold:0,nu:10,nv:12,tw:128,th:256,hem:a=>-.05*(1-abs(a)/.26),paint:(q,u,v)=>{const e=min(u,1-u);return e<.1||v<.08?[...rgb(0xe6ab3c),.9]:e<.22||v<.18?[...rgb(BL),.5]:[...rgb(0xc23a30),.5]}});put(ch.body,BOX,GOLD,[0,.055,.226],[-.05,0,0],[.1,.085,.03],"m");
  /* wings and tail feathers */
  const fe=(p,x,y,z,l,w,rz,c)=>{const g=grid(lathe([[0,-1],[.32,-.92],[.5,-.6],[.44,-.15],[.22,0]],1,.16),10,8);put(p,g,c,[x,y,z],[0,0,rz],[w*2,l,w*2])};
  ch.wings=[-1,1].map(s=>{const w=Gr(ch.spine,s*.13,.34,-.17);w.rotation.order="YXZ";for(let i=0;i<7;i++){const t=i/6;fe(w,s*(.06+t*.27),.07+.05*sin(t*PI)-t*.03,-.03-i*.004,mix(.36,.6,sin(t*2.4)*.9+.05),.056,s*mix(.05,.24,t),i%2?0xc7a277:0xb88f63)}
    for(let i=0;i<6;i++){const t=i/5;fe(w,s*(.05+t*.27),.1+.05*sin(t*PI)-t*.03,-.012,mix(.24,.34,t),.054,s*mix(.05,.24,t),0xddc39a)}for(let i=0;i<5;i++){const t=i/4;fe(w,s*(.04+t*.27),.125+.05*sin(t*PI)-t*.03,.004,.19,.056,s*mix(.05,.26,t),0x9a6238)}
    put(w,tube([[0,.06,0],[s*.12,.155,.0],[s*.26,.13,0],[s*.36,.04,-.01]],t=>mix(.05,.03,t),0x8a5530,14,10),0);return w});
  for(const a of[-.4,-.2,0,.2,.4])put(ch.body,grid(lathe([[0,-1],[.32,-.92],[.5,-.6],[.44,-.15],[.22,0]],1,.16),10,8),abs(a)>.3?0xa87850:0x8a5a34,[a*.2,-.02,-.2],[.75,0,a*1.1],[.1,.34,.1]);
  ch.extra=(t,S,w,r)=>{ch.wings.forEach((g,i)=>{const s=i?1:-1;g.rotation.y=s*(-.38+.5*r+.05*sin(t*2)+r*.2*sin(S.ph*2));g.rotation.z=s*(.1+.62*r+(w*.1+r*.25)*sin(S.ph*2)+.03*sin(t*2.1));g.rotation.x=.16+.3*r})};
  return ch},

sobek(){const GR=0x5f9440,sc=scaleP(GR),BE=0xd9d59a;
  const ch=frame({hand:0x598d3e,armP:scaleP(0x639a43),legP:sc,foot:"croc",footC:0x598d3e,claw:0xe8dcb4,ar:1.28,as:1.3,lr:1.32,hipX:.155,shX:.335,shY:.5,nY:.62,hY:.36,armZ:.44,gait:{A:.8,sway:1.9,arm:.75,bounce:.7,slow:1},look:.25,
    torso:[[0,-.14],[.2,-.13],[.29,-.04],[.3,.08],[.3,.2],[.335,.36],[.33,.48],[.26,.58],[.2,.66],[.17,.74]],torsoSz:.86,
    torsoP:(q,u,v)=>{const c=sc(q,u,v),a=(u*2-1)*PI,f=ss(.42,.6,cos(a));if(!f)return c;let k=mul(rgb(BE),.92+.16*n3(q,8)),h=.7;const y=q[1],x=q[0];const L=min(abs(x),y<.27?min(abs(y-.05),abs(y-.13),abs(y-.21)):9,abs(y-.3+.06*sin(clamp(abs(x)/.2,0,1)*PI)));if(y<.5&&L<.012){k=mul(k,mix(.74,1,ss(0,.012,L)));h=.2}return[...mc([c[0],c[1],c[2]],k,f),h]}});
  const D=headDef([.345,.31,.34]),hs=scaleP(GR);add(ch.head,surf(D.f,56,40,{tw:512,th:320,paint:(q,u,v)=>{const c=hs(q,u,v),f=ss(-.03,-.1,q[1]+(q[2]<0?-q[2]*.6:0));return[...mc([c[0],c[1],c[2]],mul(rgb(BE),.92+.16*n3(q,8)),f),c[3]]}}));
  /* long snout: green above the mouth line, cream below */
  const wd=z=>mix(.375,.25,ss(-.02,.45,z))+.03*ss(.42,.62,z),ln=z=>-.105+.03*sin(z*9)+.07*ss(.2,-.05,z),top=z=>mix(.22,.07,ss(-.05,.42,z))+.05*exp(-(((z-.62)/.09)**2)),bot=z=>mix(-.31,-.225,ss(0,.6,z));
  const sf=(u,v)=>{const a=(u*2-1)*PI,z=mix(-.2,.74,sin(v*PI/2)),e=v>.8?sqrt(max(0,1-((v-.8)/.2)**2))*.93+.07*(1-v)/.2:1,c=cos(a),s=sin(a),m=(top(z)+bot(z))/2,h=(top(z)-bot(z))/2,q=.72;return[-Math.sign(s)*abs(s)**q*wd(z)*e,m+Math.sign(c)*abs(c)**q*h*e,z+.05]};
  add(ch.head,surf(sf,64,44,{tw:512,th:512,paint:(q,u,v)=>{const z=q[2]-.05,y=q[1]-ln(z),n=n3(q,9),X=u*46,Y=v*20,i=floor(X),j=floor(Y),e=hypot(X-i-.5,Y-j-.5)*.86,h=ss(.52,.34,e);if(abs(y)<.011)return[44,52,26,0];if(y<0)return[...mul(rgb(BE),(.86+.2*n)*(y>-.03?.88:1)),.6];return[...mul(rgb(0x679d47),(.88+hash(i,j)*.12+.14*n)*mix(.88,1,h)),h]}}));
  for(const s of[-1,1]){for(const[z,l]of[[.18,.05],[.3,.07],[.42,.05],[.54,.075],[.65,.05]])put(ch.head,CONE,0xfaf3dc,[s*(wd(z)*1.0+.006),ln(z)+.012,z+.05],[PI,0,s*.1],[.024,l*1.25,.024],"b");for(const[z,l]of[[.24,.04],[.48,.045],[.6,.04]])put(ch.head,CONE,0xfaf3dc,[s*(wd(z)*1.0),ln(z)-.006,z+.05],[0,0,0],[.017,l,.017],"b");
    for(const x of[.07,.16])put(ch.head,CONE,0xfaf3dc,[s*x,ln(.72)+.01,.79-x*x*2.2],[PI,0,0],[.022,.07,.022],"b");put(ch.head,SPH,0x679d47,[s*.095,.1,.655],[0,0,0],[.07,.05,.07]);put(ch.head,SPHs,0x20280f,[s*.112,.128,.695],[0,0,0],[.022,.018,.022]);
    /* eyes */const E=Gr(ch.head,s*.18,.2,.2);put(E,SPH,0x5a8f3c,[0,-.01,-.03],[0,0,0],[.125,.115,.12]);put(E,BALL,0xf6c928,[s*.012,.0,.026],[0,0,0],.094,"b");put(E,BALL,0xe08a14,[s*.018,0,.088],[0,s*.15,0],[.058,.062,.036],"b");put(E,SPH,0x14100a,[s*.021,0,.112],[0,s*.15,0],[.019,.05,.018],"b");put(E,SPHs,0xffffff,[s*.021-.028,.032,.112],[0,0,0],.014,"g");
put(E,SPH,0x4f8234,[s*.0,.075,.045],[.35,0,s*.42],[.125,.045,.085]);}
  for(let i=0;i<5;i++)for(const s of i<3?[-1,1]:[0]){const a=i*.42;put(ch.head,CONE,0x49772f,[s*.13,.33*cos(a*.9)-.02,-.33*sin(a*.9)-.02],[-a-.3,0,-s*.25],[.05,.1,.035])}
  put(ch.head,SPH,GR,[0,-.17,-.12],[0,0,0],[.3,.24,.27]);
  /* back ridge and tail */
  for(let i=0;i<6;i++)for(const s of[-1,1])put(ch.spine,CONE,0x49772f,[s*.085,.52-i*.1,-.275+(i==0?.03:0)],[-1.45,0,0],[.045,.085,.032]);
  {const P=[[0,.0,-.16],[0,-.12,-.4],[0,-.24,-.62],[-.07,-.31,-.84],[-.2,-.31,-1.04],[-.36,-.25,-1.14]],g=tube(P,s=>mix(.2,.012,s**.85),(s,a,q)=>sin(a)*0+(sin(s*46)>.75?0x4f8234:0x5f9440),36,14);
   const cv=new T.CatmullRomCurve3(P.map(p=>new T.Vector3(...p))),Ps=[],K=[],S=[...g.userData.s],I=[...g.index.array];let n=g.attributes.position.count;_c.setHex(0x49772f);
   for(let i=1;i<13;i++){const s=i/13.5,c=cv.getPointAt(s),d=cv.getTangentAt(s),r=mix(.2,.012,s**.85),h=.075*(1-s*.6),x=[-d.z,0,d.x];for(const[a,b,e]of[[-1,0,0],[1,0,0],[0,0,1],[0,1,.1]]){Ps.push(c.x+d.x*a*.045+x[0]*e*.0,c.y+r*.9+b*h,c.z+d.z*a*.045);K.push(_c.r,_c.g,_c.b);S.push(s)}
     for(const e of[-1,1]){}I.push(n,n+1,n+3,n+1,n,n+3);n+=4}
   const G=new T.BufferGeometry;G.setAttribute("position",new T.Float32BufferAttribute([...g.attributes.position.array,...Ps],3));G.setAttribute("color",new T.Float32BufferAttribute([...g.attributes.color.array,...K],3));G.setIndex(I);G.computeVertexNormals();G.userData.s=S;
   const mt=M.s.clone();mt.side=T.DoubleSide;wavy(ch,ch.body,G,mt,(s,t,S)=>[sin(t*1.5-s*2.2+S.ph*.0)*s*s*.2+sin(S.ph-s*2)*s*s*.12*min(1,S.sp),s*s*.02*sin(t*1.2),0])}
  /* armour */
  collar(ch,{n:22,cols:[[0x203f74,0x3c66a8],[0xa06a30,0xd19a4e]],base:"#b87f42",line:"#6e4420",hi:"#e0ac68",rows:2,s:1.24,y:.17});
  for(const[A,s]of[[ch.AL,-1],[ch.AR,1]]){const g=Gr(A.sh,s*.012,.03,0);const dm=grid(lathe([[.15,-.05],[.158,-.04],[.15,.02],[.12,.085],[.06,.125],[0,.135]],1.05,1.12),30,16);put(g,dm,BRONZE,[0,0,0],[0,0,s*-.35],1,"m");put(g,ringG(.152,.03,.014,1.06),0xd09a58,[s*.006,-.032,0],[0,0,s*-.35],1,"m");put(g,grid(lathe([[.138,-.06],[.146,-.05],[.143,.02],[.13,.05]],1.0,1.08),30,8),0xa66a34,[s*.02,-.075,0],[0,0,s*-.2],1,"m");put(g,CYL,0xd09a58,[-s*.02,.0,.165],[PI/2,0,0],[.045,.03,.045],"m");put(g,CYL,0xa66a34,[-s*.02,.0,.182],[PI/2,0,0],[.026,.01,.026],"m");
    put(A.el,grid(lathe([[.098,-.15],[.112,-.15],[.108,-.08],[.118,.0],[.108,.0]]),28,12),BRONZE,[0,0,0],[0,0,0],1,"m");put(A.el,ringG(.106,.022,.014),0xd09a58,[0,-.142,0],[0,0,0],1,"m");put(A.el,ringG(.112,.022,.014),0xd09a58,[0,-.008,0],[0,0,0],1,"m")}
  for(const L of[ch.LL,ch.LR]){put(L.kn,ringG(.112,.075,.018),BRONZE,[0,-.105,0],[0,0,0],1,"m")}
  const NV=0x2b4a86,wave=(q,u,v)=>{const a=(u*2-1)*PI,c=clothP(NV,{n:12,d:.7})(q,u,v);if(v<.06)return[...rgb(0x6db7d6),.8];const x=(a*3.2+40)%1,y=(v-.1)/.2;if(y>0&&y<1){const e=hypot(x-.45,(y-.45)*.9),w=min(abs(e-.32),abs(y-.12)*(1),x>.42?9:9);if((abs(e-.33)<.07&&!(x>.6&&y<.4))||abs(e-.14)<.05&&x<.55||y<.12)return[...rgb(0x5aa6cf),.8]}return c};
  skirt(ch,{y0:.05,y1:-.2,r0:.312,r1:.39,paint:wave,tw:1024,th:192,fold:.01,hem:a=>-.02*cos(a*2)});put(ch.body,ringG(.312,.1,.02,.88),BRONZE,[0,.05,0],[0,0,0],1,"m");put(ch.body,ringG(.3165,.05,.0185,.88),NV,[0,.05,0],[0,0,0],1,"b");for(let i=0;i<22;i++){const a=i/22*PI*2;put(ch.body,BOX,0xd09a58,[sin(a)*.336,.05,cos(a)*.336*.89],[0,a,0],[.014,.05,.012],"m")}
  skirt(ch,{a0:-.33,a1:.33,y0:.05,y1:-.25,r0:.312,r1:.39,off:.02,fold:0,nu:10,nv:12,tw:192,th:256,paint:(q,u,v)=>{const e=min(u,1-u);if(e<.06||v<.05)return[...rgb(0x6db7d6),.8];const x=(u*3)%1,y=(v-.12)/.2,d=hypot(x-.5,y-.5);if(y>0&&y<1&&(abs(d-.32)<.08&&!(x>.6&&y<.4)))return[...rgb(0x5aa6cf),.8];return[...mul(rgb(0x325597),.9+.15*n3(q,9)),.5]}});
  put(ch.body,BOX,0xc98f4e,[0,.05,.302],[-.05,0,0],[.15,.13,.035],"m");put(ch.body,BOX,0x8a5528,[0,.05,.322],[-.05,0,0],[.09,.014,.01],"m");put(ch.body,BOX,0x8a5528,[0,.04,.322],[-.05,0,0],[.014,.07,.01],"m");
  return ch}};

/* ---------- one animation for all, shaped by each character's gait ---------- */
function animate(ch,info){const{body,spine,neck,AL,AR,LL,LR}=ch,g={A:1,sway:1,arm:1,bounce:1,lean:0,...ch.cfg.gait},c=ch.cfg,Lk=c.look??.42,az=c.armZ??.5;let blink=1+Math.random()*3,shut=false;
  return(S,dt)=>{S.ph??=0;S.vy??=0;const t=S.t,w=clamp(S.sp/info.walk,0,1),r=clamp((S.sp-info.walk*1.05)/(info.run-info.walk*1.05),0,1),A=mix(.5,.82,r)*w*g.A,stride=mix(1.72*sin(.5*g.A),1.95*sin(.82*g.A),r)*(1+.06*r);
    S.ph+=S.sp*dt/stride*2*PI;const p=S.ph,br=sin(t*(g.slow?1.5:2.1)),fr=.33;
    let low=9;for(const[L,o]of[[LL,0],[LR,PI]]){const a=-sin(p+o)*A,k=(mix(.35,1.25,r)*max(0,cos(p+o))**1.3+.12*r)*w;L.hip.rotation.x=a;L.hip.rotation.z=(L===LL?-1:1)*.045*(1-w);L.kn.rotation.x=k;const f=a+k;L.ft.rotation.x=-f*.72+max(0,sin(p+o+.6))*-.15*w;low=min(low,-.19*cos(a)-.18*cos(f)-.052-.09*max(0,sin(f+L.ft.rotation.x)))}
    body.position.y=-low+r*.07*g.bounce*abs(cos(p))+w*(1-r)*.018*(g.bounce-.6)*abs(cos(p))+(1-w)*br*.003;
    body.rotation.x=mix(.06,.26,r)*w+g.lean*w;body.rotation.z=cos(p)*-.045*w*g.sway-clamp(S.vy*.05,-.2,.2)*w;body.rotation.y=sin(p)*.13*w;body.position.x=cos(p)*.02*w*(g.sway-1);
    spine.scale.set(1-(1-w)*br*.006,1+(1-w)*br*.012,1+(1-w)*br*.012);spine.rotation.y=-sin(p)*.2*w;spine.rotation.z=(1-w)*sin(t*1.05)*.018-cos(p)*.03*w*(g.sway-1);
    const q=sin(t*.45),look=(1-w)*Lk*(S.look??1)*ss(.35,.8,abs(q))*Math.sign(q);
    neck.rotation.set(-body.rotation.x*.75+(1-w)*br*.018,look+sin(p)*.07*w+clamp(S.vy*.06,-.3,.3),cos(p)*.05*w*g.sway+(1-w)*sin(t*1.05+.6)*.03);neck.position.y=ch.nY-abs(sin(p))*.012*w;
    for(const[M,s,o]of[[AL,-1,PI],[AR,1,0]]){const sw=-sin(p+o);let x=sw*mix(.6,1.05,r)*w*g.arm+(1-w)*(-.06+br*.02),z=s*(az-.12*w+(1-w)*br*.025),ex=-(.12+mix(.35,1.35,r)*w+max(0,-sw)*.3*w),ez=-s*.1;
      if(c.hips){const k=1-w;x=mix(x,.18,k);z=mix(z,s*(.95+br*.02),k);ex=mix(ex,-.35,k);ez=mix(ez,-s*1.75,k)}
      if(c.hold&&s>0){x=mix(-.55,-.75,w)+sw*.12*w;z=.32;ex=-1.0+sw*.08*w;ez=-.15}
      M.sh.rotation.x=x;M.sh.rotation.z=z;M.el.rotation.x=ex;M.el.rotation.z=ez;M.h.rotation.x=sin(p+o+1)*.15*w}
    if(ch.tab){ch.tab.rotation.set(1.35,-.35,.1);ch.glow.opacity=.8+.2*sin(t*3)}
    blink-=dt;if(blink<-.13)blink=1.6+Math.random()*3;const cl=blink<0;if(cl!=shut&&ch.blink){shut=cl;ch.blink(cl)}
    const e=cl?max(.06,abs(blink+.065)/.065):1;for(const E of ch.eyes)E.scale.y=E.userData.h*e;
    const La=LL.hip.rotation.x,Ra=LR.hip.rotation.x;
    for(const C of ch.cloth){const P=C.m.geometry.attributes.position,a=P.array,b=C.b;for(let i=0;i<b.length;i+=3){const d=max(0,C.y0-b[i+1]),k=ss(-.09,.09,b[i]),th=La*(1-k)+Ra*k,f=-sin(th)*d*1.05,h=mix(.12,1,ss(-.12,.12,b[i+2]*Math.sign(f)));a[i]=b[i]*(1+w*.05*d);a[i+1]=b[i+1]+(1-cos(th))*d*.6*h;a[i+2]=b[i+2]+f*h-body.rotation.x*d*.3}P.needsUpdate=true;C.m.geometry.computeVertexNormals()}
    for(const C of ch.wave){const P=C.m.geometry.attributes.position,a=P.array,b=C.b;for(let i=0,n=C.s.length;i<n;i++){const o=C.way(C.s[i],t,S);a[i*3]=b[i*3]+o[0];a[i*3+1]=b[i*3+1]+o[1];a[i*3+2]=b[i*3+2]+o[2]}P.needsUpdate=true}
    ch.extra?.(t,S,w,r)}}
export function create(id){const info=CAST.find(c=>c.id==id),ch=make[id]();flush(ch.root);ch.id=id;ch.info=info;ch.update=animate(ch,info);return ch}
