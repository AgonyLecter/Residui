// RESIDUI — texture procedurali (canvas): colore + normal map, decal di residui
import * as THREE from 'three';

export function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

function makeNoise(seed){
  const r=mulberry32(seed), p=new Uint8Array(512), a=[...Array(256).keys()];
  for(let i=255;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  for(let i=0;i<512;i++) p[i]=a[i&255];
  const gv=new Float32Array(256); for(let i=0;i<256;i++) gv[i]=r();
  return (x,y,per)=>{
    const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
    const X0=((xi%per)+per)%per, Y0=((yi%per)+per)%per, X1=(X0+1)%per, Y1=(Y0+1)%per;
    const v=(X,Y)=>gv[p[(p[X&255]+Y)&255]];
    const u=xf*xf*(3-2*xf), w=yf*yf*(3-2*yf);
    return lerp(lerp(v(X0,Y0),v(X1,Y0),u), lerp(v(X0,Y1),v(X1,Y1),u), w);
  };
}
const NZ=makeNoise(1337), NZ2=makeNoise(4242);
export function fbm(x,y,per,oct=4,nz=NZ){ let a=0,amp=.5,f=1,n=0; for(let i=0;i<oct;i++){ a+=amp*nz(x*f,y*f,per*f); n+=amp; amp*=.5; f*=2; } return a/n; }
const hash=(x,y)=>{ const s=Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); };
export function hexRGB(h){ const n=parseInt(h.slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255]; }

let ANISO=4;
export function setAniso(a){ ANISO=a; }

// fn(u,v,out) -> out=[r,g,b,height]
function gen(size, fn){
  const c=document.createElement('canvas'); c.width=c.height=size; const g=c.getContext('2d');
  const img=g.createImageData(size,size), d=img.data, H=new Float32Array(size*size), o=[0,0,0,0];
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){ fn(x/size,y/size,o); const i=y*size+x; d[i*4]=clamp(o[0],0,255); d[i*4+1]=clamp(o[1],0,255); d[i*4+2]=clamp(o[2],0,255); d[i*4+3]=255; H[i]=o[3]; }
  g.putImageData(img,0,0);
  return { c, H, size };
}
function normalMap(H,size,str){
  const c=document.createElement('canvas'); c.width=c.height=size; const g=c.getContext('2d'); const img=g.createImageData(size,size), d=img.data;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const l=H[y*size+((x-1+size)%size)], r=H[y*size+((x+1)%size)], u=H[((y-1+size)%size)*size+x], b=H[((y+1)%size)*size+x];
    let nx=(l-r)*str, ny=(b-u)*str, nz=1; const m=Math.hypot(nx,ny,nz); nx/=m; ny/=m; nz/=m;
    const i=(y*size+x)*4; d[i]=(nx*.5+.5)*255; d[i+1]=(ny*.5+.5)*255; d[i+2]=(nz*.5+.5)*255; d[i+3]=255;
  }
  g.putImageData(img,0,0); return c;
}
function toTex(canvas, srgb){
  const t=new THREE.CanvasTexture(canvas); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=ANISO;
  if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.needsUpdate=true; return t;
}
function pack(res, nstr){ return { map:toTex(res.c,true), normal:toTex(normalMap(res.H,res.size,nstr),false) }; }

// ===== superfici =====
export function texWall(kind, base, size){
  const [R,G,B]=hexRGB(base);
  if(kind==='tiles') return pack(gen(size,(u,v,o)=>{
    const tu=u*20, tv=v*20, fu=tu-Math.floor(tu), fv=tv-Math.floor(tv), grout=(fu<.06||fv<.06);
    const tile=hash(Math.floor(tu),Math.floor(tv))*14-7, n=fbm(u*6,v*6,6)*30-15, grime=Math.max(0,v-.75)*120*fbm(u*12,v*3,12);
    const k=grout?-55:tile+n; const bb=v>.955?-90:0;
    o[0]=R+k-grime+bb; o[1]=G+k-grime*1.05+bb; o[2]=B+k-grime*1.15+bb; o[3]=grout?0:1;
  }),2.2);
  if(kind==='concrete') return pack(gen(size,(u,v,o)=>{
    const n=fbm(u*5,v*5,5,5)*60-30, f=(hash(u*999,v*777)-.5)*16, pit=fbm(u*40,v*40,40,2,NZ2)>.72?-35:0;
    const crack=Math.abs(fbm(u*3,v*3,3,5,NZ2)-.5)<.008?-60:0, stain=Math.max(0,v-.6)*fbm(u*8,v*2,8)*90, form=(Math.abs((v*3)%1-.5)<.004)?-25:0;
    const k=n+f+pit+crack-stain+form; o[0]=R+k; o[1]=G+k; o[2]=B+k*1.05; o[3]=(n+pit+crack)/60;
  }),3);
  return pack(gen(size,(u,v,o)=>{ // intonaco dipinto, battiscopa, sporco in basso
    const m=fbm(u*8,v*8,8)*22-11, f=(hash(u*1000,v*1000)-.5)*8, drip=fbm(u*30,v*1.5,30,3)>.66?-14*v:0;
    const grime=Math.max(0,v-.8)*140*fbm(u*10,v*4,10), scuff=(v>.82&&v<.95&&fbm(u*25,v*20,25,2,NZ2)>.7)?-25:0;
    let k=m+f+drip-grime+scuff, r=R+k, g=G+k, b=B+k*.95, h=(m+f)/30;
    if(v>.955){ const bb=52+f; r=bb; g=bb; b=bb+3; h=1.2; } else if(v>.948){ r*=.5; g*=.5; b*=.5; h=.6; }
    o[0]=r; o[1]=g; o[2]=b; o[3]=h;
  }),1.6);
}
export function texFloor(kind, base, size){
  const [R,G,B]=hexRGB(base);
  if(kind==='vinyl') return pack(gen(size,(u,v,o)=>{
    const tu=u*6.66, tv=v*6.66, seam=((tu%1)<.01||(tv%1)<.01), sp=(hash(u*800,v*800)>.97)?-30:(hash(u*600+3,v*600)>.985?25:0);
    const n=fbm(u*4,v*4,4)*24-12, scuff=fbm(u*20,v*20,20,3,NZ2)>.68?-18:0, k=(seam?-40:0)+sp+n+scuff;
    o[0]=R+k; o[1]=G+k; o[2]=B+k; o[3]=seam?0:1;
  }),1.5);
  if(kind==='concrete') return pack(gen(size,(u,v,o)=>{
    const n=fbm(u*4,v*4,4,5)*56-28, f=(hash(u*900,v*900)-.5)*18, stain=fbm(u*3,v*3,3,4,NZ2)>.62?-28:0, crack=Math.abs(fbm(u*2,v*2,2,5,NZ2)-.5)<.006?-55:0;
    const k=n+f+stain+crack; o[0]=R+k; o[1]=G+k*.97; o[2]=B+k*.95; o[3]=(n+crack)/50;
  }),2.5);
  if(kind==='lino') return pack(gen(size,(u,v,o)=>{
    const c=((Math.floor(u*8)+Math.floor(v*8))&1), n=fbm(u*6,v*6,6)*20-10, wear=fbm(u*3,v*3,3)*30;
    const r=c?150:88, g=c?136:70, b=c?112:52; o[0]=r+n-wear*.3; o[1]=g+n-wear*.3; o[2]=b+n-wear*.3; o[3]=c*.2+n/40;
  }),1);
  return pack(gen(size,(u,v,o)=>{ // moquette a quadrotte
    const tu=u*4, tv=v*4, ti=Math.floor(tu), tj=Math.floor(tv), seam=((tu%1)<.008||(tv%1)<.008);
    const tone=hash(ti,tj)*16-8, fib=(hash(u*1400,v*1400)-.5)*34, dir=((ti+tj)&1)?Math.sin(v*900)*5:Math.sin(u*900)*5;
    const n=fbm(u*6,v*6,6)*14-7, stain=fbm(u*2.5,v*2.5,2.5,4,NZ2)>.64?-30:0, k=tone+fib+dir+n+stain+(seam?-25:0);
    o[0]=R+k+stain*.2; o[1]=G+k; o[2]=B+k; o[3]=fib/34+(seam?-1:0);
  }),2.2);
}
export function texCeil(base,size){
  const [R,G,B]=hexRGB(base);
  return pack(gen(size,(u,v,o)=>{
    const tu=u*4, tv=v*4, grid=((tu%1)<.02||(tv%1)<.02), dot=(hash(Math.floor(u*160),Math.floor(v*160))>.55 && ((u*160)%1-.5)**2+((v*160)%1-.5)**2<.08);
    const stain=fbm(u*2,v*2,2,4,NZ2), ring=stain>.6?(stain>.64&&stain<.66?-50:-22):0, n=(hash(u*700,v*700)-.5)*10;
    const k=(grid?-70:0)+(dot?-30:0)+n; o[0]=R+k+ring*.6; o[1]=G+k+ring*.8; o[2]=B+k+ring*1.2; o[3]=grid?0:dot?.3:1;
  }),1.4);
}
export function texGrime(size){
  return toTex(gen(size,(u,v,o)=>{ const n=fbm(u*6,v*6,6)*40, s=fbm(u*30,v*2,30,2,NZ2)>.7?25:0, k=235-n-s+(hash(u*500,v*500)-.5)*14; o[0]=k; o[1]=k; o[2]=k; o[3]=0; }).c,true);
}
export function texMetal(size){
  return pack(gen(size,(u,v,o)=>{
    const br=(hash(Math.floor(v*400),3)-.5)*18, n=fbm(u*4,v*4,4)*30, chip=fbm(u*14,v*14,14,3,NZ2)>.74, rust=fbm(u*5,v*5,5,4,NZ2)>.68;
    const riv=[.06,.94].some(a=>[.05,.5,.95].some(b=>(u-a)**2+(v-b)**2<.00025));
    let r=96+br-n, g=102+br-n, b=108+br-n; if(chip){ r=150; g=150; b=152; } if(rust){ r=110; g=62; b=38; } if(riv){ r+=40; g+=40; b+=40; }
    o[0]=r; o[1]=g; o[2]=b; o[3]=(chip?.6:0)+(riv?2:0)+br/40;
  }),2);
}

// ===== decal (canvas con alpha) =====
function cv(n){ const c=document.createElement('canvas'); c.width=c.height=n; return c; }
function blob(g,x,y,r,rng){ g.beginPath(); const k=10; for(let i=0;i<=k;i++){ const a=i/k*Math.PI*2, rr=r*(.75+rng()*.5); const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr; i?g.lineTo(px,py):g.moveTo(px,py); } g.closePath(); g.fill(); }
function shade(g,n,inner,outer){ g.globalCompositeOperation='source-atop'; const gr=g.createRadialGradient(n/2,n/2,n*.05,n/2,n/2,n*.5); gr.addColorStop(0,inner); gr.addColorStop(1,outer); g.fillStyle=gr; g.fillRect(0,0,n,n); g.globalCompositeOperation='source-over'; }
function dtex(c){ const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=ANISO; return t; }

export function bloodTex(kind, seed, old){
  const n=256, c=cv(n), g=c.getContext('2d'), r=mulberry32(seed); const col=old?'rgb(50,22,12)':'rgb(74,3,3)';
  g.fillStyle=col; g.strokeStyle=col;
  if(kind==='pool'){
    for(let i=0;i<16;i++){ const a=r()*6.28, d=r()*42; blob(g,128+Math.cos(a)*d,128+Math.sin(a)*d,22+r()*30,r); }
    for(let i=0;i<45;i++){ const a=r()*6.28, d=62+r()*58; g.beginPath(); g.arc(128+Math.cos(a)*d,128+Math.sin(a)*d,1+r()*4.5,0,7); g.fill(); }
    shade(g,n,old?'rgba(62,28,16,1)':'rgba(98,6,5,1)',old?'rgba(26,12,7,1)':'rgba(26,0,0,1)');
  } else if(kind==='trail'){
    let y=128; for(let x=18;x<238;x+=6){ y+=(r()-.5)*5; blob(g,x,y,12+r()*10+(x>200?8:0),r); }
    g.lineCap='round'; for(let k=0;k<6;k++){ g.lineWidth=1+r()*2.5; g.beginPath(); let yy=128+(r()-.5)*30; g.moveTo(10,yy); for(let x=10;x<246;x+=12){ yy+=(r()-.5)*3; g.lineTo(x,yy); } g.stroke(); }
    shade(g,n,'rgba(92,5,4,1)','rgba(30,0,0,1)');
  } else if(kind==='splat'){
    blob(g,128,110,26,r);
    for(let i=0;i<26;i++){ const a=r()*6.28, len=30+r()*80; g.lineWidth=2+r()*5; g.lineCap='round'; g.beginPath(); g.moveTo(128,110); g.lineTo(128+Math.cos(a)*len,110+Math.sin(a)*len*.8); g.stroke(); g.beginPath(); g.arc(128+Math.cos(a)*(len+6),110+Math.sin(a)*(len+6)*.8,2+r()*4,0,7); g.fill(); }
    for(let i=0;i<9;i++){ const x=90+r()*76, y0=110+r()*30, len=40+r()*100; g.lineWidth=2+r()*3; g.beginPath(); g.moveTo(x,y0); g.lineTo(x+(r()-.5)*3,Math.min(250,y0+len)); g.stroke(); g.beginPath(); g.arc(x,Math.min(248,y0+len),2.5+r()*1.5,0,7); g.fill(); }
    shade(g,n,'rgba(96,6,5,1)','rgba(32,0,0,1)');
  } else if(kind==='claw'){
    g.lineCap='round';
    for(let k=0;k<4;k++){ const x0=60+k*34, sk=(r()-.5)*20; g.strokeStyle='rgba(12,8,6,.95)'; g.lineWidth=7-k*.6; g.beginPath(); g.moveTo(x0,30); g.quadraticCurveTo(x0+18+sk,128,x0+8,230-k*12); g.stroke();
      g.strokeStyle='rgba(200,190,170,.35)'; g.lineWidth=1.5; g.beginPath(); g.moveTo(x0+4,34); g.quadraticCurveTo(x0+22+sk,128,x0+12,226-k*12); g.stroke(); }
    g.fillStyle='rgba(90,5,5,.8)'; for(let i=0;i<14;i++){ g.beginPath(); g.arc(60+r()*120,40+r()*180,1+r()*3,0,7); g.fill(); }
  } else if(kind==='growth'){
    for(let i=0;i<10;i++){ g.fillStyle=`rgba(${30+r()*30},${4+r()*6},${6+r()*8},.9)`; blob(g,128+(r()-.5)*90,128+(r()-.5)*90,18+r()*30,r); }
    g.strokeStyle='rgba(70,8,14,.9)'; g.lineCap='round';
    for(let k=0;k<22;k++){ g.lineWidth=1+r()*3; g.beginPath(); let x=128,y=128,a=r()*6.28; g.moveTo(x,y); for(let s=0;s<14;s++){ a+=(r()-.5)*.8; x+=Math.cos(a)*7; y+=Math.sin(a)*7; g.lineTo(x,y); } g.stroke(); }
    shade(g,n,'rgba(60,6,10,1)','rgba(10,2,3,1)');
  } else if(kind==='paper'){
    g.fillStyle='#e9e5da'; g.fillRect(70,40,116,160); g.fillStyle='rgba(60,60,60,.55)';
    for(let y=58;y<190;y+=8) g.fillRect(80,y,70+r()*26,2.2); if(r()<.4){ g.fillStyle='rgba(110,8,8,.8)'; blob(g,90+r()*80,60+r()*120,8+r()*10,r); }
  }
  return dtex(c);
}

// testo su canvas (cartelli, poster, schermo CRT)
export function textCanvas(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=ANISO; return { t, c }; }

// ===== SANGUE 2.0: mappa di altezza → colore per spessore + normal map (sangue spesso e lucido) =====
const sm_=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export function bloodTex2(kind, seed, size, old){
  const r=mulberry32(seed), S=size/256;
  const hc=document.createElement('canvas'); hc.width=hc.height=size; const g=hc.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,size,size); g.globalCompositeOperation='lighter';
  const ell=(x,y,rx,ry,rot,a)=>{ g.save(); g.translate(x*S,y*S); g.rotate(rot); g.scale(1,Math.max(.05,ry/rx)); const gr=g.createRadialGradient(0,0,0,0,0,rx*S); gr.addColorStop(0,`rgba(255,255,255,${a})`); gr.addColorStop(.6,`rgba(255,255,255,${a*.7})`); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.beginPath(); g.arc(0,0,rx*S,0,7); g.fill(); g.restore(); };
  const dot=(x,y,rad,a)=>ell(x,y,rad,rad,0,a);
  if (kind==='pool'){
    for (let i=0;i<24;i++){ const a=r()*6.28, d=Math.pow(r(),.7)*42; dot(128+Math.cos(a)*d,128+Math.sin(a)*d,16+r()*30,.42); }
    for (let k=0;k<5;k++){ const a=r()*6.28, len=35+r()*55, w=7+r()*6; let x=128+Math.cos(a)*30, y=128+Math.sin(a)*30, aa=a; for (let t=0;t<1;t+=.04){ aa+=(r()-.5)*.3; x+=Math.cos(aa)*len*.04; y+=Math.sin(aa)*len*.04; dot(x,y,w*(1-t*.7),.42); } dot(x,y,w*.6,.5); }
    for (let i=0;i<80;i++){ const a=r()*6.28, d=52+Math.pow(r(),.8)*72, s=(1+r()*4)*(1-(d-52)/90); ell(128+Math.cos(a)*d,128+Math.sin(a)*d,s*(1.4+r()),s,a,.85); }
  } else if (kind==='splat'){
    for (let i=0;i<12;i++) dot(128+(r()-.5)*34,108+(r()-.5)*30,12+r()*16,.5);
    for (let i=0;i<110;i++){ const a=r()*6.28, d=18+Math.pow(r(),.65)*105, s=Math.max(.6,(1+r()*4)*(1-d/140)); ell(128+Math.cos(a)*d,108+Math.sin(a)*d*.85,s*(1.3+d/38),s,a,.85); }
    for (let k=0;k<9;k++){ const x=98+r()*60, y0=104+r()*34, len=40+r()*105, w=1.6+r()*2.6; let xx=x; for (let t=0;t<=1;t+=.015){ xx+=(r()-.5)*.5; dot(xx,y0+t*len,w*(1-t*.45),.55); } dot(xx,y0+len+1,w*1.5,.85); }
  } else {
    let y=128; for (let x=6;x<250;x+=2.5){ y+=(r()-.5)*2.2; dot(x,y,9+5*Math.sin(x*.045+seed)+(x<46?9:0)*(1-x/46),.3); }
    for (let k=0;k<6;k++){ let yy=128+(r()-.5)*26; const a=.35+r()*.3; for (let x=8;x<248;x+=1.6){ yy+=(r()-.5)*.7; dot(x,yy,1.4+r()*.6,a); } }
    for (let i=0;i<50;i++){ const x=r()*256, yy=128+(r()-.5)*80; ell(x,yy,2+r()*3,1+r()*1.6,r()*6,.75); }
  }
  g.globalCompositeOperation='source-over';
  const hd=g.getImageData(0,0,size,size).data, N=size*size, H=new Float32Array(N);
  for (let i=0;i<N;i++) H[i]=Math.min(1,hd[i*4]/255);
  const c=document.createElement('canvas'); c.width=c.height=size; const cg=c.getContext('2d'), img=cg.createImageData(size,size), d=img.data;
  for (let yy=0;yy<size;yy++) for (let xx=0;xx<size;xx++){
    const i=yy*size+xx, h=H[i], a=sm_(.1,.19,h); if (a<=0) continue;
    const th=sm_(.19,.9,h), ring=sm_(.1,.16,h)*(1-sm_(.16,.3,h)), n=fbm(xx/size*7,yy/size*7,7,3)-.5, sp=(hash(xx,yy)-.5)*.08;
    let R,G_,B; if (old){ R=lerp(86,38,th); G_=lerp(40,17,th); B=lerp(24,10,th); } else { R=lerp(150,58,th); G_=lerp(12,2,th); B=lerp(10,3,th); }
    const k=1-.42*ring+n*.3+sp; d[i*4]=R*k; d[i*4+1]=G_*k; d[i*4+2]=B*k; d[i*4+3]=a*255;
    H[i]=sm_(.08,.95,h);
  }
  cg.putImageData(img,0,0);
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=ANISO;
  const normal=new THREE.CanvasTexture(normalMap(H,size,old?2.5:6)); normal.anisotropy=ANISO;
  return { map, normal };
}
// pelle della creatura: nera, umida, venata
export function texSkin(size){
  return pack(gen(size,(u,v,o)=>{ const n=fbm(u*8,v*8,8,5), vein=Math.abs(fbm(u*3,v*3,3,5,NZ2)-.5), vv=vein<.025?1-vein/.025:0, k=26+n*30;
    o[0]=k*.85+vv*40; o[1]=k*.5; o[2]=k*.5+vv*6; o[3]=n*1.2+vv*.8; }),3);
}
