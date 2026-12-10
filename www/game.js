// RESIDUI — incrementale horror in prima persona. Creato da AgonyApp.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { SECT, UPG, TOOLS, MESS_INFO, NOISES, NOISES_LATE, MSG, ITEMS, CONTRACTS, PHONE, ACH, FILES, SAFES, pad } from './data.js';
import * as A from './audio.js';
import { mulberry32, texWall, texFloor, texCeil, texGrime, texMetal, bloodTex, bloodTex2, texSkin, textCanvas, setAniso } from './tex.js';

// ================= UTIL =================
const $ = s => document.querySelector(s);
const PI = Math.PI;
const clamp = (v,a,b) => v<a?a:v>b?b:v;
const lerp = (a,b,t) => a+(b-a)*t;
const rnd = (a,b) => a+Math.random()*(b-a);
const pick = (arr, r=Math.random) => arr[Math.floor(r()*arr.length)];
function fmt(n){
  n = Math.floor(n); if (n < 10000) return n.toLocaleString('it-IT');
  const u=['K','M','B','T','Qa','Qi']; let i=-1; let x=n; while (x>=1000 && i<u.length-1){ x/=1000; i++; }
  return (x<10?x.toFixed(2):x<100?x.toFixed(1):x.toFixed(0)).replace('.',',')+u[i];
}

// ================= SALVATAGGIO =================
const KEY = 'residui_v1';
const DEF = () => ({ cr:0, up:{}, sector:0, unlocked:[0], shifts:0, deaths:0, emp:47, sen:0, items:[], msgs:[], read:[], last:Date.now(),
  firstRemains:false, glimpsed:false, ended:false, introSeen:false, noItem:0, report:null, tut:0,
  files:[], ach:[],
  stats:{ cleaned:0, earned:0, best:0, full:0, close:0, phone:0, contracts:0 }, set:{ q:-1, bright:1, sens:1, vol:.8, body:true, music:true } });
let S = DEF();
try { const raw = localStorage.getItem(KEY); if (raw){ const o = JSON.parse(raw); const d = DEF(); S = Object.assign(d, o); S.set = Object.assign(DEF().set, o.set||{}); S.stats = Object.assign(DEF().stats, o.stats||{}); } } catch(e){}
let WIPING=false;
function save(){ if (WIPING) return; S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
function newGame(){ const keep=Object.assign({}, S.set); WIPING=true; try { localStorage.setItem(KEY, JSON.stringify(Object.assign(DEF(), { set:keep }))); } catch(_){} try { sessionStorage.clear(); } catch(_){} location.reload(); }
const lv = id => S.up[id]||0;

// ===== valori derivati =====
const tierOf = l => l>=12?3:l>=7?2:l>=3?1:0;
const toolTier = () => tierOf(lv('mop'));
const cleanPow = (l=lv('mop')) => (1+.35*l)*(1+.15*tierOf(l));
const senMult = () => 1+.02*Math.min(S.sen,50);
const achMult = () => 1+.03*S.ach.length;
const payMult = () => (1+.25*lv('pay'))*senMult()*achMult();
const stamMax = (l=lv('stam')) => 3.5+1.2*l;
const moveSpd = () => (2.4+.17*lv('shoe'))*spdMod();
const secBonus = si => Math.round((SECT[si].W*SECT[si].H-49)*.6);
const shiftTime = (l=lv('time'), si=S.sector) => 70+8*l+secBonus(si);
const radarR = () => [0,12,22,35,999][lv('radar')];
const foamR = () => lv('foam') ? .8+.25*lv('foam') : 0;
const prodB = (l=lv('prod')) => .25+.1*l;
const maxSec = () => Math.max(...S.unlocked);
const idleRate = (l=lv('crew')) => l*4*SECT[maxSec()].mult;
const upCost = u => Math.round(u.base*Math.pow(u.g, lv(u.id)));
function upEff(u,l){
  switch(u.id){
    case 'mop': return `×${cleanPow(l).toFixed(2)} · ${TOOLS[tierOf(l)]}`;
    case 'pay': return `+${l*25}%`;
    case 'time': return `${shiftTime(l)} s`;
    case 'shoe': return `${(2.4+.17*l).toFixed(2)} m/s`;
    case 'light': return `${14+3*l} m`;
    case 'radar': return ['Assente','12 m','22 m','35 m','Intero piano'][l];
    case 'foam': return l?`raggio ${(.8+.25*l).toFixed(2)} m`:'Assente';
    case 'prod': return `+${Math.round(prodB(l)*100)}%`;
    case 'crew': return `${fmt(idleRate(l))} ₡/min`;
    case 'stam': return `${stamMax(l).toFixed(1)} s di corsa`;
    case 'map': return ['Assente','Pianta e uscita','Pianta, uscita e residui'][l];
    case 'scraper': case 'spray': case 'vac': return l?'In dotazione':'Non in dotazione';
    case 'cams': return `${l} telecamer${l===1?'a':'e'}`;
    case 'cart': return `${1+l} sacch${l?'i':'o'} alla volta`;
    case 'quiet': return l?`-${l*25}% rumore`:'Normali';
    case 'bait': return `${l} in tasca`;
  }
  return '';
}

// ================= RENDERER =================
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window);
if (S.set.q < 0) S.set.q = IS_TOUCH ? 1 : 2;
const TS = S.set.q === 0 ? 256 : 512;
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:false, powerPreference:'high-performance', stencil:false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = S.set.bright;
renderer.shadowMap.enabled = S.set.q > 0;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, .075);
const camera = new THREE.PerspectiveCamera(64, innerWidth/innerHeight, .04, 34);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0x8a96a8, 0x1c1610, .2); scene.add(hemi);
const flash = new THREE.SpotLight(0xfff1dc, 16, 16, .45, .6, 1.6);
flash.position.set(.16,-.1,.06); flash.target.position.set(.02,-.1,-1.5);
camera.add(flash); camera.add(flash.target);
// la torcia è a pochi centimetri da braccio e mano: comprimiamo la luce diretta sui modelli in prima persona per non bruciarli
function vmClampMat(mat){
  if (!mat || mat.userData.vmc || !(mat.isMeshStandardMaterial||mat.isMeshLambertMaterial||mat.isMeshPhongMaterial)) return; mat.userData.vmc=true;
  const prev=mat.onBeforeCompile, pk=mat.customProgramCacheKey?mat.customProgramCacheKey.bind(mat):null;
  mat.onBeforeCompile=(sh,r)=>{ if (prev) prev.call(mat,sh,r); sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n  reflectedLight.directDiffuse = reflectedLight.directDiffuse / (vec3(1.0) + reflectedLight.directDiffuse / 0.55);\n  reflectedLight.directSpecular = reflectedLight.directSpecular / (vec3(1.0) + reflectedLight.directSpecular / 0.18);'); };
  mat.customProgramCacheKey=()=>(pk?pk():'')+'|vmc'; mat.needsUpdate=true;
}
function vmClampTree(root){ root.traverse(o=>{ if (o.isMesh){ if (Array.isArray(o.material)) o.material.forEach(vmClampMat); else vmClampMat(o.material); } }); }
flash.castShadow = S.set.q > 0;
flash.shadow.mapSize.set(S.set.q===2?1024:512, S.set.q===2?1024:512);
flash.shadow.camera.near = .15; flash.shadow.camera.far = 30; flash.shadow.bias = -.0004; flash.shadow.normalBias = .03;
const POOL = []; for (let i=0;i<3;i++){ const l = new THREE.PointLight(0xffffff, 0, 9.5, 2); l.position.set(0,-50,0); scene.add(l); POOL.push({ l, fix:null, fade:0 }); }
const roomLight = new THREE.PointLight(0xfff0d2, 7, 7.5, 2); roomLight.position.set(0,2.45,2.0); scene.add(roomLight);
// luce principale dello stanzino: il neon proietta ombre vere di scrivania, sedia e armadietti
const roomSpot = new THREE.SpotLight(0xfff0d2, 0, 9, 1.25, .8, 1.5); roomSpot.position.set(0,2.72,2.0); roomSpot.target.position.set(.2,0,2.3); scene.add(roomSpot); scene.add(roomSpot.target);
roomSpot.castShadow = S.set.q > 0; roomSpot.shadow.mapSize.set(512,512); roomSpot.shadow.camera.near=.3; roomSpot.shadow.camera.far=6; roomSpot.shadow.bias=-.0006; roomSpot.shadow.normalBias=.04;
const faceLight = { position:new THREE.Vector3(), intensity:0 };
const exitLight = { color:new THREE.Color(), intensity:0 };

// ===== post-processing =====
// obiettivo da bodycam: distorsione a barilotto, aberrazione, nitidezza, sporco sulla lente, color grading, grana
const FX = {
  uniforms:{ tDiffuse:{value:null}, uTime:{value:0}, uDanger:{value:0}, uFlash:{value:0}, uFlashCol:{value:new THREE.Vector3(1,0,0)}, uGrain:{value:.075}, uBody:{value:1}, uRes:{value:new THREE.Vector2(1280,720)}, uGlitch:{value:0}, tLens:{value:null}, uLens:{value:0} },
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`uniform sampler2D tDiffuse;uniform sampler2D tLens;uniform float uLens;uniform float uTime,uDanger,uFlash,uGrain,uBody,uGlitch;uniform vec2 uRes;uniform vec3 uFlashCol;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x),mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x),f.y);}
  void main(){
    float k=0.17*uBody+uDanger*0.1;
    vec2 c0=vUv-0.5; float r2=dot(c0,c0);
    vec2 uv=0.5+c0*(1.0+k*r2)/(1.0+k*0.2);
    float gl=uGlitch+uDanger*0.35*step(0.93,h(vec2(floor(uTime*14.0),7.0)));
    uv.x+=(h(vec2(floor(uTime*40.0),floor(uv.y*60.0)))-0.5)*0.012*gl;
    uv.y=fract(uv.y+uGlitch*0.25*sin(uTime*2.0))*step(0.001,uGlitch)+uv.y*(1.0-step(0.001,uGlitch));
    float la=0.0; vec2 lo=vec2(0.0);
    if(uLens>0.0){ la=texture2D(tLens,vUv).a; lo=vec2(texture2D(tLens,vUv+vec2(0.006,0.0)).a-la,texture2D(tLens,vUv+vec2(0.0,0.012)).a-la)*0.035; uv+=lo; }
    vec2 c=uv-0.5; float d=dot(c,c);
    vec2 off=c*(0.0015+0.0028*uBody+uDanger*0.01)*(1.0+d*6.0);
    vec3 col=vec3(texture2D(tDiffuse,uv+off).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-off).b);
    vec2 px=1.0/uRes;
    vec3 bl=(texture2D(tDiffuse,uv+vec2(px.x,0.0)).rgb+texture2D(tDiffuse,uv-vec2(px.x,0.0)).rgb+texture2D(tDiffuse,uv+vec2(0.0,px.y)).rgb+texture2D(tDiffuse,uv-vec2(0.0,px.y)).rgb)*0.25;
    col+=(col-bl)*0.75*uBody;
    float lum=dot(col,vec3(0.299,0.587,0.114));
    col=mix(col*vec3(0.9,1.02,1.08),col*vec3(1.07,1.0,0.9),smoothstep(0.12,0.65,lum));
    col=mix(vec3(lum),col,0.82);
    col=mix(col,col*vec3(0.55,0.05,0.04)+vec3(0.05,0.0,0.0),la*0.75); col+=vec3(0.22,0.04,0.03)*clamp(-lo.y*30.0,0.0,1.0)*la;
    col+=vec3(0.0,0.05,0.12)*uGlitch*step(0.7,h(vec2(floor(uv.y*90.0),floor(uTime*30.0))));
    float dirt=n2(vUv*vec2(7.0,4.0))*n2(vUv*vec2(21.0,15.0)+3.7);
    col+=col*smoothstep(0.45,1.0,lum)*dirt*0.9*uBody;
    float vig=smoothstep(0.9,0.12,d*1.8); col*=mix(0.1,1.0,vig);
    if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) col=vec3(0.0);
    float g=h(vUv*uRes+fract(uTime*7.31)*91.0)-0.5; col+=g*uGrain*(0.7+uDanger);
    col-=0.025*uBody*step(0.5,fract(vUv.y*uRes.y*0.5))*0.0;
    col=mix(col,vec3(lum*1.5,lum*0.25,lum*0.2),uDanger*0.45*(0.65+0.35*sin(uTime*7.0)));
    col=mix(col,uFlashCol,uFlash);
    gl_FragColor=vec4(col,1.0);}`
};
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// secondo passaggio: braccio, attrezzi e oggetti in mano disegnati sopra la scena, così non entrano mai nei muri
const vmCam = new THREE.PerspectiveCamera(); vmCam.layers.set(1); vmCam.matrixAutoUpdate=false; vmCam.matrixWorldAutoUpdate=false;
const vmPass = new RenderPass(scene, vmCam); vmPass.clear=false; vmPass.clearDepth=true; composer.addPass(vmPass);
{ const r0=vmPass.render.bind(vmPass); vmPass.render=(...a)=>{ const bg=scene.background; scene.background=null; r0(...a); scene.background=bg; }; }
function syncVmCam(){ for (const c of camera.children){ if (c===flash || c===flash.target) continue; c.traverse(o=>{ if (o.layers.mask!==2) o.layers.set(1); }); } camera.updateMatrixWorld(); vmCam.matrixWorld.copy(camera.matrixWorld); vmCam.matrixWorldInverse.copy(camera.matrixWorldInverse); vmCam.projectionMatrix.copy(camera.projectionMatrix); vmCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); }
function vmLayers(){ scene.traverse(o=>{ if (o.isLight) o.layers.enable(1); }); }
const bloom = new UnrealBloomPass(new THREE.Vector2(256,256), .65, .6, .96);
{ const bs=bloom.setSize.bind(bloom); bloom.setSize=(w,h)=>bs(Math.max(64,Math.round(w*.5)),Math.max(64,Math.round(h*.5))); }
composer.addPass(bloom);
const after = new AfterimagePass(.62); composer.addPass(after);
composer.addPass(new OutputPass());
const fxPass = new ShaderPass(FX); composer.addPass(fxPass);
const FXU = fxPass.uniforms;

const ROT = () => document.body.classList.contains('rot');
const gameW = () => ROT() ? innerHeight : innerWidth;
const gameH = () => ROT() ? innerWidth : innerHeight;
function gp(e){ return ROT() ? [e.clientY, innerWidth-e.clientX] : [e.clientX, e.clientY]; }
function resize(){
  document.body.classList.toggle('rot', innerHeight>innerWidth);
  const w = gameW(), h = gameH();
  camera.aspect = w/h; camera.fov = w/h < 1.2 ? 75 : 64; G.baseFov = camera.fov; camera.updateProjectionMatrix();
  renderer.setSize(w,h,false); composer.setSize(w,h);
  const pr=renderer.getPixelRatio(); FXU.uRes.value.set(w*pr,h*pr);
}
const PRS = { k:1 };
function applyQuality(){
  const q = S.set.q, dpr = window.devicePixelRatio||1;
  const ch=Math.max(240,Math.min(innerWidth,innerHeight)); const pr = Math.min(dpr, [360,440,720][q]/ch)*PRS.k;
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  bloom.enabled = q > 0;
  after.enabled = q === 2 && S.set.body;
  if (L.cim) L.cim.visible = q > 0;
  FXU.uBody.value = S.set.body ? 1 : 0;
  const sh = q > 0;
  if (renderer.shadowMap.enabled !== sh){ renderer.shadowMap.enabled = sh; scene.traverse(o=>{ if (o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true); } }); }
  flash.castShadow = sh; roomSpot.castShadow = sh;
  const ms = q===2?1024:512;
  if (flash.shadow.mapSize.x !== ms){ flash.shadow.mapSize.set(ms,ms); if (flash.shadow.map){ flash.shadow.map.dispose(); flash.shadow.map = null; } }
  resize();
}
addEventListener('resize', resize);
addEventListener('orientationchange', ()=>setTimeout(resize,200));

// ================= MATERIALI & GEOMETRIE =================
let grimeTex, furnMat, fleshMat, glintMat, fixMat;
const MATC = {};
function themeMats(si){
  if (MATC[si]) return MATC[si];
  const th = SECT[si].th;
  const real = realEnvMats(si); if (real) return MATC[si]=real;
  const w = texWall(th.wallT, th.wall, TS), f = texFloor(th.floorT, th.floor, TS), c = texCeil(th.ceil, TS);
  return MATC[si] = {
    wall: th.wallT==='tiles' ? new THREE.MeshStandardMaterial({ map:w.map, normalMap:w.normal, roughness:.32 }) : new THREE.MeshLambertMaterial({ map:w.map, normalMap:w.normal }),
    floor: new THREE.MeshStandardMaterial({ map:f.map, normalMap:f.normal, roughness: th.wet?.3: th.floorT==='vinyl'?.42: th.floorT==='concrete'?.78:1, metalness:0 }),
    ceil: new THREE.MeshLambertMaterial({ map:c.map }),
  };
}
function worldUV(geo, sU, sV){
  const p=geo.attributes.position, n=geo.attributes.normal, uv=geo.attributes.uv;
  for (let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), ax=Math.abs(n.getX(i)), ay=Math.abs(n.getY(i));
    if (ay>.5) uv.setXY(i, x/sU, z/sU); else if (ax>.5) uv.setXY(i, z/sU, y/sV); else uv.setXY(i, x/sU, y/sV);
  }
  uv.needsUpdate = true; return geo;
}
function colorize(g, hex){ const c=new THREE.Color(hex), n=g.attributes.position.count, a=new Float32Array(n*3); for (let i=0;i<n;i++){ a[i*3]=c.r; a[i*3+1]=c.g; a[i*3+2]=c.b; } g.setAttribute('color', new THREE.BufferAttribute(a,3)); return g; }
function bx(w,h,d,x,y,z,col,ry=0,rx=0,rz=0){ const g=new THREE.BoxGeometry(w,h,d).toNonIndexed(); if(rz)g.rotateZ(rz); if(rx)g.rotateX(rx); if(ry)g.rotateY(ry); g.translate(x,y,z); return colorize(g,col); }
function cyl(rt,rb,h,x,y,z,col,seg=8,rx=0,rz=0){ const g=new THREE.CylinderGeometry(rt,rb,h,seg).toNonIndexed(); if(rx)g.rotateX(rx); if(rz)g.rotateZ(rz); g.translate(x,y,z); return colorize(g,col); }
function ico(r,x,y,z,col,sy=1){ const g=new THREE.IcosahedronGeometry(r,1); g.scale(1,sy,1); g.translate(x,y,z); return colorize(g,col); }

// arredi: fronte verso +z, ingombro w (x) × d (z)
const FURN = {
  desk:{ w:1.6, d:.8, parts:()=>[ bx(1.6,.04,.8,0,.74,0,'#7a5c3e'), bx(.04,.72,.76,-.76,.36,0,'#4d5156'), bx(.04,.72,.76,.76,.36,0,'#4d5156'), bx(1.48,.42,.02,0,.48,-.36,'#4d5156'),
    bx(.24,.02,.18,0,.77,-.22,'#18181a'), bx(.05,.26,.05,0,.9,-.24,'#18181a'), bx(.6,.38,.04,0,1.15,-.25,'#141416'), bx(.56,.33,.006,0,1.15,-.228,'#07090c'),
    bx(.44,.02,.15,0,.77,.06,'#2a2a2c'), bx(.22,.012,.3,.52,.766,.02,'#e6e2d6',.35), cyl(.04,.04,.1,-.55,.81,.1,'#c9c2b0',10) ] },
  chair:{ w:.58, d:.54, parts:()=>[ bx(.48,.08,.48,0,.47,0,'#25282e'), bx(.46,.52,.06,0,.82,.24,'#25282e'), bx(.05,.4,.05,0,.25,0,'#3c3c3e'), bx(.62,.04,.06,0,.05,0,'#2a2a2c'), bx(.06,.04,.62,0,.05,0,'#2a2a2c'), bx(.05,.25,.04,0,.6,.22,'#3c3c3e') ] },
  part:{ w:1.7, d:.05, parts:()=>[ bx(1.7,1.25,.05,0,.625,0,'#4a5361'), bx(1.7,.03,.07,0,1.265,0,'#a9adb3'), bx(.04,1.25,.07,-.85,.625,0,'#a9adb3'), bx(.04,1.25,.07,.85,.625,0,'#a9adb3') ] },
  cab:{ w:1.1, d:.6, parts:()=>{ const p=[bx(.47,1.32,.6,0,.66,0,'#7b8086')]; for (let i=0;i<4;i++){ p.push(bx(.43,.008,.01,0,.33*i+.33,.302,'#2f3236'), bx(.12,.02,.02,0,.33*i+.2,.31,'#c4c7cb')); } return p; } },
  bag:{ w:.5, d:.45, parts:()=>[ ico(.26,0,.26,0,'#151515',1) ] },
  sign:{ w:.32, d:.38, parts:()=>[ bx(.3,.62,.04,0,.31,0,'#e3c21b') ] },
  ext:{ w:.3, d:.3, parts:()=>[ cyl(.08,.08,.5,0,.25,0,'#b51c1c',10) ] },
  crate:{ w:.62, d:.66, parts:()=>[ bx(.6,.42,.62,0,.21,0,'#2747b5') ] },
  plant:{ w:.45, d:.45, parts:()=>[ bx(.34,.36,.34,0,.18,0,'#3a3a3a'), cyl(.02,.02,.4,0,.5,0,'#3d2c1c'), ico(.32,0,.85,0,'#2c4527',1.3), ico(.2,.12,1.05,.05,'#4a4a26') ] },
  table:{ w:2.8, d:1.1, parts:()=>[ bx(2.8,.05,1.1,0,.74,0,'#4f3a28'), bx(.3,.71,.6,-.9,.36,0,'#2b2b2b'), bx(.3,.71,.6,.9,.36,0,'#2b2b2b') ] },
  small:{ w:.9, d:.9, parts:()=>[ bx(.9,.04,.9,0,.74,0,'#d8d4cb'), cyl(.04,.04,.72,0,.36,0,'#555555'), bx(.5,.03,.5,0,.015,0,'#444444') ] },
  cooler:{ w:.38, d:.38, parts:()=>[ bx(.36,1.0,.36,0,.5,0,'#d6d6d2'), cyl(.15,.15,.4,0,1.2,0,'#6fa7d6',12), bx(.1,.06,.04,0,.85,.19,'#3a5f8f') ] },
  vend:{ w:.9, d:.8, parts:()=>[ bx(.9,1.85,.8,0,.925,0,'#7a1c1c'), bx(.56,1.25,.02,-.1,1.1,.405,'#16232b'), bx(.2,.4,.02,.3,1.2,.405,'#2b2b2b'), bx(.5,.15,.02,-.1,.25,.405,'#0d0d0d') ] },
  shelf:{ w:1.0, d:.42, parts:()=>{ const p=[]; [[-.48,-.18],[.48,-.18],[-.48,.18],[.48,.18]].forEach(([x,z])=>p.push(bx(.04,2.0,.04,x,1,z,'#6a6e72')));
    for (let i=0;i<4;i++){ const y=.1+i*.6; p.push(bx(1,.03,.42,0,y,0,'#7d8185')); const r=mulberry32(i*7+3); let x=-.44; while (x<.36){ const w=.14+r()*.2; const h=.16+r()*.22; if (r()<.8) p.push(bx(w-.02,h,.32,x+w/2,y+.015+h/2,0,r()<.5?'#8a6a44':'#6e5537')); x+=w; } }
    return p; } },
  copier:{ w:.75, d:.62, parts:()=>[ bx(.72,.95,.6,0,.475,0,'#cfccc4'), bx(.72,.06,.6,0,.98,0,'#55575a'), bx(.3,.02,.3,.1,1.02,0,'#e8e6e0') ] },
  bench:{ w:2.0, d:.76, parts:()=>[ bx(2.0,.05,.76,0,.92,0,'#e4e7e7'), bx(1.94,.86,.7,0,.43,0,'#c8d0d3'), bx(.3,.35,.3,-.6,1.12,-.1,'#9aa3a8'), cyl(.06,.06,.25,.5,1.07,-.15,'#5fc0a8',10), cyl(.04,.04,.2,.7,1.05,.05,'#c0d8e0',10), bx(.4,.05,.3,.2,.96,.15,'#1d1f22') ] },
  cage:{ w:1.6, d:1.6, parts:()=>{ const p=[bx(1.6,.06,1.6,0,.03,0,'#2d2a28'), bx(1.6,.05,1.6,0,1.95,0,'#2d2a28')];
    for (let s=0;s<4;s++) for (let k=0;k<8;k++){ const t=-.75+k*1.5/7; if (s===0&&(k===3||k===4)) continue; const x=s<2?t:(s===2?-.78:.78), z=s<2?(s===0?.78:-.78):t; p.push(bx(.03,1.9,.03,x,.98,z,'#3a3532')); }
    p.push(bx(.5,.03,.3,.2,.08,-.3,'#6b5a48')); return p; } },
  locker:{ w:.55, d:.5, parts:()=>[ bx(.55,1.9,.5,0,.95,0,'#5d6a70'), bx(.006,1.8,.01,0,.95,.252,'#2a3033'), ...[0,1,2,3].map(i=>bx(.18,.01,.01,-.14,1.6+i*.04,.252,'#2a3033')), ...[0,1,2,3].map(i=>bx(.18,.01,.01,.14,1.6+i*.04,.252,'#2a3033')), bx(.03,.12,.03,-.04,1.0,.26,'#aaaaaa'), bx(.03,.12,.03,.04,1.0,.26,'#aaaaaa') ] },
  rdesk:{ w:1.6, d:.8, parts:()=>[ bx(1.6,.04,.8,0,.74,0,'#6b5038'), bx(.04,.72,.76,-.76,.36,0,'#3d4145'), bx(.04,.72,.76,.76,.36,0,'#3d4145'), bx(1.48,.42,.02,0,.48,-.36,'#3d4145'),
    bx(.46,.4,.44,0,.96,-.12,'#b9b29c'), bx(.36,.3,.2,0,.95,-.36,'#a8a18b'), bx(.44,.03,.16,0,.775,.2,'#c4bda8'), bx(.2,.01,.28,-.55,.765,.05,'#e8e3d4',.2), bx(.2,.01,.28,-.5,.775,.0,'#d9d3c0',-.15), cyl(.04,.035,.1,.55,.81,.15,'#8b2a2a',10) ] },
};
const FGEO = {};
const fgeo = t => FGEO[t] || (FGEO[t] = mergeGeometries(FURN[t].parts(), false));
const DECAL_GEO = new THREE.PlaneGeometry(1,1);
const FIXGEO = new THREE.BoxGeometry(1.2,.05,.6);
let BT = null; // texture decal
function makeDecalTextures(){
  const mk = (k,n,old) => Array.from({length:n},(_,i)=>bloodTex(k, 100+i*17+k.length*3, old));
  const mk2 = (k,n,sz,old) => Array.from({length:n},(_,i)=>bloodTex2(k, 300+i*31+k.length*7, sz, old)), BS = S.set.q===0?256:512;
  BT = { pool:mk2('pool',4,BS), trail:mk2('trail',2,BS), splat:mk2('splat',3,BS), claw:mk('claw',2), growth:mk('growth',2), paper:mk('paper',3), old:mk2('pool',3,256,true) };
}

// ================= EFFETTI GRAFICI AVANZATI =================
// riflessi: mappa d'ambiente generata (pannelli luminosi su soffitto scuro) per sangue lucido e pavimenti bagnati
function buildEnv(){
  try {
    const pm=new THREE.PMREMGenerator(renderer), es=new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(24,6,24), new THREE.MeshBasicMaterial({ color:0x0b0b0c, side:THREE.BackSide })));
    const pmat=new THREE.MeshBasicMaterial({ color:new THREE.Color(5,5,4.6), side:THREE.DoubleSide }), pg=new THREE.PlaneGeometry(1.2,.6);
    for (let i=-2;i<=2;i++) for (let j=-2;j<=2;j++){ const p=new THREE.Mesh(pg,pmat); p.rotation.x=PI/2; p.position.set(i*4,2.9,j*4); es.add(p); }
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(24,24), new THREE.MeshBasicMaterial({ color:0x140d0b })); fl.rotation.x=-PI/2; fl.position.y=-2.9; es.add(fl);
    const rt=pm.fromScene(es,.02); scene.environment=rt.texture; scene.environmentIntensity=.3; pm.dispose();
  } catch(e){}
}
// torcia con "cookie": anelli e imperfezioni come una vera torcia a LED
function flashCookie(){
  return textCanvas(256,256,(c,w,h)=>{ const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    [[0,'#ffffff'],[.16,'#fffaf0'],[.21,'#d4cec0'],[.3,'#f2ede2'],[.46,'#a39d92'],[.58,'#bdb7ac'],[.78,'#3c3a36'],[1,'#000000']].forEach(([o,cl])=>g.addColorStop(o,cl));
    c.fillStyle=g; c.fillRect(0,0,w,h); c.globalAlpha=.07; for (let i=0;i<46;i++){ c.fillStyle=Math.random()<.5?'#000':'#fff'; c.beginPath(); c.arc(Math.random()*w,Math.random()*h,4+Math.random()*22,0,7); c.fill(); } }).t;
}
// coni di luce volumetrici sotto i neon
const CONE_GEO=new THREE.CylinderGeometry(.32,1.45,2.85,18,1,true); CONE_GEO.translate(0,-1.425,0);
let coneMat=null;
function makeConeMat(){
  coneMat=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    uniforms:{ uCol:{ value:new THREE.Color(1,1,1) }, uK:{ value:1 } },
    vertexShader:`varying float vY;varying vec3 vN;varying vec3 vV;varying vec3 vC;varying float vD;
void main(){vY=clamp(-position.y/2.85,0.0,1.0);mat4 mm=modelMatrix;
#ifdef USE_INSTANCING
mm=mm*instanceMatrix;
#endif
vec4 wp=mm*vec4(position,1.0);vec4 mv=viewMatrix*wp;vN=normalize(mat3(viewMatrix)*mat3(mm)*normal);vV=normalize(-mv.xyz);vC=vec3(1.0);
#ifdef USE_INSTANCING_COLOR
vC=instanceColor;
#endif
vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 uCol;uniform float uK;varying float vY;varying vec3 vN;varying vec3 vV;varying vec3 vC;varying float vD;
void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(e,2.0)*pow(1.0-vY,1.7)*smoothstep(0.0,0.06,vY);a*=smoothstep(16.0,5.0,vD)*smoothstep(0.4,1.8,vD);gl_FragColor=vec4(uCol*vC*a*0.09*uK,1.0);}` });
}
// ombre di contatto (angoli muro-pavimento, sotto gli arredi)
let aoTex=null, blobTex=null, aoMat=null, blobMat=null;
function makeAO(){
  aoTex=textCanvas(8,64,(c,w,h)=>{ const g=c.createLinearGradient(0,0,0,h); g.addColorStop(0,'rgba(0,0,0,.68)'); g.addColorStop(.4,'rgba(0,0,0,.22)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(0,0,w,h); }).t;
  blobTex=textCanvas(64,64,(c,w,h)=>{ const g=c.createRadialGradient(32,32,6,32,32,32); g.addColorStop(0,'rgba(0,0,0,.6)'); g.addColorStop(.62,'rgba(0,0,0,.32)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(0,0,w,h); }).t;
  const o={ transparent:true, depthWrite:false, color:0x000000, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 };
  aoMat=new THREE.MeshBasicMaterial({ ...o, map:aoTex }); blobMat=new THREE.MeshBasicMaterial({ ...o, map:blobTex });
}
function aoStrip(arr,cx,cz,len,nx,nz,w=.62){ const g=new THREE.PlaneGeometry(len,w); g.rotateX(-PI/2); g.rotateY(Math.atan2(nx,nz)); g.translate(cx+nx*w/2,.0025,cz+nz*w/2); arr.push(g); }
// il sangue si dissolve davvero mentre lo pulisci
function dissolveify(mat){
  mat.userData.dis={ value:0 };
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uDis=mat.userData.dis;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDis;\nfloat dh_(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat dn_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(dh_(i),dh_(i+vec2(1.0,0.0)),f.x),mix(dh_(i+vec2(0.0,1.0)),dh_(i+vec2(1.0,1.0)),f.x),f.y);}')
      .replace('#include <map_fragment>','#include <map_fragment>\n{ float nn=dn_(vMapUv*7.0)*0.6+dn_(vMapUv*23.0)*0.4; diffuseColor.a*=smoothstep(uDis-0.02,uDis+0.12,nn); }');
  };
  mat.customProgramCacheKey=()=>'dissolve';
  return mat;
}
// pozze bagnate lasciate dal mocio e impronte insanguinate
const WET=[], FP=[]; let wetI=0, fpI=0;
function makePools(){
  const wetTex=textCanvas(128,128,(c,w,h)=>{ const g=c.createRadialGradient(64,64,8,64,64,64); g.addColorStop(0,'rgba(255,255,255,.6)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(0,0,w,h); }).t;
  const fpTex=textCanvas(64,128,(c,w,h)=>{ c.fillStyle='rgba(92,4,4,.95)'; c.beginPath(); c.ellipse(32,40,16,30,0,0,7); c.fill(); c.beginPath(); c.ellipse(32,102,12,19,0,0,7); c.fill(); c.globalCompositeOperation='destination-out'; for (let i=0;i<70;i++){ c.beginPath(); c.arc(Math.random()*w,Math.random()*h,1+Math.random()*3,0,7); c.fill(); } for (let y=10;y<124;y+=7) c.fillRect(0,y,w,2); }).t;
  for (let i=0;i<10;i++){ const m=new THREE.Mesh(DECAL_GEO,new THREE.MeshStandardMaterial({ map:wetTex, color:0x0c0c0c, transparent:true, opacity:0, depthWrite:false, roughness:.03, metalness:0, envMapIntensity:1.6, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 })); m.visible=false; m.receiveShadow=true; scene.add(m); WET.push({ m, t:0 }); }
  for (let i=0;i<44;i++){ const m=new THREE.Mesh(DECAL_GEO,new THREE.MeshStandardMaterial({ map:fpTex, transparent:true, opacity:0, depthWrite:false, roughness:.22, envMapIntensity:1.6, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-5 })); m.scale.set(.13,.27,1); m.visible=false; m.receiveShadow=true; scene.add(m); FP.push(m); }
}
function clearPools(){ WET.forEach(w=>{ w.t=0; w.m.visible=false; }); FP.forEach(f=>f.visible=false); }
function wetAt(x,z,s){ const w=WET[wetI++%WET.length]; w.m.position.set(x,.009,z); w.m.scale.set(s,s,1); w.m.rotation.set(-PI/2,0,Math.random()*6); w.m.visible=true; w.t=30; }
function footprint(){ const f=FP[fpI++%FP.length], side=(G.lastStep%2)?1:-1, rx=Math.cos(P.yaw), rz=-Math.sin(P.yaw);
  f.position.set(P.x+rx*.11*side, .008+(fpI%12)*.0002, P.z+rz*.11*side); f.rotation.set(-PI/2,0,P.yaw+(Math.random()-.5)*.15); f.material.opacity=Math.min(1,G.bloody/5); f.visible=true; G.bloody--; }
function updWet(dt){ for (const w of WET){ if (w.t>0){ w.t-=dt; w.m.material.opacity=Math.min(1,w.t/10)*.9; if (w.t<=0) w.m.visible=false; } } }

// ================= STANZINO =================
const R = { group:new THREE.Group(), col:[], doorOpen:0, doorTarget:0, doorKick:0, flick:0 };
const DOORBOX = { x0:-.62, x1:.62, z0:-.09, z1:.24 };
const DESK_FRONT = { x:1.5, z:2.6 };
function buildRoom(){
  const g = R.group; scene.add(g);
  const wt = texWall('plaster','#6a756d',TS), fl = texFloor('lino','#000000',TS), ce = texCeil('#b5b1a4',TS), mt = texMetal(TS);
  const wallM = new THREE.MeshLambertMaterial({ map:wt.map, normalMap:wt.normal });
  const floorM = new THREE.MeshStandardMaterial({ map:fl.map, normalMap:fl.normal, roughness:.5 });
  const ceilM = new THREE.MeshLambertMaterial({ map:ce.map });
  R.metal = new THREE.MeshStandardMaterial({ map:mt.map, normalMap:mt.normal, roughness:.42, metalness:.65 });
  const RH = 2.8;
  const boxes = [ [-2.65,-.62,.075,.225,0,RH], [.62,2.65,.075,.225,0,RH], [-.62,.62,.075,.225,2.2,RH], [-2.65,2.65,4,4.15,0,RH], [-2.65,-2.5,.075,4.15,0,RH], [2.5,2.65,.075,4.15,0,RH] ];
  const geos = boxes.map(([x0,x1,z0,z1,y0,y1])=>{ const gg=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0); gg.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); return worldUV(gg,3,RH); });
  const wm = new THREE.Mesh(mergeGeometries(geos), wallM); wm.receiveShadow = wm.castShadow = true; g.add(wm);
  boxes.forEach(([x0,x1,z0,z1,y0])=>{ if (y0===0) R.col.push({x0,x1,z0,z1}); });
  const fg = new THREE.PlaneGeometry(5,3.8); fg.rotateX(-PI/2); fg.translate(0,0,2.12); worldUV(fg,2,2);
  const fm = new THREE.Mesh(fg, floorM); fm.receiveShadow = true; g.add(fm);
  { const st=[]; aoStrip(st,-2.5,2.11,3.8,1,0); aoStrip(st,2.5,2.11,3.8,-1,0); aoStrip(st,0,.225,5,0,1); aoStrip(st,0,4.0,5,0,-1); g.add(new THREE.Mesh(mergeGeometries(st), aoMat)); }
  floorM.envMapIntensity=.8;
  const cg = new THREE.PlaneGeometry(5,3.8); cg.rotateX(PI/2); cg.translate(0,RH,2.12); worldUV(cg,2.4,2.4);
  g.add(new THREE.Mesh(cg, ceilM));
  // porta di sicurezza
  R.door = new THREE.Mesh(new THREE.BoxGeometry(1.24,2.2,.1), R.metal); R.door.position.set(0,1.1,.08); R.door.castShadow = R.door.receiveShadow = true; g.add(R.door);
  const sign = textCanvas(256,128,(c,w,h)=>{ c.fillStyle='#e8c31a'; c.fillRect(0,0,w,h); c.fillStyle='#111'; for(let i=-4;i<12;i++){ c.save(); c.translate(i*28,0); c.transform(1,0,-.6,1,0,0); c.fillRect(0,0,12,16); c.fillRect(0,h-16,12,16); c.restore(); } c.font='bold 22px sans-serif'; c.textAlign='center'; c.fillText('PORTA DI SICUREZZA',w/2,52); c.font='15px sans-serif'; c.fillText('NON APRIRE DOPO L\'ORARIO',w/2,78); c.fillText('NON RISPONDERE',w/2,98); });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(.56,.28), new THREE.MeshStandardMaterial({ map:sign.t, roughness:.6 })); sm.position.set(0,.45,.052); R.door.add(sm);
  const frameM = new THREE.MeshStandardMaterial({ color:0x2a2c2e, roughness:.5, metalness:.5 });
  [[-.657,1.115,.075,.094,2.23,.36],[.657,1.115,.075,.094,2.23,.36],[0,2.237,.075,1.408,.094,.36]].forEach(([x,y,z,w,h,d])=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),frameM); m.position.set(x,y,z); m.castShadow=true; g.add(m); });
  R.lampMat = new THREE.MeshBasicMaterial({ color:new THREE.Color(.2,3,.6) });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.14,.07,.05), R.lampMat); lamp.position.set(0,2.4,.26); g.add(lamp);
  const lamp2 = lamp.clone(); lamp2.position.set(.5,2.4,-.11); g.add(lamp2);
  const ex = textCanvas(256,64,(c,w,h)=>{ c.fillStyle='#0d8a3c'; c.fillRect(0,0,w,h); c.fillStyle='#eafff0'; c.font='bold 30px sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('⇩ USCITA',w/2,h/2+2); });
  const exm = new THREE.Mesh(new THREE.PlaneGeometry(.7,.175), new THREE.MeshBasicMaterial({ map:ex.t, color:new THREE.Color(2.2,2.2,2.2) })); exm.position.set(0,2.5,-.115); exm.rotation.y = PI; g.add(exm);
  // arredi stanzino
  const add = (t,x,z,ry,col=true) => { const m=new THREE.Group(); for (const [geo,mat] of (KITS[t]||[[fgeo(t),furnMat]])){ const mm=new THREE.Mesh(geo,mat); mm.castShadow=mm.receiveShadow=true; m.add(mm); } m.position.set(x,0,z); m.rotation.y=ry; g.add(m);
    if (col){ const f=FURN[t], r90=Math.abs(Math.sin(ry))>.5, hw=(r90?f.d:f.w)/2, hd=(r90?f.w:f.d)/2; R.col.push({x0:x-hw,x1:x+hw,z0:z-hd,z1:z+hd}); } return m; };
  const desk = add('rdesk',2.08,2.6,-PI/2);
  add('chair',1.3,2.5,-PI/2+.25);
  if (KITS.sign) add('sign',.95,1.0,-.6); if (KITS.bag) add('bag',-2.05,4.4,.5);
  R.crt = textCanvas(256,192,()=>{});
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.38,.24), new THREE.MeshBasicMaterial({ map:R.crt.t, color:new THREE.Color(1.5,1.5,1.5) }));
  scr.position.set(0,.97,.101); desk.add(scr); R.scr=scr; g.updateMatrixWorld(true);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.19,.16,.32,16,1,true), new THREE.MeshStandardMaterial({ color:0xd8b21a, roughness:.5, side:THREE.DoubleSide })); bucket.position.set(-1.85,.16,.9); bucket.castShadow=true; g.add(bucket);
  const water = new THREE.Mesh(new THREE.CircleGeometry(.17,16), new THREE.MeshStandardMaterial({ color:0x3a0a08, roughness:.05 })); R.bucketWater=water; water.rotation.x=-PI/2; water.position.set(-1.85,.22,.9); g.add(water);
  R.col.push({ x0:-2.05, x1:-1.65, z0:.7, z1:1.1 });
  const poster = textCanvas(256,360,(c,w,h)=>{ c.fillStyle='#e6dcc0'; c.fillRect(0,0,w,h); c.fillStyle='#b8a888'; for(let i=0;i<300;i++) c.fillRect(Math.random()*w,Math.random()*h,1,1);
    c.fillStyle='#a3241c'; c.beginPath(); c.arc(w/2,70,34,0,7); c.fill(); c.fillStyle='#e6dcc0'; c.font='bold 40px serif'; c.textAlign='center'; c.fillText('M',w/2,84);
    c.fillStyle='#1b1b1b'; c.font='bold 23px sans-serif'; c.fillText('LA PUNTUALITÀ',w/2,150); c.fillText('È SICUREZZA',w/2,178);
    c.font='14px sans-serif'; ['Allo scadere del turno il personale','deve trovarsi oltre la porta','di sicurezza, con la porta chiusa.','','Meridian declina ogni responsabilità','per chi si trattiene negli uffici.','','Non aprire la porta a nessuno.'].forEach((t,i)=>c.fillText(t,w/2,215+i*18));
    c.fillStyle='rgba(90,10,8,.6)'; c.beginPath(); c.arc(200,330,9,0,7); c.fill(); });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(.6,.84), new THREE.MeshStandardMaterial({ map:poster.t, roughness:.8 })); pm.position.set(-2.49,1.6,1.7); pm.rotation.y = PI/2; g.add(pm);
  const card = textCanvas(256,256,(c,w,h)=>{ c.fillStyle='#d9d4c4'; c.fillRect(0,0,w,h); c.fillStyle='#222'; c.font='bold 18px monospace'; c.fillText('CARTELLINO PRESENZE',14,28); c.font='13px monospace'; for(let i=0;i<12;i++){ c.fillText(`#${String(35+i).padStart(4,'0')}  22:00  ${i<11?'--:--':'     '}`,14,56+i*16); } c.strokeStyle='#8b1a14'; c.lineWidth=2; for(let i=0;i<11;i++){ c.beginPath(); c.moveTo(10,52+i*16); c.lineTo(240,52+i*16); c.stroke(); } });
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(.42,.42), new THREE.MeshStandardMaterial({ map:card.t, roughness:.8 })); cm.position.set(-.9,1.55,3.995); cm.rotation.y = PI; g.add(cm);
  R.badgeTex = textCanvas(256,160,()=>{});
  R.badge = new THREE.Mesh(new THREE.PlaneGeometry(.17,.106), new THREE.MeshStandardMaterial({ map:R.badgeTex.t, roughness:.35 }));
  R.badge.rotation.set(-PI/2,0,.4); R.badge.position.set(1.86,.767,2.32); R.badge.visible=false; g.add(R.badge);
  R.tubeMat = new THREE.MeshBasicMaterial({ color:new THREE.Color(2.4,2.3,2.1) });
  const tube = new THREE.Mesh(new THREE.BoxGeometry(1.1,.05,.14), R.tubeMat); tube.position.set(0,2.77,2.0); g.add(tube);
  buildRoomLife(g);
}
function drawCRT(){
  const c = R.crt.c.getContext('2d'), w=256, h=192;
  c.fillStyle='#0d0903'; c.fillRect(0,0,w,h); c.fillStyle='#ffb340'; c.font='20px VT323, monospace';
  c.fillText('MERIDIAN OS 3.1',12,24); c.fillText(`DIP. #${pad(S.emp)}`,12,46);
  const lines = G.crtMsg ? G.crtMsg : G.state==='shift'||G.state==='prep' ? ['TURNO IN CORSO', `${Math.ceil(G.time)} s`] : G.state==='after'||G.state==='closing' ? ['PORTA CHIUSA','REGISTRAZIONE...'] : ['TOCCA IL TERMINALE', unreadCount()?`${unreadCount()} MESSAGGI`:'NESSUN MESSAGGIO'];
  lines.forEach((t,i)=>c.fillText(t,12,84+i*24));
  if ((G.t*2|0)%2) c.fillRect(12,140,10,16);
  c.fillStyle='rgba(0,0,0,.25)'; for (let y=0;y<h;y+=3) c.fillRect(0,y,w,1);
  R.crt.t.needsUpdate = true;
}

// ================= LIVELLO PROCEDURALE =================
const C = 4, WT = .15, WH = 3, DW = 1.5;
const L = { group:null, col:[], walls:[], messes:[], fx:[], gaps:[], fim:null };
function genLayout(W,H,rng){
  const rects=[], walls=[];
  const gaps=(a,b)=>{ const n=b-a, g=[a+Math.floor(rng()*n)]; if (n>=3 && rng()<.45){ const g2=a+Math.floor(rng()*n); if (Math.abs(g2-g[0])>=2) g.push(g2); } return g; };
  (function split(r){
    const w=r.i1-r.i0, h=r.j1-r.j0, a=w*h;
    if ((w<2&&h<2) || (a<=6&&rng()<.45) || (a<=3&&rng()<.6)){ rects.push(r); return; }
    const vert = w<2 ? false : h<2 ? true : w>h ? true : w<h ? false : rng()<.5;
    const open = a>=10 && rng()<.2;
    if (vert){ const at=r.i0+1+Math.floor(rng()*(w-1)); walls.push({o:'v',at,from:r.j0,to:r.j1,open,gaps:gaps(r.j0,r.j1)}); split({i0:r.i0,i1:at,j0:r.j0,j1:r.j1}); split({i0:at,i1:r.i1,j0:r.j0,j1:r.j1}); }
    else { const at=r.j0+1+Math.floor(rng()*(h-1)); walls.push({o:'h',at,from:r.i0,to:r.i1,open,gaps:gaps(r.i0,r.i1)}); split({i0:r.i0,i1:r.i1,j0:r.j0,j1:at}); split({i0:r.i0,i1:r.i1,j0:at,j1:r.j1}); }
  })({i0:0,i1:W,j0:0,j1:H});
  return { rects, walls };
}
function clearLevel(){
  if (!L.group) return;
  scene.remove(L.group);
  L.group.traverse(o=>{ if (o.isInstancedMesh) o.dispose(); if (o.userData.disp && o.geometry) o.geometry.dispose(); if (o.userData.ownMat && o.material) o.material.dispose(); });
  L.group = null; L.fim = null;
}
const inMap = (x,z) => x>L.X0+.25 && x<L.X0+L.W*C-.25 && z>L.Z0+.25 && z<-.25;
function circleFree(x,z,r){ for (const b of L.col){ const cx=clamp(x,b.x0,b.x1), cz=clamp(z,b.z0,b.z1); if ((x-cx)**2+(z-cz)**2 < r*r) return false; } return true; }
function boxDist(px,pz,b){ const dx=Math.max(b.x0-px,0,px-b.x1), dz=Math.max(b.z0-pz,0,pz-b.z1); return Math.hypot(dx,dz); }
function segBoxDist(a,b,box){ const len=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(1,Math.ceil(len/.3)); let m=1e9; for (let i=0;i<=n;i++){ const t=i/n; m=Math.min(m,boxDist(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,box)); } return m; }
function buildReach(){
  const s=.25, nx=Math.ceil(L.W*C/s), nz=Math.ceil(L.H*C/s), blk=new Uint8Array(nx*nz), seen=new Uint8Array(nx*nz), r=.3;
  for (const b of L.col){ const i0=Math.max(0,Math.ceil((b.x0-r-L.X0)/s-.5)), i1=Math.min(nx-1,Math.floor((b.x1+r-L.X0)/s-.5)), j0=Math.max(0,Math.ceil((b.z0-r-L.Z0)/s-.5)), j1=Math.min(nz-1,Math.floor((b.z1+r-L.Z0)/s-.5)); for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++) blk[i*nz+j]=1; }
  const st=Math.floor((0-L.X0)/s)*nz+Math.floor((-1-L.Z0)/s), q=[st]; seen[st]=1;
  while (q.length){ const c=q.pop(), i=Math.floor(c/nz), j=c%nz; if (i>0&&!seen[c-nz]&&!blk[c-nz]){ seen[c-nz]=1; q.push(c-nz); } if (i<nx-1&&!seen[c+nz]&&!blk[c+nz]){ seen[c+nz]=1; q.push(c+nz); } if (j>0&&!seen[c-1]&&!blk[c-1]){ seen[c-1]=1; q.push(c-1); } if (j<nz-1&&!seen[c+1]&&!blk[c+1]){ seen[c+1]=1; q.push(c+1); } }
  L.rg={ s, nx, nz, seen, blk };
}
function reachable(x,z){ const g=L.rg; if (!g) return true; const i=Math.floor((x-L.X0)/g.s), j=Math.floor((z-L.Z0)/g.s); return i>=0&&j>=0&&i<g.nx&&j<g.nz&&g.seen[i*g.nz+j]===1; }
// toglie gli arredi che chiudono stanze o pezzi di stanza: ogni zona calpestabile deve essere raggiungibile dall'uscita
const UNBLOCK_ORDER=['chair','sign','plant','bag','crate','ext','small','cooler','cab','copier','vend','desk','part','table','shelf','bench','cage'];
function unblockLevel(inst){
  for (let it=0; it<40; it++){
    buildReach(); const g=L.rg, U=[];
    const mark=new Uint8Array(g.nx*g.nz);
    for (let i=0;i<g.nx;i++) for (let j=0;j<g.nz;j++){ const c0=i*g.nz+j; if (g.blk[c0]||g.seen[c0]||mark[c0]) continue;
      const comp=[], q=[c0]; mark[c0]=1;
      while (q.length){ const c=q.pop(), ci=Math.floor(c/g.nz), cj=c%g.nz; const x=L.X0+(ci+.5)*g.s, z=L.Z0+(cj+.5)*g.s; if (inMap(x,z)) comp.push([x,z]);
        for (const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){ const ni=ci+di, nj=cj+dj; if (ni<0||nj<0||ni>=g.nx||nj>=g.nz) continue; const n=ni*g.nz+nj; if (!mark[n] && !g.blk[n] && !g.seen[n]){ mark[n]=1; q.push(n); } } }
      if (comp.length>=14) U.push(...comp); }
    if (!U.length) break;
    let best=null, bs=-1;
    for (const f of L.fb){ if (f.dead) continue; const b=f.box, pr=UNBLOCK_ORDER.indexOf(f.t); let n=0;
      for (const [x,z] of U) if (boxDist(x,z,b)<.9) n++;
      if (!n) continue; const sc=n*0+ (UNBLOCK_ORDER.length-(pr<0?UNBLOCK_ORDER.length-1:pr))*1000 + n; if (sc>bs){ bs=sc; best=f; } }
    if (!best) break;
    best.dead=true; if (inst[best.t]) inst[best.t][best.idx]=null; const ci=L.col.indexOf(best.box); if (ci>=0) L.col.splice(ci,1);
    if (best.t==='desk'){ const di=L.desks.findIndex(d=>d.x===best.x&&d.z===best.z); if (di>=0) L.desks.splice(di,1); }
  }
  L.fb=L.fb.filter(f=>!f.dead);
  // scrivanie col telefono: solo se ci si arriva davvero vicino
  L.desks=L.desks.filter(d=>{ for (let a=0;a<12;a++){ for (const r of [.75,1.0,1.3]){ const x=d.x+Math.cos(a/12*6.283)*r, z=d.z+Math.sin(a/12*6.283)*r; if (reachable(x,z) && circleFree(x,z,.28)) return true; } } return false; });
}
const overlap = (a,b) => a.x0<b.x1 && a.x1>b.x0 && a.z0<b.z1 && a.z1>b.z0;

function buildLevel(si, seed){
  PRES.on=false;
  for (const h of HUM.list) if (h!==FIGH && h!==SWEEP) h.remove();
  clearLevel();
  const sec=SECT[si], th=sec.th, rng=mulberry32(seed), W=sec.W, H=sec.H, X0=-W*C/2, Z0=-H*C;
  const g = new THREE.Group(); L.group = g; scene.add(g);
  Object.assign(L, { col:[], walls:[], messes:[], fx:[], gaps:[], corr:[], fb:[], keep:[], desks:[], rg:null, X0, Z0, W, H, si, cim:null });
  const mats = themeMats(si);
  scene.fog.density = th.fog;
  const { rects, walls } = th.furn==='pres' ? { rects:[{i0:0,i1:W,j0:0,j1:H}], walls:[] } : genLayout(W,H,rng);
  // --- muri ---
  const segs = [];
  const push = (o,at,a,b) => { if (b-a<.05) return; segs.push(o==='h' ? {x0:a-WT/2,x1:b+WT/2,z0:at-WT/2,z1:at+WT/2} : {x0:at-WT/2,x1:at+WT/2,z0:a-WT/2,z1:b+WT/2}); };
  const addSeg = (o,at,a,b,gs) => { gs.sort((p,q)=>p[0]-q[0]); let s=a; for (const [c,w] of gs){ const e=c-w/2; if (e>s) push(o,at,s,e); s=c+w/2; } if (b>s) push(o,at,s,b); };
  const lintels = [];
  for (const w of walls){
    if (w.open) continue;
    if (w.o==='v'){ const x=X0+w.at*C; const gs=w.gaps.map(j=>[Z0+(j+.5)*C,DW]); gs.forEach(([z])=>{ L.gaps.push({x,z,r:1.15}); lintels.push([x,z,'v']); }); addSeg('v',x,Z0+w.from*C,Z0+w.to*C,gs); }
    else { const z=Z0+w.at*C; const gs=w.gaps.map(i=>[X0+(i+.5)*C,DW]); gs.forEach(([x])=>{ L.gaps.push({x,z,r:1.15}); lintels.push([x,z,'h']); }); addSeg('h',z,X0+w.from*C,X0+w.to*C,gs); }
  }
  addSeg('h',Z0,X0,X0+W*C,[]); addSeg('h',0,X0,X0+W*C,[[0,1.24]]); addSeg('v',X0,Z0,0,[]); addSeg('v',X0+W*C,Z0,0,[]);
  L.gaps.push({ x:0, z:-.6, r:2.6 });
  // corridoi riservati tra le porte di ogni stanza (gli arredi non possono bloccarli)
  const rectAt=(x,z)=>rects.find(r=>x>X0+r.i0*C&&x<X0+r.i1*C&&z>Z0+r.j0*C&&z<Z0+r.j1*C);
  rects.forEach(r=>r.doors=[]);
  const addDoor=(x,z)=>{ const r=rectAt(x,z); if (r) r.doors.push([x,z]); };
  for (const w of walls){ const gs=w.open?[Math.floor((w.from+w.to-1)/2)]:w.gaps; for (const k of gs){ if (w.o==='v'){ const x=X0+w.at*C, z=Z0+(k+.5)*C; addDoor(x-1,z); addDoor(x+1,z); } else { const z=Z0+w.at*C, x=X0+(k+.5)*C; addDoor(x,z-1); addDoor(x,z+1); } } }
  addDoor(0,-1.2);
  L.corr=[];
  for (const r of rects){ const cx=X0+(r.i0+r.i1)/2*C, cz=Z0+(r.j0+r.j1)/2*C; const d=r.doors.sort((a,b)=>Math.atan2(a[1]-cz,a[0]-cx)-Math.atan2(b[1]-cz,b[0]-cx)); for (let i=0;i+1<d.length;i++) L.corr.push([d[i],d[i+1]]); }
  const wg = segs.map(s=>{ const b=new THREE.BoxGeometry(s.x1-s.x0,WH,s.z1-s.z0); b.translate((s.x0+s.x1)/2,WH/2,(s.z0+s.z1)/2); return worldUV(b,3,WH); });
  { const b=new THREE.BoxGeometry(1.24,WH-2.2,WT); b.translate(0,(WH+2.2)/2,0); wg.push(worldUV(b,3,WH)); }
  lintels.forEach(([x,z,o])=>{ const b=new THREE.BoxGeometry(o==='v'?WT:DW,WH-2.25,o==='v'?DW:WT); b.translate(x,(WH+2.25)/2,z); wg.push(worldUV(b,3,WH)); });
  const wm = new THREE.Mesh(mergeGeometries(wg), mats.wall); wm.castShadow = wm.receiveShadow = true; wm.userData.disp = true; g.add(wm);
  wg.forEach(x=>x.dispose());
  L.walls = segs; L.col.push(...segs);
  // --- pavimento e soffitto ---
  const fg = new THREE.PlaneGeometry(W*C,H*C); fg.rotateX(-PI/2); fg.translate(X0+W*C/2,0,Z0+H*C/2); worldUV(fg,2,2);
  const fm = new THREE.Mesh(fg, mats.floor); fm.receiveShadow = true; fm.userData.disp = true; g.add(fm);
  const cg = new THREE.PlaneGeometry(W*C,H*C); cg.rotateX(PI/2); cg.translate(X0+W*C/2,WH,Z0+H*C/2); worldUV(cg,2.4,2.4);
  const cm = new THREE.Mesh(cg, mats.ceil); cm.userData.disp = true; g.add(cm);
  // --- arredi ---
  const inst = {};
  const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _p=new THREE.Vector3(), _s=new THREE.Vector3(1,1,1);
  const place = (t,x,z,ry,b,o={}) => {
    const f=FURN[t], r90=Math.abs(Math.sin(ry))>.5, hw=(r90?f.d:f.w)/2+.02, hd=(r90?f.w:f.d)/2+.02;
    const box={x0:x-hw,x1:x+hw,z0:z-hd,z1:z+hd};
    if (b && (box.x0<b.x0||box.x1>b.x1||box.z0<b.z0||box.z1>b.z1)) return false;
    for (const gp of L.gaps) if (boxDist(gp.x,gp.z,box) < gp.r) return false;
    for (const c of L.col) if (overlap(box,c)) return false;
    if (!o.keepOK) for (const k of L.keep) if (overlap(box,k)) return false;
    for (const [a,c] of L.corr) if (segBoxDist(a,c,box)<.62) return false;
    // zona d'uso davanti all'arredo (dove ti siedi, dove apri i cassetti): deve restare libera e nel locale
    const fr = t==='desk'?[.38,1.5,.95] : (t==='cab'||t==='vend'||t==='copier'||t==='cooler'||t==='shelf'||t==='bench')?[f.d/2,f.d/2+.7,Math.min(f.w,1)] : null;
    let kb=null;
    if (fr){ const sx=Math.sin(ry), cz=Math.cos(ry), cx=x+sx*(fr[0]+fr[1])/2, czz=z+cz*(fr[0]+fr[1])/2, hl=(fr[1]-fr[0])/2, hw2=fr[2]/2;
      kb = Math.abs(sx)>.5 ? {x0:cx-hl,x1:cx+hl,z0:czz-hw2,z1:czz+hw2} : {x0:cx-hw2,x1:cx+hw2,z0:czz-hl,z1:czz+hl};
      if (b && (kb.x0<b.x0-.05||kb.x1>b.x1+.05||kb.z0<b.z0-.05||kb.z1>b.z1+.05)) return false;
      for (const c of L.col) if (overlap(kb,c)) return false; }
    _e.set(o.rx||0, ry, o.rz||0); _q.setFromEuler(_e); _p.set(x,o.y||0,z); _m.compose(_p,_q,_s);
    (inst[t]||(inst[t]=[])).push(_m.clone());
    if (!o.nocol) L.col.push(box); if (kb) L.keep.push(kb);
    L.fb.push({ box, t, idx:inst[t].length-1, x, z }); if (t==='desk') L.desks.push({ x, z });
    return true;
  };
  const chairAt = (x,z,ry,b) => { if (rng()<.06) return place('chair',x,z,ry,b,{rz:PI/2,y:.28,rx:rng()*.5,keepOK:true}); return place('chair',x+(rng()-.5)*.08,z+(rng()-.5)*.08,ry+(rng()-.5)*.3,b,{keepOK:true}); };
  const wallPlace = (t,b,n) => { const f=FURN[t]; for (let k=0;k<n*4 && n>0;k++){ const side=Math.floor(rng()*4); let x,z,ry;
      if (side===0){ ry=0; z=b.z0+f.d/2+.03; x=lerp(b.x0+f.w/2,b.x1-f.w/2,rng()); } else if (side===1){ ry=PI; z=b.z1-f.d/2-.03; x=lerp(b.x0+f.w/2,b.x1-f.w/2,rng()); }
      else if (side===2){ ry=PI/2; x=b.x0+f.d/2+.03; z=lerp(b.z0+f.w/2,b.z1-f.w/2,rng()); } else { ry=-PI/2; x=b.x1-f.d/2-.03; z=lerp(b.z0+f.w/2,b.z1-f.w/2,rng()); }
      if (place(t,x,z,ry,b)) n--; } };
  const rowsOf = (t,b,sx,sz,ry) => { const W2=b.x1-b.x0, D2=b.z1-b.z0, nc=Math.max(1,Math.floor((W2-1.3)/sx)), nr=Math.max(1,Math.floor((D2-1.3)/sz));
    const ox=b.x0+(W2-nc*sx)/2+sx/2+(rng()-.5)*.6, oz=b.z0+(D2-nr*sz)/2+sz/2;
    for (let i=0;i<nc;i++) for (let j=0;j<nr;j++) if (rng()>.12) place(t,ox+i*sx,oz+j*sz,ry,b); };
  const openPlan = b => { const W2=b.x1-b.x0, D2=b.z1-b.z0, sx=2.1, sz=4.2, nc=Math.max(1,Math.floor((W2-1.4)/sx)), nr=Math.max(1,Math.floor((D2-.8)/sz));
    const free=W2-nc*sx, ox=b.x0+(rng()<.5?free-.2:.2)+sx/2, oz=b.z0+(D2-nr*sz)/2+sz/2;
    for (let i=0;i<nc;i++) for (let j=0;j<nr;j++){ const x=ox+i*sx, z=oz+j*sz; if (rng()<.1) continue;
      place('part',x,z,0,b);
      if (place('desk',x,z-.47,PI,b)) chairAt(x,z-1.22,PI,b);
      if (place('desk',x,z+.47,0,b)) chairAt(x,z+1.22,0,b); } };
  // ufficio: scrivanie con lo schienale verso un muro e la sedia verso la stanza; solo se non c'è spazio, isola centrale
  const office = (b,n) => { const f=FURN.desk;
    for (let k=0;k<n;k++){ let ok=false;
      for (let t=0;t<14 && !ok;t++){ const side=Math.floor(rng()*4); let x,z,ry;
        if (side===0){ ry=0; z=b.z0+f.d/2+.06; x=lerp(b.x0+f.w/2+.1,b.x1-f.w/2-.1,rng()); } else if (side===1){ ry=PI; z=b.z1-f.d/2-.06; x=lerp(b.x0+f.w/2+.1,b.x1-f.w/2-.1,rng()); }
        else if (side===2){ ry=PI/2; x=b.x0+f.d/2+.06; z=lerp(b.z0+f.w/2+.1,b.z1-f.w/2-.1,rng()); } else { ry=-PI/2; x=b.x1-f.d/2-.06; z=lerp(b.z0+f.w/2+.1,b.z1-f.w/2-.1,rng()); }
        if (place('desk',x,z,ry,b)){ chairAt(x+Math.sin(ry)*.74,z+Math.cos(ry)*.74,ry+PI*0,b); ok=true; } }
      for (let t=0;t<8 && !ok;t++){ const ry=Math.floor(rng()*4)*PI/2, x=lerp(b.x0+1.2,b.x1-1.2,rng()), z=lerp(b.z0+1.2,b.z1-1.2,rng());
        if (place('desk',x,z,ry,b)){ chairAt(x+Math.sin(ry)*.74,z+Math.cos(ry)*.74,ry,b); ok=true; } } }
    wallPlace('cab',b,1+Math.floor(rng()*2)); };
  const meeting = b => { const cx=(b.x0+b.x1)/2, cz=(b.z0+b.z1)/2, along=(b.x1-b.x0)>=(b.z1-b.z0);
    if (place('table',cx,cz,along?0:PI/2,b)){ L.keep.push({x0:cx-(along?1.9:1.3),x1:cx+(along?1.9:1.3),z0:cz-(along?1.3:1.9),z1:cz+(along?1.3:1.9)}); for (let k=-1;k<=1;k++) for (const s of [-1,1]){ if (along) chairAt(cx+k*.9,cz+s*.97,s<0?PI:0,b); else chairAt(cx+s*.97,cz+k*.9,s<0?-PI/2:PI/2,b); } } wallPlace('cab',b,1); };
  const breakRoom = b => { const cx=(b.x0+b.x1)/2, cz=(b.z0+b.z1)/2; if (place('small',cx,cz,0,b)){ chairAt(cx,cz-.84,PI,b); chairAt(cx,cz+.84,0,b); if (rng()<.5) chairAt(cx+.84,cz,PI/2,b); } wallPlace('vend',b,1); wallPlace('cooler',b,1); };
  const corner = (t,b) => { const f=FURN[t]; const cs=[[b.x0+f.w/2+.05,b.z0+f.d/2+.05],[b.x1-f.w/2-.05,b.z0+f.d/2+.05],[b.x0+f.w/2+.05,b.z1-f.d/2-.05],[b.x1-f.w/2-.05,b.z1-f.d/2-.05]]; const c=pick(cs,rng); place(t,c[0],c[1],0,b); };
  for (const r of rects){
    const b={ x0:X0+r.i0*C+.14, x1:X0+r.i1*C-.14, z0:Z0+r.j0*C+.14, z1:Z0+r.j1*C-.14 }, a=(r.i1-r.i0)*(r.j1-r.j0), st=th.furn;
    if (st==='pres'){ presFurnish(b,g,place,wallPlace,corner,rng); continue; }
    if (st==='cages'){ const k=rng(); if (k<.55) rowsOf('cage',b,2.5,2.5,0); else if (k<.75) wallPlace('shelf',b,2); continue; }
    if (st==='storage'){ if (a>=2) rowsOf('shelf',b,1.7,2.2,0); else wallPlace('shelf',b,3); if (rng()<.35) wallPlace('cab',b,2); continue; }
    if (st==='lab' && rng()<.65){ if (a>=2) rowsOf('bench',b,2.7,2.4,0); else wallPlace('bench',b,1); wallPlace('cab',b,2); continue; }
    if (a>=4) openPlan(b);
    else if (a>=2){ const k=rng(); if (k<.35) meeting(b); else if (k<.7) office(b,2); else breakRoom(b); }
    else { const k=rng(); if (k<.6) office(b,1); else if (k<.8) wallPlace('shelf',b,2); else { wallPlace('copier',b,1); wallPlace('cab',b,2); } }
    if (rng()<.5) corner('plant',b);
    if (rng()<.5) wallPlace('bag',b,1+Math.floor(rng()*2)); if (rng()<.35) wallPlace('ext',b,1); if (rng()<.3) wallPlace('crate',b,1);
    if (rng()<.22) place('sign',lerp(b.x0+.6,b.x1-.6,rng()),lerp(b.z0+.6,b.z1-.6,rng()),rng()*6.28,b);
  }
  unblockLevel(inst);
  for (const t in inst){ const arr=inst[t].filter(Boolean); if (!arr.length) continue; for (const [geo,mat] of (KITS[t]||[[fgeo(t),furnMat]])){ const im=new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((m,i)=>im.setMatrixAt(i,m)); im.instanceMatrix.needsUpdate=true; im.castShadow=im.receiveShadow=true; im.frustumCulled=false; g.add(im); } }
  buildReach();
  // --- ombre di contatto ---
  { const st=[], bl=[];
    for (const s of segs){ const horiz=(s.x1-s.x0)>(s.z1-s.z0);
      for (const sd of [-1,1]){ if (horiz){ const cz=sd<0?s.z0:s.z1, cx=(s.x0+s.x1)/2; if (inMap(cx,cz+sd*.5)) aoStrip(st,cx,cz,s.x1-s.x0,0,sd); }
        else { const cx=sd<0?s.x0:s.x1, cz=(s.z0+s.z1)/2; if (inMap(cx+sd*.5,cz)) aoStrip(st,cx,cz,s.z1-s.z0,sd,0); } } }
    for (const f of L.fb){ if (f.t==='part') continue; const b=f.box, pg=new THREE.PlaneGeometry(b.x1-b.x0+.38,b.z1-b.z0+.38); pg.rotateX(-PI/2); pg.translate((b.x0+b.x1)/2,.0035,(b.z0+b.z1)/2); bl.push(pg); }
    if (st.length){ const m=new THREE.Mesh(mergeGeometries(st), aoMat); m.userData.disp=true; m.renderOrder=1; g.add(m); st.forEach(x=>x.dispose()); }
    if (bl.length){ const m=new THREE.Mesh(mergeGeometries(bl), blobMat); m.userData.disp=true; m.renderOrder=1; g.add(m); bl.forEach(x=>x.dispose()); } }
  // --- lampade a soffitto ---
  L.lc = new THREE.Color(th.light);
  for (let i=0;i<W;i++) for (let j=0;j<H;j++){ const k=rng(); const st = k<sec.broken?0 : k<sec.broken+.12+.04*sec.exp?2:1; L.fx.push({ x:X0+(i+.5)*C, z:Z0+(j+.5)*C, st, on:true, tm:rng()*2, cur:-1 }); }
  L.fim = new THREE.InstancedMesh(FIXGEO, fixMat, L.fx.length); L.fim.frustumCulled = false;
  L.fx.forEach((f,i)=>{ _m.makeTranslation(f.x,WH-.03,f.z); L.fim.setMatrixAt(i,_m); L.fim.setColorAt(i,new THREE.Color(0,0,0)); });
  L.fim.instanceMatrix.needsUpdate = true; g.add(L.fim);
  L.cim = new THREE.InstancedMesh(CONE_GEO, coneMat, L.fx.length); L.cim.frustumCulled=false; L.cim.renderOrder=6;
  L.fx.forEach((f,i)=>{ _m.makeTranslation(f.x,WH-.06,f.z); L.cim.setMatrixAt(i,_m); L.cim.setColorAt(i,new THREE.Color(0,0,0)); });
  L.rects=rects; { const t0=performance.now(); lmBake(rects); L.bakeMs=performance.now()-t0; }
  L.cim.instanceMatrix.needsUpdate=true; coneMat.uniforms.uCol.value.copy(L.lc); L.cim.visible=S.set.q>0; g.add(L.cim);
  // --- decorazioni statiche (carta, macchie vecchie, graffi) ---
  const DEC = {};
  const deco = (key,tex,x,y,z,w,h,rx,ry,rz) => { const pg=new THREE.PlaneGeometry(w,h); const o=new THREE.Object3D(); o.position.set(x,y,z); o.rotation.set(rx,ry,rz); o.updateMatrix(); pg.applyMatrix4(o.matrix); (DEC[key]||(DEC[key]={tex,geos:[]})).geos.push(pg); };
  for (let i=0;i<18+W;i++){ const p=freePoint(rng,.2); if (p){ const k=Math.floor(rng()*3); deco('paper'+k,BT.paper[k],p[0],.003+i*.0001,p[1],.5,.5,-PI/2,0,rng()*6.28); } }
  for (let i=0;i<4+sec.exp*4;i++){ const p=freePoint(rng,.4); if (p){ const k=Math.floor(rng()*3), s=1+rng()*1.4; deco('old'+k,BT.old[k],p[0],.002+i*.0001,p[1],s,s,-PI/2,0,rng()*6.28); } }
  if (sec.exp>=3) for (let i=0;i<sec.exp*3;i++){ const w=wallSpot(rng,1.2); if (w){ const k=Math.floor(rng()*2), s=1.1+rng()*.6; deco('claw'+k,BT.claw[k],w.x+w.nx*.01,.9+rng()*1.1,w.z+w.nz*.01,s,s,0,Math.atan2(w.nx,w.nz),(rng()-.5)*.8); } }
  if (sec.exp>=4) for (let i=0;i<sec.exp*4;i++){ const w=wallSpot(rng,1); if (w){ const k=Math.floor(rng()*2), s=1.4+rng()*1.4; deco('growth'+k,BT.growth[k],w.x+w.nx*.011,.4+rng()*2,w.z+w.nz*.011,s,s,0,Math.atan2(w.nx,w.nz),rng()*6); } }
  for (const k in DEC){ const d=DEC[k]; const m=new THREE.Mesh(mergeGeometries(d.geos), decoMat(k,d.tex)); m.userData.disp=true; m.receiveShadow=true; g.add(m); d.geos.forEach(x=>x.dispose()); }
  // --- residui ---
  const n = sec.messes + Math.min(6, Math.floor(S.shifts*.1));
  const types = []; for (let i=0;i<n;i++){ const k=rng(); types.push(k<.22?'remains':k<.55?'pool':k<.75?'trail':'splat'); }
  if (!types.includes('remains')) types[0]='remains';
  for (const t of types) addMess(t, rng);
  spawnTasks(si, rng);
  // oggetto personale nascosto
  const nItems = (Math.random()<.45 || S.noItem>=3 ? 1 : 0) + (si>=3 && Math.random()<.25 ? 1 : 0);
  for (let q=0;q<nItems;q++){ const it=pickItem(si); if (it<0) break;
    const rem = L.messes.filter(m=>m.type==='remains' && m.item===undefined);
    if (rem.length){ const m=pick(rem); m.item = it; const r=ITEMS[it].r; const gl=new THREE.Mesh(new THREE.OctahedronGeometry(r==='rare'?.06:.045,0), r==='cursed'?glintCursed():glintMat); gl.position.set(m.x+.12,.16,m.z+.05); gl.userData.disp=true; g.add(gl); m.glint=gl; }
  }
  // superfici bagnate dai materiali lucidi
  mats.floor.envMapIntensity = th.wet ? 1.6 : th.floorT==='vinyl' ? .9 : .35;
  if (mats.wall.isMeshStandardMaterial) mats.wall.envMapIntensity = .8;
  buildMini();
}
const DMAT = {};
function decoMat(k,tex){ return DMAT[k] || (DMAT[k] = new THREE.MeshStandardMaterial({ map:tex.map||tex, normalMap:tex.normal||null, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1, roughness:k.startsWith('old')?.55:.85 })); }
function freePoint(rng, r, tries=50){
  for (let t=0;t<tries;t++){
    const x=L.X0+.6+rng()*(L.W*C-1.2), z=L.Z0+.6+rng()*(L.H*C-1.2);
    if (z>-3 && Math.abs(x)<2.4) continue;
    if (!reachable(x,z) || !circleFree(x,z,r)) continue;
    if (L.messes.some(m=>!m.wall && Math.hypot(m.x-x,m.z-z)<r+m.r*.8)) continue;
    return [x,z];
  }
  return null;
}
function wallSpot(rng, minLen=1){
  for (let t=0;t<40;t++){
    const s=L.walls[Math.floor(rng()*L.walls.length)], horiz=(s.x1-s.x0)>(s.z1-s.z0), len=horiz?s.x1-s.x0:s.z1-s.z0;
    if (len<minLen) continue;
    const side=rng()<.5?-1:1, along=(horiz?s.x0:s.z0)+.4+rng()*(len-.8);
    let x,z,nx=0,nz=0; if (horiz){ x=along; z=side<0?s.z0:s.z1; nz=side; } else { z=along; x=side<0?s.x0:s.x1; nx=side; }
    const px=x+nx*.5, pz=z+nz*.5; if (!inMap(px,pz) || !reachable(px,pz) || !circleFree(px,pz,.22)) continue;
    return { x,z,nx,nz };
  }
  return null;
}
function wallSpotM(rng, half){
  for (let t=0;t<60;t++){
    const s=L.walls[Math.floor(rng()*L.walls.length)], horiz=(s.x1-s.x0)>(s.z1-s.z0), len=horiz?s.x1-s.x0:s.z1-s.z0;
    if (len<half*2+.3) continue;
    const side=rng()<.5?-1:1, along=(horiz?s.x0:s.z0)+half+.15+rng()*(len-half*2-.3);
    let x,z,nx=0,nz=0; if (horiz){ x=along; z=side<0?s.z0:s.z1; nz=side; } else { z=along; x=side<0?s.x0:s.x1; nx=side; }
    const px=x+nx*.5, pz=z+nz*.5; if (!inMap(px,pz) || !reachable(px,pz)) continue;
    // anche gli estremi devono avere davanti il locale (niente scritte che sporgono oltre gli spigoli)
    const ex=horiz?half:0, ez=horiz?0:half; if (!inMap(px-ex,pz-ez) || !inMap(px+ex,pz+ez)) continue;
    let crosses=false; for (const o of L.walls){ if (o===s) continue; if (segHits(px-ex,pz-ez,px+ex,pz+ez,o)) { crosses=true; break; } } if (crosses) continue;
    return { x,z,nx,nz };
  }
  return null;
}
function decalMesh(t,w,h){
  const tex=t.map||t, nrm=t.normal||null;
  const m = new THREE.Mesh(DECAL_GEO, dissolveify(new THREE.MeshStandardMaterial({ map:tex, normalMap:nrm, normalScale:new THREE.Vector2(1.1,1.1), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3, roughness:.07, metalness:0, emissiveMap:tex, emissive:0x000000, envMapIntensity:1.0 })));
  m.scale.set(w,h,1); m.receiveShadow = true; m.userData.ownMat = true; return m;
}
// ===== RESTI 2.0: tessuti organici deformati con venature, budella, ossa, stoffa strappata =====
function nz3(x,y,z,ph){ return Math.sin(x*7.1+ph)*Math.sin(y*6.3+ph*1.7)*Math.sin(z*7.9+ph*.6)+.5*Math.sin(x*15.3+ph*2.1)*Math.sin(z*13.7+ph)+.25*Math.sin(y*29+x*23+ph*3); }
function vcol(g, fn){ const p=g.attributes.position, a=new Float32Array(p.count*3), c=new THREE.Color(); for (let i=0;i<p.count;i++){ fn(c,p.getX(i),p.getY(i),p.getZ(i),i); a[i*3]=c.r; a[i*3+1]=c.g; a[i*3+2]=c.b; } g.setAttribute('color',new THREE.BufferAttribute(a,3)); return g; }
function finish(g){ if (!g.attributes.uv) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2)); const n=g.index?g.toNonIndexed():g; return n; }
const C_MUS=[new THREE.Color('#3a0505'),new THREE.Color('#6e1410'),new THREE.Color('#8c2a20')], C_FAT=new THREE.Color('#c9a073'), C_SKIN=new THREE.Color('#b98d76'), C_ORG=[new THREE.Color('#7a2b2e'),new THREE.Color('#a8505a')], C_BONE=[new THREE.Color('#e6dcc4'),new THREE.Color('#a8987a')];
function tissue(r, rng, skin){
  let g=new THREE.IcosahedronGeometry(r,3); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g=mergeVertices(g);
  const ph=rng()*20, p=g.attributes.position, sq=.45+rng()*.25, tear=rng()*6.28;
  for (let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i), z=p.getZ(i), l=Math.hypot(x,y,z)||1;
    let f=1+.32*nz3(x/r,y/r,z/r,ph)/1.75; const ang=Math.atan2(z,x); if (Math.cos(ang-tear)>.75 && y>0) f*=.75+.1*Math.sin(ang*25);
    p.setXYZ(i,x/l*r*f*1.15, y/l*r*f*sq, z/l*r*f*.95); }
  g.computeVertexNormals(); g.translate(0,r*sq*.55,0);
  const ph2=rng()*9;
  vcol(g,(c,x,y,z)=>{ const n=nz3(x/r*1.3,y/r*1.3,z/r*1.3,ph2)/1.75; const top=y>r*sq*.75;
    if (skin && top && n>.05) c.copy(C_SKIN).lerp(C_FAT,.3+n*.3); else if (n>.42) c.copy(C_FAT).multiplyScalar(.75+n*.2); else c.copy(C_MUS[0]).lerp(C_MUS[1],clamp(n+.5,0,1)).lerp(C_MUS[2],clamp(n-.1,0,1)*.6); });
  return finish(g);
}
function gut(rng){
  const pts=[], n=6+Math.floor(rng()*4); let x=(rng()-.5)*.3, z=(rng()-.5)*.3, a=rng()*6.28;
  for (let i=0;i<n;i++){ a+=(rng()-.5)*2.2; x+=Math.cos(a)*.11; z+=Math.sin(a)*.11; pts.push(new THREE.Vector3(x,.03+rng()*.04,z)); }
  const curve=new THREE.CatmullRomCurve3(pts); let g=new THREE.TubeGeometry(curve,n*10,.032,8,false); g.deleteAttribute('uv');
  const p=g.attributes.position, nr=g.attributes.normal;
  for (let i=0;i<p.count;i++){ const t=Math.floor(i/9)/(n*10); const bump=1+.25*Math.sin(t*n*10*1.9); p.setXYZ(i,p.getX(i)+nr.getX(i)*.01*(bump-1)*3,p.getY(i)+nr.getY(i)*.01*(bump-1)*3,p.getZ(i)+nr.getZ(i)*.01*(bump-1)*3); }
  g.computeVertexNormals();
  vcol(g,(c,x,y,z,i)=>{ const t=Math.floor(i/9)/(n*10); c.copy(C_ORG[0]).lerp(C_ORG[1],.5+.5*Math.sin(t*40)); });
  return finish(g);
}
function bone(rng, len){
  const parts=[]; const shaft=new THREE.CylinderGeometry(.018,.022,len,8,4); const k1=new THREE.SphereGeometry(.034,10,8); k1.scale(1.2,1,1); k1.translate(0,len/2,0);
  const brk=new THREE.ConeGeometry(.024,.05,7); brk.rotateX(PI); brk.translate(0,-len/2-.02,0);
  [shaft,k1,brk].forEach(gg=>{ gg.deleteAttribute('uv'); parts.push(gg.index?gg.toNonIndexed():gg); });
  let g=mergeGeometries(parts); g.rotateZ(PI/2); g.rotateY(rng()*6.28); g.translate((rng()-.5)*.5,.025,(rng()-.5)*.5);
  vcol(g,(c,x,y,z)=>{ c.copy(C_BONE[0]).lerp(C_BONE[1],clamp(.5+Math.sin(x*40+z*30)*.5,0,1)*.6); if (Math.random()<.18) c.lerp(C_MUS[1],.7); });
  return finish(g);
}
function cloth(rng){
  const sh=new THREE.Shape(), n=11, R=.16+rng()*.1; for (let i=0;i<n;i++){ const a=i/n*6.28, rr=R*(.55+rng()*.6); i?sh.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):sh.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); }
  let g=new THREE.ShapeGeometry(sh,4); g.rotateX(-PI/2); g.deleteAttribute('uv'); const p=g.attributes.position, ph=rng()*9;
  for (let i=0;i<p.count;i++){ const x=p.getX(i), z=p.getZ(i); p.setY(i,.008+Math.max(0,Math.sin(x*25+ph)*Math.cos(z*21+ph))*.022); }
  g.computeVertexNormals(); g.rotateY(rng()*6.28); g.translate((rng()-.5)*.5,0,(rng()-.5)*.5);
  const base=new THREE.Color(pick(['#2b3a55','#4a4a4e','#d8d2c4','#3d2b20','#5b1d1d','#1f3b2c'],rng));
  vcol(g,(c,x,y,z)=>{ c.copy(base).multiplyScalar(.7+y*12); if (Math.sin(x*30)*Math.cos(z*27)>.55) c.lerp(C_MUS[0],.8); });
  return finish(g);
}
function shoe(rng){
  const parts=[]; const sole=new THREE.BoxGeometry(.27,.025,.1,4,1,2); sole.translate(0,.0125,0);
  const up=new THREE.SphereGeometry(.07,12,8,0,PI*2,0,PI/2); up.scale(1.7,.95,.75); up.translate(-.02,.022,0);
  [sole,up].forEach(gg=>{ gg.deleteAttribute('uv'); parts.push(gg.index?gg.toNonIndexed():gg); });
  let g=mergeGeometries(parts); g.rotateZ((rng()-.5)*.4+(rng()<.4?PI/2:0)); g.rotateY(rng()*6.28); g.translate((rng()-.5)*.6,.02,(rng()-.5)*.6);
  const col=new THREE.Color(pick(['#151210','#3a2416','#d8d4cc'],rng));
  vcol(g,(c,x,y,z)=>{ c.copy(y<.03?new THREE.Color('#0d0b0a'):col); if (Math.sin(x*44)>.7) c.lerp(C_MUS[0],.6); });
  return finish(g);
}
function remainsGeo(rng, exp){
  const parts=[], n=4+Math.floor(rng()*3)+Math.min(exp,3);
  for (let i=0;i<n;i++){ const r=.07+rng()*.12, g=tissue(r,rng,rng()<.45), a=rng()*6.28, d=Math.sqrt(rng())*.42; g.rotateY(rng()*6.28); g.translate(Math.cos(a)*d,0,Math.sin(a)*d); parts.push(g); }
  for (let i=0;i<1+(exp>=1?1:0)+(rng()<.5?1:0);i++) parts.push(gut(rng));
  if (exp>=1) for (let i=0;i<1+Math.floor(rng()*2);i++) parts.push(bone(rng,.22+rng()*.22));
  if (exp>=2 || rng()<.4) parts.push(cloth(rng));
  if (exp>=2 && rng()<.6) parts.push(shoe(rng));
  return mergeGeometries(parts,false);
}
function addMess(type, rng, at){
  if (MESS_INFO[type].task) return addTask(type, rng, at);
  const info=MESS_INFO[type], m={ type, hp:info.hp, max:info.hp, base:info.base, r:info.r, done:false, fade:1, meshes:[] };
  if (type==='splat'){
    const w=at||wallSpot(rng); if (!w) return null;
    m.wall=true; m.nx=w.nx; m.nz=w.nz; m.x=w.x+w.nx*.012; m.z=w.z+w.nz*.012; m.y=.5+rng()*1.2;
    const s=.9+rng()*.8, d=decalMesh(pick(BT.splat,rng),s,s); d.position.set(m.x,m.y,m.z); d.rotation.set(0,Math.atan2(w.nx,w.nz),(rng()-.5)*.6); m.meshes.push(d); m.hl=d;
  } else {
    const p=at||freePoint(rng, info.r*.85); if (!p) return null;
    m.x=p[0]; m.z=p[1]; m.y=0; const yo=.005+(L.messes.length%24)*.0007;
    if (type==='pool'){ const s=1.2+rng()*.9; const d=decalMesh(pick(BT.pool,rng),s,s); d.position.set(m.x,yo,m.z); d.rotation.set(-PI/2,0,rng()*6.28); m.meshes.push(d); m.hl=d; m.r=s*.42; }
    if (type==='trail'){ const len=2.2+rng()*1.2, a=rng()*6.28; const d=decalMesh(pick(BT.trail,rng),len,len*.45); d.position.set(m.x,yo,m.z); d.rotation.set(-PI/2,0,a); m.meshes.push(d); m.hl=d; m.r=len*.42; }
    if (type==='remains'){
      const s=1.3+rng()*.5, d=decalMesh(pick(BT.pool,rng),s,s); d.position.set(m.x,yo,m.z); d.rotation.set(-PI/2,0,rng()*6.28); m.meshes.push(d); m.hl=d;
      const ch=new THREE.Mesh(remainsGeo(rng,SECT[L.si].exp), fleshMat); ch.position.set(m.x,0,m.z); ch.castShadow=true; ch.receiveShadow=true; ch.userData.disp=true; ch.userData.chunks=true; m.meshes.push(ch); m.chunks=ch;
      if (ASSETS.head && (!L.messes.some(x=>x.type==='remains') || rng()<.4)){ const hg=new THREE.Group(), hm=new THREE.Mesh(headGeo(), headMat()); hm.scale.setScalar(.027); hm.castShadow=true; hm.rotation.set(0,0,PI/2+(rng()-.5)*.6); hm.position.y=.075; hg.add(hm); hg.position.set(m.x+(rng()-.5)*.5,0,m.z+(rng()-.5)*.5); hg.rotation.y=rng()*6.28; hg.userData.chunks=true; hg.userData.head=true; m.meshes.push(hg); }
    }
  }
  m.meshes.forEach(x=>L.group.add(x));
  L.messes.push(m); return m;
}

// ================= ARREDI E MATERIALI VERI (Poly Haven, CC0) =================
const PH_IDS=['metal_office_desk','modern_arm_chair_01','steel_frame_shelves_01','vintage_wooden_drawer_01','potted_plant_04','korean_fire_extinguisher_01','classic_laptop','office_notepads','clipboard','stationery_supplies','CheeseBox_01','plastic_crate_02','industrial_pastic_container','trashbag','WetFloorSign_01','bleach_bottle','multi_cleaner_bottle'];
const PH={}, KITS={}, ENVTEX={};
function loadProps(){
  const ld=new GLTFLoader(), tl=new THREE.TextureLoader();
  const one=id=>new Promise(r=>ld.load('models/ph/'+id+'/model.json',g=>{ PH[id]=g; r(); },undefined,()=>r()));
  const envs=['dirty_carpet','plastered_wall_04','peeling_painted_wall','dirty_tiles','long_white_tiles','old_linoleum_flooring_01','concrete_floor_worn_001','concrete_wall_006','ceiling_interior','painted_metal_shutter'];
  const tex=(n,srgb)=>new Promise(r=>tl.load('tex/'+n+'.jpg',t=>{ t.wrapS=t.wrapT=THREE.RepeatWrapping; if (srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); r(t); },undefined,()=>r(null)));
  return Promise.all([...PH_IDS.map(one), ...envs.map(async e=>{ const [c,n,rg]=await Promise.all([tex(e+'_col',true),tex(e+'_nrm'),tex(e+'_rgh')]); if (c) ENVTEX[e]={ c, n, rg }; })]).then(buildKits);
}
// kit = elenco [geometria già trasformata, materiale]; fronte verso +z come gli arredi procedurali
const KIT_DEF={
  desk:[['metal_office_desk',{fit:[1.6,.76,.8]}],['clipboard',{w:.23,at:[-.52,.762,.12],ry:.06}],['stationery_supplies',{w:.26,at:[.6,.76,-.26],ry:0}],['office_notepads',{w:.32,at:[-.22,.762,-.16],ry:0}]],
  chair:[['modern_arm_chair_01',{h:.88,at:[0,0,0],ry:PI}]],
  shelf:[['steel_frame_shelves_01',{fit:[1.0,2.0,.42]}],['plastic_crate_02',{w:.5,at:[-.2,.03,0]}],['CheeseBox_01',{w:.3,at:[.25,.03,.05],ry:.3}],['industrial_pastic_container',{w:.42,at:[.18,1.65,0],ry:PI/2}]],
  cab:[['vintage_wooden_drawer_01',{fit:[1.1,.72,.6]}],['bleach_bottle',{h:.29,at:[.38,.72,.05],ry:.6}]],
  plant:[['potted_plant_04',{h:.85,at:[0,0,0]}]],
  bag:[['trashbag',{h:.55,at:[0,0,0],ry:1}]],
  sign:[['WetFloorSign_01',{h:.63,at:[0,0,0]}]],
  ext:[['korean_fire_extinguisher_01',{h:.62,at:[0,0,0]}]],
  crate:[['industrial_pastic_container',{w:.6,at:[0,0,0]}],['plastic_crate_02',{w:.5,at:[.05,.42,0],ry:.15}]],
};
function buildKits(){
  const bb=new THREE.Box3(), sz=new THREE.Vector3(), ct=new THREE.Vector3(), m=new THREE.Matrix4(), s=new THREE.Matrix4(), r=new THREE.Matrix4(), tr=new THREE.Matrix4();
  for (const k in KIT_DEF){ const parts=[]; let ok=true;
    for (const [id,o] of KIT_DEF[k]){ const g=PH[id]; if (!g){ ok=false; break; } g.scene.updateMatrixWorld(true); bb.setFromObject(g.scene); bb.getSize(sz); bb.getCenter(ct);
      let sx,sy,sz2; if (o.fit){ sx=o.fit[0]/sz.x; sy=o.fit[1]/sz.y; sz2=o.fit[2]/sz.z; } else { const u=o.h?o.h/sz.y:o.w/Math.max(sz.x,sz.z); sx=sy=sz2=u; }
      const at=o.at||[0,0,0];
      // centro in xz, base a y=0, poi scala, rotazione e posizione nel kit
      m.makeTranslation(-ct.x,-bb.min.y,-ct.z); s.makeScale(sx,sy,sz2); r.makeRotationY(o.ry||0); tr.makeTranslation(at[0],at[1],at[2]);
      const T=new THREE.Matrix4().multiplyMatrices(tr,r).multiply(s).multiply(m);
      g.scene.traverse(n=>{ if (!n.isMesh) return; const geo=n.geometry.clone(); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(T,n.matrixWorld)); const mat=n.material; mat.envMapIntensity=.9; if (mat.map) mat.map.anisotropy=4; parts.push([geo,mat]); }); }
    if (ok){ // unisce le parti con lo stesso materiale
      const by=new Map(); for (const [geo,mat] of parts){ if (!by.has(mat)) by.set(mat,[]); by.get(mat).push(geo); }
      KITS[k]=[...by].map(([mat,gs])=>{ let geo=gs.length>1?mergeGeometries(gs.map(x=>{ x.deleteAttribute('uv1'); x.deleteAttribute('tangent'); return x; }),false):gs[0]; return [geo||gs[0],mat]; }); }
  }
  if (KITS.desk) KITS.desk.push(...laptopParts(.1,.762,-.12,(Math.random()-.5)*0));
}
// portatile procedurale, sempre dritto rispetto alla scrivania (tastiera verso la sedia, +z)
function laptopParts(x,y,z){
  const body=new THREE.MeshStandardMaterial({ color:0x2b2e32, roughness:.45, metalness:.6 }), key=new THREE.MeshStandardMaterial({ color:0x111214, roughness:.7 });
  const scr=new THREE.MeshStandardMaterial({ color:0x05070a, roughness:.15, emissive:0xffffff, emissiveIntensity:.5, emissiveMap:textCanvas(256,160,(c,w,h)=>{ const g=c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0c2238'); g.addColorStop(1,'#04101c'); c.fillStyle=g; c.fillRect(0,0,w,h); c.fillStyle='rgba(120,180,230,.5)'; c.font='bold 18px monospace'; c.fillText('MERIDIAN',70,70); c.font='12px monospace'; c.fillText('sessione bloccata',62,96); }).t });
  const out=[];
  const box=(w,h,d,px,py,pz,rx,mat)=>{ const g=new THREE.BoxGeometry(w,h,d); if (rx) g.rotateX(rx); g.translate(px,py,pz); out.push([g,mat]); };
  box(.34,.018,.24,x,y+.009,z,0,body); box(.3,.003,.1,x,y+.0195,z-.03,0,key); box(.1,.002,.06,x,y+.0185,z+.075,0,key);
  const a=-.28, hz=z-.12, hy=y+.018, cy=Math.cos(a), sy=Math.sin(a);
  // coperchio incernierato sul bordo posteriore, inclinato all'indietro
  const lid=new THREE.BoxGeometry(.34,.22,.012); lid.translate(0,.11,0); lid.rotateX(a); lid.translate(x,hy,hz-.006); out.push([lid,body]);
  const sc=new THREE.PlaneGeometry(.31,.19); sc.translate(0,.11,.0065); sc.rotateX(a); sc.translate(x,hy,hz-.006); out.push([sc,scr]);
  return out;
}
function realEnvMats(si){
  const th=SECT[si].th, E=ENVTEX; if (!E.dirty_carpet || S.set.q===0) return null;
  const tint=(hex,k)=>{ const c=new THREE.Color(hex), m=Math.max(c.r,c.g,c.b)||1; return new THREE.Color(1,1,1).lerp(c.multiplyScalar(1/m),k); };
  const std=(t,rep,col,rough=1,extra={})=>{ const mk=x=>{ if (!x) return null; const y=x.clone(); y.needsUpdate=true; y.repeat.set(rep[0],rep[1]); return y; };
    return new THREE.MeshStandardMaterial(Object.assign({ map:mk(t.c), normalMap:mk(t.n), roughnessMap:mk(t.rg), roughness:rough, metalness:0, color:col, envMapIntensity:.6 }, extra)); };
  const wallT = th.wallT==='tiles' ? E.long_white_tiles : th.wallT==='concrete' ? E.concrete_wall_006 : (SECT[si].exp>=2 ? E.peeling_painted_wall : E.plastered_wall_04);
  const floorT = th.floorT==='carpet' ? E.dirty_carpet : th.floorT==='vinyl' ? (th.wallT==='tiles'?E.dirty_tiles:E.old_linoleum_flooring_01) : E.concrete_floor_worn_001;
  return { wall:std(wallT,[1,1],tint(th.wall,.55)), floor:std(floorT,[1,1],tint(th.floor,th.floorT==='carpet'?.7:.4),th.wet?.6:1), ceil:std(E.ceiling_interior,[1,1],tint(th.ceil,.3)) };
}

// ================= ASSET REALI: mani con scheletro (glTF) e scansione 3D =================
const ASSETS={};
function loadAssets(){
  const ld=new GLTFLoader(), tl=new THREE.TextureLoader();
  const get=u=>new Promise(r=>ld.load(u,g=>r(g),undefined,()=>r(null)));
  const tex=u=>new Promise(r=>tl.load(u,t=>r(t),undefined,()=>r(null)));
  return Promise.all([get('models/hand_l.json'),get('models/hand_r.json'),get('models/head.json'),tex('models/head_col.jpg'),tex('models/head_nrm.jpg'),get('models/creature.json')]).then(([l,r,h,hc,hn,cr])=>{
    Object.assign(ASSETS,{ handL:l, handR:r, head:h, headCol:hc, headNrm:hn, beast:cr }); if (hc){ hc.colorSpace=THREE.SRGBColorSpace; hc.flipY=false; } if (hn) hn.flipY=false; });
}
const FINGERS={ thumb:['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'],
  index:['index-finger-metacarpal','index-finger-phalanx-proximal','index-finger-phalanx-intermediate','index-finger-phalanx-distal','index-finger-tip'],
  middle:['middle-finger-metacarpal','middle-finger-phalanx-proximal','middle-finger-phalanx-intermediate','middle-finger-phalanx-distal','middle-finger-tip'],
  ring:['ring-finger-metacarpal','ring-finger-phalanx-proximal','ring-finger-phalanx-intermediate','ring-finger-phalanx-distal','ring-finger-tip'],
  pinky:['pinky-finger-metacarpal','pinky-finger-phalanx-proximal','pinky-finger-phalanx-intermediate','pinky-finger-phalanx-distal','pinky-finger-tip'] };
const _hm=new THREE.Matrix4(), _hm2=new THREE.Matrix4(), _hr=new THREE.Matrix4(), _hq=new THREE.Quaternion();
function makeHand(side, mat){
  const gl=ASSETS[side==='l'?'handL':'handR']; if (!gl) return null;
  const root=SkeletonUtils.clone(gl.scene), B={}; let mesh=null;
  root.traverse(o=>{ if (o.isSkinnedMesh){ mesh=o; o.material=mat; o.frustumCulled=false; o.castShadow=false; o.receiveShadow=false; o.renderOrder=2; } if (o.isBone) B[o.name]=o; });
  root.updateMatrixWorld(true);
  const rest={}; for (const k in B) rest[k]=B[k].matrix.clone();
  const rel={}; for (const f in FINGERS){ const ch=FINGERS[f]; for (let i=1;i<ch.length;i++) rel[ch[i]]=rest[ch[i-1]].clone().invert().multiply(rest[ch[i]]); }
  const wInv=new THREE.Matrix4().copy(B.wrist.matrixWorld).invert();
  return { root, mesh, B, rest, rel, wInv, side };
}
// curl: { thumb:[a,b], index:[a,b,c], ... } in radianti (flessione verso il palmo); opp: opposizione del pollice
function poseHand(h, curl, opp=0, spread=0){
  for (const f in FINGERS){ const ch=FINGERS[f], c=curl[f]||[]; const M=_hm.copy(h.rest[ch[0]]);
    const sp = f==='index'?-spread : f==='ring'?spread*.6 : f==='pinky'?spread*1.3 : 0;
    if (f==='thumb') M.multiply(_hr.makeRotationY(h.side==='l'?-opp:opp)).multiply(_hr.makeRotationX(-opp*.4));
    M.decompose(h.B[ch[0]].position,h.B[ch[0]].quaternion,h.B[ch[0]].scale);
    for (let i=1;i<ch.length;i++){ M.multiply(h.rel[ch[i]]); if (i<ch.length-1){ if (i===1 && sp) M.multiply(_hr.makeRotationY(sp)); M.multiply(_hr.makeRotationX(-(c[i-1]||0))); } M.decompose(h.B[ch[i]].position,h.B[ch[i]].quaternion,h.B[ch[i]].scale); }
  }
}
// posiziona la mano così che il polso abbia: dita verso F, dorso verso D, nel punto P (coordinate del genitore)
function placeHand(h, P, F, D){
  const zw=_bv1.copy(F).negate().normalize(), yw=_bv2.copy(D); yw.addScaledVector(zw,-yw.dot(zw)).normalize(); const xw=_bv3.crossVectors(yw,zw);
  _hm2.makeBasis(xw,yw,zw).setPosition(P); _hm2.multiply(h.wInv); _hm2.decompose(h.root.position,h.root.quaternion,h.root.scale);
}
function rubberMat(){
  if (!rubberMat.m){ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); g.fillStyle='#d9ac22'; g.fillRect(0,0,256,256);
    for (let i=0;i<900;i++){ g.fillStyle=`rgba(${Math.random()<.5?120:255},${Math.random()<.5?90:220},40,${Math.random()*.08})`; g.fillRect(Math.random()*256,Math.random()*256,2+Math.random()*10,1+Math.random()*3); }
    for (let i=0;i<12;i++){ const x=Math.random()*256, y=Math.random()*256, r=4+Math.random()*20; const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(70,6,4,.85)'); gr.addColorStop(.6,'rgba(90,10,6,.45)'); gr.addColorStop(1,'rgba(90,10,6,0)'); g.fillStyle=gr; g.beginPath(); g.ellipse(x,y,r,r*(.4+Math.random()*.8),Math.random()*3,0,7); g.fill(); }
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping;
    rubberMat.m=new THREE.MeshStandardMaterial({ map:t, color:new THREE.Color(.82,.8,.78), roughness:.36, metalness:0, envMapIntensity:1.1 }); }
  return rubberMat.m;
}
function headGeo(){ if (headGeo.g) return headGeo.g; let geo=null; ASSETS.head.scene.traverse(o=>{ if (o.isMesh && !geo) geo=o.geometry; });
  const p=geo.attributes.position, col=new Float32Array(p.count*3); let y0=1e9,y1=-1e9; for (let i=0;i<p.count;i++){ y0=Math.min(y0,p.getY(i)); y1=Math.max(y1,p.getY(i)); }
  for (let i=0;i<p.count;i++){ const t=(p.getY(i)-y0)/(y1-y0), b=clamp(1-(t-.05)/.25,0,1), n=Math.sin(p.getX(i)*3.1)*Math.sin(p.getZ(i)*2.7)*.5+.5; const k=Math.max(b, n>.86?.6:0); col[i*3]=lerp(.86,.32,k); col[i*3+1]=lerp(.8,.03,k); col[i*3+2]=lerp(.84,.03,k); }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3)); return (headGeo.g=geo); }
function headMat(){ return headMat.m||(headMat.m=new THREE.MeshStandardMaterial({ map:ASSETS.headCol, normalMap:ASSETS.headNrm, vertexColors:true, roughness:.48, metalness:0, envMapIntensity:1 })); }
const FIST={ thumb:[.8,.9], index:[1.35,1.55,.9], middle:[1.45,1.6,.9], ring:[1.5,1.6,.9], pinky:[1.55,1.55,.9] };
const RELAX={ thumb:[.25,.3], index:[.25,.45,.3], middle:[.35,.55,.35], ring:[.45,.6,.4], pinky:[.55,.65,.45] };

// ================= CREATURA 2.0 =================
// Quadrupede emaciato con arti lunghissimi (IK a due ossa), cranio cieco con mandibole a quattro petali,
// riflessi oculari che si accendono solo nel fascio della torcia.
const BEAST = { mode:'stand', rise:1, open:0, ph:0, tw:0, twT:0, br:0, lx:0, lz:0, headY:1.3, eyeK:0, lean:0 };
const _bv1=new THREE.Vector3(), _bv2=new THREE.Vector3(), _bv3=new THREE.Vector3(), _bv4=new THREE.Vector3(), _UPV=new THREE.Vector3(0,1,0);
function organic(geo, amp, f, seed=1, cx=0, cy=0, cz=0){
  const p=geo.attributes.position;
  for (let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i), z=p.getZ(i); let dx=x-cx, dy=y-cy, dz=z-cz; const l=Math.hypot(dx,dy,dz)||1; dx/=l; dy/=l; dz/=l;
    const d=(Math.sin(x*f+seed)*Math.sin(y*f*1.3+seed*2.1)*Math.sin(z*f*.9+seed*3.3)+Math.sin(x*f*2.7+y*f*2.1+seed)*.35+Math.sin(y*f*4.1+z*f*3.7)*.15)*amp;
    p.setXYZ(i,x+dx*d,y+dy*d,z+dz*d); }
  geo.computeVertexNormals(); return geo;
}
function boneGeo(len, r0, r1, seg=10, amp=.01, seed=1){
  const g=new THREE.CylinderGeometry(r1, r0, len, seg, Math.max(4,Math.round(len*14)), false).translate(0,len/2,0);
  const p=g.attributes.position; // nodi e tendini
  for (let i=0;i<p.count;i++){ const y=p.getY(i)/len, x=p.getX(i), z=p.getZ(i), r=Math.hypot(x,z)||1; const k=1+.22*Math.exp(-((y-.04)**2)/.004)+.12*Math.exp(-((y-.96)**2)/.003)+.08*Math.sin(y*19+seed)*Math.sin(Math.atan2(z,x)*3+seed); p.setX(i,x*k); p.setZ(i,z*k); }
  return organic(g, amp, 30, seed, 0, len/2, 0);
}
function aimY(m,x,y,z){ m.quaternion.setFromUnitVectors(_UPV,_bv1.set(x,y,z).normalize()); return m; }
function buildBeast(){
  const sk=texSkin(256); [sk.map,sk.normal].forEach(t=>{ t.repeat.set(2,2); });
  const pc=document.createElement('canvas'); pc.width=pc.height=512; const vc=document.createElement('canvas'); vc.width=vc.height=512; { const x=pc.getContext('2d'); x.fillStyle='#a69a8e'; x.fillRect(0,0,512,512);
    for (let i=0;i<260;i++){ const px=Math.random()*512, py=Math.random()*512, r=8+Math.random()*60, gr=x.createRadialGradient(px,py,0,px,py,r), c=Math.random(); gr.addColorStop(0,c<.35?'rgba(120,60,62,.35)':c<.7?'rgba(70,72,66,.3)':'rgba(205,195,180,.3)'); gr.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=gr; x.fillRect(px-r,py-r,r*2,r*2); }
    const vx=vc.getContext('2d'); vx.fillStyle='#000'; vx.fillRect(0,0,512,512);
    for (let v=0;v<70;v++){ let px=Math.random()*512, py=Math.random()*512, a=Math.random()*7; const p0=[px,py,a]; x.strokeStyle=`rgba(${60+Math.random()*40|0},20,40,${.25+Math.random()*.35})`; x.lineWidth=.6+Math.random()*1.8; x.beginPath(); x.moveTo(px,py); const pts=[[px,py]]; for (let k=0;k<14;k++){ a+=rnd(-.7,.7); px+=Math.cos(a)*9; py+=Math.sin(a)*9; x.lineTo(px,py); pts.push([px,py]); } x.stroke();
      if (v%2===0){ vx.strokeStyle=`rgba(255,${40+Math.random()*40|0},30,${.5+Math.random()*.5})`; vx.lineWidth=1+Math.random()*2; vx.beginPath(); pts.forEach(([a1,b1],k)=>k?vx.lineTo(a1,b1):vx.moveTo(a1,b1)); vx.stroke(); } }
    for (let i=0;i<5000;i++){ x.fillStyle=`rgba(0,0,0,${Math.random()*.12})`; x.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*2,1); } }
  const ptex=new THREE.CanvasTexture(pc); ptex.colorSpace=THREE.SRGBColorSpace; ptex.wrapS=ptex.wrapT=THREE.RepeatWrapping; ptex.repeat.set(2,2);
  const vtex=new THREE.CanvasTexture(vc); vtex.colorSpace=THREE.SRGBColorSpace; vtex.wrapS=vtex.wrapT=THREE.RepeatWrapping; vtex.repeat.set(2,2);
  const skin=new THREE.MeshStandardMaterial({ emissiveMap:vtex, emissive:new THREE.Color(.55,.12,.08), map:ptex, color:new THREE.Color(2.4,2.2,2.1), bumpMap:ptex, bumpScale:2, roughness:.32, metalness:.04, envMapIntensity:1.3 });
  const dark=new THREE.MeshStandardMaterial({ map:ptex, bumpMap:ptex, bumpScale:2.5, color:new THREE.Color(.55,.42,.4), roughness:.35, envMapIntensity:1.2 });
  const bone=new THREE.MeshStandardMaterial({ color:0x8f8470, roughness:.3, metalness:.05, envMapIntensity:1.4 });
  const gum=new THREE.MeshStandardMaterial({ color:0x4a0806, roughness:.25, metalness:0, envMapIntensity:.5, side:THREE.DoubleSide });
  const eyeMat=new THREE.MeshBasicMaterial({ color:0x050403 });
  const g=new THREE.Group(); g.visible=false; g.scale.setScalar(1.12); scene.add(g);
  const add=(geo,mat,par,x=0,y=0,z=0,rx=0,ry=0,rz=0,cs=true)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.castShadow=cs; par.add(m); return m; };
  // ---- corpo (asse colonna +Y dal bacino, ventre +Z) ----
  const body=new THREE.Group(); g.add(body);
  const prof=[[.0,.02],[.11,.0],[.125,.06],[.085,.18],[.065,.28],[.09,.4],[.13,.52],[.155,.66],[.16,.8],[.14,.9],[.08,.98],[.03,1.0]].map(([r,y])=>new THREE.Vector2(r,y));
  const tg=new THREE.LatheGeometry(prof,22); tg.scale(1.25,1,.62); organic(tg,.022,14,2,0,.5,0);
  add(tg,skin,body).userData.soft=1;
  const ribs=[];
  for (let i=0;i<6;i++){ const y=.46+i*.08, r=[.1,.13,.15,.16,.155,.14][i]; [-1,1].forEach(sd=>{ const rb=add(new THREE.TorusGeometry(r,.009,5,12,PI*.55),skin,body,0,y,0,PI/2+.25,0,sd>0?-PI*.05:PI*.5+PI*.05); rb.scale.set(1.28,.66,1); rb.userData.soft=1; ribs.push(rb); }); }
  for (let i=0;i<13;i++){ const y=.04+i*.075, r=prof.reduce((a,p,k)=>p.y<=y?p.x:a,.1); const sp=add(new THREE.ConeGeometry(.022-i*.0007,.09+Math.sin(i*.7)*.05,6),bone,body,0,y,-r*.72-.015,-PI/2+.55,0,0); sp.scale.z=.7; }
  [-1,1].forEach(s=>{ const sb=add(new THREE.SphereGeometry(.1,10,8),dark,body,s*.12,.8,-.11,0,s*.3,0); sb.scale.set(1,1.3,.35); sb.userData.soft=1; });
  // collo + testa
  const neck=new THREE.Group(); neck.position.set(0,.97,.03); body.add(neck);
  add(boneGeo(.34,.06,.045,10,.008,4),skin,neck).userData.soft=1;
  for (let i=0;i<5;i++) add(new THREE.ConeGeometry(.016,.06,5),bone,neck,0,.04+i*.065,-.05,-PI/2+.6,0,0);
  const head=new THREE.Group(); head.position.set(0,.34,0); head.scale.setScalar(1.45); neck.add(head);
  const cr=new THREE.SphereGeometry(.15,20,14); cr.scale(1,.82,1.45); organic(cr,.012,22,7); add(cr,skin,head,0,.03,-.17).userData.soft=1;
  for (let i=0;i<6;i++) add(new THREE.ConeGeometry(.015,.1-i*.01,5),bone,head,0,.1-i*.012,-.06-i*.05,-PI/2-.5,0,0);
  // fosse oculari vuote con riflesso (tapetum) in coppie
  const eg=new THREE.SphereGeometry(.0105,8,6);
  [[.045,.075,.13],[.085,.055,.1],[.03,.105,.07],[.105,.025,.05],[.06,.1,.02]].forEach(([x,y,z])=>[-1,1].forEach(s=>{ add(new THREE.SphereGeometry(.014,8,6),M(0x050202),head,s*x,y,z,0,0,0,false).scale.z=.4; add(eg,eyeMat,head,s*x,y,z+.006,0,0,0,false); }));
  // mandibole a 4 petali
  const petS=skin.clone(), petD=dark.clone(); petS.side=petD.side=THREE.DoubleSide; const petals=[]; const pg=new THREE.ConeGeometry(.115,.34,12,4,true,PI-PI*.235,PI*.47).translate(0,.17,0).rotateX(PI/2); organic(pg,.008,30,3,0,0,.1);
  const toothG=new THREE.ConeGeometry(.009,.05,5);
  for (let k=0;k<4;k++){ const piv=new THREE.Group(); piv.position.set(0,0,.1); piv.rotation.z=k*PI/2+PI/4; head.add(piv);
    const hin=new THREE.Group(); piv.add(hin); add(pg, k%2?petS:petD, hin);
    for (let j=0;j<5;j++){ const zz=.03+j*.055, rr=.115*(1-zz/.34)*.86; add(toothG,bone,hin,(j%2-.5)*.02,rr,zz,PI,0,0,false); }
    petals.push(hin); }
  const throat=add(new THREE.SphereGeometry(.105,16,12),gum,head,0,0,.04,0,0,0,false); throat.scale.set(1,1,.7); add(new THREE.CircleGeometry(.05,16),new THREE.MeshBasicMaterial({color:0x000000}),head,0,0,.115,0,0,0,false);
  for (let k=0;k<12;k++){ const a=k/12*PI*2; aimY(add(new THREE.ConeGeometry(.008,.045,5),bone,head,Math.cos(a)*.085,Math.sin(a)*.085,.11,0,0,0,false),-Math.cos(a)*.6,-Math.sin(a)*.6,1); }
  for (let k=0;k<8;k++){ const a=k/8*PI*2+.2; aimY(add(new THREE.ConeGeometry(.006,.03,5),bone,head,Math.cos(a)*.055,Math.sin(a)*.055,.1,0,0,0,false),-Math.cos(a),-Math.sin(a),.8); }
  // ---- arti (IK) ----
  const fingers=(hand, n, len, curl, sp)=>{ for (let k=0;k<n;k++){ const f=new THREE.Group(); f.rotation.set(0,0,(k-(n-1)/2)*sp); hand.add(f);
      const s1=new THREE.Group(); s1.rotation.x=curl*.4; f.add(s1); add(boneGeo(len*.45,.016,.013,7,.004,k),skin,s1);
      const s2=new THREE.Group(); s2.position.y=len*.45; s2.rotation.x=curl*.6; s1.add(s2); add(boneGeo(len*.3,.013,.01,7,.003,k+3),skin,s2);
      const s3=new THREE.Group(); s3.position.y=len*.3; s3.rotation.x=curl*.8; s2.add(s3); add(new THREE.ConeGeometry(.011,len*.42,6).translate(0,len*.21,0),bone,s3); } };
  const limb=(a,b,ra,rb,rc,arm)=>{ const L={ a,b, up:add(boneGeo(a,ra,rb,10,.01,a*7),skin,g), lo:add(boneGeo(b,rb*.9,rc,10,.009,b*9),skin,g), jn:add(new THREE.SphereGeometry(rb*1.35,10,8),dark,g), hand:new THREE.Group(), root:new THREE.Vector3(), tgt:new THREE.Vector3(), pole:new THREE.Vector3(), lift:0 };
    g.add(L.hand); if (arm) fingers(L.hand,3,.36,.55,.42); else { fingers(L.hand,3,.2,.9,.5); add(new THREE.ConeGeometry(.02,.12,6),bone,L.hand,0,-.02,-.05,-2.3,0,0); }
    return L; };
  const arms=[limb(.8,.88,.07,.048,.03,true), limb(.8,.88,.07,.048,.03,true)];
  const legs=[limb(.62,.66,.09,.058,.034,false), limb(.62,.66,.09,.058,.034,false)];
  [...arms,...legs].forEach(L=>{ L.up.userData.soft=L.lo.userData.soft=L.jn.userData.soft=1; });
  Object.assign(BEAST, { g, body, neck, head, petals, ribs, arms, legs, eyeMat, jaw:petals[0] });
  // modello 3D vero: superficie unica con scheletro (models/creature.json, generato da tools/gen_beast.py)
  if (ASSETS.beast){
    const sc=ASSETS.beast.scene, bones={}; let sm=null; sc.traverse(o=>{ if (o.isSkinnedMesh) sm=o; if (o.isBone) bones[o.name]=o; });
    if (sm){ const mat=skin.clone(); mat.vertexColors=true; mat.bumpScale=1.2; sm.material=mat; sm.castShadow=true; sm.frustumCulled=false; g.add(sc);
      g.traverse(o=>{ if (o.userData.soft){ o.visible=false; o.castShadow=false; } });
      BEAST.sk={ sm, mat, bones, b:['body','neck','head'].map(n=>bones[n]), limbs:[['armL',arms[0]],['armR',arms[1]],['legL',legs[0]],['legR',legs[1]]].map(([n,L])=>[bones[n+'_up'],bones[n+'_lo'],bones[n+'_hand'],L]) }; } }
}
function ik2(L){
  const R=L.root; _bv1.subVectors(L.tgt,R); let d=_bv1.length(); const mx=(L.a+L.b)*.995; if (d>mx){ _bv1.multiplyScalar(mx/d); d=mx; } d=Math.max(d,.05); _bv1.divideScalar(d);
  const ang=Math.acos(clamp((L.a*L.a+d*d-L.b*L.b)/(2*L.a*d),-1,1));
  _bv3.subVectors(L.pole,R); _bv3.addScaledVector(_bv1,-_bv3.dot(_bv1)); if (_bv3.lengthSq()<1e-6) _bv3.set(0,1,0); _bv3.normalize();
  _bv2.copy(R).addScaledVector(_bv1,Math.cos(ang)*L.a).addScaledVector(_bv3,Math.sin(ang)*L.a); // gomito
  _bv4.copy(R).addScaledVector(_bv1,d);
  L.up.position.copy(R); L.up.quaternion.setFromUnitVectors(_UPV, _bv3.subVectors(_bv2,R).normalize());
  L.jn.position.copy(_bv2);
  L.lo.position.copy(_bv2); L.lo.quaternion.setFromUnitVectors(_UPV, _bv3.subVectors(_bv4,_bv2).normalize());
  L.hand.position.copy(_bv4); L.hand.quaternion.copy(L.lo.quaternion);
}
// mode: 'crawl' | 'charge' | 'stand' | 'spot' | 'lunge'  (true/false per compatibilità: corsa / in piedi)
function animBeast(dt, mode){
  if (mode===true) mode='charge'; else if (mode===false||mode===undefined) mode='stand';
  const B=BEAST, g=B.g; if (!g.visible) return;
  const t=G.t, mv=Math.hypot(g.position.x-B.lx, g.position.z-B.lz); B.lx=g.position.x; B.lz=g.position.z;
  const run=mode==='charge', standT = mode==='stand'||mode==='spot'||mode==='lunge' ? 1 : 0;
  B.rise=lerp(B.rise, standT, Math.min(1,dt*(mode==='spot'?7:4)));
  B.lean=lerp(B.lean, mode==='lunge'?1:0, Math.min(1,dt*8));
  const stride=run?1.5:.85; if (mv<1) B.ph+=mv/stride;
  const r=B.rise, cr=1-r;
  // bacino e inclinazione
  const bob = Math.sin(B.ph*PI*2*(run?1:2))*(run?.07:.03)*cr*Math.min(1,mv/dt/2);
  B.body.position.set(0, lerp(.78,1.08,r)+bob+B.lean*-.14, lerp(-.45,-.1,r)+B.lean*.12);
  const pitch = lerp(1.28,.5,r)+B.lean*.35+(run?.08:0);
  B.body.rotation.set(pitch, Math.sin(t*1.7)*.05*cr, Math.sin(B.ph*PI*2)*.06*cr);
  B.br+=dt*(mode==='spot'||run?7:2.2); const bs=1+Math.sin(B.br)*.05; B.ribs.forEach(x=>x.scale.y=.66*bs);
  B.body.updateMatrix();
  // collo/testa: guardano avanti, con scatti
  B.twT-=dt; if (B.twT<=0){ B.twT=rnd(.08,mode==='crawl'?1.4:.6); B.tw=Math.random()<.35?rnd(-1.1,1.1):rnd(-.25,.25); }
  B.neck.rotation.set(-pitch*.5+.1, 0, 0);
  B.head.rotation.x=lerp(B.head.rotation.x, -pitch*.5+(mode==='lunge'?-.45:0)+Math.sin(t*9)*.04, Math.min(1,dt*20));
  B.head.rotation.z=lerp(B.head.rotation.z, B.tw, Math.min(1,dt*(Math.abs(B.tw)>.5?30:8)));
  B.head.rotation.y=Math.sin(t*2.3)*.08;
  // mandibole
  const oT = mode==='lunge'?1.0 : mode==='spot'?.95+Math.sin(t*40)*.06 : run?.45+Math.max(0,Math.sin(t*11))*.3 : mode==='crawl'?(Math.sin(t*1.3)>.92?.6:.04) : .12+Math.max(0,Math.sin(t*.9))*.2;
  B.open=lerp(B.open,oT,Math.min(1,dt*(oT>B.open?14:5)));
  B.petals.forEach((p,k)=>{ p.rotation.x=-B.open*(.9+k%2*.15)-Math.sin(t*23+k)*.03*B.open; });
  // arti
  const legPh=run?[0,.12,.5,.62]:[0,.5,.25,.75], duty=run?.42:.62, liftH=run?.28:.16;
  const foot=(i,rx,rz)=>{ const p=(B.ph+legPh[i])%1; if (p<duty){ const s=p/duty; return [rx, 0, rz+stride*(.5-s)*.9]; } const s=(p-duty)/(1-duty); return [rx, Math.sin(PI*s)*liftH, rz+stride*(-.5+s)*.9]; };
  const moving = mv/dt>.25;
  B.arms.forEach((L,i)=>{ const s=i?1:-1; L.root.set(s*.27,.88,.0).applyMatrix4(B.body.matrix);
    let [x,y,z] = moving ? foot(i, s*.55, .78) : [s*.55,0,.78];
    // in piedi: braccia che pendono fino alle ginocchia, o protese in avanti
    const sx=s*(.42+B.lean*.12), sy=lerp(.62,1.5,B.lean)+(mode==='spot'?Math.sin(t*30+i)*.03:0), sz=lerp(.22,.95,B.lean);
    L.tgt.set(lerp(x,sx,r), lerp(y+.2,sy,r), lerp(z,sz,r)); L.pole.set(s*1.6, lerp(2.6,1.2,r), lerp(.2,-.8,r)); ik2(L); });
  B.legs.forEach((L,i)=>{ const s=i?1:-1; L.root.set(s*.15,.02,-.02).applyMatrix4(B.body.matrix);
    let [x,y,z] = moving ? foot(2+i, s*.36, -.72) : [s*.36,0,-.72];
    L.tgt.set(lerp(x,s*.26,r), lerp(y+.11,.1,r), lerp(z,-.1,r)); L.pole.set(s*.9, lerp(1.8,.7,r), lerp(-.4,-1.4,r)); ik2(L); });
  if (B.sk){ const k=B.sk; B.neck.updateMatrix(); B.head.updateMatrix(); _hm.copy(B.body.matrix); _hm.decompose(k.b[0].position,k.b[0].quaternion,k.b[0].scale);
    _hm.multiply(B.neck.matrix); _hm.decompose(k.b[1].position,k.b[1].quaternion,k.b[1].scale); _hm.multiply(B.head.matrix); _hm.decompose(k.b[2].position,k.b[2].quaternion,k.b[2].scale);
    for (const [u,l,h,L] of k.limbs){ u.position.copy(L.up.position); u.quaternion.copy(L.up.quaternion); l.position.copy(L.lo.position); l.quaternion.copy(L.lo.quaternion); h.position.copy(L.hand.position); h.quaternion.copy(L.hand.quaternion); }
    k.mat.emissiveIntensity=.7+Math.sin(t*3.1)*.3; }
  // altezza testa per gli altri sistemi
  B.head.getWorldPosition(_bv1); B.headY=_bv1.y-g.position.y;
  // riflesso oculare: solo dentro il cono della torcia
  _bv2.subVectors(_bv1, camera.position); const dd=_bv2.length(); _bv2.divideScalar(dd||1); camera.getWorldDirection(_bv3);
  const cosA=_bv2.dot(_bv3), k=clamp((cosA-.9)/.08,0,1)*clamp(1.4-dd/14,0,1)*clamp((dd-1.2)/1.5,0,1)*(flash.intensity>1?1:0);
  B.eyeK=lerp(B.eyeK,k,Math.min(1,dt*10)); if (B.ghost) B.eyeMat.color.setRGB(2.6+Math.sin(t*9)*.4,.18,.08); else B.eyeMat.color.setRGB(.02+3.4*B.eyeK,.015+2.9*B.eyeK,.01+1.4*B.eyeK);
}

// ================= ATTREZZO IN MANO & PARTICELLE =================
const VM = new THREE.Group(); camera.add(VM);
let vmTier=-1, vmTool=null;
// ===== ATTREZZI 2.0 =====
// illuminazione "da studio" per l'attrezzo in mano (matcap): sempre leggibile, mai bruciato dalla torcia
let MATCAP=null, MATCAP_M=null;
function matcapTex(metal){
  return textCanvas(128,128,(c,w,h)=>{ const g=c.createRadialGradient(w*.36,h*.3,2,w*.5,h*.5,w*.5);
    if (metal){ g.addColorStop(0,'#ffffff'); g.addColorStop(.15,'#c9ced4'); g.addColorStop(.45,'#5a6068'); g.addColorStop(.75,'#2a2d31'); g.addColorStop(.92,'#8a9097'); g.addColorStop(1,'#111'); }
    else { g.addColorStop(0,'#f2ece2'); g.addColorStop(.3,'#a49c90'); g.addColorStop(.7,'#4a4540'); g.addColorStop(.93,'#6c645a'); g.addColorStop(1,'#141210'); }
    c.fillStyle=g; c.fillRect(0,0,w,h); }).t;
}
const M = (c,r=.6,m=.1) => { if (!MATCAP){ MATCAP=matcapTex(false); MATCAP_M=matcapTex(true); } return new THREE.MeshMatcapMaterial({ color:c, matcap:m>.5?MATCAP_M:MATCAP }); };
const MV = () => { if (!MATCAP){ MATCAP=matcapTex(false); MATCAP_M=matcapTex(true); } return new THREE.MeshMatcapMaterial({ vertexColors:true, matcap:MATCAP }); };
function strands(n, rTop, len, spread, thick, rng){
  const parts=[];
  for (let i=0;i<n;i++){ const a=i/n*PI*2+(rng()-.5)*.2, rr=rTop*(.6+rng()*.4), l=len*(.75+rng()*.4), sp=spread*(.6+rng()*.6), tw=(rng()-.5)*.8;
    const pts=[0,.33,.66,1].map(t=>{ const r2=rr+sp*t*t, aa=a+tw*t; return new THREE.Vector3(Math.cos(aa)*r2, -l*t, Math.sin(aa)*r2); });
    let g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),7,thick*(.8+rng()*.4),4,false); g.deleteAttribute('uv');
    const p=g.attributes.position, stain=.45+rng()*.35;
    vcol(g,(c,x,y,z)=>{ const t=-y/l; c.setRGB(.62,.58,.5).multiplyScalar(.75+rng()*.1); if (t>stain) c.lerp(new THREE.Color('#5a0707'),Math.min(1,(t-stain)*3)); });
    parts.push(finish(g)); }
  return mergeGeometries(parts,false);
}
function buildTool(t){
  const g=new THREE.Group(), rng=mulberry32(77+t);
  const alu=M(0xc4ccd4,.28,.9), plast=M(0x1d4f9c,.45), dark=M(0x161616,.7,.2);
  if (t<3){
    const stick=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,1.32,12), t===0?M(0xb8b0a0,.35,.7):alu); stick.position.y=-.66; g.add(stick);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.019,.017,.24,12), t===2?dark:plast); grip.position.y=-.06; g.add(grip);
    for (let k=0;k<5;k++){ const rib=new THREE.Mesh(new THREE.TorusGeometry(.019,.0035,6,14), t===2?dark:plast); rib.rotation.x=PI/2; rib.position.y=-.01-k*.045; g.add(rib); }
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.018,10,8), dark); cap.position.y=.06; g.add(cap);
    const head=new THREE.Group(); head.position.y=-1.34; g.add(head); g.userData.head=head;
    if (t===0){
      const sock=new THREE.Mesh(new THREE.CylinderGeometry(.02,.024,.07,12), M(0xd8d2c0,.5)); sock.position.y=.04; head.add(sock);
      for (let k=0;k<3;k++){ const th=new THREE.Mesh(new THREE.TorusGeometry(.022,.003,5,14), M(0xbab4a2,.5)); th.rotation.x=PI/2; th.position.y=.015+k*.014; head.add(th); }
      const band=new THREE.Mesh(new THREE.CylinderGeometry(.05,.055,.045,16), M(0xe4dfd2,.6)); band.position.y=-.01; head.add(band);
      const fr=new THREE.Mesh(strands(64,.05,.3,.07,.0065,rng), MV(.95)); fr.position.y=-.03; head.add(fr); g.userData.fringe=fr;
    }
    if (t===1){
      const jo=new THREE.Mesh(new THREE.SphereGeometry(.022,10,8), dark); head.add(jo);
      const yoke=new THREE.Mesh(new THREE.BoxGeometry(.06,.03,.04), alu); yoke.position.y=-.025; head.add(yoke);
      const frame=new THREE.Mesh(new THREE.BoxGeometry(.48,.018,.13), alu); frame.position.y=-.05; head.add(frame);
      const pad=new THREE.Mesh(new THREE.BoxGeometry(.5,.03,.15,10,1,4), M(0x2a5fae,.98)); pad.position.y=-.072; head.add(pad);
      const pp=pad.geometry.attributes.position; for (let i=0;i<pp.count;i++) if (pp.getY(i)<0) pp.setY(i,pp.getY(i)-Math.random()*.008); pad.geometry.computeVertexNormals();
      const st=new THREE.Mesh(new THREE.PlaneGeometry(.3,.06), new THREE.MeshBasicMaterial({ color:0x3a0404, transparent:true, opacity:.75 })); st.rotation.x=PI/2; st.position.set(.06,-.0885,0); head.add(st);
    }
    if (t===2){
      const neck=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.14,10), dark); neck.position.y=.05; head.add(neck);
      const body=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.22,6,16), M(0xe0761c,.42,.15)); body.rotation.z=PI/2; body.position.y=-.04; head.add(body);
      const deck=new THREE.Mesh(new THREE.CylinderGeometry(.19,.2,.06,28), M(0x2a2a2a,.6,.3)); deck.position.y=-.12; head.add(deck);
      const brush=new THREE.Group(); brush.position.y=-.16; head.add(brush); g.userData.spin=brush;
      const disc=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.02,24), M(0x111111,.8)); brush.add(disc);
      const bg=[]; for (let i=0;i<48;i++){ const a=i/48*PI*2, rr=.06+(i%3)*.04; const b=new THREE.CylinderGeometry(.006,.006,.035,4); b.deleteAttribute('uv'); b.translate(Math.cos(a)*rr,-.025,Math.sin(a)*rr); bg.push(b.toNonIndexed()); }
      brush.add(new THREE.Mesh(mergeGeometries(bg), M(0xd9b23a,.7)));
      const led=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(.2,3,1) })); led.position.set(.1,.04,.09); head.add(led);
      const lbl=new THREE.Mesh(new THREE.PlaneGeometry(.12,.04), M(0xf2f2f2,.5)); lbl.position.set(0,-.01,.111); head.add(lbl);
      const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,.4,0),new THREE.Vector3(.05,.2,.08),new THREE.Vector3(.08,0,.12),new THREE.Vector3(.05,-.05,.08)]),20,.006,5), dark); head.add(cable);
    }
    g.position.set(.3,-.26,-.3); g.rotation.set(1.25,0,-.3); Object.assign(g.userData,{ stick, L:1.34, sY:-.66, hH:t===2?.2:t===1?.09:.24 });
  } else {
    const body=new THREE.Mesh(new THREE.BoxGeometry(.075,.1,.24), M(0xb8901a,.45,.1)); g.add(body);
    const top=new THREE.Mesh(new THREE.BoxGeometry(.06,.025,.22), dark); top.position.y=.06; g.add(top);
    const grip=new THREE.Mesh(new THREE.BoxGeometry(.045,.15,.055), dark); grip.position.set(0,-.1,.07); grip.rotation.x=.32; g.add(grip);
    const trig=new THREE.Mesh(new THREE.BoxGeometry(.012,.05,.02), M(0xc81f1f,.4)); trig.position.set(0,-.06,.02); trig.rotation.x=.3; g.add(trig); g.userData.trig=trig;
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(.042,.042,.15,18), new THREE.MeshBasicMaterial({ color:new THREE.Color(.1,.75,.35) })); tank.rotation.x=PI/2; tank.position.set(0,.1,.03); g.add(tank); g.userData.tank=tank;
    [-.06,.12].forEach(z=>{ const rg=new THREE.Mesh(new THREE.TorusGeometry(.043,.006,6,18), alu); rg.position.set(0,.1,z); g.add(rg); });
    const lance=new THREE.Mesh(new THREE.CylinderGeometry(.009,.011,.55,10), alu); lance.rotation.x=PI/2; lance.position.set(0,.01,-.39); g.add(lance);
    const noz=new THREE.Mesh(new THREE.CylinderGeometry(.016,.011,.05,10), dark); noz.rotation.x=PI/2; noz.position.set(0,.01,-.68); g.add(noz);
    const hose=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.16,.1),new THREE.Vector3(.02,-.28,.18),new THREE.Vector3(.08,-.4,.12),new THREE.Vector3(.12,-.6,.2)]),24,.011,6), dark); g.add(hose);
    const tip=new THREE.Object3D(); tip.position.set(0,.01,-.71); g.add(tip); g.userData.tip=tip;
    g.position.set(.25,-.27,-.52); g.scale.setScalar(.85);
  }
  if (t<3){ gloveOn(g,0,.02,0); } else gloveOn(g,0,-.1,.075,.3);
  g.traverse(o=>{ if (o.isMesh){ o.castShadow=false; o.receiveShadow=false; } });
  g.userData.base=[g.position.x,g.position.y,g.position.z]; g.userData.rot=[g.rotation.x,g.rotation.y,g.rotation.z];
  return g;
}
function tintToolDirt(){ if (!vmTool || !vmTool.userData.head) return; const d=S.dirt||0; if (vmTool.userData._d===d) return; vmTool.userData._d=d; vmTool.userData.head.traverse(o=>{ if (o.isMesh && o.material && o.material.color){ const m=o.material; if (!m.userData.base){ m.userData.base=m.color.clone(); } m.color.copy(m.userData.base).lerp(_c.setRGB(.32,.03,.02),d*.75); } }); }
function setTool(){ const k=curTool(), t=k==='mop'?toolTier():k; if (t===vmTier) return; vmTier=t; if (vmTool) VM.remove(vmTool); vmTool=typeof t==='string'?buildKit(t):buildTool(t); VM.add(vmTool); updToolBtn(); }
const PN=160, pPos=new Float32Array(PN*3), pCol=new Float32Array(PN*3), pVel=new Float32Array(PN*3), pLife=new Float32Array(PN);
const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos,3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol,3));
const pts=new THREE.Points(pGeo, new THREE.PointsMaterial({ size:.035, vertexColors:true, transparent:true, opacity:.85, depthWrite:false })); pts.frustumCulled=false; scene.add(pts);
for (let i=0;i<PN;i++) pPos[i*3+1]=-99;
let pIdx=0;
function emit(x,y,z,vx,vy,vz,life,r,g,b){ const i=pIdx; pIdx=(pIdx+1)%PN; pPos[i*3]=x; pPos[i*3+1]=y; pPos[i*3+2]=z; pVel[i*3]=vx; pVel[i*3+1]=vy; pVel[i*3+2]=vz; pLife[i]=life; pCol[i*3]=r; pCol[i*3+1]=g; pCol[i*3+2]=b; }
function updParticles(dt){ for (let i=0;i<PN;i++){ if (pLife[i]<=0) continue; pLife[i]-=dt; if (pLife[i]<=0){ pPos[i*3+1]=-99; continue; } pVel[i*3+1]-=4.5*dt; pPos[i*3]+=pVel[i*3]*dt; pPos[i*3+1]+=pVel[i*3+1]*dt; pPos[i*3+2]+=pVel[i*3+2]*dt; if (pPos[i*3+1]<.01){ pPos[i*3+1]=.01; pVel[i*3]*=.5; pVel[i*3+2]*=.5; pVel[i*3+1]=0; } } pGeo.attributes.position.needsUpdate=true; pGeo.attributes.color.needsUpdate=true; }
// pulviscolo
const DN=260, dPos=new Float32Array(DN*3); for (let i=0;i<DN;i++){ dPos[i*3]=rnd(-6,6); dPos[i*3+1]=rnd(0,3); dPos[i*3+2]=rnd(-6,6); }
const dGeo=new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos,3));
const dust=new THREE.Points(dGeo, new THREE.PointsMaterial({ size:.012, color:0x9a9080, transparent:true, opacity:.28, depthWrite:false, blending:THREE.AdditiveBlending })); dust.frustumCulled=false; scene.add(dust);
function updDust(dt){ for (let i=0;i<DN;i++){ let x=dPos[i*3]+Math.sin(G.t*.3+i)*.02*dt, y=dPos[i*3+1]+(Math.sin(G.t*.5+i*1.7)*.03-.01)*dt, z=dPos[i*3+2];
  if (x-P.x>6) x-=12; if (x-P.x<-6) x+=12; if (z-P.z>6) z-=12; if (z-P.z<-6) z+=12; if (y<0) y+=3; dPos[i*3]=x; dPos[i*3+1]=y; dPos[i*3+2]=z; } dGeo.attributes.position.needsUpdate=true; }

// ================= ANDROID / VIBRAZIONE =================
const BR = window.AndroidBridge;
function vib(a){ try { if (BR && BR.vibrate) BR.vibrate(JSON.stringify(a)); else if (navigator.vibrate) navigator.vibrate(a); } catch(e){} }
function inRun(v){ try { if (BR && BR.setInRun) BR.setInRun(!!v); } catch(e){} }

// ================= STATO =================
const P = { x:-.3, z:2.6, vx:0, vz:0, yaw:-PI/2, pitch:-.08 };
const G = { state:'boot', t:0, time:0, tmax:0, pend:0, cleaned:0, total:0, left:false, step:0, lastStep:0, moveAmt:0, shake:0, closeT:0, afterT:0, dieT:0, jumpT:0,
  target:null, cleaning:false, vmC:0, glimpse:0, glimpseCd:25, ambCd:8, beepSec:-1, heartCd:0, sirened:false, paid:false, bangs:[], blackout:false, doorLock:false,
  danger:0, flash:0, paused:false, crtT:0, fpsT:0, fpsN:0, lowered:0, foundItem:false, beast:false,
  lastYaw:-PI/2, roll:0, stam:3.5, running:false, sprinted:false, pantCd:0, bloody:0, black:0, evCd:20, phone:null, phoneDone:false, forcePhone:false, con:null, baseFov:64, cleanTimes:[] };
const unreadCount = () => S.msgs.filter(id=>!S.read.includes(id)).length;
const inRoom = () => P.z > .45;

// ================= INPUT =================
const IN = { mx:0, my:0, clean:false, keys:{}, joyId:null, lookId:null, cleanId:null, jx:0, jy:0, lx:0, ly:0, cx:0, cy:0, mclean:false };
const touchEl=$('#touch'), joyEl=$('#joy'), knob=$('#knob'), btnClean=$('#btnClean');
function look(dx,dy){ const s=.0042*S.set.sens; P.yaw-=dx*s; P.pitch=clamp(P.pitch-dy*s,-1.35,1.25); }
touchEl.addEventListener('pointerdown', e=>{
  if (e.pointerType==='mouse'){ if (canPlay() && !document.pointerLockElement){ try { touchEl.requestPointerLock(); } catch(_){} } return; }
  e.preventDefault(); const [x,y]=gp(e);
  if (x < gameW()*.42 && IN.joyId===null){ IN.joyId=e.pointerId; IN.jx=x; IN.jy=y; joyEl.style.left=x+'px'; joyEl.style.top=y+'px'; joyEl.classList.remove('hide'); knob.style.transform=''; }
  else if (IN.lookId===null){ IN.lookId=e.pointerId; IN.lx=x; IN.ly=y; }
});
touchEl.addEventListener('pointermove', e=>{
  const [x,y]=gp(e);
  if (e.pointerId===IN.joyId){ let dx=x-IN.jx, dy=y-IN.jy; const d=Math.hypot(dx,dy), Rr=55; if (d>Rr){ dx*=Rr/d; dy*=Rr/d; } IN.mx=dx/Rr; IN.my=-dy/Rr; knob.style.transform=`translate(${dx}px,${dy}px)`; }
  else if (e.pointerId===IN.lookId){ look(x-IN.lx, y-IN.ly); IN.lx=x; IN.ly=y; }
});
const endPtr = e => { if (e.pointerId===IN.joyId){ IN.joyId=null; IN.mx=IN.my=0; joyEl.classList.add('hide'); } if (e.pointerId===IN.lookId) IN.lookId=null; };
touchEl.addEventListener('pointerup', endPtr); touchEl.addEventListener('pointercancel', endPtr);
btnClean.addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); IN.clean=true; IN.cleanId=e.pointerId; [IN.cx,IN.cy]=gp(e); btnClean.classList.add('on'); try { btnClean.setPointerCapture(e.pointerId); } catch(_){} });
btnClean.addEventListener('pointermove', e=>{ if (e.pointerId===IN.cleanId){ const [x,y]=gp(e); look(x-IN.cx, y-IN.cy); IN.cx=x; IN.cy=y; } });
const endClean = e => { if (e.pointerId===IN.cleanId){ IN.clean=false; IN.cleanId=null; btnClean.classList.remove('on'); } };
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>btnClean.addEventListener(ev, endClean));
$('#btnTool').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); cycleTool(); });
$('#btnCam').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); placeCam(); });
$('#btnBait').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); throwBait(); });
addEventListener('keydown', e=>{ if (e.code==='KeyQ' && G.state==='shift') cycleTool(); if (e.code==='KeyB') throwBait(); });
document.addEventListener('mousemove', e=>{ if (document.pointerLockElement) look(e.movementX*.6, e.movementY*.6); });
document.addEventListener('mousedown', e=>{ if (document.pointerLockElement && e.button===0) IN.mclean=true; });
document.addEventListener('mouseup', ()=>{ IN.mclean=false; });
addEventListener('keydown', e=>{ IN.keys[e.code]=true;
  if (e.code==='Escape' && ['shift','dying'].includes(G.state)) setPause(true);
  if ((e.code==='KeyT'||e.code==='Enter') && G.state==='room' && nearDesk()) openTerm();
});
addEventListener('keyup', e=>{ IN.keys[e.code]=false; });
const canPlay = () => ['room','shift','closing','after','dying'].includes(G.state) && !G.paused && SEAT.k<.3 && !G.ract;
const nearDesk = () => Math.hypot(P.x-DESK_FRONT.x, P.z-DESK_FRONT.z) < 1.9;

// ================= COLLISIONI =================
function collideList(x,z,r,list){
  for (const b of list){
    if (x<b.x0-r||x>b.x1+r||z<b.z0-r||z>b.z1+r) continue;
    const cx=clamp(x,b.x0,b.x1), cz=clamp(z,b.z0,b.z1), dx=x-cx, dz=z-cz, d2=dx*dx+dz*dz;
    if (d2>=r*r) continue;
    if (d2>1e-8){ const d=Math.sqrt(d2), k=(r-d)/d; x+=dx*k; z+=dz*k; }
    else { const l=x-b.x0, rr=b.x1-x, t=z-b.z0, bt=b.z1-z, m=Math.min(l,rr,t,bt); if (m===l) x=b.x0-r; else if (m===rr) x=b.x1+r; else if (m===t) z=b.z0-r; else z=b.z1+r; }
  }
  return [x,z];
}
const doorClosed = () => R.doorOpen < .92 || G.doorLock;
function collide(x,z,r){
  for (let it=0;it<2;it++){
    if (L.group) [x,z]=collideList(x,z,r,L.col);
    [x,z]=collideList(x,z,r,R.col);
    if (doorClosed()) [x,z]=collideList(x,z,r,[DOORBOX]);
  }
  return [x,z];
}
function segHits(x0,z0,x1,z1,b){
  let t0=0, t1=1; const dx=x1-x0, dz=z1-z0;
  for (const [p,d,mn,mx] of [[x0,dx,b.x0,b.x1],[z0,dz,b.z0,b.z1]]){
    if (Math.abs(d)<1e-9){ if (p<mn||p>mx) return false; }
    else { let a=(mn-p)/d, c=(mx-p)/d; if (a>c){ const tt=a; a=c; c=tt; } t0=Math.max(t0,a); t1=Math.min(t1,c); if (t0>t1) return false; }
  }
  return true;
}
function los(x0,z0,x1,z1){ for (const b of L.walls) if (segHits(x0,z0,x1,z1,b)) return false; return true; }

// ================= HUD =================
const H = { mini:$('#mini'), stamW:$('#stamW'), stam:$('#stam'), cam:$('#cam'), camTxt:$('#camTxt'), con:$('#con'), cr:$('#cr'), pend:$('#pend'), cnt:$('#cnt'), timer:$('#timer'), sec:$('#secName'), comp:$('#compass'), exitD:$('#exitD'), ring:$('#ring'), ringP:$('#ringP'), prompt:$('#prompt'), use:$('#btnUse'), clean:btnClean, hint:$('#hint'), toasts:$('#toasts'), hud:$('#hud'), timerBox:$('#timerBox') };
const CM=[]; let exM=null;
function cmGet(i){ if (!CM[i]){ const d=document.createElement('div'); d.className='cm'; H.comp.appendChild(d); CM[i]=d; } return CM[i]; }
const setT = (el,t) => { if (el.textContent!==t) el.textContent=t; };
const show = (el,v) => el.classList.toggle('hide',!v);
function toast(html, cls='', dur=2800){
  const box=$('#osd'), txt=String(html).replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]+>/g,''), pre=cls==='red'?'⚠ ':cls==='grn'?'✓ ':cls==='item'?'◆ ':'› ', full=pre+txt;
  const d=document.createElement('div'); d.className='osdl '+cls; box.appendChild(d); let i=0;
  const iv=setInterval(()=>{ i+=2; d.textContent=full.slice(0,i)+(i<full.length?'█':''); if (i>=full.length) clearInterval(iv); },16);
  A.osdBeep(cls); setTimeout(()=>d.classList.add('out'),dur); setTimeout(()=>{ clearInterval(iv); d.remove(); },dur+700);
  while (box.children.length>4) box.firstChild.remove();
}
function popup(t){ const d=document.createElement('div'); d.className='osdpop'; d.textContent=t; d.style.left=(FOC.x||gameW()/2)+'px'; d.style.top=((FOC.y||gameH()*.45)-34)+'px'; H.hud.appendChild(d); setTimeout(()=>d.remove(),1200); }
function relAng(x,z){ let r=Math.atan2(-(x-P.x),-(z-P.z))-P.yaw; while (r>PI) r-=2*PI; while (r<-PI) r+=2*PI; return r; }
function updHUD(){
  const st=G.state, sh=st==='shift';
  setT(H.cr, '₡ '+fmt(S.cr));
  setT(H.pend, sh&&G.pend>0 ? `+₡${fmt(G.pend)} in sospeso` : '');
  setT(H.cnt, sh ? `Residui ${G.cleaned}/${G.total}` : st==='room' ? `Dipendente #${pad(S.emp)}` : '');
  show(H.timerBox, sh||st==='closing'||st==='after'||st==='dying');
  if (sh||st==='dying'){ const t=Math.max(0,Math.ceil(G.time)); setT(H.timer, `${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`); H.timer.classList.toggle('warn', G.time<=15); }
  else if (st==='closing'||st==='after'){ setT(H.timer,'CHIUSO'); H.timer.classList.remove('warn'); }
  setT(H.sec, sh ? SECT[S.sector].name : '');
  const nearPhone = sh && G.phone && Math.hypot(G.phone.x-P.x,G.phone.z-P.z)<1.8;
  const rt = st==='room' && !G.ract ? roomTarget() : null; G.roomT=rt;
  show(H.clean, sh); show(H.use, !!rt || nearPhone); setT(H.use, nearPhone?'RISPONDI':rt?rt.label:'');
  // corsa
  show(H.stamW, sh); if (sh){ const k=G.stam/stamMax(); H.stam.style.width=(k*100).toFixed(1)+'%'; H.stam.classList.toggle('low',k<.25); }
  // overlay bodycam
  const camOn = S.set.body && ['room','shift','closing','after','dying','cine','prep'].includes(st); show(H.cam,camOn);
  if (camOn){ const secs = sh||st==='dying' ? 22*3600+(G.tmax-G.time)*60 : st==='after'||st==='closing' ? 22*3600+(G.tmax-G.time)*60+G.afterT*60 : 21*3600+57*60+(G.t%180); const hh=Math.floor(secs/3600)%24, mm=Math.floor(secs/60)%60, ss=Math.floor(secs)%60;
    setT(H.camTxt, `CAM-${pad(S.emp)} · ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`); }
  // commesse
  let conTxt = (sh && (S.dirt||0)>.3 ? `<div style="color:${S.dirt>.7?'#ff7a5a':'#d8c08a'}">▣ Mocio sporco ${Math.round(S.dirt*100)}% · secchio all\'ingresso</div>` : '') + (sh && G.con ? G.con.map(c=>`<div class="${c.done?'ok':c.fail?'ko':''}">${c.done?'☑':c.fail?'✕':'☐'} ${c.txt}${c.n&&!c.done&&!c.fail&&['org','wall','fast'].includes(c.id)?` (${c.cnt}/${c.n})`:''}</div>`).join('') : '');
  const urgTxt = sh && G.urgent ? `<div style="color:#ffd76a">⚠ URGENTE ${Math.ceil(G.urgent.t)} s · paga ×3</div>` : sh && G.carry && G.carry.length ? `<div style="color:#9fd">▣ Sacchi in mano ${G.carry.length}/${carryMax()} · al tritarifiuti</div>` : '';
  conTxt += urgTxt;
  if (H.con._t!==conTxt){ H.con._t=conTxt; H.con.innerHTML=conTxt; }
  // bussola
  let k=0;
  if (sh){
    const rr=radarR();
    if (rr>0) for (const m of L.messes){ if (m.done) continue; const d=Math.hypot(m.x-P.x,m.z-P.z); if (d>rr) continue; const a=relAng(m.x,m.z); if (Math.abs(a)>PI/2) continue; const el=cmGet(k++); el.style.left=(50-a/(PI/2)*50)+'%'; el.style.opacity=clamp(1.2-d/rr,.3,1); el.style.display=''; }
    if (!exM){ exM=document.createElement('div'); exM.className='cm ex'; H.comp.appendChild(exM); }
    const mark=(x,z,col)=>{ const a=relAng(x,z); if (Math.abs(a)<PI/2){ const el=cmGet(k++); el.style.left=(50-a/(PI/2)*50)+'%'; el.style.opacity=1; el.style.display=''; el.style.background=col; el.style.boxShadow='0 0 8px '+col; el.dataset.sp=1; } };
    if (G.urgent) mark(G.urgent.m.x,G.urgent.m.z,'#ff5a3a'); for (const c of (G.cams||[])) if (c.alertT>0) mark(c.x,c.z,'#ff2a2a'); if (G.carry&&G.carry.length&&L.chute) mark(L.chute.x,L.chute.z,'#7fffd0');
    if (G.phone){ const pa=relAng(G.phone.x,G.phone.z); if (Math.abs(pa)<PI/2){ const el=cmGet(k++); el.style.left=(50-pa/(PI/2)*50)+'%'; el.style.opacity=1; el.style.display=''; el.style.background='#ffd76a'; el.style.boxShadow='0 0 8px #ffd76a'; } }
    for (let i=0;i<k;i++){ if (CM[i].dataset.sp){ delete CM[i].dataset.sp; continue; } if (G.phone && i===k-1 && Math.abs(relAng(G.phone.x,G.phone.z))<PI/2) continue; CM[i].style.background=''; CM[i].style.boxShadow=''; }
    const a=relAng(0,-.3), pct=clamp(50-a/(PI/2)*50,13,87); exM.style.left=pct+'%'; exM.textContent = Math.abs(a)>PI/2 ? (a>0?'◀ USCITA':'USCITA ▶') : '▼ USCITA'; exM.style.display='';
    setT(H.exitD, `${Math.round(Math.hypot(P.x,P.z+.3))} m all'uscita`);
  } else { if (exM) exM.style.display='none'; setT(H.exitD,''); }
  for (let i=k;i<CM.length;i++) CM[i].style.display='none';
  // bersaglio
  const tg=G.target;
  if (sh && tg){ show(H.ring,true); H.ringP.style.strokeDashoffset = (144.5*(tg.hp/tg.max)).toFixed(1); setT(H.prompt, (G.cleaning?'':(MESS_INFO[tg.type].verb||'PULISCI')+' · ')+MESS_INFO[tg.type].name); }
  else { show(H.ring,false); setT(H.prompt, st==='room'&&nearDesk()&&S.shifts===0&&!G.termSeen ? 'Usa il terminale' : ''); }
  { const cl=$('#cleanLbl'); if (cl) setT(cl, sh&&tg?(MESS_INFO[tg.type].verb||'PULISCI'):'PULISCI'); }
  updToolBtn(); updBaitBtn(); updCamBtn();
}

// ================= PORTA, LUCI =================
const _c = new THREE.Color();
function updFixtures(dt){
  if (!L.fim) return; let ch=false;
  for (let i=0;i<L.fx.length;i++){ const f=L.fx[i]; let c=f.st===0?0:1;
    if (f.st===2){ f.tm-=dt; if (f.tm<=0){ f.on=!f.on; f.tm=f.on?rnd(.05,2.4):rnd(.03,.25); } c=f.on?1:.04; }
    if (G.blackout) c=0;
    else if (f.offT!==undefined && (G.state==='dying'||G.state==='jump') && G.dieT>f.offT){ c=0; if (!f.offD){ f.offD=true; if (f.offS) A.breakerAt(f.x,f.z); } }
    if (c!==f.cur){
      if (f.st===2 && c>.5 && f.cur>=0 && f.cur<.5 && Math.random()<.14 && Math.abs(f.x-P.x)<14 && Math.abs(f.z-P.z)<14 && !G.blackout){
        for (let k=0;k<16;k++) emit(f.x+rnd(-.4,.4),WH-.06,f.z+rnd(-.2,.2),rnd(-1.4,1.4),rnd(-.6,.9),rnd(-1.4,1.4),rnd(.5,1.2),4,1.8,.5);
        A.zapAt(f.x,f.z);
      }
      f.cur=c; lmSet(i,c); L.fim.setColorAt(i, _c.copy(L.lc).multiplyScalar(c>.5?2.6:c*2+.02)); ch=true; } }
  if (ch) L.fim.instanceColor.needsUpdate=true;
  if (L.cim && L.coneIdx && L.cim.visible){ L.coneIdx.forEach((f,k)=>L.cim.setColorAt(k,_c.setScalar(f.cur>.5?1:Math.max(0,f.cur)*.4))); if (L.cim.instanceColor) L.cim.instanceColor.needsUpdate=true; }
}
let poolT=0, desired=[];
function updPool(dt){
  poolT-=dt;
  if (poolT<=0 && L.group){ poolT=.25;
    if (L.cim){ const cl=L.fx.filter(f=>f.st>0 && Math.abs(f.x-P.x)<16 && Math.abs(f.z-P.z)<16).sort((a,b)=>((a.x-P.x)**2+(a.z-P.z)**2)-((b.x-P.x)**2+(b.z-P.z)**2)).slice(0,12); const m4=new THREE.Matrix4(); cl.forEach((f,k)=>{ m4.makeTranslation(f.x,WH-.06,f.z); L.cim.setMatrixAt(k,m4); }); L.cim.count=cl.length; L.coneIdx=cl; L.cim.instanceMatrix.needsUpdate=true; }
    desired = L.fx.filter(f=>f.st>0 && Math.abs(f.x-P.x)<14 && Math.abs(f.z-P.z)<14 && los(P.x,P.z,f.x,f.z)).sort((a,b)=>((a.x-P.x)**2+(a.z-P.z)**2)-((b.x-P.x)**2+(b.z-P.z)**2)).slice(0,3); }
  const alarm = G.state==='shift' && G.time<12 ? .5+.5*Math.sin(G.t*8) : 0;
  for (const e of POOL){
    const want = e.fix && desired.includes(e.fix) && L.group && L.group.visible;
    e.fade = clamp(e.fade+(want?1:-1)*dt*3,0,1);
    if (e.fade<=0){ e.fix=null; const free=desired.find(f=>!POOL.some(o=>o.fix===f)); if (free && L.group && L.group.visible){ e.fix=free; e.l.position.set(free.x,WH-.35,free.z); } }
    e.l.intensity = e.fix ? e.fade*Math.max(0,e.fix.cur)*2.4 : 0;
    if (L.lc) e.l.color.copy(L.lc).lerp(_c.setRGB(1,.08,.05), alarm*.8);
  }
}

// ================= LUCI 2.0: lightmap dinamica con occlusione =================
// Ogni lampada a soffitto contribuisce a una mappa di luce 2D calcolata una volta per livello, con i muri che fanno ombra
// (raggio su griglia) e il rimbalzo diffuso dentro ogni stanza. A runtime la mappa si ricompone pesando ogni lampada per
// il suo stato (accesa, sfarfallio, guasta, blackout) e viene campionata nello shader da muri, pavimento, soffitto,
// arredi, residui e creatura. Niente luce che passa attraverso i muri, niente lampade che si accendono a scatti.
const LM = { s:.2, tex:null, data:null, acc:null, rb:null, room:null, fx:[], dirty:false, upT:0, uni:{ uLm:{value:null}, uLmR:{value:new THREE.Vector4(0,0,1,1)}, uLmC:{value:new THREE.Color(0,0,0)}, uLmOn:{value:0} } };
const LM_ENC=6;
function lmBake(rects){
  const s=LM.s, W=L.W*C, Hh=L.H*C, nx=Math.ceil(W/s), nz=Math.ceil(Hh/s), N=nx*nz, X0=L.X0, Z0=L.Z0;
  // muri su griglia
  const occ=new Uint8Array(N);
  for (const b of L.walls){ const i0=Math.max(0,Math.floor((b.x0-X0)/s)), i1=Math.min(nx-1,Math.floor((b.x1-X0)/s)), j0=Math.max(0,Math.floor((b.z0-Z0)/s)), j1=Math.min(nz-1,Math.floor((b.z1-Z0)/s)); for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++) occ[i*nz+j]=1; }
  // stanza di ogni texel
  const room=new Int16Array(N).fill(-1);
  rects.forEach((r,ri)=>{ const i0=Math.floor((r.i0*C)/s), i1=Math.ceil((r.i1*C)/s), j0=Math.floor((r.j0*C)/s), j1=Math.ceil((r.j1*C)/s); for (let i=Math.max(0,i0);i<Math.min(nx,i1);i++) for (let j=Math.max(0,j0);j<Math.min(nz,j1);j++) if (!occ[i*nz+j]) room[i*nz+j]=ri; });
  const nR=rects.length, Rl=10.5, rc=Math.ceil(Rl/s), dy0=WH-.08, dy1=WH-.08-1.4;
  const seeLight=(i,j,fi,fj)=>{ // DDA su griglia, esclusi gli estremi
    let x=i+.5, z=j+.5; const dx=fi+.5-x, dz=fj+.5-z, n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*1.5); if (n<2) return true;
    for (let k=1;k<n;k++){ const t=k/n, ci=Math.floor(x+dx*t), cj=Math.floor(z+dz*t); if (occ[ci*nz+cj]) return false; } return true; };
  LM.fx=L.fx.map(f=>{
    const fi=Math.floor((f.x-X0)/s), fj=Math.floor((f.z-Z0)/s), idx=[], val=[], rs=new Float32Array(nR), rn=new Float32Array(nR);
    for (let i=Math.max(0,fi-rc);i<=Math.min(nx-1,fi+rc);i++) for (let j=Math.max(0,fj-rc);j<=Math.min(nz-1,fj+rc);j++){
      const t=i*nz+j; if (occ[t]) continue; const px=X0+(i+.5)*s, pz=Z0+(j+.5)*s, d2=(px-f.x)**2+(pz-f.z)**2; if (d2>Rl*Rl) continue;
      if (!seeLight(i,j,fi,fj)) continue;
      const D0=d2+dy0*dy0, D1=d2+dy1*dy1, fall=Math.max(0,1-d2/(Rl*Rl));
      const r=dy0*dy0/(D0*D0)*fall, gch=(Math.sqrt(d2)*dy1/(D1*D1)*.75+dy1*dy1/(D1*D1)*.2)*fall*fall, b=Math.exp(-d2/2.2)*.35*fall;
      idx.push(t); val.push(r,gch,b); if (room[t]>=0){ rs[room[t]]+=r; rn[room[t]]++; } }
    for (let k=0;k<nR;k++) rs[k]=rn[k]?rs[k]/rn[k]*.22:0; // rimbalzo medio nella stanza
    return { idx:Int32Array.from(idx), val:Float32Array.from(val), rb:rs, cur:0 };
  });
  LM.nx=nx; LM.nz=nz; LM.room=room; LM.nR=nR; LM.acc=new Float32Array(N*3); LM.rb=new Float32Array(nR);
  LM.data=new Uint8Array(N*4);
  if (LM.tex) LM.tex.dispose();
  LM.tex=new THREE.DataTexture(LM.data, nz, nx, THREE.RGBAFormat); // u=z, v=x
  LM.tex.magFilter=THREE.LinearFilter; LM.tex.minFilter=THREE.LinearFilter; LM.tex.wrapS=LM.tex.wrapT=THREE.ClampToEdgeWrapping; LM.tex.generateMipmaps=false; LM.tex.needsUpdate=true;
  LM.uni.uLm.value=LM.tex; LM.uni.uLmR.value.set(X0,Z0,1/(nx*s),1/(nz*s)); LM.uni.uLmC.value.copy(L.lc); LM.uni.uLmOn.value=1;
  L.fx.forEach((f,k)=>lmSet(k, f.cur>0?f.cur:0)); lmEncode();
}
function lmSet(k,c){ const e=LM.fx[k]; if (!e) return; c=Math.max(0,c); const d=c-e.cur; if (Math.abs(d)<1e-4) return; e.cur=c;
  const a=LM.acc, v=e.val, ix=e.idx; for (let n=0;n<ix.length;n++){ const t=ix[n]*3; a[t]+=v[n*3]*d; a[t+1]+=v[n*3+1]*d; a[t+2]+=v[n*3+2]*d; }
  for (let r=0;r<LM.nR;r++) LM.rb[r]+=e.rb[r]*d; LM.dirty=true; }
function lmEncode(){
  const a=LM.acc, o=LM.data, rm=LM.room, rb=LM.rb, N=LM.nx*LM.nz, K=7.5/LM_ENC;
  for (let t=0;t<N;t++){ const b=rm[t]>=0?rb[rm[t]]:0, i=t*4;
    o[i]=Math.min(255,Math.sqrt(Math.max(0,(a[t*3]+b)*K))*255); o[i+1]=Math.min(255,Math.sqrt(Math.max(0,(a[t*3+1]+b*.9)*K))*255); o[i+2]=Math.min(255,Math.sqrt(Math.max(0,(a[t*3+2]+b*.7)*K))*255); o[i+3]=255; }
  LM.tex.needsUpdate=true; LM.dirty=false;
}
function lmUpd(dt){ LM.upT-=dt; if (LM.dirty && LM.upT<=0 && LM.tex){ LM.upT=.04; lmEncode(); }
  const want=(L.group&&L.group.visible&&!G.blackout)?1:0; LM.uni.uLmOn.value+=(want-LM.uni.uLmOn.value)*Math.min(1,dt*6);
  if (L.lc){ const al=G.state==='shift'&&G.time<12?.5+.5*Math.sin(G.t*8):0; LM.uni.uLmC.value.copy(L.lc).lerp(_c.setRGB(1,.08,.05),al*.8); } }
function lmMat(mat){
  if (!mat || mat.userData.lm || !(mat.isMeshStandardMaterial||mat.isMeshLambertMaterial||mat.isMeshPhongMaterial) || mat.userData.vmc) return; mat.userData.lm=true;
  const prev=mat.onBeforeCompile, pk=mat.customProgramCacheKey?mat.customProgramCacheKey.bind(mat):null;
  mat.onBeforeCompile=(sh,r)=>{ if (prev) prev.call(mat,sh,r); Object.assign(sh.uniforms, LM.uni);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLmW; varying vec3 vLmN;').replace('#include <project_vertex>',`#include <project_vertex>
  { vec4 lw=vec4(transformed,1.0); vec3 ln=objectNormal;
  #ifdef USE_INSTANCING
    lw=instanceMatrix*lw; ln=mat3(instanceMatrix)*ln;
  #endif
    lw=modelMatrix*lw; vLmW=lw.xyz; vLmN=normalize(mat3(modelMatrix)*ln); }`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vLmW; varying vec3 vLmN; uniform sampler2D uLm; uniform vec4 uLmR; uniform vec3 uLmC; uniform float uLmOn;').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  { vec3 nn=normalize(vLmN); vec2 wp=vLmW.xz+nn.xz*0.34; vec2 q=vec2((wp.y-uLmR.y)*uLmR.w,(wp.x-uLmR.x)*uLmR.z);
    if (uLmOn>0.001 && q.x>0.0 && q.y>0.0 && q.x<1.0 && q.y<1.0){ vec3 lt=texture2D(uLm,q).rgb; lt=lt*lt*${LM_ENC.toFixed(1)};
      float up=nn.y, hf=clamp(vLmW.y/3.0,0.0,1.0);
      float irr = up>0.55 ? mix(lt.r*1.9, lt.g*.8+lt.r*.3, clamp(vLmW.y/1.6,0.0,1.0)) : (up<-0.55 ? lt.b+lt.r*.18 : mix(lt.g*(0.7+0.65*hf), lt.r, max(up,0.0)));
      reflectedLight.indirectDiffuse += uLmC*irr*material.diffuseColor*uLmOn*0.3; } }`); };
  mat.customProgramCacheKey=()=>(pk?pk():'')+'|lm'; mat.needsUpdate=true;
}
function lmTree(root){ root.traverse(o=>{ if (o.isMesh && o.layers.mask===1 && !o.userData.noLM){ if (Array.isArray(o.material)) o.material.forEach(lmMat); else lmMat(o.material); } }); }

// ================= RESIDUI: BERSAGLIO E PULIZIA =================
function findTarget(){
  let best=null, bs=1e9; const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw), reach=2.1+toolTier()*.3;
  for (const m of L.messes){
    if (m.done) continue; if (m.type==='bucket' && (S.dirt||0)<.12) continue;
    const dx=m.x-P.x, dz=m.z-P.z, d=Math.hypot(dx,dz);
    if (d>reach+m.r*.7) continue;
    const cos=(dx*fx+dz*fz)/(d||1);
    if (d>.8 && cos<.5) continue;
    if (!los(P.x,P.z,m.x+(m.nx||0)*.2,m.z+(m.nz||0)*.2)) continue;
    const sc=d*(1.7-cos); if (sc<bs){ bs=sc; best=m; }
  }
  return best;
}
function cleanStep(m, pw, dt, main){
  if (m.custom){ taskStep(m,pw,dt,main); return; }
  m.hp-=pw*dt; const r=clamp(m.hp/m.max,0,1);
  m.meshes.forEach(x=>{ if (x.userData.chunks){ const s=.25+.75*Math.sqrt(r); x.scale.set(s,s,s); } else x.material.userData.dis.value=(1-r)*.95; });
  if (main && (m.type==='remains' ? Math.random()<dt*.25 : (vmTier>=2 && !m.wall && Math.random()<dt*.1))) lensBlood(1+Math.floor(Math.random()*3),false);
  if (main){ G.scrubSnd=(G.scrubSnd||0)-dt; if (G.scrubSnd<=0){ G.scrubSnd=.32+Math.random()*.2; if (!m.wall && Math.random()<.5) A.squish(); } }
  if (main && Math.random()<dt*40){
    const t=vmTool&&vmTool.userData.tip?vmTool.userData.tip.getWorldPosition(new THREE.Vector3()):null;
    const ty=m.wall?m.y:.05;
    if (t){ const dx=m.x-t.x, dy=ty-t.y, dz=m.z-t.z; emit(t.x,t.y,t.z,dx*3+rnd(-.3,.3),dy*3+rnd(0,.5),dz*3+rnd(-.3,.3),.5,.8,1,.9); }
    else { const foam=Math.random()<.55; emit(m.x+rnd(-.3,.3),ty+.05,m.z+rnd(-.3,.3),rnd(-.6,.6),rnd(.4,1.4),rnd(-.6,.6),.7, foam?.9:.32, foam?.9:.01, foam?.85:.01); }
  }
  if (m.hp<=0) completeMess(m);
}
function completeMess(m){
  m.done=true; m.dieT=.4; if (m.meshes.some(o=>o.userData&&o.userData.head)) egg('head');
  let v=Math.max(1,Math.round(m.base*SECT[S.sector].mult*payMult()));
  if (m.urgent && G.urgent && G.urgent.m===m){ v*=3; G.urgent=null; toast('<b>COMMESSA URGENTE COMPLETATA</b> · paga tripla','grn',2600); A.itemSting(); }
  G.pend+=v; if (!m.opt) G.cleaned++; S.stats.cleaned++;
  popup('+₡'+fmt(v)); A.ding(); vib([14]);
  if (!m.wall && !m.dry) wetAt(m.x,m.z,(m.r||.8)*2.2);
  if (m.key){ G.key=true; A.play('handle',{vol:.6,rate:1.8}); toast('<b>CHIAVE TROVATA</b><br>Apre un armadietto del personale in questo piano.','item',3600); }
  if (m.type==='lamp' && m.fx){ m.fx.st=1; m.fx.cur=-1; A.play('flicker',{vol:.5}); m.tube.visible=false; }
  if (m.type==='locker') lockerReward(m);
  if (m.type==='mate') mateDone(m);
  if (m.type==='chair') A.play('handle',{vol:.4,rate:.7});
  S.stats.tasks=(S.stats.tasks||0)+(m.custom?1:0);
  if (!m.custom || !isHand(m)){ const d0=S.dirt||0; S.dirt=Math.min(1,d0+(m.type==='remains'?.075:.04)); if (d0<.5&&S.dirt>=.5) setTimeout(()=>toast('Il mocio è sporco: pulisce peggio. Sciacqualo nel secchio vicino all\'ingresso.','red',3400),800); if (d0<.85&&S.dirt>=.85) setTimeout(()=>toast('Il mocio è inzuppato di sangue. Spande più di quanto raccoglie.','red',3400),800); }
  conTrack('clean', m);
  if (m.type==='remains' && !S.firstRemains){ S.firstRemains=true; }
  if (m.item!==undefined){ foundItem(m.item); if (m.glint){ m.glint.visible=false; } }
  if (G.cleaned===G.total) toast('Settore pulito. Rientra per il bonus.','grn');
}
function updMesses(dt){
  for (const m of L.messes){
    if (m.custom){ if (m.done && m.dieT>0){ m.dieT-=dt; const k=Math.max(0,m.dieT/.4); if (!m.keep && !m.hatched && !m.carried){ m.g.scale.setScalar(Math.max(.001,k)); if (m.dieT<=0) m.g.visible=false; } } if (m.hl && !m.done && m.hl.material.emissive){ const on=m===G.target; m.hl.material.emissive.setRGB(on?.05+.04*Math.sin(G.t*8):0,on?.03:0,0); } continue; }
    if (m.done && m.dieT>0){ m.dieT-=dt; const k=Math.max(0,m.dieT/.4); m.meshes.forEach(x=>{ if (x.userData.chunks) x.scale.setScalar(.25*k+.001); else x.material.userData.dis.value=1.12-.17*k; }); if (m.dieT<=0) m.meshes.forEach(x=>x.visible=false); }
    if (m.hl && !m.done){ const on = m===G.target; m.hl.material.emissive.setRGB(on?.025+.02*Math.sin(G.t*8):0,0,0); }
    if (m.glint && m.glint.visible){ m.glint.rotation.y+=dt*3; m.glint.scale.setScalar(.6+.5*Math.abs(Math.sin(G.t*3))); }
  }
}
function pickItem(si){
  const got=S.items, all=ITEMS.map((_,i)=>i).filter(i=>ITEMS[i].s<=si && !got.includes(i));
  const ok=all.filter(i=>{ const it=ITEMS[i]; if (it.r==='story') return ITEMS.every((x,j)=>x.r!=='story'||x.part>=it.part||got.includes(j)); if (it.r==='rare') return Math.random()<.22; return true; });
  if (!ok.length) return -1; const w=ok.map(i=>ITEMS[i].s===si?3:1), tot=w.reduce((a,b)=>a+b,0); let r=Math.random()*tot; for (let k=0;k<ok.length;k++){ r-=w[k]; if (r<=0) return ok[k]; } return ok[0];
}
function glintCursed(){ return glintCursed.m||(glintCursed.m=new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.15,.1) })); }
function foundItem(i){
  if (S.items.includes(i)) return;
  S.items.push(i); S.noItem=0; G.foundItem=true; G.grabT=2.6; A.itemSting(); vib([30,60,30]); showPickup(i);
  const it=ITEMS[i], tag=it.r==='rare'?'<b style="color:#ffd76a">OGGETTO RARO</b>':it.r==='cursed'?'<b style="color:#ff5a3a">OGGETTO MALEDETTO</b>':it.r==='story'?'<b style="color:#9fd">FRAMMENTO</b>':'<b>OGGETTO RINVENUTO</b>';
  toast(`${tag}<br>${it.name}<br><span style="font-size:12px;color:#aaa">Archiviato sul terminale · collezione ${SECT[it.s].name.split(' —')[0]} ${S.items.filter(j=>ITEMS[j].s===it.s).length}/${ITEMS.filter(x=>x.s===it.s).length}</span>`,'item',4600);
  if (G.state==='shift'){
    if (it.r==='rare'){ const v=Math.round(120*SECT[S.sector].mult*payMult()); G.pend+=v; popup('+₡'+fmt(v)); }
    if (it.r==='cursed'){ const v=Math.round(200*SECT[S.sector].mult*payMult()); G.pend+=v; popup('+₡'+fmt(v)); DIR.ten=1; G.cursed=true; A.play('whisper1',{vol:.8}); setTimeout(()=>{ if (G.state!=='shift') return; scare(.8,'ghost'); if (night()>=2 && !DIR.patrol && G.time>20) startPatrol(); },6000); }
  }
  checkAch();
}

// ================= COMMESSE, VALUTAZIONI, EVENTI =================
function genContracts(){
  const pool=CONTRACTS.slice(), out=[];
  while (out.length<3 && pool.length){ const tot=pool.reduce((a,c)=>a+c.w,0); let r=Math.random()*tot, i=0; for (;i<pool.length;i++){ r-=pool[i].w; if (r<=0) break; } const c=pool.splice(Math.min(i,pool.length-1),1)[0];
    const n=c.n?Math.floor(rnd(c.n[0],c.n[1]+1)):0; out.push({ id:c.id, n, txt:c.t(n), done:false, fail:false, cnt:0 }); }
  return out;
}
function conDone(c){ if (c.done||c.fail) return; c.done=true; A.itemSting(); vib([20,40,20]); toast(`<b>COMMESSA COMPLETATA</b><br>${c.txt}`,'grn',2800); }
function conTrack(ev, m){
  if (!G.con) return;
  const el=G.tmax-G.time;
  if (ev==='clean'){ G.cleanTimes=(G.cleanTimes||[]).filter(t=>G.t-t<12); G.cleanTimes.push(G.t); }
  for (const c of G.con){ if (c.done||c.fail) continue;
    if (ev==='clean'){
      if (c.id==='org' && m.type==='remains' && ++c.cnt>=c.n) conDone(c);
      if (c.id==='wall' && m.type==='splat' && ++c.cnt>=c.n) conDone(c);
      if (c.id==='fast' && el<=30 && ++c.cnt>=c.n) conDone(c);
      if (c.id==='streak' && G.cleanTimes.length>=3) conDone(c);
      if (c.id==='all' && G.cleaned>=G.total) conDone(c);
    }
    if (ev==='phone' && c.id==='phone') conDone(c);
    if (ev==='sprint' && c.id==='walk'){ c.fail=true; }
    if (ev==='exit' && c.id==='margin' && G.time>=c.n && G.cleaned>0) conDone(c);
    if (ev==='exit' && c.id==='walk' && G.cleaned>0) conDone(c);
  }
}
function checkAch(silent){
  for (const a of ACH){ if (!S.ach.includes(a.id) && a.c(S)){ S.ach.push(a.id); if (!silent){ toast(`<b>VALUTAZIONE OTTENUTA</b><br>${a.n} · +3% compenso`,'item',3600); A.itemSting(); } } }
}
// eventi durante il turno
function hsub(html, d=4){ const e=$('#hsub'); e.innerHTML=html; e.classList.add('on'); clearTimeout(hsub.h); hsub.h=setTimeout(()=>e.classList.remove('on'), d*1000); }
let phoneLed=null;
function startPhone(){
  if (!L.desks || !L.desks.length) return false;
  const cand=L.desks.filter(d=>{ const dd=Math.hypot(d.x-P.x,d.z-P.z); return dd>6 && dd<28; });
  if (!cand.length) return false;
  const d=pick(cand);
  if (!phoneLed){ phoneLed=new THREE.Mesh(new THREE.SphereGeometry(.022,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(5,.3,.2) })); scene.add(phoneLed); }
  phoneLed.position.set(d.x,.8,d.z); phoneLed.visible=true;
  G.phone={ x:d.x, z:d.z, t:30, stop:A.ringAt(d.x,d.z) };
  return true;
}
function endPhone(){ if (!G.phone) return; G.phone.stop(); G.phone=null; G.phoneDone=true; if (phoneLed) phoneLed.visible=false; }
function answerPhone(){
  if (!G.phone) return;
  if (S.stats.phone===6){ endPhone(); G.phoneT=7; A.phoneVoice(4.2); hsub(`<b>TELEFONO:</b> Sono io. Sono il Dipendente #${pad(S.emp)}. Ti sto chiamando da domani. Non venire.`,7); S.stats.phone++; egg('self'); return; }
  const seen=S.phoneSeen||(S.phoneSeen=[]); let idx=PHONE.findIndex((_,i)=>!seen.includes(i)); if (idx<0) idx=Math.floor(Math.random()*PHONE.length); else seen.push(idx);
  endPhone(); A.phoneVoice(4.2); vib([25]); G.phoneT=6.5; A.play('handle',{vol:.4,rate:1.6});
  const bonus=Math.max(1,Math.round(30*SECT[S.sector].mult*payMult())); G.pend+=bonus;
  hsub(`<b>TELEFONO:</b> ${PHONE[idx]}`, 6.5); setTimeout(()=>popup('+₡'+fmt(bonus)+' reperibilità'),900);
  S.stats.phone++; conTrack('phone'); checkAch();
}
function runEvent(e){
  const ex=SECT[S.sector].exp;
  if (e==='black' && !G.blackout && !G.pres){ G.black=rnd(6,10); G.blackout=true; A.powerDown(); vib([60]); }
  else if (e==='phone') startPhone();
  else if (e==='steps'){ const a=Math.random()*PI*2, d=rnd(6,10), cx=P.x+Math.cos(a)*d, cz=P.z+Math.sin(a)*d; A.stepsAt([[cx,cz],[cx+Math.cos(a+1.6)*5,cz+Math.sin(a+1.6)*5],[cx+Math.cos(a+3)*3,cz+Math.sin(a+3)*3]], rnd(3,5)); }
  else if (e==='slam'){ const gs=L.gaps.filter(g=>g.r<2 && Math.hypot(g.x-P.x,g.z-P.z)>5); if (gs.length){ const g=pick(gs); A.slamAt(g.x,g.z); G.shake=Math.max(G.shake,.04); } }
  else if (e==='vent') A.ventAt(P.x+rnd(-2,2), P.z+rnd(-2,2));
  else if (e==='knock'){ const w=wallSpot(Math.random,1); if (w) A.knockAt(w.x,w.z,3+Math.floor(Math.random()*3)); }
  else if (e==='breath' && ex>=3){ const a=P.yaw+PI+rnd(-.6,.6); A.breathAt(P.x-Math.sin(a)*4, P.z-Math.cos(a)*4, 3.5); }
}
function updEvents(dt){
  if (G.presEnd) return;
  const ex=SECT[S.sector].exp;
  if (G.black>0){ G.black-=dt; if (G.black<=0){ G.blackout=false; A.powerUp(); L.fx.forEach(f=>{ if (f.st===1){ f.st=2; f.tm=rnd(.1,1.2); f.restore=true; } }); setTimeout(()=>{ if (L.fx) L.fx.forEach(f=>{ if (f.restore){ f.st=1; f.restore=false; } }); },2600); } }
  if (G.phone){ G.phone.t-=dt; if (G.phone.t<=0) endPhone(); }
  G.evCd-=dt; if (G.evCd>0 || G.time<14) return;
  G.evCd=rnd(16,30)/(1+ex*.12);
  if (G.forcePhone && !G.phone && !G.phoneDone){ G.forcePhone=false; if (startPhone()) return; }
  if (!G.phone && !G.phoneDone && Math.random()<.5) runEvent('phone'); else if (Math.random()<.3 && ex>=1 && !DIR.patrol) runEvent('black');
}
// minimappa
let miniBase=null, miniT=0;
function buildMini(){
  const s=4, c=document.createElement('canvas'); c.width=L.W*C*s; c.height=L.H*C*s; const g=c.getContext('2d');
  g.fillStyle='rgba(30,34,32,.85)'; g.fillRect(0,0,c.width,c.height);
  g.fillStyle='rgba(80,86,84,.9)'; for (const f of (L.fb||[])){ const b=f.box; g.fillRect((b.x0-L.X0)*s,(b.z0-L.Z0)*s,(b.x1-b.x0)*s,(b.z1-b.z0)*s); }
  g.fillStyle='#d9dcd6'; for (const b of L.walls) g.fillRect((b.x0-L.X0)*s,(b.z0-L.Z0)*s,Math.max(1.5,(b.x1-b.x0)*s),Math.max(1.5,(b.z1-b.z0)*s));
  miniBase={ c, s };
}
function updMini(dt){
  const el=H.mini, on=G.state==='shift' && lv('map')>0 && miniBase; show(el,on); if (!on) return;
  miniT-=dt; if (miniT>0) return; miniT=.1;
  const g=el.getContext('2d'), W=el.width, s=miniBase.s*1.1;
  g.clearRect(0,0,W,W); g.save(); g.beginPath(); g.arc(W/2,W/2,W/2-1,0,7); g.clip(); g.translate(W/2,W/2); g.rotate(P.yaw);
  g.drawImage(miniBase.c,(L.X0-P.x)*s,(L.Z0-P.z)*s,miniBase.c.width*1.1,miniBase.c.height*1.1);
  if (lv('map')>=2){ g.fillStyle='#ff3b2a'; for (const m of L.messes) if (!m.done){ g.beginPath(); g.arc((m.x-P.x)*s,(m.z-P.z)*s,2.4,0,7); g.fill(); } }
  if (G.phone){ g.fillStyle='#ffd76a'; g.beginPath(); g.arc((G.phone.x-P.x)*s,(G.phone.z-P.z)*s,3,0,7); g.fill(); }
  g.fillStyle='#46ff8c'; g.fillRect((0-P.x)*s-5,(-.2-P.z)*s-3,10,6);
  g.restore(); g.fillStyle='#fff'; g.beginPath(); g.moveTo(W/2,W/2-7); g.lineTo(W/2-5,W/2+5); g.lineTo(W/2+5,W/2+5); g.closePath(); g.fill();
}

// ================= FLUSSO DI GIOCO =================
const fadeEl=$('#fade');
const fade = on => fadeEl.classList.toggle('on', on);
function goFS(){
  const el=document.documentElement, rq=el.requestFullscreen||el.webkitRequestFullscreen;
  const lock=()=>{ try { const p=screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape'); if (p&&p.catch) p.catch(()=>{}); } catch(e){} };
  if (document.fullscreenElement||document.webkitFullscreenElement){ lock(); return; }
  if (rq){ try { const p=rq.call(el,{navigationUI:'hide'}); if (p&&p.then) p.then(lock).catch(()=>{}); else lock(); } catch(e){} }
}
function levelSeed(){ return (S.shifts*7919 + S.deaths*104729 + S.sector*31 + 17)>>>0; }
function startShift(){
  goFS(); A.uiClick(); closeTerm(true); fade(true); G.state='prep';
  setTimeout(()=>{
    buildLevel(S.sector, levelSeed()); setTool(); if (baitMesh) baitMesh.visible=false; G.pres=false; G.presEnd=false; if (S.presRun) presStart();
    G.coffee=!!(S.buff&&S.buff.coffee); G.restBuff=!!(S.buff&&S.buff.rest); S.buff={}; if (RL.coffeeCup) RL.coffeeCup.visible=false; save();
    if (G.coffee||G.restBuff) setTimeout(()=>toast(`${G.coffee?'☕ Caffè: fiato e passo più svelti. ':''}${G.restBuff?'Riposato: pulisci più in fretta.':''}`,'grn',3200),2500);
    if ((S.dirt||0)>.5) setTimeout(()=>toast('Il mocio è ancora sporco dal turno scorso. Sciacqualo nel secchio all\'ingresso o al lavandino.','red',3600),4200);
    Object.assign(G, { time:shiftTime(), pend:0, cleaned:0, total:L.messes.filter(m=>!m.opt).length, left:false, carry:[], cams:[], cursed:false, key:false, urgent:null, urgDone:false, bait:null, lockMsg:false, acidMsg:false, fullMsg:false, inFlood:false, sirened:false, beepSec:-1, doorLock:false, blackout:false, foundItem:false, paid:false, glimpseCd:rnd(16,30), ambCd:rnd(4,9), danger:0 });
    G.tmax=G.time; BEAST.g.visible=false; G.glimpse=0;
    clearPools(); endPhone();
    Object.assign(G, { stam:stamMax(), running:false, sprinted:false, bloody:0, black:0, evCd:rnd(12,20), phoneDone:false, cleanTimes:[] }); G.tmax=G.time; dirReset(); placeWritings(); if (S.oraMorta){ DIR.ten=.6; }
    G.con = S.nextC || genContracts(); S.nextC = null; G.forcePhone = G.con.some(c=>c.id==='phone');
    L.group.visible=true; try { renderer.compile(scene,camera); } catch(e){}
    fade(false); G.state='shift'; inRun(true); R.doorTarget=1; A.doorMotor(false); setRoomLamp(true);
    if (S.tut<1 && !TUT.on){ S.tut=1; setTimeout(()=>toast('Avvicinati ai residui e tieni premuto PULISCI'),1200); setTimeout(()=>toast('Torna qui e chiudi la porta prima dello zero','red',3500),4500); }
    H.hint.textContent = IS_TOUCH && S.shifts<2 ? 'Sinistra: muoviti · Destra: guarda' : '';
  }, 700);
}
function setRoomLamp(green){ R.lampMat.color.setRGB(green?.2:3.2, green?3:.1, green?.6:.05); }
function beginClosing(){
  if (DIR.patrol){ DIR.patrol=null; BEAST.g.visible=false; } DIR.behind=null; G.phantom=0;
  closeKeypad(); G.state='closing'; inRun(false); setTimeout(()=>vib([45]),950); G.closeT=0; G.doorLock=true; R.doorTarget=0; A.doorMotor(true); IN.clean=false; G.target=null; G.cleaning=false; A.setScrub(0,0);
  endPhone(); G.black=0; G.blackout=false; G.running=false; if (G.left) conTrack('exit');
  BEAST.g.visible=false; G.glimpse=0;
}
function pay(){
  G.paid=true; setRoomLamp(false);
  const full=G.total>0 && G.cleaned>=G.total, bonus=full?Math.round(G.pend*prodB()):0;
  const cdone=(G.con||[]).filter(c=>c.done).length, cbonus=cdone? Math.round(cdone*(G.pend*.18+8*SECT[S.sector].mult*achMult())) : 0;
  const tot=G.pend+bonus+cbonus;
  S.cr+=tot; S.stats.earned+=tot; S.stats.best=Math.max(S.stats.best,tot); S.shifts++; S.sen++;
  if (full) S.stats.full++; if (G.left && G.time<3) S.stats.close++; S.stats.contracts+=cdone;
  if (!G.foundItem) S.noItem++;
  S.report={ dead:false, n:S.shifts, si:S.sector, cleaned:G.cleaned, total:G.total, pend:G.pend, bonus, full, cdone, cbonus, sen:S.sen, left:Math.max(0,Math.ceil(G.time)), noise:pick(S.sector>=3?NOISES_LATE:NOISES) };
  checkAch(); save();
  if (tot>0) toast(`Uscita registrata · +₡${fmt(tot)}`+(bonus?` (bonus ₡${fmt(bonus)})`:'')+(cbonus?` (commesse ₡${fmt(cbonus)})`:''),'grn',3800); else toast('Uscita registrata');
  // suoni dietro la porta
  const mf=A.AU.muf;
  A.feet(1.0,3.2); A.murmur(1.2,2.8,3);
  if (A.hasBank()){
    G.afterDur=afterScene();
  } else {
    A.roar(mf,4.0,2.2,.9);
    A.scream(mf,4.3,420,1.8,.6); A.scream(mf,4.9,330,2.2,.55); A.scream(mf,5.6,510,1.5,.5); A.scream(mf,6.7,380,2.4,.45);
    A.crunch(mf,7.3,9); A.roar(mf,8.3,1.6,.6); A.crunch(mf,8.9,6);
    G.bangs=[5.1,5.4,6.1,6.35,7.0,7.8,8.5,10.4].map(t=>({ t, p:t>10?1.4:.75+Math.random()*.4, done:false }));
  }
  G.afterT=0; G.state='after';
}
function endAfter(){
  presCleanup(); G.state='room'; checkMsgs(true);
  if (!S.mopTip){ S.mopTip=true; setTimeout(()=>sup('Turno chiuso. Regola numero uno: a fine turno lavi SEMPRE il mocio al lavandino. Sporco pulisce la metà e spalma i residui.',8000),900); }
  else if ((S.dirt||0)>.2) setTimeout(()=>toast(`Mocio sporco ${Math.round(S.dirt*100)}% · lavalo al lavandino prima del prossimo turno.`,'red',4200),900);
  save(); openTerm('turno');
}
function spawnBeastFront(dist){
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw);
  BEAST.g.position.set(P.x+fx*dist,0,P.z+fz*dist); BEAST.g.visible=true; G.beast=true;
}
function faceBeast(){ BEAST.g.rotation.y=Math.atan2(P.x-BEAST.g.position.x, P.z-BEAST.g.position.z); }
function respawn(){
  presCleanup();
  P.x=-.3; P.z=2.6; P.yaw=-PI/2; P.pitch=-.08; P.vx=P.vz=0;
  R.doorOpen=0; R.doorTarget=0; G.doorLock=false; G.blackout=false; setRoomLamp(true);
  BEAST.g.visible=false; setGhost(false); G.cutBlack=false; DIR.patrol=null; HUNT.st='off'; HUNT.rel=-1; HUNT.dist=99; G.danger=0; G.flash=0; G.shake=0; FXU.uFlash.value=0; faceLight.intensity=0;
  G.state='room'; show(H.hud,true);
}
function setPause(on){ if (on && !['shift','dying'].includes(G.state)) return; G.paused=on; show($('#pause'),on); if (on){ try { document.exitPointerLock(); } catch(_){} } }
$('#btnResume').onclick=()=>{ A.uiClick(); setPause(false); goFS(); };
$('#btnPause').onclick=()=>setPause(true);
$('#btnFs').onclick=()=>goFS();
H.use.onclick=()=>{ A.uiClick(); if (G.state==='shift' && G.phone && Math.hypot(G.phone.x-P.x,G.phone.z-P.z)<1.8) answerPhone(); else if (G.state==='room') roomUse(G.roomT||roomTarget()); };
document.addEventListener('visibilitychange', ()=>{ if (document.hidden){ save(); if (['shift','dying'].includes(G.state)) setPause(true); A.auSuspend(true); } else A.auSuspend(false); });

window.__back = () => {
  if (G.state==='cine'){ if (CINE.skip) CINE.skip(); return true; }
  if (G.state==='terminal'){ if (INS.g){ closeInspect(); return true; } closeTerm(); return true; }
  if (G.paused){ setPause(false); return true; }
  if (['shift','dying'].includes(G.state)){ setPause(true); return true; }
  return false;
};
window.__pause = () => { save(); if (['shift','dying'].includes(G.state)) setPause(true); A.auSuspend(true); };
window.__resume = () => { A.auSuspend(false); };
function checkMsgs(silent){
  let n=0; for (const m of MSG){ if (!S.msgs.includes(m.id) && m.when(S)){ S.msgs.push(m.id); n++; } }
  if (n && !silent) toast(n>1?`${n} nuovi messaggi sul terminale`:'Nuovo messaggio sul terminale');
  return n;
}

// ================= TERMINALE =================
const TT = { tab:'turno', open:null, resetArm:false };
const termEl=$('#term'), tC=$('#tC'), tTabs=$('#tTabs');
const TABS=[['turno','TURNO'],['posta','POSTA'],['forn','FORNITURE'],['sett','PIANI'],['arch','ARCHIVIO'],['val','VALUTAZIONI'],['sys','SISTEMA']];
function openTerm(tab){
  checkMsgs(true);
  G.state='terminal'; G.termSeen=true; IN.clean=false; IN.mx=IN.my=0; IN.joyId=IN.lookId=null; show(joyEl,false);
  try { document.exitPointerLock(); } catch(_){}
  if (tab) TT.tab=tab; else if (unreadCount()) TT.tab='posta';
  show(termEl,true); termEl.classList.remove('on'); show(H.hud,false); renderTerm(); A.crtOn(); SEAT.target=1;
}
function closeTerm(silent){ closeInspect(true); termEl.classList.remove('on'); show(termEl,false); show(H.hud,true); SEAT.target=0; if (!silent) G.state='room'; }
$('#tClose').onclick=()=>{ A.uiClick(); closeTerm(); };
function renderTerm(){
  $('#tEmp').textContent=`· DIP. #${pad(S.emp)}`;
  $('#tBal').textContent='₡ '+fmt(S.cr);
  $('#tIdle').textContent=lv('crew')?`+${fmt(idleRate())} ₡/min`:'';
  const un=unreadCount();
  tTabs.innerHTML=TABS.map(([id,n])=>`<button data-tab="${id}" class="${TT.tab===id?'on':''}">${n}${id==='posta'&&un?`<span class="bd">${un}</span>`:''}</button>`).join('');
  tC.innerHTML=({ turno:tabTurno, posta:tabPosta, forn:tabForn, sett:tabSett, arch:tabArch, val:tabVal, sys:tabSys })[TT.tab]();
}
function tabVal(){
  const rows=[['Nastri',(S.tapes||[]).length,TAPES.length],['Fascicoli',S.files.length,FILES.length],['Oggetti',S.items.length,ITEMS.length],['Scritte sui muri',(S.writs||[]).length,WRITS.length],['Scoperte nascoste',(S.eggs||[]).length,Object.keys(EGGS).length],['Finali',(S.endings||[]).length,Object.keys(ENDINGS).length]];
  const tot=rows.reduce((a,r)=>a+r[1],0), max=rows.reduce((a,r)=>a+r[2],0);
  const sc=`<h2>SCOPERTE · ${Math.round(tot/max*100)}%</h2>`+rows.map(([n,a,b])=>`<div class="row"><div class="rn">${n}<small>${'█'.repeat(Math.round(a/b*20))}${'░'.repeat(20-Math.round(a/b*20))}</small></div><span class="${a>=b?'':'dim'}">${a}/${b}</span></div>`).join('')+`<p class="dim">Finali ottenuti: ${(S.endings||[]).map(e=>ENDINGS[e]).join(', ')||'nessuno'}</p>`;
  return sc+`<h2 style="margin-top:18px">VALUTAZIONI DEL PERSONALE</h2><p class="dim">${S.ach.length}/${ACH.length} ottenute · bonus permanente sul compenso: +${Math.round((achMult()-1)*100)}%</p>`+
    ACH.map(a=>{ const ok=S.ach.includes(a.id); return `<div class="row"><div class="rn">${ok?'☑':'☐'} ${a.n}<small>${a.d}</small></div><span class="${ok?'':'dim'}">${ok?'+3%':'—'}</span></div>`; }).join('');
}
function tabTurno(){
  const r=S.report, sec=SECT[S.sector];
  let rep='';
  if (r && r.dead) rep=`<div class="rep dead">RAPPORTO — DIPENDENTE #${pad(r.old)}<br>Uscita non registrata.<br>Compenso del turno: annullato (₡${fmt(r.lost)}).<br>Postazione riassegnata al Dipendente #${pad(r.emp)}.<br>Anzianità azzerata.</div>`;
  else if (r) rep=`<div class="rep">RAPPORTO TURNO #${r.n} — ${SECT[r.si].name}<br>Residui rimossi: ${r.cleaned}/${r.total}<br>Compenso: ₡${fmt(r.pend)}<br>Bonus completezza: ${r.full?'₡'+fmt(r.bonus):'non riconosciuto'}<br>Commesse completate: ${r.cdone||0}/3${r.cbonus?' · ₡'+fmt(r.cbonus):''}<br>Tempo residuo all'uscita: ${r.left} s<br>Rumori registrati dopo la chiusura: classificati come "${r.noise}".</div>`;
  if (!S.nextC) S.nextC=genContracts();
  const con=`<div class="rep" style="border-style:dashed">COMMESSE DEL PROSSIMO TURNO <span class="dim">(bonus per ciascuna)</span><br>${S.nextC.map(c=>'☐ '+c.txt).join('<br>')}</div>`;
  return `<h2>TURNO</h2>${rep}${con}
  <div class="stat"><div>Settore: ${sec.name}</div><div>Durata turno: ${shiftTime()} s</div><div>Residui stimati: ${sec.messes+Math.min(6,Math.floor(S.shifts*.1))}</div><div>Compenso base: ×${sec.mult}</div>
  <div>Turni completati: ${S.shifts}</div><div>Anzianità: ${S.sen} turni (+${Math.round((senMult()-1)*100)}%)</div><div>Attrezzo: ${TOOLS[toolTier()]}</div><div>Avvicendamenti: ${S.deaths}</div></div>
  <button class="tbtn big" data-a="start">▶ INIZIA TURNO</button>
  <p class="dim">La porta di sicurezza si aprirà. Rientri prima dello scadere del tempo.<br>L'anzianità si azzera se l'uscita non viene registrata.</p>`;
}
function tabPosta(){
  const list=[...S.msgs].reverse().map(id=>MSG.find(m=>m.id===id)).filter(Boolean);
  if (!list.length) return '<h2>POSTA</h2><p class="dim">Nessun messaggio.</p>';
  return '<h2>POSTA</h2>'+list.map(m=>{ const isNew=!S.read.includes(m.id), op=TT.open===m.id;
    return `<div class="msg ${isNew?'new':''} ${m.gl?'gl':''}" data-a="msg" data-id="${m.id}"><div class="mh"><span>${m.subj}</span><span class="dim" style="flex:none">${m.from}</span></div>${op?`<div class="mb">${m.body(S)}</div>${m.end?`<button class="tbtn red" data-a="end">NON TORNARE PIÙ</button>`:''}`:''}</div>`; }).join('');
}
function tabForn(){
  return '<h2>FORNITURE</h2><p class="dim">L\'attrezzatura resta assegnata alla postazione.</p>'+UPG.map(u=>{ if (u.req && maxSec()<u.req) return `<div class="row"><div class="rn dim">█████████ <small>Disponibile dal ${SECT[u.req].name.split(' —')[0]}</small></div></div>`; const l=lv(u.id), mx=l>=u.max, c=upCost(u);
    return `<div class="row"><div class="rn">${u.name} <span class="dim">[${l}/${u.max}]</span><small>${u.desc} · ${upEff(u,l)}${mx?'':' → '+upEff(u,l+1)}</small></div><button class="tbtn" data-a="buy" data-id="${u.id}" ${mx||S.cr<c?'disabled':''}>${mx?'MAX':'₡ '+fmt(c)}</button></div>`; }).join('');
}
function presRow(){ const n=(S.safes||[]).length, ok=n>=6, done=(S.endings||[]).includes('presidente');
  const sub=ok?(done?'Il tuo ufficio. Puoi tornarci quando vuoi.':'Pulizia annuale: stanotte, se vuoi. Tessera completa.'):S.unlocked.includes(5)?`Tessera d'accesso: ${n}/6 frammenti. Uno in ogni cassaforte di piano.`:`Accesso solo su convocazione. Tessera: ${n}/6 frammenti.`;
  return `<div class="row"><div class="rn" style="color:#e8c33a">Piano 6 — Ufficio del Presidente<small>${sub}</small></div><button class="tbtn" ${ok?'data-a="pres"':'disabled'}>☀ ${ok?'SALI':n+'/6'}</button></div>`; }
function tabSett(){
  const mx=maxSec();
  return '<h2>PIANI DEL PALAZZO MERIDIAN</h2>'+SECT.map((s,i)=>{
    if (s.hidden) return '';
    if (i>mx+1) return `<div class="row"><div class="rn dim">█████████ <small>Accesso negato</small></div></div>`;
    const un=S.unlocked.includes(i), cur=S.sector===i;
    const btn= cur?`<button class="tbtn" disabled>IN USO</button>` : un?`<button class="tbtn" data-a="sel" data-id="${i}">SELEZIONA</button>` : `<button class="tbtn" data-a="unl" data-id="${i}" ${S.cr<s.cost?'disabled':''}>₡ ${fmt(s.cost)}</button>`;
    return `<div class="row"><div class="rn">${s.name}<small>${s.desc} · compenso ×${s.mult} · ${s.W*s.H} locali${un?((S.safes||[]).includes(i)?' · cassaforte aperta ✓':' · cassaforte ancora chiusa'):''}</small></div>${btn}</div>`; }).reverse().join('')
    .replace(/^/, presRow());
}
function tabArch(){
  const nf=S.files.length;
  const files=`<h2>FASCICOLI RISERVATI</h2><p class="dim">Accesso a pagamento. Il prelievo viene registrato come "spese di cancelleria".</p>`+FILES.map((f,i)=>{
    if (S.files.includes(i)) return `<div class="msg" data-a="fopen" data-id="${i}"><div class="mh"><span>${f.t}</span><span class="dim" style="flex:none">APRI ▸</span></div></div>`;
    if (i===nf) return `<div class="row"><div class="rn">${f.t.split(' · ')[0]} · ██████████<small>Fascicolo cifrato</small></div><button class="tbtn" data-a="file" data-id="${i}" ${S.cr<f.cost?'disabled':''}>₡ ${fmt(f.cost)}</button></div>`;
    return `<div class="row"><div class="rn dim">███-████ · ██████████</div></div>`; }).join('');
  const tp=S.tapes||[]; const tapes=`<h2 style="margin-top:18px">NASTRI RECUPERATI</h2><p class="dim">${tp.length}/${TAPES.length} nastri. Si trovano lontano dall'uscita: si sentono prima di vederli.</p>`+TAPES.map((t,i)=>tp.includes(i)?`<div class="msg" data-a="tape" data-id="${i}"><div class="mh"><span>${t[0]}</span><span class="dim" style="flex:none">ASCOLTA ▸</span></div></div>`:`<div class="msg dim"><div class="mh"><span>??? — nastro non recuperato</span></div></div>`).join('');
  const tagOf=it=>it.r==='rare'?' <span style="color:#ffd76a">RARO</span>':it.r==='cursed'?' <span style="color:#ff5a3a">MALEDETTO</span>':it.r==='story'?' <span style="color:#9fd">FRAMMENTO</span>':'';
  const cols=SECT.map((sec,si)=>{ if (sec.hidden) return ''; const ids=ITEMS.map((_,i)=>i).filter(i=>(ITEMS[i].s===si)), got=ids.filter(i=>S.items.includes(i)).length;
    if (si>maxSec()) return `<div class="row"><div class="rn dim">Collezione ██████ <small>${ids.length} oggetti · piano non accessibile</small></div></div>`;
    return `<h3 style="margin:14px 0 4px;font-size:14px;letter-spacing:2px">${sec.name.split(' — ')[1]||sec.name} · ${got}/${ids.length}${got===ids.length?' ✓':''}</h3>`+ids.map(i=>S.items.includes(i)?`<div class="msg" data-a="insp" data-id="${i}"><div class="mh"><span>${ITEMS[i].name}${tagOf(ITEMS[i])}</span><span class="dim" style="flex:none">ESAMINA ▸</span></div></div>`:`<div class="row"><div class="rn dim">${ITEMS[i].r==='story'?'Frammento mancante':'██████████'}</div></div>`).join(''); }).join('');
  return files+tapes+`<h2 style="margin-top:18px">ARCHIVIO OGGETTI RINVENUTI</h2><p class="dim">${S.items.length}/${ITEMS.length} oggetti. Si trovano tra i residui organici e negli armadietti. Oro: raro. Rosso: maledetto, vale molto ma la attira.</p>`+cols;
}
function tabSys(){
  const q=S.set.q;
  return `<h2>SISTEMA</h2>
  <div class="row"><div class="rn">Qualità grafica<small>Bassa: niente ombre né bloom</small></div><span class="seg">${['BASSA','MEDIA','ALTA'].map((n,i)=>`<button class="tbtn ${q===i?'on':''}" data-a="q" data-id="${i}">${n}</button>`).join('')}</span></div>
  <div class="row"><div class="rn">Luminosità</div><input type="range" min="0.5" max="2.2" step="0.05" value="${S.set.bright}" data-s="bright"></div>
  <div class="row"><div class="rn">Sensibilità visuale</div><input type="range" min="0.3" max="2.5" step="0.05" value="${S.set.sens}" data-s="sens"></div>
  <div class="row"><div class="rn">Volume</div><input type="range" min="0" max="1" step="0.05" value="${S.set.vol}" data-s="vol"></div>
  <div class="row"><div class="rn">Effetto bodycam<small>Lente, nitidezza, scia di movimento, timbro REC</small></div><button class="tbtn ${S.set.body?'on':''}" data-a="tog" data-id="body">${S.set.body?'ATTIVO':'SPENTO'}</button></div>
  <div class="row"><div class="rn">Colonna sonora</div><button class="tbtn ${S.set.music?'on':''}" data-a="tog" data-id="music">${S.set.music?'ATTIVA':'SPENTA'}</button></div>
  <div class="row"><div class="rn">Schermo intero orizzontale</div><button class="tbtn" data-a="fs">ATTIVA</button></div>
  <div class="row"><div class="rn">Filmato iniziale</div><button class="tbtn" data-a="intro">RIVEDI</button></div>
  ${S.ended?'<div class="row"><div class="rn">Finale e titoli di coda</div><button class="tbtn" data-a="end">RIVEDI</button></div>':''}
  <div class="row"><div class="rn">Cancella i progressi<small>Azzera crediti, forniture, piani e archivio</small></div><button class="tbtn red" data-a="reset">${TT.resetArm?'CONFERMA':'CANCELLA'}</button></div>
  <p class="dim" style="margin-top:16px">Turni: ${S.shifts} · Residui rimossi: ${fmt(S.stats.cleaned)} · Guadagno totale: ₡${fmt(S.stats.earned)} · Miglior turno: ₡${fmt(S.stats.best)}</p>
  <p class="dim">RESIDUI — Creato da AgonyApp</p><p class="dim" style="font-size:.8em">Mani: WebXR Generic Hand (W3C Software License). Scansione testa "Infinite" di Lee Perry-Smith, CC BY 3.0 (ir-ltd.net). Personaggi: MakeHuman (CC0). Animazioni: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Three.js (MIT).</p>`;
}
tTabs.addEventListener('click', e=>{ const b=e.target.closest('[data-tab]'); if (!b) return; A.uiClick(); for (let i=0;i<5;i++) setTimeout(A.typeClick, i*45+Math.random()*30); TT.tab=b.dataset.tab; TT.resetArm=false; renderTerm(); tC.scrollTop=0; });
tC.addEventListener('click', e=>{
  const b=e.target.closest('[data-a]'); if (!b) return; const a=b.dataset.a, id=b.dataset.id;
  if (a==='start') return startShift();
  A.uiClick();
  if (a==='msg'){ TT.open = TT.open===id?null:id; if (!S.read.includes(id)) S.read.push(id); save(); }
  if (a==='end') return startEnding();
  if (a==='pres'){ S.secBack=S.presRun?S.secBack:S.sector; S.presRun=true; S.sector=6; save(); return startShift(); }
  if (a==='buy'){ const u=UPG.find(x=>x.id===id), c=upCost(u); if (S.cr>=c && lv(id)<u.max){ S.cr-=c; S.up[id]=lv(id)+1; A.ding(); if (EXTRA_TOOLS.includes(id)){ S.tool=id; toast(`${u.name} in dotazione. Durante il turno cambi attrezzo col tasto ${KIT_NAME[id]} sopra PULISCI.`,'grn',4200); } setTool(); if (id==='light') applyLight(); save(); } }
  if (a==='unl'){ const i=+id, s=SECT[i]; if (S.cr>=s.cost && !S.unlocked.includes(i)){ S.cr-=s.cost; S.unlocked.push(i); S.sector=i; A.ding(); checkMsgs(true); checkAch(); save(); setTimeout(()=>themeMats(i),50); } }
  if (a==='sel'){ S.sector=+id; save(); setTimeout(()=>themeMats(S.sector),50); }
  if (a==='q'){ S.set.q=+id; applyQuality(); save(); }
  if (a==='fs') goFS();
  if (a==='tog'){ S.set[id]=!S.set[id]; applyQuality(); save(); }
  if (a==='file'){ const i=+id, f=FILES[i]; if (i===S.files.length && S.cr>=f.cost){ S.cr-=f.cost; S.files.push(i); checkAch(); save(); openInspect('file',i); return; } }
  if (a==='fopen'){ openInspect('file',+id); return; }
  if (a==='tape'){ A.play('tape',{vol:.7,dur:2}); setTimeout(()=>A.play('radio',{vol:.25,dur:5,fade:1}),900); openNote(TAPES[+id][0], TAPES[+id][1], ''); return; }
  if (a==='insp'){ openInspect('item',+id); return; }
  if (a==='intro'){ closeTerm(true); playCine(introShots(), ()=>{ endIntro(true); openTerm('sys'); }); return; }
  if (a==='reset'){ if (!TT.resetArm){ TT.resetArm=true; } else { newGame(); return; } }
  renderTerm();
});
tC.addEventListener('input', e=>{ const s=e.target.dataset.s; if (!s) return; const v=+e.target.value; S.set[s]=v; if (s==='bright') renderer.toneMappingExposure=v; if (s==='vol') A.setVol(v); save(); });
function applyLight(){ const l=lv('light'); if (l>0){ flash.distance=14+3*(l-1); flash.angle=.45+.03*(l-1); flash.penumbra=.6; flash.decay=1.6; flash.color.setRGB(1,.945,.86); flash.map=flash.userData.cookie||flash.map; }
  else { flash.distance=3.6; flash.angle=1.2; flash.penumbra=1; flash.decay=2; flash.color.setRGB(1,.62,.3); if (!flash.userData.cookie) flash.userData.cookie=flash.map; } }

// ================= FILMATI =================
const CINE = { shots:[], i:0, t:0, fired:null, onEnd:null, skip:null };
const cineEl=$('#cine'), subEl=$('#sub'), cardEl=$('#card'), phoneEl=$('#phone'), cineBg=$('#cineBg');
const ease = k => k<.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2;
const seg = (k,a,b) => ease(clamp((k-a)/(b-a),0,1));
function sub(t, d=3.5){ subEl.innerHTML=t; subEl.classList.add('on'); clearTimeout(sub.h); sub.h=setTimeout(()=>subEl.classList.remove('on'), d*1000); }
function card(t, cls='', d=3){ cardEl.className=cls; cardEl.textContent=t; void cardEl.offsetWidth; cardEl.classList.add('on'); clearTimeout(card.h); card.h=setTimeout(()=>cardEl.classList.remove('on'), d*1000); }
function bub(el, html, cls=''){ const b=document.createElement('div'); b.className='bub '+cls; b.innerHTML=html; el.appendChild(b); A.ding(); vib([18]); }
function playCine(shots, onEnd){
  G.state='cine'; Object.assign(CINE, { shots, i:0, t:0, fired:new Set(), onEnd });
  CINE.skip = () => endCine();
  show(cineEl,true); show(H.hud,false); show(termEl,false); IN.clean=false; IN.mx=IN.my=0;
  G.cineBeast=null; G.cineDanger=0; G.cineDark=false;
  if (shots[0].enter) shots[0].enter();
}
function endCine(){
  if (G.state!=='cine') return;
  show(cineEl,false); [subEl,cardEl,phoneEl,cineBg].forEach(e=>e.classList.remove('on'));
  const f=CINE.onEnd; CINE.onEnd=null; CINE.shots=[]; G.cineBeast=null; G.cineDanger=0; G.cineDark=false; BEAST.g.visible=false;
  if (f) f();
}
function updCine(dt){
  const s=CINE.shots[CINE.i]; if (!s) return;
  CINE.t+=dt;
  if (s.cam){
    const [x,z,yaw,pitch]=s.cam(clamp(CINE.t/s.d,0,1));
    const jump=Math.hypot(x-P.x,z-P.z)>.6;
    P.vx=jump?0:(x-P.x)/dt; P.vz=jump?0:(z-P.z)/dt; P.x=x; P.z=z; P.yaw=yaw; P.pitch=pitch;
  } else { P.vx=P.vz=0; }
  (s.at||[]).forEach(([tt,fn],j)=>{ const key=CINE.i+':'+j; if (CINE.t>=tt && !CINE.fired.has(key)){ CINE.fired.add(key); fn(); } });
  if (CINE.t>=s.d){ CINE.i++; CINE.t=0; const n=CINE.shots[CINE.i]; if (!n) endCine(); else if (n.enter) n.enter(); }
}
$('#skip').onclick=()=>{ A.uiClick(); if (CINE.skip) CINE.skip(); };

// ----- filmato iniziale -----
function introSet(){
  buildLevel(S.sector, 4242+S.sector);
  // la scena davanti alla porta: una pozza, una strisciata verso lo stanzino, una scarpa
  const pool=decalMesh(BT.pool[1],1.7,1.7); pool.position.set(-.55,.006,-3.05); pool.rotation.set(-PI/2,0,.7); L.group.add(pool);
  const tr=decalMesh(BT.trail[0],2.1,.8); tr.position.set(-.2,.007,-2.0); tr.rotation.set(-PI/2,0,Math.atan2(2.0,.6)+PI/2); tr.material.opacity=.75; L.group.add(tr);
  const shoe=new THREE.Mesh(new THREE.BoxGeometry(.27,.1,.1), new THREE.MeshStandardMaterial({ color:0x15110f, roughness:.6 })); shoe.position.set(-.05,.05,-3.35); shoe.rotation.y=.9; shoe.castShadow=true; shoe.userData.disp=true; shoe.userData.ownMat=true; L.group.add(shoe);
  R.doorOpen=1; R.doorTarget=1; G.doorLock=false; G.blackout=false; setRoomLamp(true);
  P.x=.6; P.z=-1; P.yaw=0; P.pitch=0;
}
function introShots(){
  return [
    { d:9.6, enter:()=>{ cineBg.classList.add('on'); phoneEl.innerHTML='<div class="ph"><span>21:12</span><span>4G · 63%</span></div>'; phoneEl.classList.add('on'); },
      at:[[1,()=>bub(phoneEl,'<small>Annunci di lavoro</small><b>MERIDIAN SERVIZI INTEGRATI</b> cerca addetti alle pulizie per uffici, turno notturno. Paga immediata. Nessuna esperienza richiesta.','ad')],
          [3.2,()=>bub(phoneEl,'<small>Meridian · Ufficio Personale</small>Gentile candidato, la sua candidatura è stata accettata.')],
          [5.2,()=>bub(phoneEl,'<small>Meridian · Ufficio Personale</small>Si presenti stasera alle 21:45 all\'ingresso di servizio. Non serve portare nulla.')],
          [7.2,()=>bub(phoneEl,'<small>Meridian · Ufficio Personale</small>Ci pensiamo noi a tutto.')],
          [9,()=>phoneEl.classList.remove('on')]] },
    { d:4.4, enter:()=>introSet(), at:[[.3,()=>card('21:47\nMeridian Servizi Integrati · ingresso di servizio','',3.7)]] },
    { d:10, enter:()=>cineBg.classList.remove('on'),
      cam:k=>{ const a=seg(k,.35,.75); return [.6, -1, lerp(-.08,.42,a), lerp(.02,-.62,a)]; },
      at:[[.7,()=>sub('<b>INTERFONO:</b> Benvenuto. Di notte le luci restano al minimo. Si abituerà.',3.8)],
          [5,()=>sub('<b>INTERFONO:</b> Quello? Residui. La ristorazione notturna lascia sempre un po\' di disordine.',4.4)],
          [3.4,()=>A.scratch(0,.3)], [7.4,()=>A.thump(0,.5)]] },
    { d:7.6, cam:k=>{ const tr=seg(k,0,.35), mv=seg(k,.22,1); return [lerp(.6,0,mv), lerp(-1,1.75,mv), lerp(.42,PI,tr), lerp(-.62,-.05,tr)]; },
      at:[[.4,()=>sub('<b>INTERFONO:</b> Il lavoro è semplice. Pulisca tutto, poi torni nello stanzino e chiuda la porta.',4)],
          [4.7,()=>sub('<b>INTERFONO:</b> Prima che il tempo finisca. Sempre.',2.7)]] },
    { d:6.6, cam:k=>{ const a=seg(k,0,.42); return [lerp(0,-.2,a), lerp(1.75,2.5,a), lerp(PI,2*PI,a), -.04]; },
      at:[[1.5,()=>{ R.doorTarget=0; A.doorMotor(true); }], [2.5,()=>{ setRoomLamp(false); vib([45]); }],
          [2.3,()=>sub('<b>INTERFONO:</b> E qualunque cosa senta dopo… non apra.',3.4)],
          [5.3,()=>{ A.bang(0,.45); R.doorKick=.02; vib([50]); }]] },
    { d:5.6, enter:()=>{ G.crtMsg=['BENVENUTO', `DIPENDENTE #${pad(S.emp)}`]; G.crtT=0; },
      cam:k=>{ const a=seg(k,0,.5); return [lerp(-.2,.15,a), lerp(2.5,2.6,a), lerp(2*PI,1.5*PI,a), lerp(-.04,-.12,a)]; },
      at:[[2.1,()=>card('RESIDUI','title',3.2)]] },
  ];
}
function endIntro(replay){
  S.introSeen=true; save();
  R.doorOpen=0; R.doorTarget=0; setRoomLamp(true); G.crtMsg=null; G.crtT=0;
  P.x=-.3; P.z=2.6; P.yaw=-PI/2; P.pitch=-.08; P.vx=P.vz=0;
  G.state='room'; show(H.hud,true);
  if (!replay) setTimeout(()=>toast('Usa il terminale sulla scrivania'),500);
}

// ----- finale -----
function endSet(){
  buildLevel(S.sector, levelSeed()+99);
  G.blackout=true; R.doorOpen=0; R.doorTarget=0; G.doorLock=false; setRoomLamp(false);
  const c=R.badgeTex.c.getContext('2d'); c.fillStyle='#ecebe6'; c.fillRect(0,0,256,160); c.fillStyle='#a3241c'; c.fillRect(0,0,256,34); c.fillStyle='#fff'; c.font='bold 20px sans-serif'; c.fillText('MERIDIAN',14,24);
  c.fillStyle='#9aa'; c.fillRect(14,46,70,90); c.fillStyle='#222'; c.font='16px sans-serif'; c.fillText('PERSONALE NOTTURNO',96,64); c.font='bold 30px monospace'; c.fillText('#'+pad(S.emp),96,108); c.fillStyle='rgba(110,8,8,.7)'; c.beginPath(); c.arc(60,120,10,0,7); c.fill();
  R.badgeTex.t.needsUpdate=true; R.badge.visible=true;
  G.crtMsg=['BADGE RESTITUITO','ARRIVEDERCI.']; G.crtT=0; G.cineDark=true;
  P.x=.75; P.z=2.6; P.yaw=-PI/2; P.pitch=-.4;
}
function endingShots(){
  return [
    { d:5.2, enter:()=>endSet(), cam:k=>[lerp(.75,.95,ease(k)), 2.6, -PI/2, lerp(-.4,-.66,ease(k))],
      at:[[.7,()=>sub('Hai lasciato il badge sulla scrivania.',3.6)]] },
    { d:6.8, cam:k=>{ const a=seg(k,0,.5); return [lerp(.95,0,a), lerp(2.6,2.25,a), lerp(-PI/2,0,a), lerp(-.66,0,a)]; },
      at:[[2.3,()=>{ [0,.42,.84].forEach(t=>A.bang(t,.3)); R.doorKick=.015; vib([30,380,30,380,30]); }],
          [3.1,()=>sub('Dall\'altra parte della porta, qualcuno bussa.',3.2)], [4.8,()=>A.murmur(0,1.8,1)]] },
    { d:7.8, cam:k=>[0, lerp(2.25,3.3,ease(k)), 0, .02],
      at:[[.6,()=>{ setRoomLamp(true); A.buzzer(); }], [1.3,()=>{ R.doorTarget=1; A.doorMotor(false); }],
          [2.4,()=>{ BEAST.g.position.set(0,0,-7.5); BEAST.g.visible=true; G.cineBeast='idle'; }],
          [3.3,()=>sub('La porta di sicurezza si è aperta lo stesso.',3.6)], [5.6,()=>{ A.whisper(); R.flick=.6; }]] },
    { d:2.7, cam:k=>[0, 3.3, 0, .03+.02*Math.sin(k*40)],
      at:[[.1,()=>{ G.cineBeast='run'; G.cineDanger=.6; A.roar(A.AU.sfx,0,2.2,.9); G.shake=.15; }],
          [2.1,()=>{ A.stinger(); G.flash=.8; vib([320,80,520]); }], [2.35,()=>{ cineBg.classList.add('on'); BEAST.g.visible=false; }]] },
  ];
}
function startEnding(){ endingDone('promo'); closeTerm(true); playCine(endingShots(), endingRoll); }
function endingRoll(){
  G.state='ending'; R.badge.visible=false; G.crtMsg=null; G.blackout=false;
  const e=$('#ending'); show(e,true); show(H.hud,false); e.innerHTML='';
  const T=[]; const at=(ms,fn)=>T.push(setTimeout(fn,ms));
  const lines=['Quella notte nessuno pulì gli uffici.','La porta di sicurezza si aprì lo stesso.',`Il mattino dopo, sulla scrivania dello stanzino, c'era ancora il badge #${pad(S.emp)}.`,'Sul cartellino presenze c\'era una riga in più. Barrata in rosso.'];
  let t=700; lines.forEach(l=>{ at(t,()=>{ const d=document.createElement('div'); d.className='ln'; d.textContent=l; e.appendChild(d); }); t+=2500; });
  t+=1500;
  at(t,()=>{ e.innerHTML='<div class="phone on" id="ph2"><div class="ph"><span>08:03</span><span>4G · 91%</span></div></div>'; const ph=$('#ph2');
    setTimeout(()=>bub(ph,'<small>Annunci di lavoro · ripubblicato 2 min fa</small><b>MERIDIAN SERVIZI INTEGRATI</b> cerca addetti alle pulizie per uffici, turno notturno. Paga immediata. Nessuna esperienza richiesta.','ad'),900);
    setTimeout(()=>bub(ph,`<small>Meridian · Ufficio Personale</small>Candidature ricevute oggi: 1. Matricola assegnata: #${pad(S.emp+1)}.`),3200); });
  t+=7200;
  at(t,()=>{
    let ids=''; for (let i=1;i<=S.emp;i++) ids+= i===S.emp ? `<b><s>#${pad(i)}</s></b>` : `<s>#${pad(i)}</s>`;
    e.innerHTML=`<div class="rollBox"><div class="roll" id="roll"><div class="gap"></div><h1>RESIDUI</h1><div class="sm">Creato da AgonyApp</div><div class="gap"></div>
      <div class="sm">IN MEMORIA DEL PERSONALE NOTTURNO</div><div class="ids">${ids}</div><div class="gap"></div>
      <div class="sm">Meridian Servizi Integrati ringrazia per la collaborazione.</div><div class="gap"></div><div class="sm">Mani: WebXR Generic Hand · W3C</div><div class="sm">Scansione "Infinite" di Lee Perry-Smith · CC BY 3.0</div><div class="sm">Personaggi: MakeHuman · CC0</div><div class="sm">Motion capture: CMU Graphics Lab (mocap.cs.cmu.edu)</div><div class="sm">Motore: Three.js</div><div class="sm">Nessun residuo è andato sprecato.</div><div class="gap"></div>
      <h1 style="font-size:clamp(40px,7vmax,80px)">RESIDUI</h1><div class="sm">Creato da AgonyApp</div><div class="gap"></div></div></div>
      <div id="endBtns"><button class="tbtn" id="btnEndCont">CONTINUA A LAVORARE</button></div>`;
    const roll=$('#roll'), box=e.querySelector('.rollBox'); let y=box.clientHeight; const t0=performance.now();
    const step=()=>{ if (!roll.isConnected) return; y=box.clientHeight-(performance.now()-t0)/1000*42; roll.style.transform=`translateY(${y}px)`; if (y>-roll.clientHeight+box.clientHeight*.45) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    $('#btnEndCont').onclick=()=>{ A.uiClick(); T.forEach(clearTimeout); show(e,false); e.innerHTML='';
      S.ended=true; S.emp++; S.sen=0; S.report={ dead:true, old:S.emp-1, emp:S.emp, lost:0 }; checkAch(); save();
      respawn(); checkMsgs(true); openTerm('turno'); setTimeout(()=>toast(`Benvenuto, Dipendente #${pad(S.emp)}.`),400); };
  });
  CINE.skip=null;
}

// ================= INTERFACCIA DIEGETICA =================
// ---- dispositivo al polso (Meridian TRACK-7) ----
const DEV = { g:null, c:null, tex:null, t:0, led:null, base:new THREE.Vector3(.0,-.19,-.31) };
function gloveMat(){ return rubberMat(); }
function sleeveMat(){ if (sleeveMat.m) return sleeveMat.m;
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); g.fillStyle='#3d4b63'; g.fillRect(0,0,256,256);
  for (let y=0;y<256;y+=2){ g.fillStyle=`rgba(0,0,0,${.05+Math.random()*.07})`; g.fillRect(0,y,256,1); }
  for (let x=0;x<256;x+=3){ g.fillStyle=`rgba(255,255,255,${Math.random()*.03})`; g.fillRect(x,0,1,256); }
  for (let i=0;i<10;i++){ const x=Math.random()*256, y=Math.random()*256, r=6+Math.random()*30, gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,i<4?'rgba(60,8,6,.6)':'rgba(30,25,20,.35)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(x-r,y-r,r*2,r*2); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return (sleeveMat.m=new THREE.MeshStandardMaterial({ map:t, bumpMap:t, bumpScale:1.5, roughness:.92, metalness:0, envMapIntensity:1.1 }));
}
function buildDevice(){
  const g=new THREE.Group(); camera.add(g); DEV.g=g; M(0); const sm=sleeveMat();
  const SM=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m, envMapIntensity:1.2 });
  const add=(geo,mat,par,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); par.add(m); return m; };
  // manica (chiusa verso il gomito), pieghe
  const pr=[new THREE.Vector2(0,-.62)]; for (let i=0;i<=26;i++){ const u=i/26, x=-.6+u*.53; let r=.052-u*.012+Math.sin(u*31)*.0025*(1-u)+Math.exp(-((u-.93)**2)/.002)*.004; pr.push(new THREE.Vector2(r,x)); }
  const sg=new THREE.LatheGeometry(pr,28).rotateZ(-PI/2); const sp=sg.attributes.position; for (let i=0;i<sp.count;i++){ const x=sp.getX(i), y=sp.getY(i), z=sp.getZ(i), a=Math.atan2(z,y); const k=1+.06*Math.sin(a*3+x*40)*Math.sin(x*23); sp.setY(i,y*k); sp.setZ(i,z*k); } sg.computeVertexNormals();
  add(sg,sm,g);
  add(new THREE.CylinderGeometry(.0488,.0488,.022,28,1,true).rotateZ(PI/2), new THREE.MeshStandardMaterial({ color:0xd9dccb, roughness:.18, metalness:.85, envMapIntensity:2.2, side:THREE.DoubleSide }), g, -.36);
  const cf=new THREE.CylinderGeometry(.039,.041,.034,32,2).rotateZ(PI/2); const cp=cf.attributes.position; for (let i=0;i<cp.count;i++){ const y=cp.getY(i), z=cp.getZ(i), a=Math.atan2(z,y), k=1+.05*(Math.sin(a*16)>0?1:-1); cp.setY(i,y*k); cp.setZ(i,z*k); } cf.computeVertexNormals();
  add(cf,SM(0x262e40,.95),g,-.075);
  add(new THREE.CylinderGeometry(.029,.036,.075,24).rotateZ(PI/2),rubberMat(),g,-.032);
  // mano vera (scheletro glTF)
  DEV.hand=makeHand('l', rubberMat());
  if (DEV.hand){ g.add(DEV.hand.root); placeHand(DEV.hand,_bv4.set(-.012,0,0),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0)); poseHand(DEV.hand,RELAX,.25,.04); }
  // TRACK-7
  const W=.1, D=.08, r=.013, sh=new THREE.Shape(); sh.moveTo(-W/2+r,-D/2); sh.lineTo(W/2-r,-D/2); sh.quadraticCurveTo(W/2,-D/2,W/2,-D/2+r); sh.lineTo(W/2,D/2-r); sh.quadraticCurveTo(W/2,D/2,W/2-r,D/2); sh.lineTo(-W/2+r,D/2); sh.quadraticCurveTo(-W/2,D/2,-W/2,D/2-r); sh.lineTo(-W/2,-D/2+r); sh.quadraticCurveTo(-W/2,-D/2,-W/2+r,-D/2);
  const hg=new THREE.ExtrudeGeometry(sh,{ depth:.018, bevelEnabled:true, bevelThickness:.004, bevelSize:.004, bevelSegments:3, curveSegments:6 }).rotateX(-PI/2);
  const hx=-.17; add(hg,SM(0x3a3e43,.45,.6),g,hx,.038,0);
  add(new THREE.CylinderGeometry(.0515,.0515,.058,28,1,true).rotateZ(PI/2),SM(0x161719,.8),g,hx,0,0).material.side=THREE.DoubleSide;
  const rim=new THREE.ExtrudeGeometry(sh,{ depth:.003, bevelEnabled:false }).rotateX(-PI/2); add(rim,SM(0x0b0b0c,.35,.2),g,hx,.0595,0).scale.set(.93,1,.93);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>add(new THREE.CylinderGeometry(.0035,.0035,.003,8),SM(0xc8c8c0,.25,1),g,hx+a*.043,.062,b*.033));
  add(new THREE.BoxGeometry(.014,.01,.012),SM(0xa11c14,.5),g,hx+.057,.048,.018); add(new THREE.BoxGeometry(.014,.01,.012),SM(0x2a2d31,.5),g,hx+.057,.048,-.012);
  add(new THREE.CylinderGeometry(.004,.005,.04,8),SM(0x111111,.6),g,hx-.04,.072,-.038,0,0,-.5);
  DEV.led=add(new THREE.SphereGeometry(.004,8,6),new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.2,.1) }),g,hx+.044,.062,-.036);
  DEV.c=document.createElement('canvas'); DEV.c.width=448; DEV.c.height=358; DEV.tex=new THREE.CanvasTexture(DEV.c); DEV.tex.colorSpace=THREE.SRGBColorSpace; DEV.tex.anisotropy=4;
  DEV.scr=add(new THREE.PlaneGeometry(.082,.064), new THREE.MeshBasicMaterial({ map:DEV.tex, color:new THREE.Color(1.3,1.3,1.3), polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 }), g, hx, .0652, 0, -PI/2);
  DEV.glass=add(new THREE.PlaneGeometry(.082,.064), new THREE.MeshMatcapMaterial({ matcap:MATCAP_M, transparent:true, opacity:.09, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-6, polygonOffsetUnits:-6 }), g, hx, .0662, 0, -PI/2);
  DEV.up=0; DEV.v=0;
  g.traverse(o=>{ if (o.isMesh){ o.castShadow=false; o.receiveShadow=false; o.renderOrder=2; } }); DEV.scr.renderOrder=3; DEV.glass.renderOrder=4;
}
// ===== TRACK-7: display a colori pieni, animazioni fluide, nessun lampeggio duro =====
function devRR(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function drawDevice(){
  const c=DEV.c.getContext('2d'), W=DEV.c.width, Hh=DEV.c.height, k=W/320, st=G.state, sh=st==='shift'||st==='dying', t=G.t;
  const hunt=st==='dying'||st==='jump'||!!DIR.patrol, warn=sh&&G.time<=15;
  const pulse=.5+.5*Math.sin(t*5);
  c.setTransform(k,0,0,k,0,0);
  // sfondo: vetro scuro con gradiente, come un OLED retroilluminato
  const bg=c.createLinearGradient(0,0,0,256); if (hunt){ bg.addColorStop(0,'#1a0505'); bg.addColorStop(1,'#060101'); } else { bg.addColorStop(0,'#0b0f0d'); bg.addColorStop(1,'#030504'); }
  c.fillStyle=bg; c.fillRect(0,0,320,256);
  const ACC = hunt ? '#ff4b38' : warn ? `rgb(255,${Math.round(90+80*(1-pulse))},60)` : '#ffb547';
  // barra di stato
  c.font='600 13px "Share Tech Mono", monospace'; c.textAlign='left'; c.fillStyle='rgba(255,230,190,.55)';
  c.fillText(hunt?'⚠ ALLERTA':'MERIDIAN · TRACK-7',12,18);
  c.textAlign='right'; c.fillText('21:'+String(57+((t/60)|0)%3).padStart(2,'0'),268,18);
  c.fillStyle='rgba(255,230,190,.55)'; devRR(c,276,7,30,13,3); c.strokeStyle='rgba(255,230,190,.55)'; c.lineWidth=1.4; c.stroke(); c.fillRect(306,11,3,5);
  const bat=Math.max(.15,1-(S.shifts%7)*.11); c.fillStyle=bat<.3?'#ff4b38':'rgba(140,255,170,.8)'; c.fillRect(278.5,9.5,25*bat,8);
  c.fillStyle='rgba(255,230,190,.08)'; c.fillRect(10,26,300,1);
  if (st==='dying'||st==='jump'||DIR.patrol){ drawHuntDev2(c,ACC,pulse); DEV.tex.needsUpdate=true; return; }
  // orario grande con bagliore
  let big; if (sh){ const s=Math.max(0,Math.ceil(G.time)); big=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; } else if (st==='closing'||st==='after') big='LOCK'; else big='21:'+String(57+((t/60)|0)%3).padStart(2,'0');
  c.textAlign='left'; c.shadowColor=ACC; c.shadowBlur=14; c.fillStyle=ACC; c.font='bold 66px "Share Tech Mono", monospace'; c.fillText(big,12,92); c.shadowBlur=0;
  c.font='13px "Share Tech Mono", monospace'; c.fillStyle='rgba(255,220,170,.5)'; c.fillText(sh?'BLOCCO PORTA TRA':st==='after'||st==='closing'?'PORTA DI SICUREZZA':'IN ATTESA DI TURNO',14,110);
  // barra del tempo
  if (sh){ const f=clamp(G.time/Math.max(1,G.tmax),0,1); c.fillStyle='rgba(255,255,255,.07)'; devRR(c,14,118,150,6,3); c.fill(); c.fillStyle=ACC; devRR(c,14,118,Math.max(6,150*f),6,3); c.fill(); }
  // radar
  const cx=246, cy=168, rr=64;
  c.save(); c.beginPath(); c.arc(cx,cy,rr,0,7); c.clip();
  const rg=c.createRadialGradient(cx,cy,4,cx,cy,rr); rg.addColorStop(0,'#0c1a12'); rg.addColorStop(1,'#040806'); c.fillStyle=rg; c.fillRect(cx-rr,cy-rr,rr*2,rr*2);
  c.strokeStyle='rgba(120,255,170,.12)'; c.lineWidth=1; for (let i=1;i<4;i++){ c.beginPath(); c.arc(cx,cy,rr*i/4,0,7); c.stroke(); } c.beginPath(); c.moveTo(cx-rr,cy); c.lineTo(cx+rr,cy); c.moveTo(cx,cy-rr); c.lineTo(cx,cy+rr); c.stroke();
  const sw=t*2.2; if (c.createConicGradient){ const cg=c.createConicGradient(sw-1.2,cx,cy); cg.addColorStop(0,'rgba(80,255,150,0)'); cg.addColorStop(.19,'rgba(80,255,150,.28)'); cg.addColorStop(.191,'rgba(80,255,150,0)'); cg.addColorStop(1,'rgba(80,255,150,0)'); c.fillStyle=cg; c.fillRect(cx-rr,cy-rr,rr*2,rr*2); }
  if (sh && L.group){ const s=rr/11; c.translate(cx,cy); c.rotate(P.yaw);
    if (lv('map')>0){ // pianta nitida: pavimento raggiungibile appena accennato, muri pieni e luminosi
      c.fillStyle='rgba(70,255,150,.07)'; c.fillRect((L.X0-P.x)*s,(L.Z0-P.z)*s,L.W*C*s,L.H*C*s);
      c.fillStyle='#7dffb4'; c.shadowColor='#46ff8c'; c.shadowBlur=4;
      for (const b of L.walls){ if (Math.abs((b.x0+b.x1)/2-P.x)>16 && Math.abs((b.z0+b.z1)/2-P.z)>16) continue; const w=Math.max(2.2,(b.x1-b.x0)*s), h=Math.max(2.2,(b.z1-b.z0)*s); c.fillRect((b.x0-P.x)*s-(w>(b.x1-b.x0)*s?1.1:0),(b.z0-P.z)*s-(h>(b.z1-b.z0)*s?1.1:0),w,h); }
      c.shadowBlur=0; c.fillStyle='rgba(125,255,180,.22)'; for (const f of L.fb){ if (f.t==='part'||Math.abs(f.x-P.x)>14||Math.abs(f.z-P.z)>14) continue; const b=f.box; c.fillRect((b.x0-P.x)*s,(b.z0-P.z)*s,(b.x1-b.x0)*s,(b.z1-b.z0)*s); } }
    const dot=(x,y,r,col,glow)=>{ c.fillStyle=col; if (glow){ c.shadowColor=col; c.shadowBlur=glow; } c.beginPath(); c.arc(x,y,r,0,7); c.fill(); c.shadowBlur=0; };
    const rR=Math.max(radarR(), lv('map')>=2?999:0); if (rR>0) for (const m of L.messes) if (!m.done){ const dx=m.x-P.x, dz=m.z-P.z, d=Math.hypot(dx,dz); if (d<rR){ const ang=Math.atan2(dz,dx)+P.yaw, ph=((sw-ang)%(PI*2)+PI*2)%(PI*2); dot(dx*s,dz*s,3,`rgba(255,80,60,${.35+.65*Math.max(0,1-ph/2.5)})`,6); } }
    if (G.phone) dot((G.phone.x-P.x)*s,(G.phone.z-P.z)*s,4+pulse*1.5,'#ffd76a',10);
    if (DIR.tape && Math.hypot(DIR.tape.x-P.x,DIR.tape.z-P.z)<9){ c.fillStyle=`rgba(255,224,138,${.5+.5*pulse})`; c.fillRect((DIR.tape.x-P.x)*s-3,(DIR.tape.z-P.z)*s-3,6,6); }
    if (DIR.fake) dot((DIR.fake.x-P.x)*s,(DIR.fake.z-P.z)*s,6+pulse*2,'#ff2a1a',14);
    let ex=(0-P.x)*s, ez=(-.3-P.z)*s; const el=Math.hypot(ex,ez); if (el>rr-9){ ex*=(rr-9)/el; ez*=(rr-9)/el; } c.fillStyle='#46ff8c'; c.shadowColor='#46ff8c'; c.shadowBlur=8; c.fillRect(ex-5,ez-5,10,10); c.shadowBlur=0;
    c.setTransform(k,0,0,k,0,0); }
  c.restore();
  if (sh){ c.save(); c.translate(cx,cy); c.fillStyle='#ffffff'; c.shadowColor='#ffffff'; c.shadowBlur=6; c.beginPath(); c.moveTo(0,-8); c.lineTo(6,6); c.lineTo(0,3); c.lineTo(-6,6); c.closePath(); c.fill(); c.restore(); }
  c.strokeStyle='rgba(255,190,90,.45)'; c.lineWidth=2; c.beginPath(); c.arc(cx,cy,rr,0,7); c.stroke();
  c.fillStyle='#fff'; c.beginPath(); c.moveTo(cx,cy-7); c.lineTo(cx-5,cy+5); c.lineTo(cx+5,cy+5); c.closePath(); c.fill();
  // dati
  if (sh){ c.font='20px "Share Tech Mono", monospace'; c.fillStyle='#efe0bd'; c.fillText(`RESIDUI ${G.cleaned}/${G.total}`,14,150); c.fillStyle=ACC; c.fillText(`+₡${fmt(G.pend)}`,14,176);
    const ks=G.stam/stamMax(); c.fillStyle='rgba(255,255,255,.07)'; devRR(c,14,190,140,7,3.5); c.fill(); c.fillStyle=ks<.25?'#ff4b38':'#e9d8a6'; devRR(c,14,190,Math.max(7,140*ks),7,3.5); c.fill();
    c.font='12px "Share Tech Mono", monospace'; c.fillStyle='rgba(255,220,170,.45)'; c.fillText('RESISTENZA',14,212);
    c.font='16px "Share Tech Mono", monospace'; c.fillStyle='#62ff9c'; c.fillText(`▲ USCITA ${Math.round(Math.hypot(P.x,P.z+.3))} m`,14,240);
  } else { c.font='20px "Share Tech Mono", monospace'; c.fillStyle='#efe0bd'; c.fillText(`₡ ${fmt(S.cr)}`,14,150); const un=unreadCount(); c.font='16px "Share Tech Mono", monospace'; c.fillStyle=un?`rgba(255,${Math.round(120+100*pulse)},80,1)`:'rgba(255,220,170,.45)'; c.fillText(un?`✉ ${un} MESSAGGI`:'NESSUN MESSAGGIO',14,178); c.fillStyle='rgba(255,220,170,.45)'; c.fillText(`DIP. #${pad(S.emp)} · NOTTE ${S.shifts+1}`,14,204); }
  if (warn){ c.strokeStyle=`rgba(255,70,50,${.25+.6*pulse})`; c.lineWidth=5; devRR(c,3,3,314,250,14); c.stroke(); }
  // riflesso del vetro
  const gl=c.createLinearGradient(0,0,320,256); gl.addColorStop(0,'rgba(255,255,255,.06)'); gl.addColorStop(.35,'rgba(255,255,255,0)'); c.fillStyle=gl; c.fillRect(0,0,320,256);
  DEV.tex.needsUpdate=true;
}
function drawHuntDev2(c,ACC,pulse){
  const rel=HUNT.rel>=0||!!DIR.patrol, d=HUNT.dist, vis=BEAST.g.visible, t=G.t;
  c.textAlign='left'; c.fillStyle=ACC; c.shadowColor=ACC; c.shadowBlur=12; c.font='bold 30px "Share Tech Mono", monospace';
  c.fillText(DIR.patrol?'ANOMALIA':rel?'CONTENIMENTO':'BLACKOUT',12,62); c.fillText(DIR.patrol?'IN CORSO':rel?'APERTO':'RETE ELETTRICA',12,94); c.shadowBlur=0;
  c.font='13px "Share Tech Mono", monospace'; c.fillStyle='rgba(255,180,160,.6)'; c.fillText(rel?'TRACCIAMENTO BIOLOGICO':'PORTA SIGILLATA',12,116);
  const cx=246, cy=168, rr=64;
  c.save(); c.beginPath(); c.arc(cx,cy,rr,0,7); c.clip(); const rg=c.createRadialGradient(cx,cy,4,cx,cy,rr); rg.addColorStop(0,'#200504'); rg.addColorStop(1,'#080101'); c.fillStyle=rg; c.fillRect(cx-rr,cy-rr,rr*2,rr*2);
  c.strokeStyle='rgba(255,80,60,.18)'; for (let i=1;i<4;i++){ c.beginPath(); c.arc(cx,cy,rr*i/4,0,7); c.stroke(); }
  const sw=t*3; if (c.createConicGradient){ const cg=c.createConicGradient(sw-1.2,cx,cy); cg.addColorStop(0,'rgba(255,70,50,0)'); cg.addColorStop(.19,'rgba(255,70,50,.3)'); cg.addColorStop(.191,'rgba(255,70,50,0)'); cg.addColorStop(1,'rgba(255,70,50,0)'); c.fillStyle=cg; c.fillRect(cx-rr,cy-rr,rr*2,rr*2); }
  if (rel && vis){ const s=rr/16; c.translate(cx,cy); c.rotate(P.yaw); let bx=(BEAST.g.position.x-P.x)*s, bz=(BEAST.g.position.z-P.z)*s; const l=Math.hypot(bx,bz); if (l>rr-8){ bx*=(rr-8)/l; bz*=(rr-8)/l; }
    c.fillStyle='rgba(255,60,40,.25)'; c.beginPath(); c.arc(bx,bz,10+pulse*8,0,7); c.fill(); c.fillStyle='#ff3b2a'; c.shadowColor='#ff3b2a'; c.shadowBlur=14; c.beginPath(); c.arc(bx,bz,6,0,7); c.fill(); c.shadowBlur=0; }
  c.restore(); c.strokeStyle='rgba(255,80,60,.6)'; c.lineWidth=2; c.beginPath(); c.arc(cx,cy,rr,0,7); c.stroke();
  c.fillStyle='#fff'; c.beginPath(); c.moveTo(cx,cy-7); c.lineTo(cx-5,cy+5); c.lineTo(cx+5,cy+5); c.closePath(); c.fill();
  c.font='bold 54px "Share Tech Mono", monospace'; c.fillStyle=rel&&vis?ACC:'rgba(255,90,70,.35)'; c.fillText(rel&&vis?String(Math.round(d)).padStart(2,'0'):'--',14,186);
  c.font='13px "Share Tech Mono", monospace'; c.fillStyle='rgba(255,180,160,.6)'; c.fillText('METRI',16,204);
  const ks=G.stam/stamMax(); c.fillStyle='rgba(255,255,255,.07)'; devRR(c,14,218,120,7,3.5); c.fill(); c.fillStyle=ks<.25?'#ff4b38':'#e9d8a6'; devRR(c,14,218,Math.max(7,120*ks),7,3.5); c.fill();
  c.strokeStyle=`rgba(255,60,40,${.2+.5*pulse})`; c.lineWidth=5; devRR(c,3,3,314,250,14); c.stroke();
}
const _dvE=new THREE.Vector3(), _dvW=new THREE.Vector3(), _dvX=new THREE.Vector3(), _dvY=new THREE.Vector3(), _dvZ=new THREE.Vector3(), _dvM=new THREE.Matrix4();
function updDevice(dt){
  if (!DEV.g) return;
  const vis=['room','shift','closing','after','dying','prep'].includes(G.state) && SEAT.k<.05;
  if (DEV.led) DEV.led.material.color.setRGB(((G.t*(G.state==='dying'?6:1.5))%1)<.5?3:.2,.15,.08); DEV.g.visible=vis; if (!vis) return;
  const ma=Math.min(1,G.moveAmt), warn=G.state==='shift'&&G.time<=15, tgt=clamp((-P.pitch-.6)/.3,0,1);
  { const k=60, c=2*Math.sqrt(k), a=k*(tgt-DEV.up)-c*DEV.v; DEV.v+=a*Math.min(dt,.05); DEV.up+=DEV.v*Math.min(dt,.05); }
  const up=clamp(DEV.up,0,1.08), e=up*up*(3-2*Math.min(1,up));
  { const bobx=Math.sin(G.step*PI)*.007*ma-G.roll*.05+(warn?(Math.random()-.5)*.003:0), boby=Math.abs(Math.cos(G.step*PI))*.007*ma+Math.sin(G.t*1.3)*.0015;
    // abbassato: braccio lungo il fianco, quasi fuori campo; alzato: avambraccio orizzontale davanti, quadrante girato verso di te
    const C=_dvE.set(lerp(-.36,-.06,e)+bobx, lerp(-.56,-.085,e)+boby, lerp(-.3,-.29,e));
    const X=_dvX.set(lerp(.55,.97,e),lerp(.75,.16,e),lerp(-.35,-.12,e)).normalize(), Wp=_dvW.copy(C).addScaledVector(X,.17);
    const N=_dvY.copy(C).negate().normalize(); _dvZ.set(-.8,.2,.55).normalize(); N.lerp(_dvZ,1-e).normalize(); N.addScaledVector(X,-N.dot(X)).normalize(); const Z=_dvZ.crossVectors(X,N);
    _dvM.makeBasis(X,N,Z); DEV.g.quaternion.setFromRotationMatrix(_dvM); DEV.g.position.copy(Wp); }
  if (DEV.hand){ const tw=Math.sin(G.t*.7)*.06; const cu={}; for (const f in RELAX) cu[f]=RELAX[f].map(v=>v*(1-e*.35)+tw+(G.state==='dying'?.5:0)); poseHand(DEV.hand,cu,.25,.04+e*.04); }
  DEV.t-=dt; if (DEV.t<=0){ DEV.t=.05; drawDevice(); }
}
// ---- riquadro di messa a fuoco della bodycam sul residuo ----
const FOC={ el:$('#focus'), lab:$('#focusL'), v:new THREE.Vector3(), x:0, y:0 };
function updFocus(){
  const tg=G.state==='shift'?G.target:null;
  if (!tg){ FOC.el.classList.add('hide'); return; }
  FOC.v.set(tg.x, tg.fy!==undefined?tg.fy:(tg.wall?tg.y:.05), tg.z).project(camera); if (FOC.v.z>1){ FOC.el.classList.add('hide'); return; }
  const W=gameW(), Hh=gameH(), x=(FOC.v.x+1)/2*W, y=(1-FOC.v.y)/2*Hh, d=Math.hypot(tg.x-P.x,tg.z-P.z), sz=clamp(240/(d+.3),48,175);
  FOC.el.classList.remove('hide'); FOC.el.style.left=(x-sz/2)+'px'; FOC.el.style.top=(y-sz*.4)+'px'; FOC.el.style.width=sz+'px'; FOC.el.style.height=(sz*.8)+'px';
  FOC.el.classList.toggle('on',G.cleaning);
  const bt=bestTool(tg), weak=bt && (TOOLEFF[curTool()][tg.type]??1)<.5, verb=MESS_INFO[tg.type].verb||'pulisci';
  const extra=tg.type==='locker'&&!G.key?'serve la chiave':tg.type==='egg'?`si schiude tra ${Math.max(0,Math.ceil(tg.hatch))} s`:weak?(ownedTools().includes(bt)?`attrezzo giusto: ${KIT_NAME[bt]}`:`attrezzo giusto: ${KIT_NAME[bt]} (FORNITURE)`):'';
  setT(FOC.lab, `${MESS_INFO[tg.type].name} · ${G.cleaning?Math.round((1-tg.hp/tg.max)*100)+'%':'tieni premuto '+verb.toLowerCase()}${extra?' · '+extra:''}`);
  const tb=$('#btnTool'); if (tb) tb.classList.toggle('pulse', !!(weak && ownedTools().includes(bt)));
  FOC.x=x; FOC.y=y;
}
// ---- schermata del titolo dal vivo (nastro VHS) ----
// ---- terminale proiettato sul monitor CRT ----
const SEAT={ k:0, target:0, v:new THREE.Vector3(), c:new THREE.Vector3(), n:new THREE.Vector3(),
  corners:[new THREE.Vector3(-.19,.12,0),new THREE.Vector3(.19,.12,0),new THREE.Vector3(.19,-.12,0),new THREE.Vector3(-.19,-.12,0)] };
function solve8(A,b){ const n=8; for (let i=0;i<n;i++){ let mx=i; for (let r=i+1;r<n;r++) if (Math.abs(A[r][i])>Math.abs(A[mx][i])) mx=r; [A[i],A[mx]]=[A[mx],A[i]]; [b[i],b[mx]]=[b[mx],b[i]];
  for (let r=i+1;r<n;r++){ const f=A[r][i]/A[i][i]; for (let c=i;c<n;c++) A[r][c]-=f*A[i][c]; b[r]-=f*b[i]; } }
  const x=new Array(n).fill(0); for (let i=n-1;i>=0;i--){ let s=b[i]; for (let c=i+1;c<n;c++) s-=A[i][c]*x[c]; x[i]=s/A[i][i]; } return x; }
function homog(w,h,p){ const src=[[0,0],[w,0],[w,h],[0,h]], A=[], b=[];
  for (let i=0;i<4;i++){ const [x,y]=src[i], [u,v]=p[i]; A.push([x,y,1,0,0,0,-u*x,-u*y]); b.push(u); A.push([0,0,0,x,y,1,-v*x,-v*y]); b.push(v); }
  const h8=solve8(A,b); return `matrix3d(${h8[0]},${h8[3]},0,${h8[6]},${h8[1]},${h8[4]},0,${h8[7]},0,0,1,0,${h8[2]},${h8[5]},0,1)`; }
function unbarrel(u,v){ const k=.32*(S.set.body?1:0)+G.danger*.1; let cx=u-.5, cy=v-.5; const sx=cx, sy=cy; for (let i=0;i<4;i++){ const r2=cx*cx+cy*cy, f=(1+k*r2)/(1+k*.22); cx=sx/f; cy=sy/f; } return [cx+.5,cy+.5]; }
function fitTerm(){
  if (!R.scr) return; camera.updateMatrixWorld(); const W=gameW(), Hh=gameH();
  const pts=SEAT.corners.map(c=>{ SEAT.v.copy(c); R.scr.localToWorld(SEAT.v); SEAT.v.project(camera); const [u,v]=unbarrel((SEAT.v.x+1)/2,(SEAT.v.y+1)/2); return [u*W,(1-v)*Hh]; });
  termEl.style.transform=homog(760,480,pts);
}
function seatPose(){ R.scr.getWorldPosition(SEAT.c); SEAT.n.set(0,0,1).transformDirection(R.scr.matrixWorld); return { x:SEAT.c.x+SEAT.n.x*.4, y:SEAT.c.y+.002, z:SEAT.c.z+SEAT.n.z*.4, yaw:Math.atan2(SEAT.n.x,SEAT.n.z) }; }
// ---- ispezione 3D di oggetti e documenti ----
const INS={ g:null, rx:0, ry:0, drag:null, doc:false, pick:null, pickT:0 };
function wrapText(c,text,x,y,mw,lh){ for (const para of String(text).split('\n')){ let line=''; for (const w of para.split(' ')){ const t=line?line+' '+w:w; if (c.measureText(t).width>mw && line){ c.fillText(line,x,y); y+=lh; line=w; } else line=t; } c.fillText(line,x,y); y+=lh; } return y; }
function paperCanvas(w,h,old){ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d');
  g.fillStyle=old?'#d8c49a':'#ebe6d8'; g.fillRect(0,0,w,h); for (let i=0;i<w*h/90;i++){ g.fillStyle=`rgba(${old?'90,60,20':'60,50,40'},${Math.random()*.06})`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
  const gr=g.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,h*.75); gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(1,old?'rgba(70,40,10,.45)':'rgba(60,50,30,.22)'); g.fillStyle=gr; g.fillRect(0,0,w,h); return { c, g }; }
function stain(g,x,y,r,col){ g.fillStyle=col; g.beginPath(); for (let i=0;i<=14;i++){ const a=i/14*6.28, rr=r*(.7+Math.random()*.5); i?g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):g.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr); } g.fill(); for (let i=0;i<8;i++){ g.beginPath(); g.arc(x+(Math.random()-.5)*r*4,y+(Math.random()-.5)*r*4,Math.random()*r*.2,0,7); g.fill(); } }
function canvasTex(c){ const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t; }
function docMesh(title, body, opts={}){
  const { c, g }=paperCanvas(1024,1448,opts.old);
  g.fillStyle='#a3241c'; g.beginPath(); g.arc(96,104,40,0,7); g.fill(); g.fillStyle='#ebe6d8'; g.font='bold 46px serif'; g.textAlign='center'; g.fillText('M',96,120); g.textAlign='left';
  g.fillStyle='#1b1b1b'; g.font='bold 30px "Courier New", monospace'; g.fillText('MERIDIAN SERVIZI INTEGRATI',160,96); g.font='22px "Courier New", monospace'; g.fillText(opts.sub||'Documento interno · uso riservato',160,130);
  g.fillRect(70,160,884,3); g.font='bold 38px "Courier New", monospace'; let y=wrapText(g,title,70,230,884,46)+20;
  g.font='31px "Courier New", monospace'; g.fillStyle='#222'; y=wrapText(g,body,70,y,884,44);
  if (opts.redact) for (let i=0;i<5;i++){ const yy=y+20+i*44; g.fillStyle='#111'; g.fillRect(70,yy-28,200+Math.random()*600,32); }
  if (opts.stamp){ g.save(); g.translate(720,1260); g.rotate(-.22); g.strokeStyle='rgba(176,24,20,.85)'; g.lineWidth=8; g.strokeRect(-190,-60,380,110); g.fillStyle='rgba(176,24,20,.85)'; g.font='bold 62px "Courier New", monospace'; g.textAlign='center'; g.fillText(opts.stamp,0,18); g.restore(); }
  if (opts.blood) stain(g,200+Math.random()*600,900+Math.random()*400,30+Math.random()*30,'rgba(110,8,8,.75)');
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.21,.297,8,8), new THREE.MeshBasicMaterial({ map:canvasTex(c), side:THREE.DoubleSide, color:new THREE.Color(.8,.8,.8) }));
  const p=m.geometry.attributes.position; for (let i=0;i<p.count;i++){ const x=p.getX(i), yy=p.getY(i); p.setZ(i,(opts.old?.012:.004)*Math.sin(x*14+yy*9)); }
  return m;
}
function cardMesh(front, back, w=.086, h=.054){
  const mats=[0,1,2,3].map(()=>M(0xdddddd,.5)); mats.push(new THREE.MeshBasicMaterial({ map:canvasTex(front) })); mats.push(back?new THREE.MeshBasicMaterial({ map:canvasTex(back) }):M(0xeeeeee,.5));
  return new THREE.Mesh(new THREE.BoxGeometry(w,h,.0025), mats);
}
function cardCanvas(draw){ const c=document.createElement('canvas'); c.width=512; c.height=322; const g=c.getContext('2d'); g.fillStyle='#ecebe6'; g.fillRect(0,0,512,322); draw(g); return c; }
function itemModel(i){
  if (ITEMS[i].k) return genItemModel(ITEMS[i],i);
  const g=new THREE.Group(), it=ITEMS[i]; let doc=false;
  if (i===0){ const lab=document.createElement('canvas'); lab.width=512; lab.height=160; const lg=lab.getContext('2d'); lg.fillStyle='#f2efe8'; lg.fillRect(0,0,512,160); lg.fillStyle='#b5261d'; lg.font='bold 34px sans-serif'; lg.textAlign='center'; lg.fillText('IL MIGLIOR PAPÀ',256,70); lg.fillText('DEL MONDO ♥',256,112); lg.strokeStyle='#3a2a20'; lg.lineWidth=3; lg.beginPath(); lg.moveTo(330,0); lg.lineTo(350,60); lg.lineTo(338,100); lg.lineTo(362,160); lg.stroke();
    const cup=new THREE.Mesh(new THREE.CylinderGeometry(.04,.036,.095,32,1,true), new THREE.MeshMatcapMaterial({ matcap:MATCAP, map:canvasTex(lab), side:THREE.DoubleSide })); g.add(cup);
    const bot=new THREE.Mesh(new THREE.CircleGeometry(.036,24), M(0xf0ede6)); bot.rotation.x=PI/2; bot.position.y=-.047; g.add(bot);
    const cof=new THREE.Mesh(new THREE.CircleGeometry(.038,24), M(0x2a1608)); cof.rotation.x=-PI/2; cof.position.y=.03; g.add(cof);
    const h=new THREE.Mesh(new THREE.TorusGeometry(.025,.006,8,20,PI*1.2), M(0xf0ede6)); h.position.x=.045; h.rotation.z=-PI*.6; g.add(h); }
  else if (i===1||i===5){
    const front=cardCanvas(gg=>{ gg.fillStyle=i===1?'#1d5fae':'#a3241c'; gg.fillRect(0,0,512,70); gg.fillStyle='#fff'; gg.font='bold 34px sans-serif'; gg.fillText(i===1?'VISITATORE':'PERSONALE',20,48); gg.fillStyle='#222';
      if (i===1){ gg.font='bold 40px "Courier New", monospace'; gg.fillText('COLLOQUIO',30,160); gg.fillText('ORE 22:00',30,215); gg.font='22px sans-serif'; gg.fillText('Meridian Servizi Integrati',30,280); }
      else { gg.fillStyle='#8a8f96'; gg.fillRect(24,96,150,190); gg.strokeStyle='#ddd'; gg.lineWidth=3; for (let k=0;k<26;k++){ gg.beginPath(); gg.moveTo(24+Math.random()*150,96+Math.random()*190); gg.lineTo(24+Math.random()*150,96+Math.random()*190); gg.stroke(); } gg.fillStyle='#222'; gg.font='bold 30px sans-serif'; gg.fillText('ADDETTO PULIZIE',196,150); gg.font='bold 52px "Courier New", monospace'; gg.fillText('#0031',196,220); stain(gg,420,270,22,'rgba(100,8,8,.8)'); } });
    const back = i===5 ? cardCanvas(gg=>{ gg.fillStyle='#1b1b6a'; gg.font='italic bold 54px "Comic Sans MS", cursive'; gg.save(); gg.translate(256,170); gg.rotate(-.08); gg.textAlign='center'; gg.fillText('NON È VERNICE',0,0); gg.restore(); }) : null;
    g.add(cardMesh(front,back)); const lan=new THREE.Mesh(new THREE.BoxGeometry(.012,.07,.001), M(i===1?0x1d5fae:0x8a1a14)); lan.position.set(0,.06,0); lan.rotation.z=.25; g.add(lan); }
  else if (i===2||i===3){ doc=true; g.add(docMesh(it.name.toUpperCase(), it.d(S), { blood:true, sub:i===2?'Curriculum vitae':'Ufficio Personale · convocazione' })); }
  else if (i===11){ doc=true; g.add(docMesh('CONTRATTO DI FORNITURA · 1891', it.d(S)+'\n\nLa Compagnia Meridiana di Approvvigionamento\ne il Committente, che non ha nome.', { old:true, stamp:'PERPETUO', sub:'Atto originale' })); }
  else if (i===4){ const r=new THREE.Mesh(new THREE.TorusGeometry(.018,.0042,14,48), new THREE.MeshMatcapMaterial({ matcap:MATCAP_M, color:0xe2b44a })); r.scale.set(1,.8,1); g.add(r); }
  else if (i===6){ const scr=document.createElement('canvas'); scr.width=256; scr.height=512; const sg=scr.getContext('2d'); sg.fillStyle='#0d1420'; sg.fillRect(0,0,256,512); sg.fillStyle='#2e7d4f'; sg.fillRect(20,300,216,90); sg.fillStyle='#fff'; sg.font='20px sans-serif'; wrapText(sg,'amore c\'è qualcosa nel cond',30,330,196,26); sg.strokeStyle='rgba(255,255,255,.7)'; sg.lineWidth=2; for (let k=0;k<14;k++){ sg.beginPath(); sg.moveTo(160,140); sg.lineTo(Math.random()*256,Math.random()*512); sg.stroke(); }
    const mats=[0,1,2,3].map(()=>M(0x1a1a1c,.4,.6)); mats.push(new THREE.MeshBasicMaterial({ map:canvasTex(scr) })); mats.push(M(0x111113,.4)); g.add(new THREE.Mesh(new THREE.BoxGeometry(.07,.14,.008),mats)); }
  else if (i===7){ const tg=new THREE.ConeGeometry(.012,.11,14,12); const p=tg.attributes.position; for (let k=0;k<p.count;k++){ const y=p.getY(k); p.setX(k,p.getX(k)+(y+.055)**2*1.8); } tg.computeVertexNormals(); g.add(new THREE.Mesh(tg, M(0xe8e0c8,.3))); }
  else if (i===8){ const lab=document.createElement('canvas'); lab.width=512; lab.height=700; const lg=lab.getContext('2d'); lg.fillStyle='#c9a86a'; lg.fillRect(0,0,512,700); lg.fillStyle='#f2efe6'; lg.fillRect(120,80,280,90); lg.fillStyle='#222'; lg.font='bold 34px "Courier New", monospace'; lg.textAlign='center'; lg.fillText('PROGETTO',260,120); lg.fillText('ORTO',260,160); lg.fillStyle='rgba(176,24,20,.8)'; lg.font='bold 48px "Courier New", monospace'; lg.save(); lg.translate(256,420); lg.rotate(-.2); lg.fillText('RISERVATO',0,0); lg.restore();
    const mats=[0,1,2,3].map(()=>M(0xb89a5e)); mats.push(new THREE.MeshBasicMaterial({ map:canvasTex(lab) })); mats.push(M(0xb89a5e)); g.add(new THREE.Mesh(new THREE.BoxGeometry(.16,.22,.008),mats)); const pp=new THREE.Mesh(new THREE.PlaneGeometry(.15,.2), M(0xefece2)); pp.position.set(.012,.012,-.005); g.add(pp); }
  else if (i===9){ const pg=document.createElement('canvas'); pg.width=512; pg.height=700; const lg=pg.getContext('2d'); lg.fillStyle='#e9e3d0'; lg.fillRect(0,0,512,700); lg.fillStyle='#222'; lg.font='bold 26px "Courier New", monospace'; lg.fillText('REGISTRO CUSTODI',30,46); lg.font='22px "Courier New", monospace';
    const n=S.emp, start=Math.max(1,n-21); for (let k=start;k<=n;k++){ const y=90+(k-start)*27; lg.fillStyle='#222'; lg.fillText(`#${pad(k)}   turno notturno`,30,y); if (k<n){ lg.strokeStyle='#a3241c'; lg.lineWidth=3; lg.beginPath(); lg.moveTo(24,y-8); lg.lineTo(330,y-6); lg.stroke(); } }
    const mats=[0,1,2,3].map(()=>M(0x3a1d14,.6)); mats.push(new THREE.MeshBasicMaterial({ map:canvasTex(pg) })); mats.push(M(0x3a1d14)); g.add(new THREE.Mesh(new THREE.BoxGeometry(.16,.22,.02),mats)); doc=true; }
  else if (i===10){ const sg=new THREE.CylinderGeometry(.05,.05,.004,6); const p=sg.attributes.position; const col=new Float32Array(p.count*3); for (let k=0;k<p.count;k++){ const t=(p.getX(k)+.05)/.1; col[k*3]=.1+.3*t; col[k*3+1]=.05+.25*(1-t); col[k*3+2]=.25+.35*Math.sin(t*3); } sg.setAttribute('color',new THREE.BufferAttribute(col,3));
    const sc=new THREE.Mesh(sg, new THREE.MeshMatcapMaterial({ matcap:MATCAP_M, vertexColors:true })); sc.scale.set(1,1,1.5); sc.rotation.x=PI/2; g.add(sc); }
  return { g, doc };
}
// ---------- modelli generici per la collezione ----------
function photoCanvas(it,i){ const c=document.createElement('canvas'); c.width=512; c.height=600; const g=c.getContext('2d'); const rng=mulberry32(i*31+7);
  g.fillStyle='#ece6d6'; g.fillRect(0,0,512,600); const gr=g.createLinearGradient(0,40,0,460); gr.addColorStop(0,'#3a3a36'); gr.addColorStop(1,'#14120f'); g.fillStyle=gr; g.fillRect(36,36,440,440);
  g.fillStyle='rgba(220,210,180,.12)'; for (let k=0;k<5;k++) g.fillRect(36+rng()*380,120+rng()*200,20+rng()*90,80+rng()*160);
  g.fillStyle='rgba(0,0,0,.75)'; for (let k=0;k<3+Math.floor(rng()*4);k++){ const x=80+rng()*340, h=120+rng()*120; g.beginPath(); g.arc(x,470-h,18,0,7); g.fill(); g.fillRect(x-20,470-h+14,40,h-14); }
  if (it.r==='cursed'||rng()<.5){ g.fillStyle='rgba(0,0,0,.95)'; g.beginPath(); g.ellipse(380,250,30,90,0,0,7); g.fill(); g.fillStyle='rgba(255,220,120,.9)'; g.beginPath(); g.arc(372,200,3,0,7); g.arc(388,200,3,0,7); g.fill(); }
  for (let k=0;k<4000;k++){ g.fillStyle=`rgba(255,255,255,${rng()*.06})`; g.fillRect(36+rng()*440,36+rng()*440,1,1); }
  g.fillStyle='#333'; g.font='italic 26px "Comic Sans MS", cursive'; g.fillText(it.name.slice(0,30),48,540); return c; }
function genItemModel(it,i){
  const g=new THREE.Group(); let doc=false; const rng=mulberry32(i*17+3);
  const gold=new THREE.MeshMatcapMaterial({ matcap:MATCAP_M, color:0xe2b44a }), steel=M(0xc4ccd4,.3,.9), bone=M(0xe8e0c8,.35), dark=M(0x1a1a1c,.5,.3), red=M(0x8a1a14,.5);
  if (it.k==='doc'){ doc=true; g.add(docMesh(it.name.toUpperCase(), it.d(S), { old:it.s>=4, blood:rng()<.6, stamp:it.r==='cursed'?'FIRMATO':it.r==='story'?null:(rng()<.3?'RISERVATO':null), sub:it.r==='story'?'Grafia a mano · carta strappata':undefined })); return { g, doc }; }
  if (it.k==='photo'){ const c=photoCanvas(it,i); const m=new THREE.Mesh(new THREE.BoxGeometry(.1,.117,.002), [0,1,2,3].map(()=>M(0xece6d6)).concat([new THREE.MeshBasicMaterial({ map:canvasTex(c) }), M(0xe8e2d0)])); g.add(m); return { g, doc:false }; }
  if (it.k==='card'){ g.add(cardMesh(cardCanvas(gg=>{ gg.fillStyle='#f3f0e8'; gg.fillRect(0,0,512,322); gg.fillStyle='#a3241c'; gg.fillRect(0,0,512,14); gg.fillStyle='#222'; gg.font='bold 34px serif'; gg.fillText('Dott.ssa R. Valli',30,110); gg.font='24px serif'; gg.fillText('Selezione del Personale',30,150); gg.font='bold 30px "Courier New", monospace'; gg.fillText('☎ '+pad(S.emp)+' '+pad(S.emp*7%10000),30,250); }))); return { g, doc:false }; }
  const o=it.o;
  if (o==='pen'){ const b=new THREE.Mesh(new THREE.CylinderGeometry(.006,.005,.13,14), M(0x101418,.25,.6)); b.rotation.z=PI/2; g.add(b); const c=new THREE.Mesh(new THREE.CylinderGeometry(.0065,.0065,.05,14), gold); c.rotation.z=PI/2; c.position.x=-.05; g.add(c); const n=new THREE.Mesh(new THREE.ConeGeometry(.005,.02,10), gold); n.rotation.z=-PI/2; n.position.x=.075; g.add(n); }
  else if (o==='glasses'){ [-1,1].forEach(s=>{ const r=new THREE.Mesh(new THREE.TorusGeometry(.022,.0025,8,28), dark); r.position.x=s*.027; g.add(r); const l=new THREE.Mesh(new THREE.CircleGeometry(.021,24), new THREE.MeshBasicMaterial({ color:0x9fb3b8, transparent:true, opacity:.25, side:THREE.DoubleSide })); l.position.x=s*.027; g.add(l); }); const br=new THREE.Mesh(new THREE.TorusGeometry(.008,.002,6,12,PI), dark); br.position.y=.006; g.add(br); }
  else if (o==='key'){ const n=it.name.includes('Mazzo')?6:1; for (let k=0;k<n;k++){ const kg=new THREE.Group(); const h=new THREE.Mesh(new THREE.TorusGeometry(.012,.004,8,18), it.r==='rare'?gold:steel); kg.add(h); const sh=new THREE.Mesh(new THREE.BoxGeometry(.005,.05,.003), it.r==='rare'?gold:steel); sh.position.y=-.035; kg.add(sh); for (let t=0;t<3;t++){ const tt=new THREE.Mesh(new THREE.BoxGeometry(.008,.005,.003), sh.material); tt.position.set(.006,-.045+t*.009,0); kg.add(tt); } kg.rotation.z=(k-n/2)*.35; g.add(kg); } }
  else if (o==='tag'||o==='badge'){ const c=cardCanvas(gg=>{ gg.fillStyle=o==='badge'?'#5a4a2a':'#c9b98a'; gg.fillRect(0,0,512,322); gg.fillStyle='#111'; gg.font='bold 44px "Courier New", monospace'; gg.textAlign='center'; gg.fillText(it.name.toUpperCase().slice(0,18),256,170); if (o==='badge'){ gg.fillStyle='rgba(60,90,10,.7)'; for (let k=0;k<30;k++){ gg.beginPath(); gg.arc(Math.random()*512,Math.random()*322,10+Math.random()*40,0,7); gg.fill(); } } }); g.add(cardMesh(c)); }
  else if (o==='toy'){ const fur=M(0x8a6a44,.95); const b=new THREE.Mesh(new THREE.SphereGeometry(.04,16,12), fur); b.scale.y=1.2; g.add(b); const h=new THREE.Mesh(new THREE.SphereGeometry(.03,16,12), fur); h.position.y=.06; g.add(h); [-1,1].forEach(s=>{ const e=new THREE.Mesh(new THREE.SphereGeometry(.012,10,8), fur); e.position.set(s*.022,.085,0); g.add(e); const ey=new THREE.Mesh(new THREE.SphereGeometry(.004,8,6), dark); ey.position.set(s*.01,.065,.027); g.add(ey); const a=new THREE.Mesh(new THREE.SphereGeometry(.015,10,8), fur); a.position.set(s*.045,.01,0); g.add(a); }); const st=new THREE.Mesh(new THREE.TorusGeometry(.015,.002,6,16), red); st.position.set(0,0,.035); g.add(st); }
  else if (o==='ring'){ const r=new THREE.Mesh(new THREE.TorusGeometry(.018,.0045,14,48), gold); g.add(r); if (it.name.includes('sigillo')){ const s=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,.006,7), gold); s.rotation.x=PI/2; s.position.y=.02; g.add(s); } }
  else if (o==='tooth'){ const n=it.name.includes('latte')&&!it.name.includes('gigante')?12:1, sc=it.name.includes('gigante')?2.4:1; for (let k=0;k<n;k++){ const tg=new THREE.ConeGeometry(.006*sc*(n>1?.6:1.4),.03*sc*(n>1?.6:2.4),10,6); const m=new THREE.Mesh(tg,bone); m.position.set(n>1?(k%4-1.5)*.014:0,n>1?(Math.floor(k/4)-1)*.016:0,0); m.rotation.z=(rng()-.5)*.6; g.add(m); } }
  else if (o==='lighter'){ const b=new THREE.Mesh(new THREE.BoxGeometry(.035,.055,.012), steel); g.add(b); const t=new THREE.Mesh(new THREE.BoxGeometry(.035,.015,.012), steel); t.position.y=.036; t.rotation.z=.4; g.add(t); const f=new THREE.Mesh(new THREE.ConeGeometry(.006,.025,8), new THREE.MeshBasicMaterial({ color:new THREE.Color(.3,2.5,.6) })); f.position.y=.055; g.add(f); }
  else if (o==='watch'){ const f=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.008,24), steel); f.rotation.x=PI/2; g.add(f); const d=new THREE.Mesh(new THREE.CircleGeometry(.017,24), M(0xf2efe6)); d.position.z=.0042; g.add(d); [[.012,-.6],[.008,1.1]].forEach(([l,a])=>{ const h=new THREE.Mesh(new THREE.BoxGeometry(.0015,l,.001), dark); h.position.set(Math.sin(a)*l/2,Math.cos(a)*l/2,.005); h.rotation.z=-a; g.add(h); }); [-1,1].forEach(s=>{ const st=new THREE.Mesh(new THREE.BoxGeometry(.016,.035,.003), M(0x3a2414,.8)); st.position.y=s*.035; g.add(st); }); }
  else if (o==='calc'){ const b=new THREE.Mesh(new THREE.BoxGeometry(.09,.12,.02), M(0xd8d0bc,.6)); g.add(b); for (let k=0;k<16;k++){ const kk=new THREE.Mesh(new THREE.BoxGeometry(.014,.012,.006), dark); kk.position.set(-.03+(k%4)*.02,-.045+Math.floor(k/4)*.018,.012); g.add(kk); } const p=new THREE.Mesh(new THREE.PlaneGeometry(.05,.06), M(0xf2f0e8)); p.position.set(0,.085,.0); g.add(p); }
  else if (o==='stamp'){ const h=new THREE.Mesh(new THREE.SphereGeometry(.018,12,10), M(0x5a2a14,.6)); h.position.y=.05; g.add(h); const n=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.04,10), M(0x5a2a14,.6)); n.position.y=.025; g.add(n); const b=new THREE.Mesh(new THREE.BoxGeometry(.06,.012,.03), dark); g.add(b); const r=new THREE.Mesh(new THREE.BoxGeometry(.058,.004,.028), red); r.position.y=-.008; g.add(r); }
  else if (o==='coin'){ const c=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.003,32), gold); c.rotation.x=PI/2; g.add(c); for (let k=0;k<7;k++){ const r=new THREE.Mesh(new THREE.BoxGeometry(.0015,.008,.001), M(0x9a7a2a,.3,.9)); const a=k/7*6.28; r.position.set(Math.sin(a)*.009,Math.cos(a)*.009,.0018); r.rotation.z=-a; g.add(r); } }
  else if (o==='hand'){ const pl=M(0xe0cbb8,.5); const p=new THREE.Mesh(new THREE.BoxGeometry(.05,.06,.018), pl); g.add(p); for (let k=0;k<4;k++){ const f=new THREE.Mesh(new THREE.CapsuleGeometry(.0065,.035,3,8), pl); f.position.set(-.018+k*.012,.05+(k===1||k===2?.005:0),0); g.add(f); } const th=new THREE.Mesh(new THREE.CapsuleGeometry(.007,.028,3,8), pl); th.position.set(.032,.005,0); th.rotation.z=-.7; g.add(th); }
  else if (o==='vial'){ const gl=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,.075,16), new THREE.MeshMatcapMaterial({ matcap:MATCAP, color:0xddeeff, transparent:true, opacity:.35 })); g.add(gl); const lq=new THREE.Mesh(new THREE.CylinderGeometry(.0095,.0095,.05,16), new THREE.MeshBasicMaterial({ color:it.r==='cursed'?new THREE.Color(1.4,.2,.4):new THREE.Color(1.1,.6,.1) })); lq.position.y=-.01; g.add(lq); const cap=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.012,16), red); cap.position.y=.043; g.add(cap); }
  else if (o==='scalpel'){ const h=new THREE.Mesh(new THREE.BoxGeometry(.08,.008,.003), steel); g.add(h); const bl=new THREE.Mesh(new THREE.BoxGeometry(.018,.01,.001), M(0xeeeeee,.1,1)); bl.position.x=.048; bl.rotation.z=.2; g.add(bl); }
  else if (o==='eye'){ const sc=it.name.includes('Settimo')?2.6:1; const e=new THREE.Mesh(new THREE.SphereGeometry(.018*sc,24,18), M(0xf0ece4,.15)); g.add(e); const ir=new THREE.Mesh(new THREE.CircleGeometry(.009*sc,24), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.3,1,.1) })); ir.position.z=.0181*sc; g.add(ir); const pu=new THREE.Mesh(new THREE.PlaneGeometry(.012*sc,.0035*sc), new THREE.MeshBasicMaterial({ color:0x000000 })); pu.position.z=.0183*sc; g.add(pu); }
  else if (o==='tape'){ [-1,1].forEach(s=>{ const r=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.008,28), M(0x2a2420,.5)); r.rotation.x=PI/2; r.position.z=s*.004; g.add(r); }); const h=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.012,12), steel); h.rotation.x=PI/2; g.add(h); }
  else if (o==='lamp'){ const b=new THREE.Mesh(new THREE.CylinderGeometry(.03,.035,.02,16), M(0x3a3a2e,.5,.6)); g.add(b); const gl=new THREE.Mesh(new THREE.SphereGeometry(.03,16,12), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.6,1,.4), transparent:true, opacity:.6 })); gl.position.y=.04; gl.scale.y=1.3; g.add(gl); const t=new THREE.Mesh(new THREE.CylinderGeometry(.02,.03,.015,16), b.material); t.position.y=.085; g.add(t); const hd=new THREE.Mesh(new THREE.TorusGeometry(.025,.002,6,16,PI), b.material); hd.position.y=.1; g.add(hd); }
  else if (o==='heart'){ const wax=it.r==='cursed'?M(0x6a0a08,.3):M(0xe8dcc0,.6); const h=new THREE.Mesh(organic(new THREE.SphereGeometry(.035,20,16),.006,30,i), wax); h.scale.set(1,1.15,.8); g.add(h); [-1,1].forEach(s=>{ const v=new THREE.Mesh(new THREE.CylinderGeometry(.008,.01,.03,10), wax); v.position.set(s*.012,.045,0); g.add(v); }); g.userData.beat=it.r==='cursed'; }
  else if (o==='bell'){ const b=new THREE.Mesh(new THREE.SphereGeometry(.03,20,12,0,PI*2,0,PI/2), gold); b.position.y=.01; g.add(b); const base=new THREE.Mesh(new THREE.CylinderGeometry(.04,.042,.012,24), dark); g.add(base); const btn=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.012,8), gold); btn.position.y=.045; g.add(btn); }
  else { const b=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.05), bone); g.add(b); }
  return { g, doc };
}
function openInspect(kind, i){
  closeInspect(true);
  let obj;
  if (kind==='item'){ obj=itemModel(i); $('#inspT').textContent=ITEMS[i].name; typeInto($('#inspD'), ITEMS[i].d(S)); }
  else { const f=FILES[i]; obj={ g:new THREE.Group(), doc:true }; obj.g.add(docMesh(f.t, f.b, { stamp:'RISERVATO', redact:true, sub:'Fascicolo declassificato' })); $('#inspT').textContent=f.t; const el=$('#inspD'); clearInterval(el._iv); el.textContent='Documento cartaceo. Avvicinati per leggere.'; }
  INS.doc=obj.doc; INS.g=obj.g; INS.rx=INS.doc?0:.3; INS.ry=INS.doc?0:.5;
  INS.g.position.set(INS.doc?-.045:-.03,0,-.3); INS.g.scale.setScalar(INS.doc?.72:2.2); camera.add(INS.g);
  termEl.classList.remove('on'); show($('#insp'),true); $('#insp').classList.toggle('doc',INS.doc); A.itemSting();
}
function closeInspect(silent){ if (INS.g){ camera.remove(INS.g); INS.g.traverse(o=>{ if (o.geometry) o.geometry.dispose(); }); INS.g=null; } show($('#insp'),false); if (!silent && G.state==='terminal') termEl.classList.add('on'); }
function typeInto(el,text){ clearInterval(el._iv); let i=0; el.textContent=''; el._iv=setInterval(()=>{ i+=2; el.textContent=text.slice(0,i); if (i>=text.length) clearInterval(el._iv); if (i%6===0) A.typeClick(); },22); }
{ const ins=$('#insp'); ins.addEventListener('pointerdown',e=>{ if (e.target.closest('button')) return; const [x,y]=gp(e); INS.drag=[x,y]; });
  ins.addEventListener('pointermove',e=>{ if (!INS.drag) return; const [x,y]=gp(e); INS.ry+=(x-INS.drag[0])*.012; INS.rx=clamp(INS.rx+(y-INS.drag[1])*.012,-1.3,1.3); INS.drag=[x,y]; });
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>ins.addEventListener(ev,()=>INS.drag=null));
  $('#inspX').onclick=()=>{ A.uiClick(); closeInspect(); }; }
function showPickup(i){ if (INS.pick){ camera.remove(INS.pick); } const o=itemModel(i); INS.pick=o.g; INS.pick.position.set(.2,-.11,-.4); INS.pick.scale.setScalar(o.doc?.6:1.6); camera.add(INS.pick); INS.pickT=2.8; }
function updInspect(dt){
  if (INS.g){ if (!INS.drag && !INS.doc) INS.ry+=dt*.35; INS.g.rotation.set(INS.rx+(INS.doc?Math.sin(G.t*.7)*.03:0), INS.ry+(INS.doc?Math.sin(G.t*.5)*.04:0), 0); }
  if (INS.pick){ INS.pickT-=dt; INS.pick.rotation.y+=dt*2; INS.pick.rotation.x=.3; const k=clamp(INS.pickT/2.8,0,1); INS.pick.position.y=-.11-(1-Math.min(1,k*4))*.1; if (INS.pickT<=0){ camera.remove(INS.pick); INS.pick=null; } }
}
// ---- sangue sulla lente ----
const LENS={ c:null, tex:null, t:0, active:0 };
function makeLens(){ LENS.c=document.createElement('canvas'); LENS.c.width=256; LENS.c.height=128; LENS.tex=new THREE.CanvasTexture(LENS.c); FXU.tLens.value=LENS.tex; }
function lensBlood(n, big){
  const g=LENS.c.getContext('2d');
  for (let i=0;i<n;i++){ const edge=Math.random(); const x=edge<.5?Math.random()*256:(Math.random()<.5?Math.random()*60:196+Math.random()*60), y=edge<.5?(Math.random()<.5?Math.random()*34:94+Math.random()*34):Math.random()*128, r=(big?7:2.2)+Math.random()*(big?20:6);
    const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(255,255,255,.95)'); gr.addColorStop(.7,'rgba(255,255,255,.75)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.beginPath(); g.ellipse(x,y,r,r*(.55+Math.random()*.6),Math.random()*3,0,7); g.fill();
    if (Math.random()<.45){ g.fillStyle='rgba(255,255,255,.7)'; g.fillRect(x-1,y,2.2,r*(1.5+Math.random()*2.5)); } }
  LENS.active=10; LENS.tex.needsUpdate=true; FXU.uLens.value=1;
}
function updLens(dt){
  if (LENS.active<=0) return; LENS.active-=dt; LENS.t-=dt;
  if (LENS.t<=0){ LENS.t=.12; const g=LENS.c.getContext('2d'); g.globalCompositeOperation='destination-out'; g.fillStyle='rgba(0,0,0,.045)'; g.fillRect(0,0,256,128); g.globalCompositeOperation='source-over'; LENS.tex.needsUpdate=true; }
  if (LENS.active<=0){ LENS.c.getContext('2d').clearRect(0,0,256,128); LENS.tex.needsUpdate=true; FXU.uLens.value=0; }
}
// ---- guanto sull'attrezzo ----
function gloveOn(parent,x,y,z,rx=0,side='r'){
  const gg=new THREE.Group(); gg.position.set(x,y,z); gg.rotation.x=rx; parent.add(gg); gg.userData.side=side;
  const h=makeHand(side, rubberMat()); if (!h) return gg; const sg=side==='l'?-1:1;
  // impugnatura: asse del manico = Y locale; dita che avvolgono verso -X, dorso verso la camera (+Z)
  gg.add(h.root); placeHand(h,_bv4.set(0,0,0),new THREE.Vector3(-sg,0,0),new THREE.Vector3(0,0,1)); poseHand(h,FIST,-.5,0);
  // allinea il pugno al manico misurando le ossa in posa: asse nocche -> Y, centro della presa sull'asse, dorso verso la camera
  const P=n=>{ const v=new THREE.Vector3(); gg.updateMatrixWorld(true); h.B[n].getWorldPosition(v); return gg.worldToLocal(v); };
  const ctr=()=>{ const c=new THREE.Vector3(); ['index','middle','ring','pinky'].forEach(f=>{ c.add(P(f+'-finger-phalanx-proximal')).add(P(f+'-finger-phalanx-distal')); }); return c.multiplyScalar(1/8); };
  const rotAbout=(q,c)=>{ h.root.quaternion.premultiply(q); h.root.position.sub(c).applyQuaternion(q).add(c); };
  { const a=P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize(); rotAbout(new THREE.Quaternion().setFromUnitVectors(a,new THREE.Vector3(0,1,0)), ctr()); }
  { const c=ctr(), w=P('wrist'), d=w.sub(c); d.y=0; d.normalize(); const want=new THREE.Vector3(.9*sg,0,.45).normalize(); const ang=Math.atan2(d.x,d.z)-Math.atan2(want.x,want.z); rotAbout(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-ang), c); }
  { const c=ctr(); h.root.position.x-=c.x; h.root.position.z-=c.z; h.root.position.y-=c.y; }
  { const w=P('wrist'), c=ctr(), dir=w.clone().sub(c).normalize(), up=new THREE.Vector3(0,1,0);
    const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.031,.037,.08,20), rubberMat()); cuff.position.copy(w).addScaledVector(dir,.03); cuff.quaternion.setFromUnitVectors(up,dir); gg.add(cuff);
    const sl=new THREE.Mesh(new THREE.CylinderGeometry(.042,.046,.14,20), sleeveMat()); sl.position.copy(w).addScaledVector(dir,.12); sl.quaternion.setFromUnitVectors(up,dir); gg.add(sl); }
  gg.traverse(o=>{ if (o.isMesh){ o.renderOrder=2; o.castShadow=false; } });
  return gg; }

// ================= CACCIA (tempo scaduto) =================
const HUNT={ rel:-1, st:'off', d:null, q:null, ffT:0, ping:0, stepT:0, clickT:2, breathT:0, spotT:0, lost:0, offMax:0, hx:0, hz:0, yaw:0, jy:0, bit:false, snapped:false, dist:99, spd:0 };
function beginDying(){
  closeKeypad(); G.state='dying'; inRun(false); G.dieT=0; G.beast=false; IN.clean=false; G.cleaning=false; A.setScrub(0,0); endPhone(); G.black=0; G.blackout=false;
  R.doorTarget=0; G.doorLock=true; setRoomLamp(false);
  DIR.patrol=null; G.phantom=0; setGhost(!revealed()); BEAST.g.visible=false; Object.assign(HUNT,{ rel:-1, st:'off', ffT:0, ping:0, stepT:0, clickT:rnd(1.5,3), breathT:0, spotT:0, lost:0, bit:false, snapped:false, dist:99 });
  let mx=0, snd=0;
  if (L.fx){ const near=L.fx.map(f=>[f,Math.hypot(f.x-P.x,f.z-P.z)]).sort((a,b)=>a[1]-b[1]);
    near.forEach(([f,dd],k)=>{ f.offT=.6+Math.hypot(f.x,f.z+.3)*.05+Math.random()*.12; f.offD=false; f.offS=k<7&&dd<14; mx=Math.max(mx,f.offT); }); }
  HUNT.offMax=mx;
  A.klaxon(); A.clunk(.1); vib([200,100,200]);
  toast('BLOCCO DI SICUREZZA · PORTA SIGILLATA','red',2600);
}
function gCell(x,z){ const g=L.rg; return [clamp(Math.floor((x-L.X0)/g.s),0,g.nx-1), clamp(Math.floor((z-L.Z0)/g.s),0,g.nz-1)]; }
function flowField(){
  const g=L.rg, n=g.nx*g.nz; if (!HUNT.d || HUNT.d.length!==n){ HUNT.d=new Int32Array(n); HUNT.q=new Int32Array(n); }
  const d=HUNT.d, q=HUNT.q; d.fill(-1);
  let [pi,pj]=gCell(P.x,P.z), st=pi*g.nz+pj;
  if (!g.seen[st]){ let bd=1e9; for (let a=-4;a<=4;a++) for (let b=-4;b<=4;b++){ const i=pi+a, j=pj+b; if (i<0||j<0||i>=g.nx||j>=g.nz) continue; const c=i*g.nz+j; if (g.seen[c] && a*a+b*b<bd){ bd=a*a+b*b; st=c; } } }
  let h=0, t=0; q[t++]=st; d[st]=0;
  while (h<t){ const c=q[h++], i=(c/g.nz)|0, j=c-i*g.nz, v=d[c]+1;
    if (i>0 && g.seen[c-g.nz] && d[c-g.nz]<0){ d[c-g.nz]=v; q[t++]=c-g.nz; }
    if (i<g.nx-1 && g.seen[c+g.nz] && d[c+g.nz]<0){ d[c+g.nz]=v; q[t++]=c+g.nz; }
    if (j>0 && g.seen[c-1] && d[c-1]<0){ d[c-1]=v; q[t++]=c-1; }
    if (j<g.nz-1 && g.seen[c+1] && d[c+1]<0){ d[c+1]=v; q[t++]=c+1; } }
}
function cellXZ(c){ const g=L.rg, i=(c/g.nz)|0, j=c-i*g.nz; return [L.X0+(i+.5)*g.s, L.Z0+(j+.5)*g.s]; }
function downhill(x,z,steps){
  const g=L.rg, d=HUNT.d; let [i,j]=gCell(x,z), c=i*g.nz+j;
  if (d[c]<0){ let bd=1e9, bc=c; for (let a=-3;a<=3;a++) for (let b=-3;b<=3;b++){ const ii=i+a, jj=j+b; if (ii<0||jj<0||ii>=g.nx||jj>=g.nz) continue; const cc=ii*g.nz+jj; if (d[cc]>=0 && a*a+b*b<bd){ bd=a*a+b*b; bc=cc; } } c=bc; }
  for (let s=0;s<steps;s++){ const ci=(c/g.nz)|0, cj=c-ci*g.nz; let best=c, bv=d[c];
    for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++){ if (!a&&!b) continue; const ii=ci+a, jj=cj+b; if (ii<0||jj<0||ii>=g.nx||jj>=g.nz) continue; const cc=ii*g.nz+jj; if (d[cc]<0) continue;
      if (a&&b && (d[ci*g.nz+jj]<0 || d[ii*g.nz+cj]<0)) continue; const v=d[cc]+(a&&b?.4:0); if (v<bv){ bv=v; best=cc; } }
    if (best===c) break; c=best; }
  return cellXZ(c);
}
function huntSpawn(){
  flowField(); const d=HUNT.d; let best=-1, bs=-1e9;
  for (let c=0;c<d.length;c++){ const v=d[c]; if (v<0) continue; const sc=(v<=84?v:84-(v-84)*.6)+Math.random()*6; if (sc>bs){ const [x,z]=cellXZ(c); if (v>20 && los(x,z,P.x,P.z) && v<60) continue; bs=sc; best=c; } }
  return best<0 ? [P.x-Math.sin(P.yaw)*12, P.z-Math.cos(P.yaw)*12] : cellXZ(best);
}
function inFlash(x,y,z){ _bv1.set(x,y,z).sub(camera.position); const l=_bv1.length(); camera.getWorldDirection(_bv2); return _bv1.dot(_bv2)/(l||1)>.93; }
function updHunt(dt){
  const H=HUNT; G.dieT+=dt;
  if (!G.blackout && G.dieT>H.offMax+.15){ G.blackout=true; A.powerDown(); vib([80]); }
  if (H.rel<0 && G.dieT>H.offMax+1.5){
    H.rel=0; H.st='emerge'; [H.hx,H.hz]=huntSpawn(); A.hatchAt(H.hx,H.hz);
    for (let k=0;k<2;k++){ const a=Math.random()*PI*2; A.screamAt(H.hx+Math.cos(a)*6,H.hz+Math.sin(a)*6,380+Math.random()*160,1.6+Math.random(),.32); }
    toast('CONTENIMENTO APERTO','red',2400);
  }
  const b=BEAST.g.position;
  if (H.rel>=0){
    H.rel+=dt;
    if (H.st==='emerge'){ if (H.rel>1.7){ b.set(H.hx,0,H.hz); BEAST.lx=H.hx; BEAST.lz=H.hz; BEAST.rise=1; H.yaw=Math.atan2(P.x-H.hx,P.z-H.hz); BEAST.g.rotation.y=H.yaw; BEAST.g.visible=true; G.beast=true; A.roarAt(H.hx,H.hz,2.8,1); H.st='hunt'; H.ffT=0; } }
    else if (H.st!=='off'){
      const dx=P.x-b.x, dz=P.z-b.z, dist=Math.hypot(dx,dz); H.dist=dist;
      H.ffT-=dt; if (H.ffT<=0){ H.ffT=.22; if (G.bait) flowFrom(G.bait.x,G.bait.z); else flowField(); }
      const see = !G.bait && dist<14 && los(b.x,b.z,P.x,P.z);
      // ingaggio: se lo vede (o lo illumini tu) si alza, urla e carica
      if (H.st==='hunt' && see && (dist<6.5-lv('quiet')*.9 || (dist<12 && inFlash(b.x,1.2,b.z)))){ H.st='spot'; H.spotT=0; A.screechAt(b.x,b.z,.95); A.stinger(); vib([250,60,420]); FXU.uGlitch.value=.9; G.shake=Math.max(G.shake,.14); }
      if (H.st==='hunt' && H.rel>36 && !G.bait){ // non si nasconde nessuno per sempre
        flowField(); const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw); for (const r of [5,4,6,3.2]){ const x=P.x-fx*r, z=P.z-fz*r, [i,j]=gCell(x,z); if (HUNT.d[i*L.rg.nz+j]>=0){ b.set(x,0,z); BEAST.lx=x; BEAST.lz=z; break; } }
        H.st='charge'; A.screechAt(b.x,b.z,1); vib([300]); }
      let spd=0, tx=P.x, tz=P.z;
      if (H.st==='spot'){ H.spotT+=dt; if (H.spotT>.9){ H.st='charge'; H.lost=0; A.roarAt(b.x,b.z,1.4,.9); } }
      else { if (G.bait && Math.hypot(G.bait.x-b.x,G.bait.z-b.z)<1.2){ tx=G.bait.x; tz=G.bait.z; } else if (!(see || dist<1.8)){ [tx,tz]=downhill(b.x,b.z,4); if (!los(b.x,b.z,tx,tz)) [tx,tz]=downhill(b.x,b.z,1); }
        if (H.st==='charge'){ spd=6.3; if (!see){ H.lost+=dt; if (H.lost>3){ H.st='hunt'; } } else H.lost=0; }
        else spd=2.6+Math.min(1.6,H.rel/22)+(dist>16?1.4:0)+(Math.random()<.004?-2.6:0);
        if (G.bait && Math.hypot(G.bait.x-b.x,G.bait.z-b.z)<1.2) spd=0; else if (G.bait) spd=Math.max(spd,4); }
      const ty=Math.atan2(tx-b.x,tz-b.z); let da=((ty-H.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI; H.yaw+=da*Math.min(1,dt*(H.st==='charge'?10:6));
      if (H.st==='spot'){ const fy=Math.atan2(dx,dz); let d2=((fy-H.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI; H.yaw+=d2*Math.min(1,dt*12); }
      H.spd=lerp(H.spd,spd,Math.min(1,dt*(spd>H.spd?3:8)));
      const tl=Math.hypot(tx-b.x,tz-b.z), step=Math.min(H.spd*dt, tl+.01), mvx=Math.sin(H.yaw), mvz=Math.cos(H.yaw);
      const turnK=clamp(1-Math.abs(da)/1.6,.25,1); b.x+=mvx*step*turnK; b.z+=mvz*step*turnK; if (L.col){ const [cx,cz]=collideList(b.x,b.z,.38,L.col); b.x=cx; b.z=cz; }
      BEAST.g.rotation.y=H.yaw;
      animBeast(dt, H.st==='spot'?'spot':H.st==='charge'?'charge':'crawl');
      // suoni: artigli sul pavimento, schiocchi, respiro, tracker
      H.stepT-=dt*H.spd; if (H.stepT<=0){ H.stepT=H.st==='charge'?.55:.42; A.clawAt(b.x+rnd(-.4,.4),b.z+rnd(-.4,.4),H.st==='charge'?.5:.3); if (H.st==='charge') A.thumpAt(b.x,b.z,.35); }
      H.clickT-=dt; if (H.clickT<=0 && H.st!=='charge'){ H.clickT=rnd(2.2,5); A.clickAt(b.x,b.z+0,.55+Math.max(0,(8-dist)/8)*.4); }
      H.breathT-=dt; if (H.breathT<=0 && dist<7){ H.breathT=1.6; A.breathAt(b.x,b.z,1.4); }
      H.ping-=dt; if (H.ping<=0){ H.ping=clamp(dist/13,.14,1.3); A.trackPing(1-clamp(dist/20,0,1)); }
      G.danger=lerp(G.danger, .5+clamp(1-dist/14,0,1)*.5, dt*2);
      if (dist<1.15 && H.st!=='spot' && !(G.bait && dist>.8)) startJump();
    }
  } else G.danger=lerp(G.danger,.35,dt*2);
}
function startJump(){
  if (S.msgs.includes('truth') && !(S.endings||[]).includes('vero') && G.state==='dying'){ trueEnding(); return; }
  const b=BEAST.g.position, H=HUNT; G.state='jump'; G.jumpT=0; H.jy=Math.atan2(-(b.x-P.x),-(b.z-P.z)); H.bit=false; H.snapped=false; BEAST.open=Math.max(BEAST.open,.9);
  A.screechAt(b.x,b.z,1); A.roar(A.AU.sfx,0,1.6,1); vib([300,60,500]); FXU.uGlitch.value=.35;
}
function updJump(dt){
  const H=HUNT, t=(G.jumpT+=dt);
  let da=((H.jy-P.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI; P.yaw+=da*Math.min(1,dt*16); P.pitch=lerp(P.pitch,.14,Math.min(1,dt*9));
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw), dd=t<.45?lerp(2.2,1.7,t/.45):lerp(1.7,.95,clamp((t-.45)/.14,0,1));
  BEAST.g.position.set(P.x+fx*dd, clamp(1.62-BEAST.headY+.04,-.7,.2), P.z+fz*dd); faceBeast(); animBeast(dt,'lunge');
  G.shake=t<.45?.035:.25; G.danger=.75;
  { const l=POOL[0].l; l.position.set(P.x-fx*.2,2.1,P.z-fz*.2); l.color.setRGB(1,.75,.6); l.intensity=1.1*(Math.random()<.15?.2:1); }
  if (BEAST.ghost && t>.14 && !G.cutBlack){ G.cutBlack=true; }
  if (t>.55 && !H.bit){ H.bit=true; A.biteAt(); A.stinger(); vib([500,80,700]); lensBlood(28,true); G.flash=.45; FXU.uGlitch.value=.9; }
  if (t>.5 && !H.snapped){ H.snapped=true; G.snapReq=true; }
  if (t>1.05 && H.snapped && !G.snapReq){ BEAST.g.visible=false; showDeath(); }
}
// ---- fermo immagine della bodycam per la schermata di morte ----
const SNAP={ c:document.createElement('canvas'), ok:false };
function takeSnap(){ const c=SNAP.c, src=renderer.domElement; c.width=Math.min(640,src.width); c.height=Math.max(1,Math.round(c.width*src.height/src.width)); try { c.getContext('2d').drawImage(src,0,0,c.width,c.height); SNAP.ok=true; } catch(e){ SNAP.ok=false; } }
const DEATH_NOTES=['Il materiale verrà trattato dal turno successivo.','Nessun reclamo da parte del cliente.','Attrezzatura recuperata integra. Sanificazione a carico del fondo dipendenti.','Pratica chiusa senza ulteriori accertamenti.','Il cliente ringrazia per la collaborazione.'];
function showDeath(){
  G.state='dead'; fade(false);
  const old=S.emp, d=$('#dead'), note=DEATH_NOTES[(S.deaths+S.shifts)%DEATH_NOTES.length], camT=(H.camTxt&&H.camTxt.textContent)||'CAM-'+pad(old);
  const rows=[['DIPENDENTE','#'+pad(old)],['PIANO',SECT[S.sector].name],['TURNO N.',String(S.shifts+1)],['USCITA','NON REGISTRATA'],['COMPENSO MATURATO','₡ '+fmt(G.pend)+' · TRATTENUTO'],['EFFETTI PERSONALI','nessuno recuperato'],['CAUSA','permanenza oltre l\'orario di servizio']];
  d.className='ov rip';
  d.innerHTML=`<canvas id="dcv" width="640" height="360"></canvas><div id="drep" class="paper"><div class="ph"><b>MERIDIAN</b><i>SERVIZI INTEGRATI</i><span>MOD. R-7 · CESSAZIONE DEL RAPPORTO</span></div>
<div class="prows">${rows.map(([k,v])=>`<div class="pr"><span>${k}</span><em data-v="${v}"></em></div>`).join('')}</div>
<div class="pnote"><span>NOTE DELL'UFFICIO</span><em data-v="${note}"></em></div><div class="pstamp">CONTRATTO<br>RISOLTO</div>
<div class="pfoot">Postazione riassegnata al Dipendente #${pad(old+1)} · Firma del responsabile: <u>illeggibile</u></div></div>
<button class="vhsb" id="btnCont">◀◀ RIAVVOLGI IL NASTRO</button>`;
  show(d,true); show(H.hud,false);
  A.staticNoise(1.8); A.flatline(0); A.crtOff(1.8);
  // --- fermo immagine che si disfa ---
  const cv=$('#dcv'); cv.width=640; cv.height=Math.max(240,Math.round(640*(cv.clientHeight||360)/(cv.clientWidth||640))); const g=cv.getContext('2d'), W=640, Hh=cv.height, nz=document.createElement('canvas'); nz.width=160; nz.height=90; const ng=nz.getContext('2d'), nimg=ng.createImageData(160,90);
  const t0=performance.now(), snap=SNAP.ok?SNAP.c:null;
  (function draw(){ if (!cv.isConnected) return; requestAnimationFrame(draw); const t=(performance.now()-t0)/1000;
    for (let k=0;k<nimg.data.length;k+=4){ const v=Math.random()*255; nimg.data[k]=nimg.data[k+1]=nimg.data[k+2]=v; nimg.data[k+3]=255; } ng.putImageData(nimg,0,0);
    g.globalAlpha=1; g.fillStyle='#000'; g.fillRect(0,0,W,Hh);
    if (t<2.15){
      const k=clamp((t-.45)/1.2,0,1)**1.3; let sx=1, sy=1;
      if (t>1.8){ const q=(t-1.8)/.3; sy=Math.max(.006,1-q*1.25); if (q>.8) sx=Math.max(0,1-(q-.8)*5); }
      g.save(); g.translate(W/2,Hh/2); g.scale(sx,sy); g.translate(-W/2,-Hh/2);
      if (snap){ const n=30, roll=t>.6?((t-.6)*Hh*1.4*k)%Hh:0;
        for (let i=0;i<n;i++){ const y=i*Hh/n, sy0=((y+roll)%Hh)/Hh*snap.height, off=Math.random()<.1+k*.6?(Math.random()-.5)*W*(.012+.3*k):0;
          g.drawImage(snap,0,sy0,snap.width,snap.height/n,off,y,W,Hh/n+1);
          if (k>.2 && Math.random()<.3*k){ g.globalCompositeOperation='lighter'; g.globalAlpha=.35; g.drawImage(snap,0,sy0,snap.width,snap.height/n,off+8*k,y,W,Hh/n+1); g.globalAlpha=1; g.globalCompositeOperation='source-over'; } }
        g.globalCompositeOperation='multiply'; g.fillStyle=`rgb(255,${255-190*k|0},${255-200*k|0})`; g.fillRect(0,0,W,Hh); g.globalCompositeOperation='source-over';
      }
      g.globalAlpha=snap?.15+k*.6:.9; g.drawImage(nz,0,0,W,Hh); g.globalAlpha=1;
      if (Math.random()<.4){ g.fillStyle='rgba(255,255,255,.5)'; const by=Math.random()*Hh; g.fillRect(0,by,W,2+Math.random()*10); }
      // OSD bodycam
      g.font='20px "Share Tech Mono", monospace'; g.textAlign='left'; g.fillStyle='#fff';
      if (t<.9){ if ((t*4|0)%2) { g.fillStyle='#ff2a1a'; g.beginPath(); g.arc(26,28,7,0,7); g.fill(); } g.fillStyle='#fff'; g.fillText(camT,42,35); }
      else { g.fillText('■ STOP',22,35); g.fillStyle='#ff4a3a'; g.fillText('ERRORE TESTINA VIDEO',22,62); }
      // traccia cardiaca dal TRACK-7
      g.strokeStyle='#46ff8c'; g.lineWidth=2; g.beginPath(); const yb=Hh-40;
      for (let x=0;x<=W;x+=4){ const tt=x/W*1.6; let y=yb; if (tt<Math.min(t,1.6)){ if (tt<.9){ const p=(tt*2.2)%1; y-= p>.42&&p<.48?(p<.45?60:-25):0; } } else break; g.lineTo(x,y); }
      g.stroke();
      g.restore();
      if (t>1.8){ const q=(t-1.8)/.35; g.fillStyle=`rgba(255,255,255,${clamp(1-q,0,1)})`; g.fillRect(W/2-W/2*Math.max(0,1-(q-.6)*2.5),Hh/2-1.5,W*Math.max(0,1-(q-.6)*2.5),3); }
    } else { g.globalAlpha=.07; g.drawImage(nz,0,0,W,Hh); g.globalAlpha=1; g.fillStyle='rgba(255,255,255,.55)'; g.font='18px "Share Tech Mono", monospace'; g.fillText('■ STOP   '+camT.replace(/^.*·\s*/,''),22,34); }
  })();
  // --- rapporto cartaceo ---
  setTimeout(()=>{ const p=$('#drep'); if (!p) return; p.classList.add('on'); A.uiClick();
    const ems=[...p.querySelectorAll('em')]; let i=0, ch=0;
    const iv=setInterval(()=>{ if (!p.isConnected){ clearInterval(iv); return; } const e=ems[i]; if (!e){ clearInterval(iv); setTimeout(()=>{ p.classList.add('stamped'); A.stampHit(); vib([90]); setTimeout(()=>$('#btnCont')&&$('#btnCont').classList.add('on'),600); },350); return; }
      const v=e.dataset.v; ch+=2; e.textContent=v.slice(0,ch); if (ch%4===0) A.typeClick(); if (ch>=v.length){ i++; ch=0; } },22);
  },2500);
  $('#btnCont').onclick=()=>{
    A.uiClick();
    S.deaths++; S.emp++; S.sen=0; S.noItem++;
    S.report={ dead:true, old, emp:S.emp, lost:G.pend }; checkAch();
    save(); show(d,false); d.className='ov hide'; d.innerHTML=''; respawn(); checkMsgs(true); FXU.uGlitch.value=1.2; A.rewind(); toast('◀◀ riavvolgimento nastro · nuovo dipendente #'+pad(S.emp),'red',2200); setTimeout(()=>openTerm('turno'),1500);
  };
}

// ================= MENU: INGRESSO DEL PERSONALE =================
// Il menu è il posto dove si timbra: si prende il proprio cartellino dalla rastrelliera e lo si infila nel marcatempo.
// La bacheca contiene le regolazioni (modulo cartaceo), il regolamento e i riconoscimenti. Poi la porta si sblocca.
const ENT={ g:null, built:false, phase:'idle', t:0, lx:0, ly:0, drag:null, card:null, home:new THREE.Vector3(), slot:new THREE.Vector3(), door:null, doorA:0, clockC:null, clockTex:null, hits:[], tap:false, cctv:null, tubeT:0, walk:0 };
const ENT_O=new THREE.Vector3(0,0,-200);
function entTex(w,h,fn){ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); fn(g,w,h); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; t.userData.c=c; return t; }
function cardTex(n, own, dead){
  return entTex(256,512,(g,w,h)=>{
    g.fillStyle=own?'#e9dcb6':'#ddd0ab'; g.fillRect(0,0,w,h); for (let i=0;i<900;i++){ g.fillStyle=`rgba(80,60,30,${Math.random()*.08})`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    g.fillStyle='#8a1d17'; g.fillRect(0,0,w,46); g.fillStyle='#f3ead2'; g.font='bold 22px "Courier New",monospace'; g.textAlign='center'; g.fillText('MERIDIAN',w/2,30);
    g.fillStyle='#2a241b'; g.font='14px "Courier New",monospace'; g.fillText('CARTELLINO PRESENZE',w/2,68); g.font='bold 40px "Courier New",monospace'; g.fillText('#'+pad(n),w/2,116);
    g.strokeStyle='rgba(40,30,20,.5)'; g.lineWidth=1; for (let r=0;r<14;r++){ const y=140+r*24; g.beginPath(); g.moveTo(16,y); g.lineTo(w-16,y); g.stroke(); }
    g.beginPath(); g.moveTo(w/2,140); g.lineTo(w/2,140+13*24); g.stroke();
    g.font='13px "Courier New",monospace'; g.textAlign='left'; g.fillStyle='#55331a'; g.fillText('ENTRATA',24,134); g.fillText('USCITA',w/2+8,134);
    const rows = own ? Math.min(12,S.shifts) : 3+((n*7)%9);
    g.fillStyle='rgba(40,40,110,.8)'; g.font='15px "Courier New",monospace'; for (let r=0;r<rows;r++){ g.fillText('21:5'+((n+r)%10),26,158+r*24); if (!dead || r<rows-1) g.fillText('0'+(5+(r%3))+':0'+((n*r)%10),w/2+12,158+r*24); }
    if (dead){ g.save(); g.translate(w/2,300); g.rotate(-.5); g.strokeStyle='rgba(170,20,16,.85)'; g.lineWidth=5; g.strokeRect(-96,-30,192,60); g.fillStyle='rgba(170,20,16,.85)'; g.font='bold 34px "Courier New",monospace'; g.textAlign='center'; g.fillText('CESSATO',0,12); g.restore(); }
    if (own){ g.fillStyle='rgba(20,20,20,.75)'; g.font='bold 15px "Courier New",monospace'; g.textAlign='center'; g.fillText(S.shifts?'TURNO N. '+(S.shifts+1):'NUOVO ASSUNTO',w/2,h-20); }
  });
}
function noteTex(title, lines, opt={}){
  return entTex(512,680,(g,w,h)=>{ g.fillStyle=opt.bg||'#ece6d6'; g.fillRect(0,0,w,h); for (let i=0;i<1600;i++){ g.fillStyle=`rgba(60,50,30,${Math.random()*.06})`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    const gr=g.createRadialGradient(w/2,h/2,h*.25,w/2,h/2,h*.75); gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(70,50,20,.3)'); g.fillStyle=gr; g.fillRect(0,0,w,h);
    g.fillStyle=opt.ink||'#1c1a17'; g.textAlign='center'; g.font='bold 40px "Courier New",monospace'; g.fillText(title,w/2,80); g.fillRect(40,100,w-80,4);
    g.font='26px "Courier New",monospace'; let y=150; for (const l of lines){ g.fillText(l,w/2,y); y+=40; }
    if (opt.photo){ g.fillStyle='#2b2b2b'; g.fillRect(w/2-110,180,220,260); g.fillStyle='#4d4a44'; g.beginPath(); g.arc(w/2,280,62,0,7); g.fill(); g.fillRect(w/2-90,350,180,90); g.fillStyle='rgba(0,0,0,.35)'; for (let i=0;i<40;i++) g.fillRect(w/2-110,180+Math.random()*260,220,2); }
    if (opt.stamp){ g.save(); g.translate(w*.68,h*.82); g.rotate(-.25); g.strokeStyle='rgba(170,20,16,.8)'; g.lineWidth=6; g.strokeRect(-120,-36,240,72); g.fillStyle='rgba(170,20,16,.8)'; g.font='bold 36px "Courier New",monospace'; g.fillText(opt.stamp,0,12); g.restore(); }
    g.fillStyle='#b8221c'; g.beginPath(); g.arc(w/2,24,12,0,7); g.fill(); });
}
function clockDraw(){
  const c=ENT.clockTex.userData.c, g=c.getContext('2d'), w=c.width, h=c.height, d=new Date();
  g.fillStyle='#061008'; g.fillRect(0,0,w,h);
  const blink=(G.t*2|0)%2, ph=ENT.phase;
  g.fillStyle='#7dff9c'; g.shadowColor='#7dff9c'; g.shadowBlur=10; g.textAlign='center';
  g.font='bold 64px "Share Tech Mono",monospace'; g.fillText(String(d.getHours()).padStart(2,'0')+(blink?':':' ')+String(d.getMinutes()).padStart(2,'0'),w/2,78);
  g.font='22px "Share Tech Mono",monospace'; g.shadowBlur=6;
  const msg = ph==='insert'||ph==='punched' ? 'ENTRATA REGISTRATA' : ph==='open'||ph==='walk' ? 'BUON LAVORO #'+pad(S.emp) : (blink?'INSERIRE CARTELLINO':'');
  g.fillText(msg,w/2,118); g.shadowBlur=0; g.fillStyle='rgba(0,0,0,.25)'; for (let y=0;y<h;y+=3) g.fillRect(0,y,w,1);
  ENT.clockTex.needsUpdate=true;
}
function buildEntrance(){
  if (ENT.built) return; ENT.built=true;
  const g=new THREE.Group(); g.position.copy(ENT_O); scene.add(g); ENT.g=g;
  const E=ENVTEX, std=(t,rep,col,o={})=>{ const mk=x=>{ if (!x) return null; const y=x.clone(); y.needsUpdate=true; y.repeat.set(rep[0],rep[1]); return y; };
    return new THREE.MeshStandardMaterial(Object.assign({ map:t?mk(t.c):null, normalMap:t?mk(t.n):null, roughnessMap:t?mk(t.rg):null, color:col||0xffffff, roughness:1, metalness:0, envMapIntensity:.5 }, o)); };
  const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0,par=g)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.castShadow=m.receiveShadow=true; par.add(m); return m; };
  // stanza: muro di fronte, pareti, pavimento, soffitto
  add(new THREE.PlaneGeometry(4.4,3), std(E.concrete_wall_006,[2.2,1.5],0xb8b2a6), 0,1.5,-1.65);
  add(new THREE.PlaneGeometry(4,3), std(E.concrete_wall_006,[2,1.5],0x9d978c), -2.1,1.5,.2, 0,PI/2,0);
  add(new THREE.PlaneGeometry(4,3), std(E.concrete_wall_006,[2,1.5],0x9d978c), 2.1,1.5,.2, 0,-PI/2,0);
  add(new THREE.PlaneGeometry(4.4,4), std(E.concrete_floor_worn_001,[2.2,2],0x8a857c,{roughness:.7}), 0,0,.2, -PI/2,0,0);
  add(new THREE.PlaneGeometry(4.4,4), std(null,[1,1],0x1a1a1a), 0,2.7,.2, PI/2,0,0);
  // fascia di vernice e scritte sul muro
  add(new THREE.PlaneGeometry(4.4,.9), std(null,[1,1],0x3d4a3a,{roughness:.6}), 0,.45,-1.64);
  const sten=entTex(1024,256,(c,w,h)=>{ c.fillStyle='rgba(0,0,0,0)'; c.clearRect(0,0,w,h); c.fillStyle='rgba(225,220,205,.85)'; c.font='bold 92px "Courier New",monospace'; c.textAlign='left'; c.fillText('INGRESSO PERSONALE',20,120); c.font='bold 46px "Courier New",monospace'; c.fillStyle='rgba(200,40,30,.85)'; c.fillText('VIETATO L\'ACCESSO AI NON AUTORIZZATI',22,200); });
  add(new THREE.PlaneGeometry(1.7,.42), new THREE.MeshStandardMaterial({ map:sten, transparent:true, roughness:.9 }), -.55,2.25,-1.635);
  // marcatempo
  const ck=new THREE.Group(); ck.position.set(-.35,1.42,-1.56); g.add(ck);
  const sh=new THREE.Shape(); const W=.34,H=.44,r=.03; sh.moveTo(-W/2+r,-H/2); sh.lineTo(W/2-r,-H/2); sh.quadraticCurveTo(W/2,-H/2,W/2,-H/2+r); sh.lineTo(W/2,H/2-r); sh.quadraticCurveTo(W/2,H/2,W/2-r,H/2); sh.lineTo(-W/2+r,H/2); sh.quadraticCurveTo(-W/2,H/2,-W/2,H/2-r); sh.lineTo(-W/2,-H/2+r); sh.quadraticCurveTo(-W/2,-H/2,-W/2+r,-H/2);
  add(new THREE.ExtrudeGeometry(sh,{ depth:.14, bevelEnabled:true, bevelThickness:.01, bevelSize:.01, bevelSegments:3 }), new THREE.MeshStandardMaterial({ color:0xb9ac8c, roughness:.45, metalness:.35 }), 0,0,-.02,0,0,0,ck);
  add(new THREE.BoxGeometry(.26,.06,.1), new THREE.MeshStandardMaterial({ color:0x111111, roughness:.6 }), 0,.235,.06,0,0,0,ck); // bocca della fessura
  add(new THREE.BoxGeometry(.2,.012,.03), new THREE.MeshBasicMaterial({ color:0x000000 }), 0,.266,.06,0,0,0,ck);
  ENT.clockTex=entTex(320,140,()=>{}); clockDraw();
  ENT.clockScr=add(new THREE.PlaneGeometry(.24,.105), new THREE.MeshBasicMaterial({ map:ENT.clockTex, color:new THREE.Color(1.4,1.4,1.4) }), 0,.09,.131,0,0,0,ck);
  const lab=entTex(512,256,(c,w,h)=>{ c.fillStyle='#b9ac8c'; c.fillRect(0,0,w,h); c.fillStyle='#2a2218'; c.textAlign='center'; c.font='bold 46px "Courier New",monospace'; c.fillText('MERIDIAN',w/2,70); c.font='26px "Courier New",monospace'; c.fillText('RILEVAZIONE PRESENZE',w/2,112); c.fillStyle='#a3241c'; c.font='bold 30px "Courier New",monospace'; c.fillText('▲ CARTELLINO ▲',w/2,190); });
  add(new THREE.PlaneGeometry(.26,.13), new THREE.MeshStandardMaterial({ map:lab, roughness:.6 }), 0,-.11,.131,0,0,0,ck);
  ENT.led=add(new THREE.SphereGeometry(.008,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.2,.1) }), .13,.18,.13,0,0,0,ck);
  ENT.ck=ck; ENT.slot.set(-.35,1.42+.29,-1.56+.06).add(ENT_O);
  // rastrelliera dei cartellini
  const rk=new THREE.Group(); rk.position.set(-1.05,1.38,-1.6); g.add(rk); const mm=new THREE.MeshStandardMaterial({ color:0x6c6f72, roughness:.5, metalness:.7 });
  add(new THREE.BoxGeometry(.5,.92,.02),mm,0,0,0,0,0,0,rk);
  const cards=[]; for (let col=0;col<2;col++) for (let row=0;row<6;row++){ const n=31+col*6+row, y=.36-row*.145, x=-.12+col*.24;
    add(new THREE.BoxGeometry(.2,.03,.05),mm,x,y-.05,.03,0,0,0,rk);
    const own = false, dead = n<S.emp;
    if (n>=S.emp) continue;
    const ctx2=cardTex(own?S.emp:n,own,dead); const cm=add(new THREE.PlaneGeometry(.075,.15), new THREE.MeshStandardMaterial({ map:ctx2, roughness:.8, side:THREE.DoubleSide, emissiveMap:own?ctx2:null, emissive:new THREE.Color(0,0,0) }), x,y+.03+(own?.075:0),.045+(own?.012:0),own?-.18:-.08,0,own?.12:(Math.random()-.5)*.06,rk);
    if (own){ ENT.card=cm; cm.castShadow=false; }
    cards.push(cm); }
  { const ct=cardTex(S.emp,true,false); ENT.card=add(new THREE.PlaneGeometry(.075,.15), new THREE.MeshStandardMaterial({ map:ct, emissiveMap:ct, emissive:new THREE.Color(0,0,0), roughness:.8, side:THREE.DoubleSide }), .33,.18,.07,-.1,0,-.1,rk); ENT.card.scale.setScalar(1.45); ENT.card.castShadow=false;
    add(new THREE.BoxGeometry(.14,.025,.06), new THREE.MeshStandardMaterial({ color:0x8a8d90, roughness:.4, metalness:.8 }), .33,.06,.05,0,0,0,rk); }
  ENT.card.userData.act='card'; ENT.hits.push(ENT.card);
  // bersagli larghi: tutta la rastrelliera e il marcatempo
  const rb=rk.children[0]; rb.userData.act='card'; ENT.hits.push(rb); ENT.ck.children[0].userData.act='card'; ENT.hits.push(ENT.ck.children[0]);
  // etichetta "TU" e cartellino fantasma che mostra il gesto
  { const tag=entTex(256,128,(c,w,h)=>{ c.fillStyle='#e8c33a'; c.fillRect(0,0,w,h); c.fillStyle='#1a1a1a'; c.font='bold 54px "Courier New",monospace'; c.textAlign='center'; c.fillText('#'+pad(S.emp),w/2,62); c.font='bold 34px "Courier New",monospace'; c.fillText('IL TUO ▼',w/2,108); });
    ENT.tag=new THREE.Mesh(new THREE.PlaneGeometry(.11,.055), new THREE.MeshBasicMaterial({ map:tag, transparent:true })); scene.add(ENT.tag);
    ENT.ghost=new THREE.Mesh(new THREE.PlaneGeometry(.075,.15), new THREE.MeshBasicMaterial({ map:ENT.card.material.map, transparent:true, opacity:0, depthWrite:false })); scene.add(ENT.ghost); } ENT.cardPar=rk; ENT.card.updateMatrixWorld(true); ENT.card.getWorldPosition(ENT.home);
  // bacheca di sughero con avvisi
  const corkT=entTex(512,384,(c,w,h)=>{ c.fillStyle='#8b6a44'; c.fillRect(0,0,w,h); for (let i=0;i<9000;i++){ c.fillStyle=`rgba(${Math.random()<.5?40:200},${Math.random()<.5?25:150},10,${Math.random()*.25})`; c.fillRect(Math.random()*w,Math.random()*h,2,2); } c.strokeStyle='#4b3620'; c.lineWidth=18; c.strokeRect(0,0,w,h); });
  const bd=new THREE.Group(); bd.position.set(.52,1.52,-1.62); g.add(bd); add(new THREE.BoxGeometry(.86,.62,.025), new THREE.MeshStandardMaterial({ map:corkT, roughness:.95 }), 0,0,0,0,0,0,bd);
  const note=(tex,x,y,rz,act,w=.2)=>{ const n=add(new THREE.PlaneGeometry(w,w*1.33), new THREE.MeshStandardMaterial({ map:tex, roughness:.85 }), x,y,.016,0,0,rz,bd); n.userData.act=act; ENT.hits.push(n); return n; };
  note(noteTex('REGOLAZIONI',['POSTAZIONE','','Qualità','Luminosità','Volume','Sensibilità','','compilare e','firmare']),-.27,.02,.04,'settings');
  note(noteTex('REGOLAMENTO',['DEL TURNO','','1. Timbrare','2. Pulire','3. Rientrare','   prima dello','   zero','4. Non aprire'],{ stamp:'OBBLIGATORIO' }),-.03,.0,-.05,'rules');
  note(noteTex('SCOMPARSO',['',' ','','','','','','','Dip. #0031','Chiunque abbia','informazioni...'],{ photo:true, bg:'#e6e1d0' }),.21,.03,.06,'missing',.18);
  note(noteTex('CREDITI',['RESIDUI','','Creato da','AgonyApp','','grazie per','il servizio']),.36,-.16,-.1,'credits',.13);
  // porta del personale
  const dg=new THREE.Group(); dg.position.set(1.55,0,-1.6); g.add(dg); ENT.doorPiv=new THREE.Group(); ENT.doorPiv.position.set(-.45,0,0); dg.add(ENT.doorPiv);
  const dm=std(E.painted_metal_shutter,[1,2],0x5a6a73,{ metalness:.5, roughness:.7 });
  ENT.door=add(new THREE.BoxGeometry(.9,2.1,.05),dm,.45,1.05,.0,0,0,0,ENT.doorPiv); ENT.door.userData.act='door'; ENT.hits.push(ENT.door);
  add(new THREE.BoxGeometry(.04,.3,.04), new THREE.MeshStandardMaterial({ color:0xbbbbbb, metalness:1, roughness:.25 }), .82,1.0,.05,0,0,0,ENT.doorPiv);
  const sign=entTex(512,256,(c,w,h)=>{ c.fillStyle='#d8d2c0'; c.fillRect(0,0,w,h); c.fillStyle='#a3241c'; c.fillRect(0,0,w,70); c.fillStyle='#fff'; c.font='bold 44px "Courier New",monospace'; c.textAlign='center'; c.fillText('ATTENZIONE',w/2,52); c.fillStyle='#1a1a1a'; c.font='bold 34px "Courier New",monospace'; c.fillText('SOLO PERSONALE',w/2,130); c.font='26px "Courier New",monospace'; c.fillText('accesso con cartellino',w/2,180); c.fillText('timbrato',w/2,214); });
  add(new THREE.PlaneGeometry(.42,.21), new THREE.MeshStandardMaterial({ map:sign, roughness:.7 }), .45,1.55,.03,0,0,0,ENT.doorPiv);
  [[-.47],[.47]].forEach(([x])=>add(new THREE.BoxGeometry(.06,2.2,.1), new THREE.MeshStandardMaterial({ color:0x2b2f33, metalness:.6, roughness:.5 }), x,1.08,0,0,0,0,dg));
  add(new THREE.BoxGeometry(1,.06,.1), new THREE.MeshStandardMaterial({ color:0x2b2f33, metalness:.6, roughness:.5 }), 0,2.16,0,0,0,0,dg);
  add(new THREE.PlaneGeometry(1,2.1), new THREE.MeshBasicMaterial({ color:0x000000 }), 0,1.05,-.06,0,0,0,dg);
  ENT.lock=add(new THREE.BoxGeometry(.08,.13,.03), new THREE.MeshStandardMaterial({ color:0x1d1f22, roughness:.5 }), -.6,1.2,.02,0,0,0,dg);
  ENT.lockLed=add(new THREE.SphereGeometry(.009,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.15,.1) }), -.6,1.24,.04,0,0,0,dg);
  // telecamera di sorveglianza
  const cc=new THREE.Group(); cc.position.set(1.7,2.5,-1.3); g.add(cc); add(new THREE.BoxGeometry(.06,.06,.18), new THREE.MeshStandardMaterial({ color:0xd8d8d0, roughness:.5 }), 0,0,0,0,0,0,cc); add(new THREE.CylinderGeometry(.022,.022,.02,12), new THREE.MeshStandardMaterial({ color:0x050505, roughness:.1, metalness:.5 }), 0,0,.1,PI/2,0,0,cc);
  ENT.ccLed=add(new THREE.SphereGeometry(.006,6,4), new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.1,.1) }), .02,.03,.09,0,0,0,cc); ENT.cctv=cc;
  // neon
  ENT.tube=add(new THREE.BoxGeometry(1.2,.04,.06), new THREE.MeshBasicMaterial({ color:new THREE.Color(2.4,2.4,2.2) }), -.3,2.62,-1.0);
  // arredi veri
  const kit=(t,x,z,ry)=>{ const m=new THREE.Group(); for (const [geo,mat] of (KITS[t]||[])){ const mm2=new THREE.Mesh(geo,mat); mm2.castShadow=mm2.receiveShadow=true; m.add(mm2); } m.position.set(x,0,z); m.rotation.y=ry; g.add(m); return m; };
  kit('sign',.85,-1.05,-.5); ENT.bag=kit('bag',-1.75,-1.3,.8); kit('ext',-1.8,-1.4,0);
  ENT.bag.traverse(o=>{ if (o.isMesh){ o.userData.act='bag'; ENT.hits.push(o); } });
  // scoperte dell'ingresso
  cc.children.forEach(o=>{ o.userData.act='cctv'; ENT.hits.push(o); });
  cards.forEach(c=>{ c.userData.act='dead'; ENT.hits.push(c); });
  if (isXmas()){ const xt=noteTex('AVVISO',['','La festa di','Natale del','personale è','ANNULLATA','','per motivi','di organico'],{ stamp:'ANNULLATO', bg:'#f0e6e0' }); note(xt,-.3,-.2,.12,'xmas',.14);
    const wr=new THREE.Mesh(new THREE.TorusGeometry(.17,.045,8,24), new THREE.MeshStandardMaterial({ color:0x1d3a22, roughness:.9 })); wr.position.set(1.55,2.3,-1.55); g.add(wr);
    for (let i=0;i<9;i++){ const b=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(i%2?2.5:.3,.15,i%2?.1:.2) })); const a=i/9*6.28; b.position.set(1.55+Math.cos(a)*.17,2.3+Math.sin(a)*.17,-1.5); g.add(b); } }
  ENT.knock=0; ENT.eggN={}; if (ENT.clockScr){ ENT.clockScr.userData.act='clock'; ENT.hits.unshift(ENT.clockScr); }
  g.traverse(o=>{ if (o.isMesh) o.matrixAutoUpdate=true; });
}
function startTitle(){
  buildEntrance(); G.state='title'; G.titleT=0; ENT.phase='idle'; ENT.t=0; ENT.doorA=0; ENT.walk=0; ENT.lx=ENT.ly=0;
  if (ENT.card){ ENT.cardPar.attach(ENT.card); ENT.card.position.copy(ENT.cardPar.worldToLocal(ENT.home.clone())); ENT.card.rotation.set(-.08,0,0); }
  L.group && (L.group.visible=false); $('#boot').classList.add('live'); show(H.hud,false);
  S.oraMorta=new Date().getHours()===3; if (S.oraMorta && ENT.started) setTimeout(()=>{ toast('<b>03:00</b> · Ora morta. Stanotte è più sveglia.','red',4000); egg('ora'); },1500);
}
function updTitle(dt){
  G.titleT+=dt; ENT.t+=dt; const o=ENT_O;
  // respiro e leggero sguardo col dito
  const sway=Math.sin(G.titleT*.6)*.012, wk=ENT.walk;
  P.vx=P.vz=0; P.x=o.x+lerp(0,1.3,wk)+Math.sin(G.titleT*.37)*.01; P.z=o.z+lerp(.25,-1.9,wk);
  P.yaw=lerp(ENT.lx*.35+sway, wk>0?-.15:0, Math.min(1,wk*3)); P.pitch=-.05+ENT.ly*.2+Math.sin(G.titleT*.5)*.008;
  // luci della scena: neon che sfarfalla e lampada rossa della porta
  const p0=POOL[0].l, p1=POOL[1].l, p2=POOL[2].l; ENT.tubeT-=dt;
  let f=1; if (ENT.tubeT<0){ ENT.tubeT=rnd(.03,Math.random()<.15?.25:2.2); ENT.flk=Math.random()<.25; if (ENT.flk && Math.random()<.5) A.play('flicker',{vol:.25,dur:.6}); }
  if (ENT.flk) f=Math.random()<.5?.15:1;
  p0.position.set(o.x-.3,2.45,o.z-1.0); if (S.oraMorta) p0.color.setRGB(1,.25,.18); else p0.color.setRGB(1,.97,.9); p0.intensity=5.2*f; p0.distance=7; p0.decay=1.6;
  p1.position.set(o.x+1.1,2.1,o.z-1.2); p1.color.setRGB(1,.2,.12); p1.intensity=ENT.phase==='open'||ENT.phase==='walk'?0:1.2; p1.distance=3;
  p2.position.set(o.x+1.55,1.2,o.z-1.9); p2.color.setRGB(.5,.6,.8); p2.intensity=ENT.doorA*3; p2.distance=4;
  ENT.tube.material.color.setScalar(2.4*f);
  if (ENT.ccLed) ENT.ccLed.visible=(G.t*1.3%1)<.5; if (ENT.led) ENT.led.material.color.setRGB(ENT.phase==='idle'||ENT.phase==='drag'?3:.1, ENT.phase==='idle'||ENT.phase==='drag'?.2:3,.1);
  if (ENT.cctv){ const tx=P.x-(o.x+1.7), tz=P.z-(o.z-1.3); ENT.cctv.rotation.y=lerp(ENT.cctv.rotation.y,Math.atan2(tx,tz),dt*1.5); ENT.cctv.rotation.x=.35; if (ENT.stare>0){ ENT.stare-=dt; ENT.cctv.rotation.x=.12+Math.sin(G.titleT*40)*.01; ENT.cctv.rotation.z=Math.sin(G.titleT*2)*.25; ENT.ccLed.visible=true; ENT.ly=lerp(ENT.ly,.25,dt); } else ENT.cctv.rotation.z=lerp(ENT.cctv.rotation.z,0,dt*3); }
  if ((ENT.clkT=(ENT.clkT||0)-dt)<=0){ ENT.clkT=.25; clockDraw(); }
  // il cartellino invita a essere preso
  if (ENT.card){ const pu=ENT.phase==='idle'?.35+.35*Math.sin(G.titleT*4):0; ENT.card.material.emissive.setRGB(pu,pu*.8,pu*.3); }
  if (ENT.tag){ ENT.tag.visible=ENT.phase==='idle'; ENT.tag.position.set(ENT.home.x,ENT.home.y+.12+Math.sin(G.titleT*3)*.008,ENT.home.z+.03); }
  if (ENT.phase==='idle' && ENT.card){ ENT.card.position.y = ENT.cardPar.worldToLocal(ENT.home.clone()).y + Math.max(0,Math.sin(G.titleT*2.4))*.012;
    ENT.idleT=(ENT.idleT||0)+dt; const gk=ENT.started&&ENT.idleT>2.5 ? ((ENT.idleT-2.5)%3.2)/3.2 : -1;
    if (gk>=0 && gk<.75){ const k=gk/.75, e2=k*k*(3-2*k), s=ENT.slot; ENT.ghost.position.set(lerp(ENT.home.x,s.x,e2), lerp(ENT.home.y,s.y+.05,e2)+Math.sin(k*PI)*.12, ENT.home.z+.06); ENT.ghost.material.opacity=Math.sin(k*PI)*.55; }
    else ENT.ghost.material.opacity=0;
    if (ENT.started && ENT.idleT>6 && !ENT.hinted){ ENT.hinted=true; toast('Tocca il cartellino che brilla, oppure trascinalo nella fessura del marcatempo'); } }
  else if (ENT.ghost) ENT.ghost.material.opacity=0;
  if (ENT.phase==='fly'){ ENT.t2+=dt; const k=clamp(ENT.t2/.55,0,1), e2=k*k*(3-2*k), s=ENT.slot, a=ENT.flyFrom; ENT.card.position.set(lerp(a.x,s.x,e2), lerp(a.y,s.y+.08,e2)+Math.sin(k*PI)*.1, lerp(a.z,s.z,e2)); ENT.card.rotation.set(0,0,(1-k)*.3);
    if (k>=1){ ENT.phase='insert'; ENT.t2=0; ENT.stamped=false; ENT.creak=false; ENT.faded=false; } }
  if (ENT.phase==='insert'){ ENT.t2+=dt; const k=clamp(ENT.t2/.35,0,1); const s=ENT.slot; ENT.card.position.set(s.x, lerp(s.y+.08,s.y-.04,k*k), s.z); ENT.card.rotation.set(0,0,0);
    if (ENT.t2>.35 && !ENT.stamped){ ENT.stamped=true; A.play('punch_a',{vol:1}); A.play('punch_b',{vol:.8,w:.08}); vib([60,40,30]); G.shake=.04; ENT.card.material.map=cardTex(S.emp,true,false); }
    if (ENT.t2>.9){ const k2=clamp((ENT.t2-.9)/.3,0,1); ENT.card.position.y=lerp(s.y-.04,s.y+.06,k2); }
    if (ENT.t2>1.4){ ENT.phase='open'; ENT.t2=0; A.play('buzzer_unlock',{vol:.7,dur:1.4}); ENT.lockLed.material.color.setRGB(.1,3,.2); vib([30]); } }
  if (ENT.phase==='open'){ ENT.t2+=dt; if (ENT.t2>.6){ ENT.doorA=Math.min(1,ENT.doorA+dt*.8); ENT.doorPiv.rotation.y=-ENT.doorA*1.5; if (!ENT.creak){ ENT.creak=true; A.play('door_motor',{vol:.35,rate:.7}); } }
    if (ENT.t2>1.6){ ENT.phase='walk'; ENT.t2=0; } }
  if (ENT.phase==='walk'){ ENT.t2+=dt; ENT.walk=Math.min(1,ENT.walk+dt*.45); if (ENT.t2>1.5 && !ENT.faded){ ENT.faded=true; fade(true); setTimeout(()=>{ enterWork(); fade(false); },650); } }
}
function entRay(e){
  const [x,y]=gp(e), W=gameW(), Hh=gameH(); const nd=new THREE.Vector2(x/W*2-1, -(y/Hh)*2+1); const rc=new THREE.Raycaster(); rc.setFromCamera(nd,camera);
  const h=rc.intersectObjects(ENT.hits,false)[0]; return { h, rc, x, y };
}
function entPlaneHit(rc){ const pl=new THREE.Plane(new THREE.Vector3(0,0,1), -(ENT_O.z-1.47)); const v=new THREE.Vector3(); return rc.ray.intersectPlane(pl,v)?v:null; }
function entDown(e){
  if (G.state!=='title' || ENT.phase!=='idle') return;
  if (!A.AU.ctx){ A.auInit(S.set.vol); }
  if (!ENT.started){ ENT.started=true; goFS(); if (S.oraMorta) setTimeout(()=>{ toast('<b>03:00</b> · Ora morta. Stanotte è più sveglia.','red',4000); egg('ora'); },2500); $('#boot').classList.add('gone'); setTimeout(()=>{ A.setRain && A.setRain(1); A.setAmb(1,.25); },300);
    if (!S.introSeen){ ENT.phase='cine'; playCine(introShots(), ()=>{ S.introSeen=true; save(); startTitle(); A.setAmb(1,.25); setTimeout(()=>toast('Timbra il cartellino: prendilo e infilalo nel marcatempo'),900); }); return; }
    setTimeout(()=>toast(S.shifts?'Bentornato. Timbra il cartellino.':'Prendi il tuo cartellino e infilalo nel marcatempo'),700); }
  let { h, rc, x, y }=entRay(e); ENT.down=[x,y,ENT.lx,ENT.ly]; ENT.idleT=0;
  let act=h?h.object.userData.act:null;
  if (!act || act==='door'){ const v=new THREE.Vector3(); ENT.card.getWorldPosition(v); v.project(camera); const sx=(v.x+1)/2*gameW(), sy=(1-v.y)/2*gameH(); if (Math.hypot(sx-x,sy-y)<90) act='card'; }
  if (!act) return;
  const cnt0=k=>(ENT.eggN[k]=(ENT.eggN[k]||0)+1);
  if (act==='card'){ ENT.phase='drag'; ENT.drag=true; ENT.idleT=0; ENT.dragD=0; scene.attach(ENT.card); A.play('paper',{vol:.6}); vib([15]); return; }
  if (act==='settings'){ A.play('paper',{vol:.7}); openForm(); return; }
  if (act==='rules'){ A.play('paper',{vol:.7}); openNote('REGOLAMENTO DEL TURNO','1. Timbrare il cartellino all\'ingresso.\n2. Rimuovere ogni residuo dagli uffici assegnati.\n3. Rientrare nel locale di servizio prima dello zero e chiudere la porta di sicurezza.\n4. Non aprire la porta di sicurezza per nessun motivo dopo la chiusura.\n5. Non fare domande sui residui.\n\nLa direzione declina ogni responsabilità per il personale rimasto negli uffici.','OBBLIGATORIO'); return; }
  if (act==='missing' && cnt0('missing')>=5){ ENT.eggN.missing=0; A.play('whisper1',{vol:.6}); openNote('SCOMPARSO','Dipendente #'+pad(S.emp)+' · addetto alle pulizie, turno notturno.\n\nVisto l\'ultima volta: domani.\n\nChiunque abbia informazioni non le comunichi.'); egg('poster'); return; }
  if (act==='missing'){ A.play('paper',{vol:.7}); openNote('SCOMPARSO','Dipendente #0031 · addetto alle pulizie, turno notturno.\n\nVisto l\'ultima volta all\'interno degli uffici del Piano Terra.\n\nMeridian Servizi Integrati comunica che il contratto è stato regolarmente risolto. Si prega di non affiggere altri avvisi in bacheca.',''); return; }
  if (act==='credits'){ A.play('paper',{vol:.7}); openNote('RESIDUI','Creato da AgonyApp.\n\nMani: WebXR Generic Hand (W3C). Scansione testa "Infinite" di Lee Perry-Smith (CC BY 3.0). Personaggi: MakeHuman (CC0). Motion capture: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Arredi, materiali e suoni: Poly Haven, Freesound e OpenGameArt (CC0). Motore: Three.js.',''); return; }
  if (act==='door'){ A.play('bang1',{vol:.35,rate:1.4,dur:.3}); ENT.knock=(ENT.knockT>G.titleT-1.5)?ENT.knock+1:1; ENT.knockT=G.titleT;
    if (ENT.knock===4 && S.shifts>=2){ ENT.knock=0; setTimeout(()=>{ A.play('bang1',{vol:.5,rate:.8,dur:.3}); setTimeout(()=>A.play('bang1',{vol:.55,rate:.75,dur:.3}),380); setTimeout(()=>A.play('bang1',{vol:.6,rate:.7,dur:.3}),760); setTimeout(()=>A.play('bang1',{vol:.65,rate:.7,dur:.3}),1140); vib([40,340,40,340,40,340,40]); egg('knock'); },1400); }
    else if (ENT.knock===1) toast('La porta è bloccata. Prima timbra.','red'); }
  const cnt=k=>(ENT.eggN[k]=(ENT.eggN[k]||0)+1);
  if (act==='cctv'){ A.play('metal_hit',{vol:.3,rate:1.6}); if (cnt('cctv')>=3){ ENT.eggN.cctv=0; ENT.stare=4; A.play('door_motor',{vol:.3,rate:1.8,dur:.8}); egg('cctv'); } }
  if (act==='dead'){ const c=h.object; A.play('paper',{vol:.5}); if (cnt('dead')>=3 && S.shifts>=1){ ENT.eggN.dead=0; const t=cardTex(S.emp,false,true); c.material.map=t; c.material.needsUpdate=true; c.scale.setScalar(1.25); A.play('stinger1',{vol:.6}); G.flash=.25; vib([60,30,90]); toast('Sul cartellino cessato c\'è il tuo numero.','red',3000); egg('dead'); } }
  if (act==='xmas'){ A.play('paper',{vol:.7}); openNote('AVVISO AL PERSONALE','La festa di Natale del personale è annullata per motivi di organico.\n\nGli auguri della Direzione sono inclusi nel compenso del turno.\n\nSi ricorda che il Commensale non festeggia.'); egg('xmas'); }
  if (act==='clock'){ A.play('typeClick'); A.beep&&A.beep(cnt('clock')%2); if (ENT.eggN.clock>=7){ ENT.eggN.clock=0; const st=S.stats;
      openNote('MT-7 · DIAGNOSTICA',`Dipendenti registrati: ${S.emp}\nDipendenti attivi: 1\nCartellini cessati: ${S.emp-31}\n\nTurni del dipendente attuale: ${S.shifts}\nResidui rimossi: ${st.cleaned||0}\nCompiti speciali: ${st.tasks||0}\nColleghi soccorsi: ${st.helped||0}\nAvvicendamenti: ${S.deaths}\n\nUltima timbratura #0031: ieri, 21:58\nUltima timbratura #0031: oggi, 21:58\nUltima timbratura #0031: domani, 21:58\n\nERRORE 0x31: il marcatempo registra più ingressi che uscite.`); egg('clock'); } return; }
  if (act==='bag'){ A.play('slime',{vol:.3,dur:.6}); toast(S.shifts>=3?'Il sacco dei rifiuti. Ci sono dentro dei cartellini strappati. Il tuo ci starebbe.':'Il sacco dei rifiuti. Puzza.','',3200); }
}
function entMove(e){
  if (G.state!=='title') return; const [x,y]=gp(e);
  if (ENT.phase==='drag' && ENT.drag){ ENT.dragD=Math.max(ENT.dragD||0,Math.hypot(x-ENT.down[0],y-ENT.down[1])); if (ENT.dragD<14) return; const { rc }=entRay(e); const v=entPlaneHit(rc); if (v){ ENT.card.position.lerp(v,.6); ENT.card.rotation.set(0,0,(x-ENT.down[0])*.0006); }
    const s=ENT.slot, near=Math.hypot(ENT.card.position.x-s.x, ENT.card.position.y-(s.y+.05))<.09; ENT.ck.children[2].material.color.setRGB(near?.5:.07,near?.4:.07,near?.1:.07); return; }
  if (ENT.down && ENT.phase==='idle'){ ENT.lx=clamp(ENT.down[2]-(x-ENT.down[0])*.002,-.6,.6); ENT.ly=clamp(ENT.down[3]-(y-ENT.down[1])*.002,-.4,.4); }
}
function entUp(e){
  const dn=ENT.down; ENT.down=null; if (ENT.phase!=='drag') return; ENT.drag=false; const s=ENT.slot;
  if (ENT.bag && S.shifts>=3){ const v=new THREE.Vector3(), c=new THREE.Vector3(); ENT.bag.getWorldPosition(v); v.y+=.35; v.project(camera); ENT.card.getWorldPosition(c); c.project(camera); if (Math.hypot((v.x-c.x)*gameW()/2,(v.y-c.y)*gameH()/2)<80){ scene.remove(ENT.card); resignEnding(); return; } }
  if ((ENT.dragD||0)<14){ ENT.phase='fly'; ENT.t2=0; ENT.flyFrom=ENT.card.position.clone(); return; }
  if (Math.hypot(ENT.card.position.x-s.x, ENT.card.position.y-(s.y+.05))<.11){ ENT.phase='insert'; ENT.t2=0; ENT.stamped=false; ENT.creak=false; ENT.faded=false; A.play('paper',{vol:.5,rate:1.3}); }
  else { ENT.phase='idle'; ENT.cardPar.attach(ENT.card); ENT.card.position.copy(ENT.cardPar.worldToLocal(ENT.home.clone())); ENT.card.rotation.set(-.08,0,0); A.play('paper',{vol:.4}); }
}
{ const app=$('#app'); app.addEventListener('pointerdown',entDown,true); app.addEventListener('pointermove',entMove,true); ['pointerup','pointercancel'].forEach(ev=>app.addEventListener(ev,entUp,true)); }
function enterWork(){
  show($('#boot'),false); show(H.hud,true); if (L.group) L.group.visible=true; A.setRain && A.setRain(0);
  R.doorOpen=0; R.doorTarget=0; P.x=-.3; P.z=2.6; P.yaw=-PI/2; P.pitch=-.08; P.vx=P.vz=0; G.state='room'; A.tapeStart();
  const mins=Math.min(360,(Date.now()-S.last)/60000), gain=idleRate()*mins;
  if (gain>=1 && S.shifts>0){ S.cr+=gain; setTimeout(()=>toast(`La squadra diurna ha guadagnato ₡${fmt(gain)} in tua assenza`,'grn',4000),900); }
  checkMsgs(true); save(); tutStart();
}
// modulo cartaceo delle regolazioni
function openForm(){
  const f=$('#form'); const q=S.set.q;
  f.innerHTML=`<div class="fp"><div class="fh"><b>MERIDIAN</b> · MODULO P-2 · REGOLAZIONI DELLA POSTAZIONE</div>
  <div class="fr"><span>Qualità immagine</span><label><input type="radio" name="q" value="0" ${q===0?'checked':''}> Bassa</label><label><input type="radio" name="q" value="1" ${q===1?'checked':''}> Media</label><label><input type="radio" name="q" value="2" ${q===2?'checked':''}> Alta</label></div>
  <div class="fr"><span>Luminosità</span><input type="range" min="0.5" max="2.2" step="0.05" value="${S.set.bright}" data-s="bright"></div>
  <div class="fr"><span>Sensibilità</span><input type="range" min="0.3" max="2.5" step="0.05" value="${S.set.sens}" data-s="sens"></div>
  <div class="fr"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${S.set.vol}" data-s="vol"></div>
  <div class="fr"><span>Effetti bodycam</span><label><input type="checkbox" data-t="body" ${S.set.body?'checked':''}> attivi</label><span>Musica</span><label><input type="checkbox" data-t="music" ${S.set.music?'checked':''}> attiva</label></div>
  <div class="fr"><span>Nuova partita</span><button class="fb" id="formNew" style="background:#7a1a12;color:#f3e9d2;padding:6px 12px;font-size:13px">RICOMINCIA DA ZERO</button></div>
  <div class="fs">Firma del dipendente: <i>#${pad(S.emp)}</i></div><button class="fb" id="formX">FIRMA E RIPONI</button></div>`;
  show(f,true); requestAnimationFrame(()=>f.classList.add('on'));
  f.oninput=e=>{ const t=e.target; if (t.name==='q'){ S.set.q=+t.value; applyQuality(); }
    if (t.dataset.s){ const v=+t.value; S.set[t.dataset.s]=v; if (t.dataset.s==='bright') renderer.toneMappingExposure=v; if (t.dataset.s==='vol') A.setVol(v); }
    if (t.dataset.t){ S.set[t.dataset.t]=t.checked; applyQuality(); } save(); };
  let arm=false; $('#formNew').onclick=()=>{ A.uiClick(); if (!arm){ arm=true; $('#formNew').textContent='SEI SICURO? TOCCA ANCORA'; return; } newGame(); };
  $('#formX').onclick=()=>{ A.play('paper',{vol:.6}); f.classList.remove('on'); setTimeout(()=>show(f,false),350); };
}
function openNote(title, body, stamp){
  closeInspect(true); const obj={ g:new THREE.Group(), doc:true }; obj.g.add(docMesh(title, body, { stamp, sub:'Bacheca del personale' }));
  $('#inspT').textContent=title; const el=$('#inspD'); clearInterval(el._iv); el.textContent='';
  INS.doc=true; INS.g=obj.g; INS.rx=0; INS.ry=0; INS.g.position.set(-.045,0,-.3); INS.g.scale.setScalar(.72); camera.add(INS.g); show($('#insp'),true); $('#insp').classList.add('doc');
}
function openBoard(){
  closeInspect(true); A.play('paper',{vol:.5}); const g=new THREE.Group();
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(.3,.21), new THREE.MeshBasicMaterial({ map:RL.boardTex.t, toneMapped:false })); g.add(pl);
  const fr=new THREE.Mesh(new THREE.BoxGeometry(.315,.225,.008), new THREE.MeshBasicMaterial({ color:0x3a2614 })); fr.position.z=-.005; g.add(fr);
  $('#inspT').textContent='BACHECA DEL PERSONALE'; const el=$('#inspD'); clearInterval(el._iv);
  const cl=S.clues||{}, cls=Object.keys(cl).map(k=>`P${k}: ${cl[k]}`).join(' · ');
  el.textContent=`Oggetti ${S.items.length}/${ITEMS.length} · Nastri ${(S.tapes||[]).length}/${TAPES.length} · Fascicoli ${S.files.length}/${FILES.length} · Casseforti ${(S.safes||[]).length}/6${cls?' · Combinazioni: '+cls:''}`;
  INS.doc=true; INS.g=g; INS.rx=0; INS.ry=0; g.position.set(0,0,-.3); camera.add(g); show($('#insp'),true); $('#insp').classList.add('doc');
}
// ================= PRIMO TURNO: FORMAZIONE SUL CAMPO =================
const TUT={ on:false, step:0, t:0, hold:false, said:{} };
function sup(text, d=5200){ A.staticNoise(.25); setTimeout(()=>toast('SUPERVISORE · '+text,'sup',d),220); vib([20,40,20]); }
function tutStart(){ if (S.tutDone || S.shifts>0) { TUT.on=false; return; } Object.assign(TUT,{ on:true, step:0, t:0, hold:false, said:{} }); setTimeout(()=>sup('Qui il supervisore. Primo turno, niente panico. Abbassa lo sguardo sul polso sinistro.'),1400); }
function tutUpd(dt){
  if (!TUT.on) return; TUT.t+=dt; const st=TUT.step;
  const next=(msg,d)=>{ TUT.step++; TUT.t=0; if (msg) sup(msg,d); };
  if (st===0){ if (DEV.up>.8){ TUT.lk=(TUT.lk||0)+dt; if (TUT.lk>.6) next('Quello è il tuo TRACK-7: tempo del turno, residui, radar. Ora siediti al terminale sulla scrivania e avvia il turno.',6500); } else if (TUT.t>9 && !TUT.said.a){ TUT.said.a=1; sup('Il polso sinistro. Guarda in basso.'); } }
  else if (st===1){ if (G.state==='shift'){ TUT.hold=true; next('Il timer resta fermo finché non pulisci il primo residuo. Segui il puntino sul radar.',6000); } }
  else if (st===2){ const t=G.target; if (t && Math.hypot(t.x-P.x,t.z-P.z)<2.6) next('Tieni premuto PULISCI finché non resta niente.',4500); $('#btnClean').classList.toggle('pulse',false); }
  else if (st===3){ $('#btnClean').classList.add('pulse'); if (G.cleaned>=1){ $('#btnClean').classList.remove('pulse'); TUT.hold=false; next('Bene. Il turno è iniziato. Quando il TRACK-7 diventa rosso torna nel locale e chiudi la porta. Non restare dentro.',7000); } }
  else if (st===4){ if (G.state==='after' && !TUT.said.b){ TUT.said.b=1; setTimeout(()=>sup('Qualunque cosa tu senta, non aprire.',4500),900); } if (G.state==='room' && TUT.said.b){ S.tutDone=true; save(); TUT.on=false; setTimeout(()=>sup('Buon lavoro, #'+pad(S.emp)+'. Domani alla stessa ora.',4500),1200); }
    if (G.state==='dead' || G.state==='dying'){ TUT.on=false; } }
}

// ================= REGISTA DELLA PAURA =================
// Una "tensione" che sale col tempo, con la distanza dall'uscita e con le notti, e che decide cosa succede:
// presenze leggere -> segnali inquietanti -> spavento vero (raro e preannunciato) -> pausa. Dalla 4ª notte la bestia
// può uscire durante il turno (anomalia di contenimento). Le prime due notti la bestia non si vede mai per intero.
const DIR={ ten:0, cd:8, peakCd:40, relief:0, fear:0, hb:0, fovKick:0, patrol:null, tape:null, fake:null, behind:null, T0:70 };
const night=()=>S.shifts;
const revealed=()=>night()>=2;
const RADIO=['…#00{p}… mi senti? Non pulire oltre il corridoio…','…hanno cambiato il turno… nessuno ce l\'ha detto…','…la porta… la porta si apre da fuori…','…quanti siamo stanotte? Io ne conto sei…','…non è un animale. Ci guarda mentre…','…se senti il ticchettio, fermati. Fermati e basta…','…Meridian… risponde… chiunque…','…ho trovato il mio cartellino. Era già timbrato…'];
const TAPES=[
  ['NASTRO 1 · #0031','Registrazione personale. Terza notte. Le macchie non sono vernice, lo so. Ma pagano ogni mattina, in contanti, e non fanno domande. Neanche io.'],
  ['NASTRO 2 · #0033','Il supervisore non è mai venuto di persona. Solo la voce. Oggi gli ho chiesto chi pulisce la mattina. Ha riattaccato.'],
  ['NASTRO 3 · #0036','Ho contato le persone che fanno entrare. Le sento attraverso la porta: sei, a volte sette. Parlano tra loro. Pensano di essere a un colloquio.'],
  ['NASTRO 4 · #0038','C\'è una botola nel piano terra, sotto il pavimento del corridoio. Calda. Respira. Ho messo l\'orecchio contro il metallo e qualcosa ha risposto.'],
  ['NASTRO 5 · #0040','Se stai sentendo questo nastro, sei il prossimo. Non guardarla negli occhi quando la torcia la illumina. Si ricorda di te.'],
  ['NASTRO 6 · #0042','I cartellini dei morti restano nella rastrelliera. Li timbrano lo stesso. Ogni sera. Chi li timbra?'],
  ['NASTRO 7 · #0044','Ho trovato il mio nome in un fascicolo dell\'archivio. Data di assunzione: domani.'],
  ['NASTRO 8 · #0046','Restano solo pochi secondi di nastro. Ascolta: non è lei che ti caccia. È lei che pulisce. Noi siamo…'],
  ['NASTRO 9 · SUPERVISIONE','Registro interno. Il dipendente in servizio non deve sapere che il supervisore è una registrazione. Ripetere le frasi di incoraggiamento ogni 40 secondi.'],
  ['NASTRO 10 · #0032','Ho portato mia sorella al colloquio delle 22. Le ho detto che pagavano bene. Ho pulito io, dopo. Non l\'ho riconosciuta. Poi sì.'],
  ['NASTRO 11 · CONSIGLIO','Verbale. Il Commensale ha rifiutato il pasto. Motivo presunto: residui non rimossi dal turno precedente. Si raccomanda personale più motivato.'],
  ['NASTRO 12 · #0039','La creatura ha sette occhi ma ne usa uno solo per guardare. Gli altri sei sono chiusi. Credo che dormano. Credo che siano persone.'],
  ['NASTRO 13 · #0041','Ho provato a restare fuori dopo lo zero, apposta. Mi ha annusato. Se n\'è andata. Forse perché non avevo ancora finito di pulire.'],
  ['NASTRO 14 · #0043','Il cartellino 0031 è timbrato tutte le sere alle 21:58. Ieri ho aspettato davanti al marcatempo. Si è timbrato da solo.'],
  ['NASTRO 15 · #0045','Nelle notti di pioggia i candidati sono di più. Meridian mette annunci solo quando piove. La gente ha bisogno di soldi quando piove.'],
  ['NASTRO 16 · #0031','Se hai trovato tutti i nastri, ci hai ascoltati tutti. Adesso ti conosce anche lei. La prossima volta che la porta si chiude con te fuori, non scappare.'],
];
function dirReset(){
  const n=night();
  Object.assign(DIR,{ ten:n?.15:0, cd:rnd(6,10), peakCd:rnd(28,45)/(1+n*.1), relief:0, fear:0, hb:0, fovKick:0, patrol:null, fake:null, behind:null, T0:G.time,
    patrolAt:(n>=3 && Math.random()<Math.min(.85,.3+n*.08)) ? rnd(.3,.65) : -1, patrolDone:false, scares:0, tape:null });
  spawnTape();
}
function scare(p=1, snd){
  DIR.fovKick=Math.max(DIR.fovKick,11*p); FXU.uGlitch.value=Math.max(FXU.uGlitch.value,.55*p); G.shake=Math.max(G.shake,.09*p); G.flash=Math.max(G.flash||0,.22*p);
  vib([110*p,40,220*p]); DIR.fear=1; DIR.scares++; if (snd) A.play(snd,{vol:1.1}); A.play(pick(['jump1','jump2','hit','impact']),{vol:.9*p});
}
function nearGap(min,max){ const gs=(L.gaps||[]).filter(g=>{ const d=Math.hypot(g.x-P.x,g.z-P.z); return d>min && d<max; }); return gs.length?pick(gs):null; }
function officeDesk(min,max){ const ds=(L.desks||[]).filter(d=>{ const dd=Math.hypot(d.x-P.x,d.z-P.z); return dd>min && dd<max; }); return ds.length?pick(ds):null; }
function around(dmin,dmax){ const a=Math.random()*PI*2, d=rnd(dmin,dmax); return [P.x+Math.cos(a)*d, P.z+Math.sin(a)*d]; }
function lowEvent(){
  const n=night(), ex=SECT[S.sector].exp, r=Math.random();
  const opts=['creak','ceil','steps','vent','knock','whisper','door'];
  if (L.desks && L.desks.length) opts.push('printer','pcboot');
  if (n>=1) opts.push('vending','thunder','slam');
  const e=pick(opts);
  if (e==='creak'){ const d=officeDesk(3,10); if (d) A.playAt('creak',d.x,.6,d.z,{vol:.9,dur:2.5}); }
  else if (e==='ceil'){ const a=P.yaw+rnd(-1,1); A.playAt('ceil_rattle',P.x-Math.sin(a)*2.5,2.7,P.z-Math.cos(a)*2.5,{vol:.8,dur:3}); }
  else if (e==='printer'){ const d=officeDesk(5,14); if (d) A.playAt('printer',d.x,.8,d.z,{vol:.9,dur:4}); }
  else if (e==='pcboot'){ const d=officeDesk(4,12); if (d) A.playAt('pc_boot',d.x,.8,d.z,{vol:.7}); }
  else if (e==='vending'){ const [x,z]=around(5,10); A.playAt('vending',x,1,z,{vol:1}); }
  else if (e==='thunder'){ A.play('thunder',{vol:.35,lp:600}); }
  else if (e==='whisper'){ A.play(pick(['whisper1','whisper2']),{vol:.32,dur:3,fade:.8}); }
  else if (e==='door'){ const g=nearGap(4,11); if (g) A.playAt('door_creak',g.x,1,g.z,{vol:.9,dur:4,fade:1}); }
  else runEvent(e);
}
function buildEvent(){
  const n=night(), ex=SECT[S.sector].exp;
  const opts=['flicker','radio','handle','crawl','laugh','flicker'];
  if (n>=1) opts.push('fake','fake');
  if (ex>=2) opts.push('glimpse'); if (n>=2) opts.push('apparition','apparition'); if (n>=2 && humOK()) opts.push('sweeper');
  if (ex>=3 || n>=4) opts.push('breath');
  const e=pick(opts);
  if (e==='flicker'){ const fs=(L.fx||[]).map(f=>[f,Math.hypot(f.x-P.x,f.z-P.z)]).filter(a=>a[1]<14).sort((a,b)=>b[1]-a[1]);
    fs.forEach(([f,d],i)=>{ if (f.st===1){ f.st=2; f.tm=i*.12; f.restore=true; } }); setTimeout(()=>{ if (L.fx) L.fx.forEach(f=>{ if (f.restore){ f.st=1; f.restore=false; } }); },2600+fs.length*120);
    if (fs.length) A.playAt('flicker',fs[fs.length-1][0].x,2.6,fs[fs.length-1][0].z,{vol:.6}); }
  else if (e==='radio'){ A.play('radio',{vol:.45,dur:3.5,fade:.6}); setTimeout(()=>toast(pick(RADIO).replace('{p}',pad(Math.max(31,S.emp-1)).slice(2)),'sup',4200),400); }
  else if (e==='handle'){ const g=nearGap(3,9); if (g) A.playAt('handle',g.x,1,g.z,{vol:1.1,dur:3}); }
  else if (e==='crawl'){ // qualcosa si muove nelle pareti accanto a te
    for (let i=0;i<6;i++) setTimeout(()=>{ if (G.state!=='shift') return; const a=P.yaw+PI/2*(i%2?1:-1); A.scratchAt(P.x-Math.sin(a)*1.6+Math.sin(P.yaw)*(i-3)*.5, P.z-Math.cos(a)*1.6, .45); },i*420);
    A.play('scrape',{vol:.25,w:.6}); }
  else if (e==='laugh'){ const [x,z]=around(8,14); A.playAt('laugh',x,1.5,z,{vol:.7}); }
  else if (e==='fake'){ const a=P.yaw+PI+rnd(-.5,.5); DIR.fake={ x:P.x-Math.sin(a)*rnd(4,7), z:P.z-Math.cos(a)*rnd(4,7), t:2.2 }; for (let i=0;i<4;i++) setTimeout(()=>A.trackPing(.7),i*350); }
  else if (e==='apparition'){ if (!apparition()) lowEvent(); }
  else if (e==='sweeper'){ if (!sweeperEvent()) lowEvent(); }
  else if (e==='glimpse'){ if (tryGlimpse()) A.breathAt(BEAST.g.position.x,BEAST.g.position.z,2.5); }
  else runEvent('breath');
}
function peakEvent(){
  const n=night(); const opts=['drop','lights','slam']; if (n>=2) opts.push('behind','behind');
  const e=pick(opts);
  if (e==='drop'){ // il controsoffitto cede davanti a te: prima il rumore, poi cade un corpo
    const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw); let spot=null;
    for (const d of [2.6,3.2,2.2,3.8]){ const x=P.x+fx*d, z=P.z+fz*d; if (inMap(x,z) && circleFree(x,z,.5) && los(P.x,P.z,x,z)){ spot=[x,z]; break; } }
    if (!spot) return lowEvent();
    A.playAt('ceil_rattle',spot[0],2.7,spot[1],{vol:1.2,dur:1.6});
    setTimeout(()=>{ if (G.state!=='shift') return; A.playAt('bodyfall',spot[0],.3,spot[1],{vol:1.4}); A.playAt('splash',spot[0],.2,spot[1],{vol:1}); A.playAt('glass',spot[0],2.5,spot[1],{vol:.6});
      const m=addMess('remains',Math.random,spot); if (m){ G.total++; m.meshes.forEach(o=>{ o.position.y+=1.6; o.userData.fall=1.6; DIR.falling=(DIR.falling||[]).concat([o]); }); }
      const f=(L.fx||[]).reduce((a,b)=>Math.hypot(b.x-spot[0],b.z-spot[1])<Math.hypot(a.x-spot[0],a.z-spot[1])?b:a,(L.fx||[{x:1e9,z:1e9}])[0]); if (f && f.st===1){ f.st=2; f.tm=0; f.restore=true; setTimeout(()=>{ f.st=1; f.restore=false; },3000); }
      scare(.9,'impact'); lensBlood(6,false); },1500);
  }
  else if (e==='lights'){ // buio totale, respiro nell'orecchio, poi impronte di mani insanguinate sul muro
    G.black=2.6; G.blackout=true; A.powerDown(); DIR.flashOff=2.6; vib([60]);
    setTimeout(()=>{ if (G.state!=='shift') return; A.play('breath',{vol:1.1,dur:1.6}); A.play('whisper1',{vol:.5,w:.4}); },700);
    setTimeout(()=>{ if (G.state!=='shift') return; const w=wallSpot(Math.random,1); if (w && Math.hypot(w.x-P.x,w.z-P.z)<8){ const m=addMess('splat',Math.random,w); if (m) G.total++; } A.play('gasp',{vol:.8}); scare(.7,'ghost'); },2700);
  }
  else if (e==='slam'){ const g=nearGap(1,4.5); if (!g) return lowEvent(); A.playAt('slam',g.x,1.2,g.z,{vol:1.5}); A.playAt('hit',g.x,1.2,g.z,{vol:1}); R.flick=.4; scare(.8); }
  else if (e==='behind'){ // un respiro alle spalle: se ti giri, è lì
    const a=P.yaw+PI; A.playAt('breath',P.x-Math.sin(a)*1.2,1.7,P.z-Math.cos(a)*1.2,{vol:1.3,dur:2}); DIR.behind={ yaw:P.yaw, t:4.5, done:false };
  }
}
function phantom(){ // la bestia compare a un passo per un istante
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw); BEAST.g.position.set(P.x+fx*1.55,0,P.z+fz*1.55); faceBeast(); BEAST.g.visible=true; BEAST.rise=1; BEAST.lean=1; BEAST.open=1;
  setGhost(!revealed()); G.phantom=.38; A.play('screech1',{vol:1.2,dur:1}); scare(1.25,'jump1');
}
function setGhost(on){
  BEAST.ghost=on; BEAST.g.traverse(o=>{ if (!o.isMesh) return; if (o.material===BEAST.eyeMat) { o.visible=true; return; } if (o.userData.soft) return; o.visible=!on; });
  if (BEAST.sk) BEAST.sk.sm.visible=!on;
}
function dirUpd(dt){
  const n=night(), ex=SECT[S.sector].exp, lv=Math.min(1.2,n*.12+ex*.1);
  const far=clamp(Math.hypot(P.x,P.z)/18,0,1);
  DIR.ten=clamp(DIR.ten+dt*(.01+.02*far+.012*lv)*(DIR.relief>0?0:1),0,1); DIR.relief-=dt;
  DIR.fear=Math.max(0,DIR.fear-dt*.11);
  if (DIR.fear>.25){ DIR.hb-=dt; if (DIR.hb<=0){ DIR.hb=.42+(1-DIR.fear)*.5; A.heart(); } }
  if (DIR.fake){ DIR.fake.t-=dt; if (DIR.fake.t<=0) DIR.fake=null; }
  if (DIR.flashOff>0) DIR.flashOff-=dt;
  if (DIR.falling){ DIR.falling=DIR.falling.filter(o=>{ const v=Math.min(o.userData.fall,dt*9); o.position.y-=v; o.userData.fall-=v; return o.userData.fall>0; }); }
  if (G.phantom>0){ G.phantom-=dt; animBeast(dt,'lunge'); BEAST.g.position.y=clamp(1.62-BEAST.headY+.04,-.7,.2); if (G.phantom<=0){ BEAST.g.visible=false; setGhost(false); R.flick=.3; } }
  if (DIR.behind && !DIR.behind.done){ const b=DIR.behind; b.t-=dt; let da=Math.abs(((P.yaw-b.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI);
    if (da>2.1){ b.done=true; phantom(); } else if (b.t<=0){ b.done=true; A.play('laugh',{vol:.35,lp:1200}); } }
  updPatrol(dt); updTape(dt); updWritings(); updFig(dt);
  if (DIR.patrol || G.phantom>0 || (TUT.on && TUT.step<4)) return;
  if (DIR.patrolAt>0 && !DIR.patrolDone && G.time<DIR.T0*(1-DIR.patrolAt) && G.time>75){ DIR.patrolDone=true; startPatrol(); return; }
  DIR.cd-=dt; DIR.peakCd-=dt; if (DIR.cd>0) return;
  DIR.cd=rnd(6,12)/(1+lv*.5);
  if (DIR.ten>.72 && DIR.peakCd<=0 && n>=1 && G.time>12){ DIR.peakCd=rnd(38,65)/(1+lv*.35); DIR.ten=.2; DIR.relief=9; peakEvent(); return; }
  if (DIR.ten>.38 && Math.random()<.75) buildEvent(); else lowEvent();
}
// ---------- anomalia di contenimento: la bestia gira per gli uffici durante il turno ----------
function flowFrom(tx,tz){ const sx=P.x, sz=P.z; P.x=tx; P.z=tz; flowField(); P.x=sx; P.z=sz; }
function randReach(){ for (let k=0;k<40;k++){ const p=freePoint(Math.random,.4); if (p && reachable(p[0],p[1])) return p; } return null; }
function startPatrol(){
  if (G.pres) return;
  if (G.state!=='shift' || G.time<75 || DIR.patrol) return;
  const [x,z]=huntSpawn(); const wp=randReach(); if (!wp) return;
  DIR.patrol={ t:0, dur:Math.min(rnd(22,32),(G.time-55)*2), st:'emerge', x, z, wp, sus:0, lost:0, spot:0, ff:0, ping:0, step:0, click:rnd(1,3), home:[x,z] };
  A.hatchAt(x,z); A.play('sub',{vol:.9}); G.shake=Math.max(G.shake,.05); vib([200,80,200]);
  (L.fx||[]).forEach(f=>{ if (f.st===1){ f.st=2; f.tm=Math.random()*.4; f.restore=true; } }); setTimeout(()=>{ if (L.fx) L.fx.forEach(f=>{ if (f.restore){ f.st=1; f.restore=false; } }); },2500);
  toast('⚠ ANOMALIA DI CONTENIMENTO · RESTA FERMO · NON PULIRE<br><span style="font-size:12px">Il tempo del turno rallenta finché è fuori</span>','red',4500); setTimeout(()=>sup('Si è aperta. Non correre e non fare rumore. Se ti vede, rompi la linea di vista.',5500),900);
}
function endPatrol(ok){
  const P2=DIR.patrol; if (!P2) return; DIR.patrol=null; BEAST.g.visible=false; G.beast=false;
  if (ok){ const bonus=Math.max(5,Math.round(60*SECT[S.sector].mult*payMult())); G.pend+=bonus; A.hatchAt(P2.home[0],P2.home[1]); setTimeout(()=>{ toast('Contenimento ripristinato','grn',3000); popup('+₡'+fmt(bonus)+' indennità di rischio'); },1200); DIR.relief=15; DIR.ten=0; }
}
function updPatrol(dt){
  const Q=DIR.patrol; if (!Q) return; const b=BEAST.g.position; Q.t+=dt;
  if (Q.st==='emerge'){ if (Q.t>2.2){ b.set(Q.x,0,Q.z); BEAST.lx=Q.x; BEAST.lz=Q.z; BEAST.rise=0; HUNT.yaw=0; BEAST.g.visible=true; G.beast=true; setGhost(false); A.roarAt(Q.x,Q.z,2.2,.9); Q.st='wander'; flowFrom(Q.wp[0],Q.wp[1]); } return; }
  const dx=P.x-b.x, dz=P.z-b.z, dist=Math.hypot(dx,dz); HUNT.dist=dist;
  const see=dist<10 && los(b.x,b.z,P.x,P.z);
  const noisy=(G.running||G.cleaning) && Math.random()<1-.25*lv('quiet'), lit=lv('light')>0 && inFlash(b.x,1.2,b.z);
  if (Q.st==='wander' || Q.st==='return'){
    if (see && !G.bait){ Q.sus+=dt*((dist<2.6?2.5:0)+(noisy?1.6:0)+(lit?1.2:0)+(dist<5?.35:0)); } else Q.sus=Math.max(0,Q.sus-dt*.4);
    if (Q.sus>1){ Q.st='spot'; Q.spot=0; A.screechAt(b.x,b.z,.95); scare(.8); }
  }
  let spd=0, tx=b.x, tz=b.z;
  if (Q.st==='spot'){ Q.spot+=dt; if (Q.spot>.85){ Q.st='charge'; Q.lost=0; flowField(); } }
  else if (Q.st==='charge'){ Q.ff-=dt; if (Q.ff<=0){ Q.ff=.22; flowField(); } spd=6; if (see||dist<1.8){ tx=P.x; tz=P.z; Q.lost=0; } else { [tx,tz]=downhill(b.x,b.z,3); Q.lost+=dt; if (Q.lost>3.2){ Q.st='wander'; Q.sus=0; Q.wp=randReach()||Q.wp; flowFrom(Q.wp[0],Q.wp[1]); A.clickAt(b.x,b.z,.8); } }
    if (dist<1.1){ DIR.patrol=null; startJump(); return; } }
  else { spd=Q.st==='return'?2.6:1.9; const target=Q.st==='return'?Q.home:Q.wp;
    if (Math.hypot(target[0]-b.x,target[1]-b.z)<.8){ if (Q.st==='return'){ endPatrol(true); return; } Q.wp=randReach()||Q.wp; flowFrom(Q.wp[0],Q.wp[1]); spd=0; }
    else [tx,tz]=downhill(b.x,b.z,3);
    if ((Q.t>Q.dur || G.time<38) && Q.st==='wander'){ Q.st='return'; flowFrom(Q.home[0],Q.home[1]); if (G.time<38) toast('Sta tornando nella teca. Preparati a rientrare.','',2600); }
    if (Q.st==='return' && G.time<26){ endPatrol(true); return; } }
  const ty=Math.atan2(tx-b.x,tz-b.z); let da=((ty-HUNT.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI; HUNT.yaw+=da*Math.min(1,dt*6);
  if (Q.st==='spot'){ const fy=Math.atan2(dx,dz); let d2=((fy-HUNT.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI; HUNT.yaw+=d2*Math.min(1,dt*12); }
  const tl=Math.hypot(tx-b.x,tz-b.z), step=Math.min(spd*dt,tl+.01), tk=clamp(1-Math.abs(da)/1.6,.25,1); b.x+=Math.sin(HUNT.yaw)*step*tk; b.z+=Math.cos(HUNT.yaw)*step*tk; { const [cx,cz]=collideList(b.x,b.z,.38,L.col); b.x=cx; b.z=cz; } BEAST.g.rotation.y=HUNT.yaw;
  animBeast(dt, Q.st==='spot'?'spot':Q.st==='charge'?'charge':'crawl');
  Q.step-=dt*spd; if (Q.step<=0){ Q.step=Q.st==='charge'?.55:.45; A.clawAt(b.x+rnd(-.4,.4),b.z+rnd(-.4,.4),Q.st==='charge'?.5:.32); }
  Q.click-=dt; if (Q.click<=0 && Q.st!=='charge'){ Q.click=rnd(2.5,5); A.clickAt(b.x,b.z,.6); }
  Q.ping-=dt; if (Q.ping<=0){ Q.ping=clamp(dist/13,.15,1.3); A.trackPing(1-clamp(dist/20,0,1)); }
  G.danger=lerp(G.danger,.35+clamp(1-dist/12,0,1)*.6,dt*2);
}
// ---------- nastri: registrazioni dei dipendenti precedenti, nascosti lontano dall'uscita ----------
let tapeMesh=null;
function spawnTape(){
  const got=S.tapes||(S.tapes=[]); if (night()<1 || got.length>=TAPES.length || Math.random()>.72) return; if (!TAPES.some((_,k)=>!got.includes(k) && k<Math.max(...S.unlocked)*3+3)) return;
  let best=null, bd=0; for (let k=0;k<60;k++){ const p=freePoint(Math.random,.3); if (!p || !reachable(p[0],p[1])) continue; const d=Math.hypot(p[0],p[1]); if (d>bd){ bd=d; best=p; } }
  if (!best) return;
  if (!tapeMesh){ tapeMesh=new THREE.Group(); const lab=entTex(256,160,(c,w,h)=>{ c.fillStyle='#1b1b1b'; c.fillRect(0,0,w,h); c.fillStyle='#e9e1c8'; c.fillRect(14,14,w-28,70); c.fillStyle='#8a1d17'; c.font='bold 28px "Courier New",monospace'; c.textAlign='center'; c.fillText('MERIDIAN',w/2,45); c.fillStyle='#222'; c.font='20px "Courier New",monospace'; c.fillText('NON CANCELLARE',w/2,72); c.fillStyle='#333'; c.beginPath(); c.arc(80,120,22,0,7); c.arc(176,120,22,0,7); c.fill(); });
    const body=new THREE.Mesh(new THREE.BoxGeometry(.1,.016,.064), [new THREE.MeshStandardMaterial({ color:0x151515, roughness:.5 }),new THREE.MeshStandardMaterial({ color:0x151515, roughness:.5 }),new THREE.MeshStandardMaterial({ map:lab, roughness:.6 }),new THREE.MeshStandardMaterial({ color:0x151515 }),new THREE.MeshStandardMaterial({ color:0x151515 }),new THREE.MeshStandardMaterial({ color:0x151515 })]); body.position.y=.008; tapeMesh.add(body);
    const led=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(4,.5,.2) })); led.position.set(0,.03,0); tapeMesh.add(led); tapeMesh.userData.led=led; scene.add(tapeMesh); }
  const gate=Math.max(...S.unlocked)*3+3; const i=TAPES.findIndex((_,k)=>!got.includes(k) && k<gate); if (i<0){ return; } tapeMesh.position.set(best[0],0,best[1]); tapeMesh.rotation.y=Math.random()*6; tapeMesh.visible=true;
  DIR.tape={ i, x:best[0], z:best[1], hiss:0 };
}
function updTape(dt){
  const T=DIR.tape; if (!T || !tapeMesh) return; const d=Math.hypot(T.x-P.x,T.z-P.z);
  tapeMesh.userData.led.visible=(G.t*2%1)<.55;
  T.hiss-=dt; if (T.hiss<=0 && d<11){ T.hiss=rnd(3.5,6); A.playAt('radio',T.x,.2,T.z,{vol:.5*(1-d/11),dur:1.6,rnd:true,fade:.4,ref:1}); }
  if (d<1.05){ DIR.tape=null; tapeMesh.visible=false; S.tapes.push(T.i); const bonus=Math.max(5,Math.round(45*SECT[S.sector].mult*payMult())); G.pend+=bonus;
    A.play('tape',{vol:.8,dur:2}); vib([30,30,30]); toast(`<b>${TAPES[T.i][0]} RECUPERATO</b><br>Ascoltalo nel terminale · ARCHIVIO`,'item',4200); popup('+₡'+fmt(bonus)); save();
    if (Math.random()<.6){ DIR.ten=1; DIR.peakCd=0; DIR.cd=1.2; DIR.relief=0; } }
}
// ---------- dietro la porta: ogni notte è diversa ----------
function afterScene(){
  const n=night(), mf=A.AU.muf, r=()=>.86+Math.random()*.28, v=n<=0?0:n===1?1:n===2?2:n===3?3:n===4?4:2+Math.floor(Math.random()*3)+(Math.random()<.3?2:0);
  const P=(k,w,o={})=>A.play(k,Object.assign({dest:mf,w,rate:r()},o));
  const B=(ts,p=.8)=>ts.map(t=>({ t, p:p+Math.random()*.4, done:false }));
  A.feet(1.0,3.0); A.murmur(1.2,2.6,v>=2?5:2);
  P('hatch',3.0,{vol:1.3,rate:.7});
  if (v===0){ // una persona sola
    P('scr_f4',4.0,{vol:1.4}); P(pick(['roar1','roar2']),4.5,{vol:1.7,rate:.8}); P('scr_f1',5.4,{vol:1.3}); P('crunch2',6.6,{vol:1.6}); P('eat1',7.6,{vol:1.4}); P('drag',9.8,{vol:1.1}); A.play('drip',{w:11,vol:.22,dur:5,fade:2});
    G.bangs=B([5.2,5.5,6.0],.6); return 14; }
  if (v===1){ // uomo e donna
    P('scr_m2',4.0,{vol:1.4}); P('roar3',4.4,{vol:1.8,rate:.82}); P('scr_f2',5.0,{vol:1.3}); P('help1',5.8,{vol:1.4}); P('scr_attack',6.8,{vol:1.4}); P('crunch1',7.6,{vol:1.6,off:1.5,dur:3}); P('crying',9.0,{vol:.9,dur:4,fade:1.5}); P('bite',10.6,{vol:1.3}); P('drag',12.2,{vol:1.1}); A.play('drip',{w:13,vol:.22,dur:5,fade:2});
    G.bangs=B([5.0,5.3,5.7,6.1,6.4,7.0,8.2]); return 16; }
  if (v===2){ // un gruppo
    P('scr_f3',3.8,{vol:1.4}); P('scr_m1',4.2,{vol:1.5,dur:5,fade:1}); P('roar1',4.5,{vol:1.8,rate:.8}); P('help1',5.3,{vol:1.3,rate:.9}); P('screech2',6.0,{vol:1.2,rate:.85,dur:2.4}); P('scr_f1',6.6,{vol:1.2,rate:1.1}); P('scr_attack',7.2,{vol:1.4}); P('crunch1',7.9,{vol:1.7,off:1,dur:3.2}); P('groan',9.2,{vol:1.2,dur:4,fade:1}); P('eat2',10.0,{vol:1.5}); P('choke',11.2,{vol:1.1}); P('growl1',12.0,{vol:1.3,dur:3,fade:1}); P('drag',13.6,{vol:1.2}); A.play('drip',{w:14.5,vol:.22,dur:5,fade:2});
    G.bangs=B([4.9,5.15,5.4,5.8,6.05,6.4,6.65,7.1,7.4,8.0,8.25,9.0,12.4]); G.bangs[G.bangs.length-1].p=1.5; return 18; }
  if (v===3){ // qualcuno arriva alla TUA porta e chiede aiuto
    P('scr_f2',3.8,{vol:1.2}); P('roar2',4.2,{vol:1.7,rate:.85});
    A.play('handle',{w:4.8,vol:1.2,dur:2.5}); A.play('help1',{w:5.2,vol:1.5,lp:2200}); A.play('crying',{w:6.0,vol:1.1,lp:2400,dur:3}); A.play('help1',{w:7.0,vol:1.6,lp:2600,rate:1.08});
    P('screech1',8.4,{vol:1.3}); A.play('scr_attack',{w:8.8,vol:1.6,lp:2600}); A.play('hit',{w:9.0,vol:1.2}); A.play('crunch2',{w:9.6,vol:1.5,lp:2000}); A.play('scrape',{w:10.8,vol:1.0,rate:.6}); A.play('drag',{w:12.4,vol:1.3,lp:1600}); A.play('drip',{w:13.6,vol:.3,dur:5,fade:2});
    G.bangs=B([5.0,5.3,5.6,6.4,6.7,7.4,7.6,7.9,8.6,8.9],.9); return 17; }
  if (v===4){ // silenzio. Poi un solo colpo.
    A.murmur(1.2,1.5,1); P('breath',6.5,{vol:1.2,dur:2.5,rate:.8}); A.play('handle',{w:9.2,vol:.7,dur:1.5}); A.play('whisper1',{w:10.6,vol:.6,lp:1800});
    G.bangs=[{ t:12.6, p:1.8, done:false }]; setTimeout(()=>{ if (G.state==='after'){ A.play('screech1',{vol:1.3}); scare(1.2,'jump2'); } },12600); P('eat3',13.8,{vol:1.4}); return 17; }
  // notti avanzate: mescola
  const voices=['scr_f1','scr_f2','scr_f3','scr_f4','scr_m1','scr_m2','help1','groan','crying']; let t=3.8;
  for (let i=0;i<4+Math.floor(Math.random()*3);i++){ P(pick(voices),t,{vol:1.2+Math.random()*.3,dur:4,fade:1}); t+=rnd(.4,1.2); }
  P(pick(['roar1','roar2','roar3']),4.3,{vol:1.8,rate:.75+Math.random()*.2}); P('scr_attack',t,{vol:1.4}); P(pick(['crunch1','crunch2','gore1']),t+.7,{vol:1.6,dur:3}); P(pick(['eat1','eat2','eat3']),t+2,{vol:1.4}); P('drag',t+4,{vol:1.2}); A.play('drip',{w:t+5,vol:.22,dur:5,fade:2});
  G.bangs=B(Array.from({length:8+Math.floor(Math.random()*6)},(_,i)=>5+i*.35+Math.random()*.2)); return t+8;
}

// ================= LAVORO 2.0: compiti per settore, attrezzi, imprevisti =================
const _wv3=new THREE.Vector3();
const KIT_NAME={ mop:'MOCIO', scraper:'RASCHIETTO', spray:'NEUTRALIZZANTE', vac:'ASPIRALIQUIDI', broom:'SCOPA', pole:'ASTA', polish:'LUCIDATRICE' };
const TOOLEFF={
  mop:    { pool:1, trail:1, splat:1, remains:1, crust:.25, acid:.15, egg:.3, flood:.35, glass:.3, ash:.35, ceil:0, scuff:.4 },
  scraper:{ pool:.4, trail:.45, splat:.7, remains:1.25, crust:1.6, acid:.15, egg:1.7, flood:.1, glass:.5, ash:.4, ceil:0, scuff:.7 },
  spray:  { pool:.6, trail:.6, splat:1.6, remains:.55, crust:.6, acid:1.5, egg:.5, flood:.1, glass:.2, ash:.3, ceil:0, scuff:.5 },
  vac:    { pool:1.9, trail:1.6, splat:.3, remains:.75, crust:.2, acid:.6, egg:.25, flood:1.7, glass:.6, ash:1.8, ceil:0, scuff:.2 },
  broom:  { pool:.2, trail:.2, splat:.1, remains:.5, crust:.3, acid:.1, egg:.4, flood:.1, glass:2.3, ash:1.4, ceil:0, scuff:.3 },
  pole:   { pool:.3, trail:.3, splat:1.5, remains:.3, crust:.3, acid:.2, egg:.2, flood:.1, glass:.1, ash:.2, ceil:1.8, scuff:.2 },
  polish: { pool:.8, trail:1.3, splat:0, remains:.6, crust:.9, acid:.2, egg:.2, flood:.3, glass:.1, ash:.5, ceil:0, scuff:2.3 },
};
const EXTRA_TOOLS=['scraper','spray','vac','broom','pole','polish'];
const ownedTools=()=>['mop',...EXTRA_TOOLS.filter(t=>lv(t)>0)];
const curTool=()=>ownedTools().includes(S.tool)?S.tool:'mop';
const isHand=m=>MESS_INFO[m.type].tool==='hand';
function bestTool(m, own){ if (isHand(m)) return null; let b='mop', bv=0; for (const t of (own?ownedTools():['mop',...EXTRA_TOOLS])){ const v=TOOLEFF[t][m.type]??1; if (v>bv){ bv=v; b=t; } } return b; }
function powerFor(m){
  if (!m) return 0;
  if (isHand(m)){ if (m.type==='locker' && !G.key) return 0; return 1+.03*lv('stam'); }
  return cleanPow()*(TOOLEFF[curTool()][m.type]??1)*(1-.45*(S.dirt||0))*(G.restBuff?1.1:1);
}
function cycleTool(){
  const o=ownedTools(); if (o.length<2){ toast('Altri attrezzi in FORNITURE, dal Piano 2 in poi.','',2600); return; }
  S.tool=o[(o.indexOf(curTool())+1)%o.length]; save(); setTool(); A.clunk(.2); A.play('handle',{vol:.4,rate:1.3}); vib([12]);
  G.swapT=.35; updToolBtn();
}
function updToolBtn(){ const b=$('#btnTool'); if (!b) return; const o=ownedTools(); show(b, G.state==='shift' && o.length>1); b.querySelector('b').textContent=KIT_NAME[curTool()]; }
// ---------- texture procedurali dei nuovi sporchi ----------
const TTX={};
function wTex(key, draw){ return TTX[key]||(TTX[key]=entTex(256,256,(c,w,h)=>{ c.clearRect(0,0,w,h); draw(c,w,h); })); }
function wBlob(c,x,y,r,col,n=18){ c.fillStyle=col; c.beginPath(); for (let i=0;i<=n;i++){ const a=i/n*6.283, rr=r*(.72+Math.random()*.4); c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr); } c.closePath(); c.fill(); }
const TEX_ACID=()=>wTex('acid',(c,w,h)=>{ c.filter='blur(3px)'; wBlob(c,128,128,104,'rgba(70,110,10,.85)'); wBlob(c,128,128,80,'rgba(150,200,30,.9)'); c.filter='none'; for (let i=0;i<40;i++){ const a=Math.random()*6.28, d=Math.random()*80; c.fillStyle=`rgba(${200+Math.random()*55},255,${80+Math.random()*80},${.3+Math.random()*.5})`; c.beginPath(); c.arc(128+Math.cos(a)*d,128+Math.sin(a)*d,2+Math.random()*7,0,7); c.fill(); } });
const TEX_FLOOD=()=>wTex('flood',(c,w,h)=>{ c.filter='blur(6px)'; wBlob(c,128,128,112,'rgba(20,24,26,.62)',26); wBlob(c,128,128,88,'rgba(12,14,16,.8)',22); c.filter='none'; for (let i=0;i<12;i++){ c.strokeStyle='rgba(160,180,190,.12)'; c.lineWidth=1.5; c.beginPath(); c.arc(128+(Math.random()-.5)*120,128+(Math.random()-.5)*120,6+Math.random()*30,0,7); c.stroke(); } });
const TEX_CRUST=()=>wTex('crust',(c,w,h)=>{ c.filter='blur(2px)'; wBlob(c,128,128,100,'rgba(55,30,16,.85)',24); c.filter='none'; for (let i=0;i<260;i++){ const a=Math.random()*6.28, d=Math.random()*92; const v=40+Math.random()*60; c.fillStyle=`rgba(${v+30},${v*.55},${v*.3},${.4+Math.random()*.5})`; c.fillRect(128+Math.cos(a)*d,128+Math.sin(a)*d,1+Math.random()*5,1+Math.random()*4); } });
function texDecal(tex,w,h,opt={}){ const m=new THREE.Mesh(DECAL_GEO, dissolveify(new THREE.MeshStandardMaterial({ map:tex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3, roughness:opt.rough??.25, metalness:0, emissive:opt.em||0x000000, emissiveMap:opt.em?tex:null, emissiveIntensity:opt.emI||1, envMapIntensity:opt.env??1 }))); m.scale.set(w,h,1); m.rotation.x=-PI/2; m.receiveShadow=true; m.userData.ownMat=true; return m; }
const SMAT=(c,r=.7,m=0,e)=>new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m, emissive:e||0x000000 });
// ---------- modelli ----------
function chairMesh(){
  const g=new THREE.Group(), dark=SMAT(0x18191c,.7), fab=SMAT(0x2b3546,.95), met=SMAT(0x8a8f96,.35,.8);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(.48,.08,.46), fab); seat.position.y=.48; g.add(seat);
  const back=new THREE.Mesh(new THREE.BoxGeometry(.44,.52,.07), fab); back.position.set(0,.82,-.21); back.rotation.x=-.08; g.add(back);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.024,.03,.36,10), met); post.position.y=.27; g.add(post);
  for (let i=0;i<5;i++){ const a=i/5*6.283, s=new THREE.Mesh(new THREE.BoxGeometry(.3,.035,.045), dark); s.position.set(Math.cos(a)*.15,.07,Math.sin(a)*.15); s.rotation.y=-a; g.add(s);
    const w=new THREE.Mesh(new THREE.SphereGeometry(.03,8,6), dark); w.position.set(Math.cos(a)*.29,.03,Math.sin(a)*.29); g.add(w); }
  [-1,1].forEach(sx=>{ const ar=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,.3), dark); ar.position.set(sx*.25,.64,0); g.add(ar); const ap=new THREE.Mesh(new THREE.BoxGeometry(.03,.16,.03), dark); ap.position.set(sx*.25,.56,-.04); g.add(ap); });
  g.traverse(o=>{ if (o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); g.userData.seat=seat; return g;
}
function eggMesh(rng){
  const g=new THREE.Group(), mat=new THREE.MeshStandardMaterial({ color:0xd8a088, roughness:.25, transparent:true, opacity:.88, emissive:0x3a0c06, emissiveIntensity:1 });
  const n=5+Math.floor(rng()*4); g.userData.sacs=[];
  for (let i=0;i<n;i++){ const s=organic(new THREE.SphereGeometry(.11+rng()*.07,16,12),.018,18,rng()*9); s.scale(1,1.25+rng()*.3,1); const m=new THREE.Mesh(s,mat); const a=rng()*6.28, d=i?.1+rng()*.18:0; m.position.set(Math.cos(a)*d,.12+rng()*.04,Math.sin(a)*d); m.rotation.set((rng()-.5)*.5,rng()*6,(rng()-.5)*.5); m.castShadow=true; g.add(m); g.userData.sacs.push(m);
    const core=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(.25,.02,.01) })); core.position.copy(m.position); core.position.y+=.02; g.add(core); }
  const goo=texDecal(TEX_CRUST(),1.1,1.1,{ rough:.15 }); goo.material.color.setRGB(1.3,.75,.6); goo.position.y=.006; g.add(goo); g.userData.goo=goo;
  g.userData.mat=mat; return g;
}
function bagMesh(rng){
  const geo=organic(new THREE.SphereGeometry(.3,18,14),.05,7,rng()*9); geo.scale(1,.78,.9); const pp=geo.attributes.position; for (let i=0;i<pp.count;i++) if (pp.getY(i)<-.12) pp.setY(i,-.12-(pp.getY(i)+.12)*.15); geo.computeVertexNormals();
  const g=new THREE.Group(), bm=SMAT(0x050506,.38,0); bm.envMapIntensity=.35; const m=new THREE.Mesh(geo, bm); m.position.y=.2; m.castShadow=true; g.add(m);
  const knot=new THREE.Mesh(new THREE.ConeGeometry(.06,.14,8), m.material); knot.position.y=.47; g.add(knot);
  const leak=texDecal(wTex('leak',(c)=>{ c.filter='blur(4px)'; wBlob(c,128,128,90,'rgba(70,4,2,.85)'); }),.9,.9,{ rough:.08 }); leak.position.y=.005; g.add(leak);
  g.userData.body=m; return g;
}
function lockerMesh(){
  const g=new THREE.Group(), met=SMAT(0x5a6a6f,.45,.6), dk=SMAT(0x1a1d1f,.6,.4);
  const body=new THREE.Group(); g.add(body); const pn=(w,h,d,x,y,z)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),met); b.position.set(x,y,z); b.castShadow=b.receiveShadow=true; body.add(b); return b; };
  const hl0=pn(.5,1.85,.02,0,.925,-.24); pn(.02,1.85,.5,-.24,.925,0); pn(.02,1.85,.5,.24,.925,0); pn(.5,.02,.5,0,1.84,0); pn(.5,.05,.5,0,.025,0);
  const door=new THREE.Group(); door.position.set(-.24,0,.255); g.add(door); g.userData.door=door;
  const dp=new THREE.Mesh(new THREE.BoxGeometry(.47,1.78,.025), SMAT(0x66787d,.4,.65)); dp.position.set(.235,.93,0); door.add(dp);
  for (let k=0;k<5;k++){ const v=new THREE.Mesh(new THREE.BoxGeometry(.3,.012,.01), dk); v.position.set(.235,1.6-k*.04,.016); door.add(v); }
  const lock=new THREE.Mesh(new THREE.BoxGeometry(.06,.08,.03), SMAT(0xc9a640,.3,.9)); lock.position.set(.42,1.0,.03); door.add(lock); g.userData.lock=lock;
  const lab=new THREE.Mesh(new THREE.PlaneGeometry(.16,.06), new THREE.MeshBasicMaterial({ map:entTex(128,48,(c,w,h)=>{ c.fillStyle='#e8e2cc'; c.fillRect(0,0,w,h); c.fillStyle='#222'; c.font='bold 26px monospace'; c.textAlign='center'; c.fillText('#00'+(30+Math.floor(Math.random()*16)),w/2,33); }) })); lab.position.set(.235,1.45,.014); door.add(lab);
  return g;
}
// collega intrappolato sotto un archivio rovesciato: si vedono solo la testa e un braccio che chiede aiuto
function mateMesh(){
  const g=new THREE.Group(), skin=new THREE.MeshStandardMaterial({ color:0xc9a48a, roughness:.55 }), met=new THREE.MeshStandardMaterial({ color:0x6f777c, roughness:.42, metalness:.55 }), dk=new THREE.MeshStandardMaterial({ color:0x24282b, roughness:.6, metalness:.3 });
  const sleeve=new THREE.MeshStandardMaterial({ color:0x2b3a4c, roughness:.95 });
  // archivio a cassetti rovesciato (incernierato sul bordo posteriore, così si solleva)
  const piv=new THREE.Group(); piv.position.set(0,0,-.26); g.add(piv); g.userData.piv=piv;
  const cab=new THREE.Group(); cab.position.set(0,.26,.26); piv.add(cab);
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.32,.5,.5), met); body.castShadow=body.receiveShadow=true; cab.add(body);
  for (let i=0;i<4;i++){ const d=new THREE.Mesh(new THREE.BoxGeometry(.3,.44,.012), new THREE.MeshStandardMaterial({ color:0x7d868b, roughness:.4, metalness:.55 })); d.position.set(-.48+i*.32,0,.256); cab.add(d); const hd=new THREE.Mesh(new THREE.BoxGeometry(.1,.02,.025), dk); hd.position.set(-.48+i*.32,.08,.27); cab.add(hd); }
  cab.rotation.z=.04;
  // ciò che c'è sotto (si vede solo quando lo sollevi)
  const under=new THREE.Mesh(organic(new THREE.CapsuleGeometry(.18,.75,6,12),.03,9,2), sleeve); under.rotation.z=PI/2; under.scale.set(1,1,.55); under.position.set(-.05,.1,.0); g.add(under); g.userData.under=under;
  // braccio che esce da sotto e la mano che si allunga sul pavimento
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.5,10), sleeve); arm.position.set(.5,.05,.32); arm.rotation.x=PI/2-.1; arm.rotation.z=-.45; arm.castShadow=true; g.add(arm); g.userData.arm=arm;
  const hands=[]; g.userData.hands=hands;
  if (ASSETS.handR){ const hr=makeHand('r',skin); g.add(hr.root); placeHand(hr,new THREE.Vector3(.62,.035,.55),new THREE.Vector3(.45,-.05,1),new THREE.Vector3(0,1,0)); hands.push(hr);
    const hl=makeHand('l',skin); g.add(hl.root); placeHand(hl,new THREE.Vector3(-.5,.46,.27),new THREE.Vector3(0,-.85,.5),new THREE.Vector3(0,.4,-.9)); poseHand(hl,{ thumb:[.4,.5], index:[.9,1.1,.6], middle:[1,1.1,.6], ring:[1,1.1,.6], pinky:[1.05,1.1,.6] },.3,0); hands.push(hl);
    hands.forEach(h=>h.root.traverse(o=>{ if (o.isSkinnedMesh){ o.renderOrder=0; o.castShadow=true; } })); }
  // testa schiacciata sul pavimento, guancia a terra, rivolta verso chi arriva
  const hg=new THREE.Group(); hg.position.set(-.18,.12,.46); g.add(hg); g.userData.head=hg;
  if (ASSETS.head){ const hm=new THREE.Mesh(headGeo(), headMat()); hm.scale.setScalar(.03); hm.rotation.set(-.35,PI+.5,PI/2-.25,'YXZ'); hm.castShadow=true; hg.add(hm); }
  const bl=texDecal(wTex('mbl',(c)=>{ c.filter='blur(3px)'; wBlob(c,128,128,95,'rgba(90,4,2,.88)'); }),1.5,1.0,{ rough:.06 }); bl.position.set(0,.006,.25); g.add(bl);
  return g;
}
function updMates(dt){
  for (const m of L.messes){ if (m.type==='mate' && m.hum){ mateHumanUpd(m,dt); continue; } if (m.type!=='mate' || !m.mate || !m.g.visible) continue; const g=m.mate, t=G.t+m.x, hr=g.userData.hands&&g.userData.hands[0];
    if (m.crawl!==undefined){ m.crawl+=dt; const k=Math.min(1,m.crawl/3); g.userData.head.position.z=.36+k*.9; g.userData.arm.position.z=.3+k*.9; if (hr) hr.root.position.z+=dt*.3; g.userData.under.position.z=k*.9; if (m.crawl>3.2){ g.userData.head.visible=false; g.userData.arm.visible=false; g.userData.under.visible=false; g.userData.hands.forEach(h=>h.root.visible=false); } continue; }
    if (hr && !m.done){ const c=.25+.35*(.5+.5*Math.sin(t*2.3)), tw=Math.sin(t*19)*.08; poseHand(hr,{ thumb:[c*.6,c*.6], index:[c+tw,c*1.2,c*.7], middle:[c*1.1,c*1.2,c*.7], ring:[c*1.2+tw,c*1.3,c*.8], pinky:[c*1.3,c*1.3,c*.8] },.2,.15); }
    const near=Math.hypot(m.x-P.x,m.z-P.z)<2.4; if (g.userData.head) g.userData.head.rotation.y=lerp(g.userData.head.rotation.y,near?.25:Math.sin(t*.5)*.1,Math.min(1,dt*2)); }
}
function chuteMesh(){
  const g=new THREE.Group(), met=SMAT(0x6b7176,.4,.7), y=SMAT(0xd8b21a,.6), dk=SMAT(0x0a0a0a,.9);
  const b=new THREE.Mesh(new THREE.BoxGeometry(.9,1.0,.7), met); b.position.y=.5; b.castShadow=true; g.add(b);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.7,.06,.5), dk); mouth.position.y=1.01; g.add(mouth);
  for (let i=0;i<5;i++){ const s=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.012), i%2?dk:y); s.position.set(-.3+i*.15,.85,.356); s.rotation.z=.6; g.add(s); }
  const lab=new THREE.Mesh(new THREE.PlaneGeometry(.6,.14), new THREE.MeshBasicMaterial({ map:entTex(256,60,(c,w,h)=>{ c.fillStyle='#d8b21a'; c.fillRect(0,0,w,h); c.fillStyle='#111'; c.font='bold 30px monospace'; c.textAlign='center'; c.fillText('TRITARIFIUTI',w/2,40); }) })); lab.position.set(0,.6,.356); g.add(lab);
  const led=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(.2,3,.4) })); led.position.set(.36,.92,.3); g.add(led); g.userData.led=led;
  return g;
}
// ---------- costruzione dei compiti ----------
function nearFx(x,z){ let b=null, bd=1e9; for (const f of L.fx){ const d=Math.hypot(f.x-x,f.z-z); if (d<bd){ bd=d; b=f; } } return b; }
function addTask(type, rng, at){
  const info=MESS_INFO[type], m={ type, hp:info.hp, max:info.hp, base:info.base, r:info.r, done:false, fade:1, meshes:[], custom:true };
  const p=at||freePoint(rng, Math.max(.35,info.r*.8)); if (!p) return null;
  m.x=p[0]; m.z=p[1]; m.y=0;
  const G2=new THREE.Group(); G2.position.set(m.x,0,m.z); G2.rotation.y=rng()*6.28; m.meshes.push(G2); m.g=G2;
  if (type==='paper'){ m.papers=[]; for (let i=0;i<5+Math.floor(rng()*4);i++){ const d=decalMesh(BT.paper[Math.floor(rng()*3)],.32+rng()*.12,.32+rng()*.12); d.rotation.set(-PI/2,0,rng()*6.28); d.position.set((rng()-.5)*.9,.004+i*.0008,(rng()-.5)*.9); G2.add(d); m.papers.push(d); } m.hl=m.papers[0]; m.dry=true; }
  if (type==='chair'){ const c=chairMesh(); c.rotation.z=PI/2; c.position.y=.24; G2.add(c); m.chair=c; m.hl=c.userData.seat; m.dry=true; m.keep=true; }
  if (type==='crust'){ const s=1+rng()*.5, d=texDecal(TEX_CRUST(),s,s,{ rough:.9 }); d.position.y=.005; G2.add(d); m.dec=d; const lumps=[]; for (let i=0;i<5;i++){ const l=new THREE.Mesh(organic(new THREE.IcosahedronGeometry(.06+rng()*.05,1),.02,20,rng()*9), SMAT(0x3c2412,.95)); l.scale.y=.4; l.position.set((rng()-.5)*s*.5,.01,(rng()-.5)*s*.5); G2.add(l); lumps.push(l); } m.lumps=lumps; m.hl=d; m.r=s*.45; }
  if (type==='acid'){ const s=1.1+rng()*.6, d=texDecal(TEX_ACID(),s,s,{ rough:.05, em:0x88ff22, emI:.35 }); d.position.y=.006; G2.add(d); m.dec=d; m.hl=d; m.r=s*.42; m.bub=0; }
  if (type==='flood'){ const s=2.4+rng()*1.1, d=texDecal(TEX_FLOOD(),s,s,{ rough:.06, env:.9 }); d.position.y=.007; G2.add(d); m.dec=d; m.hl=d; m.r=s*.42; }
  if (type==='egg'){ const e=eggMesh(rng); G2.add(e); m.egg=e; m.hl=e.userData.sacs[0]; m.hatch=rnd(70,115)+(night()<3?40:0); m.dry=true; }
  if (type==='bag'){ const b=bagMesh(rng); G2.add(b); m.bag=b; m.hl=b.userData.body; m.grab=true; m.dry=true; }
  if (type==='lamp'){ const f=at&&at.fx; if (!f) return null; m.fx=f; m.fy=WH-.25; const t=new THREE.Mesh(new THREE.BoxGeometry(.9,.05,.1), SMAT(0x9a9a92,.4,.3,0x000000)); t.position.set(.1,WH-.45,0); t.rotation.z=.45; G2.add(t); m.tube=t; m.hl=t; m.dry=true; m.keep=true;
    const w=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.4,4), SMAT(0x111111,.8)); w.position.set(-.25,WH-.25,0); G2.add(w); }
  if (type==='locker'){ const w=at&&at.wall; if (w) G2.rotation.y=Math.atan2(w.nx,w.nz); const lk=lockerMesh(); G2.add(lk); m.lk=lk; m.hl=lk.children[0].children[0]; L.col.push({x0:m.x-.28,x1:m.x+.28,z0:m.z-.28,z1:m.z+.28}); m.opt=true; m.dry=true; m.keep=true; m.fy=1.1; }
  if (type==='mate' && humOK()){ m.opt=true; m.dry=true; m.fy=.3; m.fake=night()>=4 && Math.random()<.35; m.groanT=2; const pp=freePoint(rng,.6); if (pp){ m.x=pp[0]; m.z=pp[1]; G2.position.set(m.x,0,m.z); } mateHumanSetup(m); L.group.add(G2); L.messes.push(m); return m; }
  if (type==='mate'){ const w=at&&at.wall; if (w){ G2.rotation.y=Math.atan2(w.nx,w.nz); } const mt=mateMesh(); G2.add(mt); m.mate=mt; m.hl=mt.userData.piv.children[0].children[0]; m.opt=true; m.dry=true; m.fy=.3; m.fake=night()>=4 && Math.random()<.35; m.groanT=2; }
  if (type==='glass'){ const n=26+Math.floor(rng()*14), gm=new THREE.MeshStandardMaterial({ color:0xcfe6ee, roughness:.04, metalness:.1, transparent:true, opacity:.55, envMapIntensity:2.2, side:THREE.DoubleSide }), tri=new THREE.BufferGeometry();
    tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0, .05,0,.02, .015,0,.07]),3)); tri.computeVertexNormals(); m.shards=[];
    for (let i=0;i<n;i++){ const sh=new THREE.Mesh(tri,gm), a=rng()*6.28, d=Math.pow(rng(),.7)*.62; sh.position.set(Math.cos(a)*d,.004+rng()*.006,Math.sin(a)*d); sh.rotation.set((rng()-.5)*.3,rng()*6.28,(rng()-.5)*.3); sh.scale.setScalar(.6+rng()*1.6); sh.userData.s0=sh.scale.x; G2.add(sh); m.shards.push(sh); }
    const fr=new THREE.Mesh(new THREE.BoxGeometry(.42,.02,.32), SMAT(0x3a2a1c,.6)); fr.position.set(.15,.012,-.1); fr.rotation.y=.4; G2.add(fr); m.hl=m.shards[0]; m.dry=true; }
  if (type==='ash'){ const s=1.3+rng()*.7, d=texDecal(TEX_ASH(),s,s,{ rough:.95 }); d.position.y=.005; G2.add(d); m.dec=d; m.hl=d; m.r=s*.42; m.dry=true;
    const lumps=[]; for (let i=0;i<7;i++){ const l=new THREE.Mesh(organic(new THREE.IcosahedronGeometry(.05+rng()*.05,1),.02,20,rng()*9), SMAT(i%3?0x2a2826:0x6a6560,1)); l.scale.y=.35; l.position.set((rng()-.5)*s*.5,.01,(rng()-.5)*s*.5); G2.add(l); lumps.push(l); } m.lumps=lumps; }
  if (type==='scuff'){ const s=1.5+rng()*.6, d=texDecal(TEX_SCUFF(),s,s*.7,{ rough:.6 }); d.position.y=.005; G2.add(d); m.dec=d; m.hl=d; m.r=s*.4; m.dry=true; }
  if (type==='ceil'){ m.keep=true; const s=1.1+rng()*.7, d=texDecal(TEX_CEIL(),s,s,{ rough:.7 }); d.rotation.x=PI/2; d.position.y=WH-.012; G2.add(d); m.dec=d; m.hl=d; m.fy=WH-.05; m.drip=rnd(.5,2); m.dry=true; }
  if (type==='note'){ const si=S.sector, sd=SAFES[si], wallK=si===3||si===5;
    if (wallK){ const w=at&&at.wall; if (!w) return null; G2.rotation.y=Math.atan2(w.nx,w.nz); m.nx=w.nx; m.nz=w.nz;
      const tex=entTex(512,320,(c,W,H)=>{ if (si===3){ c.fillStyle='#e9ecea'; c.fillRect(0,0,W,H); c.strokeStyle='#8a8f92'; c.lineWidth=14; c.strokeRect(0,0,W,H); c.fillStyle='#1d3d8a'; c.font='bold 30px "Comic Sans MS",cursive'; ['ESP. 7 — innesto','reaz.: POSITIVA  sogg.: P.','codice armadio:',safeCode(si)].forEach((t,i)=>c.fillText(t,28,60+i*62)); c.fillStyle='#c0392b'; c.fillText('cancellare!!',300,290); }
        else { c.clearRect(0,0,W,H); c.strokeStyle='rgba(225,215,200,.85)'; c.lineWidth=5; c.font='bold 120px monospace'; c.strokeText(safeCode(si).split('').join(' '),40,170); c.lineWidth=3; c.font='bold 54px monospace'; c.strokeText('SOPRA',150,270); } });
      const pl=new THREE.Mesh(new THREE.PlaneGeometry(si===3?1.3:1.1,si===3?.8:.7), new THREE.MeshStandardMaterial({ map:tex, color:si===3?0x8c8c8c:0xffffff, transparent:si===5, roughness:si===3?.75:.8, metalness:si===5?.5:0, polygonOffset:true, polygonOffsetFactor:-2 })); pl.position.set(0,1.45,.02); G2.add(pl); m.hl=pl; m.fy=1.45; }
    else { const tex=entTex(256,200,(c,W,H)=>{ c.fillStyle=si===2?'#f2efe6':si===0?'#d8e4f0':'#f3eba0'; c.fillRect(0,0,W,H); c.fillStyle='#333'; c.font='bold 22px monospace'; c.fillText(sd.clue[0],10,34); c.fillStyle='#555'; for (let i=0;i<5;i++) c.fillRect(12,56+i*24,200-i*25,4); });
      const d=new THREE.Mesh(new THREE.PlaneGeometry(.26,.2), new THREE.MeshStandardMaterial({ map:tex, roughness:.8, polygonOffset:true, polygonOffsetFactor:-2 })); d.rotation.x=-PI/2; d.rotation.z=rng()*6.28; d.position.y=(at&&at.y)||.006; G2.add(d); m.hl=d; m.fy=(at&&at.y)||.05;
      const glint=new THREE.Mesh(new THREE.SphereGeometry(.012,6,4), new THREE.MeshBasicMaterial({ color:new THREE.Color(2.4,2.2,1.4) })); glint.position.set(.08,d.position.y+.01,.05); G2.add(glint); m.glintN=glint; }
    m.opt=true; m.dry=true; m.keep=true; }
  if (type==='bucket'){ const b=bucketMesh(); G2.add(b); G2.rotation.y=Math.atan2(-m.x,-1.5-m.z)+PI; m.bk=b; m.hl=b.userData.body; m.opt=true; m.dry=true; m.keep=true; m.fy=.45; L.col.push({ x0:m.x-.3, x1:m.x+.3, z0:m.z-.3, z1:m.z+.3 }); }
  if (type==='safe'){ const w=at&&at.wall; if (!w) return null; G2.rotation.y=Math.atan2(w.nx,w.nz); m.nx=w.nx; m.nz=w.nz; const sf=safeMesh(); G2.add(sf); m.sf=sf; m.hl=sf.userData.door.children[0]; m.fy=1.15; m.opt=true; m.dry=true; m.keep=true; m.tries=0; }
  L.group.add(G2); L.messes.push(m); return m;
}
function readClue(m){ const si=S.sector, sd=SAFES[si]; if (!sd) return; if (m.glintN) m.glintN.visible=false; A.play('paper',{vol:.6});
  S.clues=S.clues||{}; S.clues[si]=safeCode(si); save(); openNote(sd.clue[0], sd.clue[1](safeCode(si)), 'COMBINAZIONE ANNOTATA');
  setTimeout(()=>toast('Combinazione annotata sull\'orologio. Cerca la cassaforte del piano.','item',3200),400); }
// ---- tastierino della cassaforte ----
const KP={ el:null, m:null, v:'' };
function openKeypad(m){
  if (KP.m) return; KP.m=m; KP.v=''; IN.clean=false; G.keypad=true; A.play('clicks',{vol:.4});
  if (!KP.el){ const d=document.createElement('div'); d.id='keypad'; d.style.cssText='position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);touch-action:none';
    d.innerHTML=`<div style="background:#16191b;border:2px solid #3a4146;border-radius:10px;padding:12px 14px;box-shadow:0 0 30px #000;font-family:monospace;color:#cfd">
      <div id="kpD" style="background:#061a08;color:#5f5;font-size:30px;letter-spacing:10px;text-align:center;padding:6px 10px;margin-bottom:8px;border-radius:4px;min-width:200px;height:40px">----</div>
      <div id="kpH" style="font-size:11px;color:#8a9;text-align:center;margin-bottom:6px;min-height:14px"></div>
      <div style="display:grid;grid-template-columns:repeat(4,52px);gap:6px">${['1','2','3','⌫','4','5','6','0','7','8','9','OK'].map(k=>`<button data-k="${k}" style="height:40px;font:bold 18px monospace;background:${k==='OK'?'#1f5a2a':k==='⌫'?'#5a3a1f':'#2b3135'};color:#eee;border:1px solid #444;border-radius:6px">${k}</button>`).join('')}</div>
      <button data-k="X" style="margin-top:8px;width:100%;height:30px;font:bold 13px monospace;background:#3a1f1f;color:#eee;border:1px solid #444;border-radius:6px">CHIUDI</button></div>`;
    document.body.appendChild(d); KP.el=d;
    d.addEventListener('pointerdown',e=>{ const b=e.target.closest('[data-k]'); e.stopPropagation(); if (!b) return; e.preventDefault(); keypadKey(b.dataset.k); }); }
  KP.el.querySelector('#kpH').textContent=S.clues&&S.clues[S.sector]?'Combinazione annotata: '+S.clues[S.sector]:'Combinazione sconosciuta. Cerca un indizio nel piano.';
  KP.el.style.display='flex'; keypadDraw();
}
function keypadDraw(){ KP.el.querySelector('#kpD').textContent=(KP.v+'----').slice(0,4); }
function closeKeypad(){ if (KP.el) KP.el.style.display='none'; KP.m=null; G.keypad=false; }
function keypadKey(k){
  const m=KP.m; if (!m) return; vib([8]);
  if (k==='X'){ A.uiClick(); return closeKeypad(); }
  if (k==='⌫'){ KP.v=KP.v.slice(0,-1); A.typeClick(); return keypadDraw(); }
  if (k==='OK'){
    if (KP.v===safeCode(S.sector)){ A.play('buzzer_unlock',{vol:.7}); closeKeypad(); openSafe(m); }
    else { m.tries++; A.play('buzzer_unlock',{vol:.5,rate:.5,dur:.4}); KP.v=''; keypadDraw(); KP.el.querySelector('#kpH').textContent=`Combinazione errata (${m.tries}/3)`;
      if (m.tries>=3){ m.locked=true; closeKeypad(); A.play('klaxon',{vol:.6,dur:2.2}); DIR.ten=Math.max(DIR.ten||0,1); DIR.fear=Math.max(DIR.fear,.7); toast('ALLARME. Tastierino bloccato. Qualcosa ha sentito.','red',3200); } }
    return; }
  if (KP.v.length<4){ KP.v+=k; A.typeClick(); keypadDraw(); }
}
function openSafe(m){
  const si=S.sector; m.hp=0; completeMess(m); m.dieT=undefined; m.fade=1; const d=m.sf.userData.door; m.sf.userData.led.material.color.setRGB(.2,3,.4);
  let t=0; const iv=setInterval(()=>{ t+=.03; d.rotation.y=-Math.min(1,t)*1.9; if (t>=1) clearInterval(iv); },30); A.play('door_creak',{vol:.6,rate:1.6});
  S.safes=S.safes||[]; if (!S.safes.includes(si)) S.safes.push(si); const v=Math.round(400*SECT[si].mult*payMult()); G.pend+=v; popup('+₡'+fmt(v)); save();
  setTimeout(()=>{ A.itemSting(); vib([30,60,30]); toast(`<b style="color:#e8c33a">FRAMMENTO DI TESSERA ${S.safes.length}/6</b><br><span style="font-size:12px">Tessera d'accesso al Piano 6. ${S.safes.length>=6?'Completa.':'Le altre sono nelle casseforti degli altri piani.'}</span>`,'item',4600); checkMsgs(true); checkAch(); },700);
  setTimeout(()=>{ const doc=SAFES[si].doc; openNote(doc[0], doc[1], 'RISERVATO — PRESIDENZA'); },2300);
}
function bucketMesh(){
  const g=new THREE.Group(), y=SMAT(0xe0b414,.45), gr=SMAT(0x55595c,.4,.6), dk=SMAT(0x151515,.6);
  const body=new THREE.Mesh(organic(new THREE.CylinderGeometry(.26,.21,.38,24,3,true),.006,9,2), y); body.position.y=.27; body.material.side=THREE.DoubleSide; body.castShadow=true; g.add(body); g.userData.body=body;
  const bot=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.03,24), y); bot.position.y=.09; g.add(bot);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.26,.014,8,28), y); rim.rotation.x=PI/2; rim.position.y=.46; g.add(rim);
  const wat=new THREE.Mesh(new THREE.CircleGeometry(.245,24), new THREE.MeshStandardMaterial({ color:0x4a3a2a, roughness:.05, metalness:.2, transparent:true, opacity:.9 })); wat.rotation.x=-PI/2; wat.position.y=.38; g.add(wat); g.userData.water=wat;
  const base=new THREE.Mesh(new THREE.BoxGeometry(.5,.04,.6), gr); base.position.y=.07; g.add(base);
  [[-.22,-.26],[.22,-.26],[-.22,.26],[.22,.26]].forEach(([x,z])=>{ const w=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6), dk); w.position.set(x,.035,z); g.add(w); });
  const wr=new THREE.Group(); wr.position.set(0,.5,.12); g.add(wr); g.userData.wringer=wr;
  const box=new THREE.Mesh(new THREE.BoxGeometry(.26,.16,.14), gr); box.position.y=.06; wr.add(box);
  const lev=new THREE.Group(); lev.position.set(.15,.12,0); wr.add(lev); g.userData.lever=lev;
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.55,8), gr); arm.position.set(0,.27,0); lev.add(arm);
  const hd=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.14,8), dk); hd.rotation.z=PI/2; hd.position.set(-.05,.55,0); lev.add(hd);
  const lab=new THREE.Mesh(new THREE.PlaneGeometry(.18,.08), new THREE.MeshBasicMaterial({ map:entTex(128,56,(c,w,h)=>{ c.fillStyle='#e0b414'; c.fillRect(0,0,w,h); c.fillStyle='#111'; c.font='bold 22px monospace'; c.textAlign='center'; c.fillText('⚠ ACQUA',w/2,36); }) })); lab.position.set(0,.3,-.245); lab.rotation.y=PI; g.add(lab);
  g.traverse(o=>{ if (o.isMesh){ o.castShadow=true; o.receiveShadow=true; } });
  return g;
}
// mani dell'attrezzo nel mondo: polsi girati verso le spalle della camera
function faceGlovesWorld(tool){ tool.updateMatrixWorld(true); const yaw=camera.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw);
  tool.children.forEach(o=>{ if (!o.userData.side) return; const sd=o.userData.side==='l'?-1:1; if (!o.userData.qBase) o.userData.qBase=o.quaternion.clone();
    const sx=sd*.2, sz=.1, v=new THREE.Vector3(camera.position.x+sx*c+sz*s, camera.position.y-.36, camera.position.z-sx*s+sz*c); tool.worldToLocal(v); v.sub(o.position).applyQuaternion(o.userData.qBase.clone().invert());
    o.quaternion.copy(o.userData.qBase).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(v.x,v.z)-Math.atan2(.9*sd,.45))); }); }
function actBucket(m){
  const d0=S.dirt||0; let snd=0; const bk=m.bk, wp=new THREE.Vector3(); bk.getWorldPosition(wp);
  const ang=Math.atan2(P.x-wp.x,P.z-wp.z), sx=wp.x+Math.sin(ang)*.95, sz=wp.z+Math.cos(ang)*.95, yaw=Math.atan2(-(wp.x-sx),-(wp.z-sz));
  if (RL.bkMop){ RL.bkMop.parent&&RL.bkMop.parent.remove(RL.bkMop); } RL.bkMop=buildTool(Math.min(1,toolTier())); RL.bkMop.visible=false; L.group.add(RL.bkMop);
  const wat=bk.userData.water, wr=bk.userData.wringer, lev=bk.userData.lever; wat.material.color.setRGB(.29+.3*d0,.23+.2*d0,.16);
  startAct({ dur:4.4, walk:.8, keys:[{t:.8,x:sx,z:sz,yaw,pitch:-.78},{t:3.9,x:sx,z:sz,yaw,pitch:-.78},{t:4.4,x:sx,z:sz,yaw,pitch:-.3}],
    upd:(t,dt)=>{ G.vmHide=t<4.1; const mp=RL.bkMop; mp.visible=t>.5&&t<4.1;
      const dip=seg01(t,.8,1.3)*(1-seg01(t,3.7,4.1)), bounce=t>1.3&&t<2.5?Math.abs(Math.sin((t-1.3)*7)):0, inW=seg01(t,2.5,2.8)*(1-seg01(t,3.6,3.8)), press=t>2.8&&t<3.6?Math.abs(Math.sin((t-2.8)*PI*2.5)):0;
      const tgt=new THREE.Vector3(0,.3+inW*.18,inW*.1).applyMatrix4(bk.matrixWorld), grip=new THREE.Vector3(sx+(wp.x-sx)*.25,1.6,sz+(wp.z-sz)*.25), dir=tgt.clone().sub(grip).normalize();
      const len=grip.distanceTo(tgt); mp.position.copy(grip).addScaledVector(dir,(len-1.34)+(-.4*(1-dip))+bounce*.08); mp.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
      faceGlovesWorld(mp); lev.rotation.z=-press*.9; wat.position.y=.38+Math.sin(t*20)*.004*(t>1.3&&t<2.5?1:0);
      if (t>1.3&&t<2.5 && Math.random()<dt*12){ A.play(pick(['splash','mop']),{vol:.35,rate:1+Math.random()*.3,dur:.3}); for (let i=0;i<5;i++) emit(tgt.x+rnd(-.12,.12),.42,tgt.z+rnd(-.12,.12),rnd(-.7,.7),rnd(.6,1.4),rnd(-.7,.7),.6,.35+.3*d0,.3,.25); }
      if (press>.8){ snd-=dt; if (snd<=0){ snd=.4; A.play('squelch',{vol:.4,rate:1.3,dur:.3}); for (let i=0;i<8;i++) emit(tgt.x,.48,tgt.z,rnd(-.2,.2),rnd(-1,-.2),rnd(-.2,.2),.5,.4,.3,.25); } }
      S.dirt=d0*(1-seg01(t,1.3,3.6)); },
    end:()=>{ RL.bkMop.visible=false; S.dirt=0; save(); toast('Mocio sciacquato.','grn',1600); } });
}
function safeCode(si){ let h=(S.emp*7919+si*104729+31)>>>0; h^=h<<13; h>>>=0; h^=h>>>17; h^=h<<5; h>>>=0; return String(1000+h%9000); }
function safeMesh(){
  const g=new THREE.Group(), st=SMAT(0x3c4246,.35,.8), dk=SMAT(0x15181a,.5,.6), br=SMAT(0xb8933a,.3,.9);
  const back=new THREE.Mesh(new THREE.BoxGeometry(.56,.56,.06), dk); back.position.set(0,1.15,.03); g.add(back);
  const fr=[[.56,.05,.12,0,1.405],[.56,.05,.12,0,.895],[.05,.56,.12,-.255,1.15],[.05,.56,.12,.255,1.15]]; fr.forEach(([w,h,d,x,y])=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),st); b.position.set(x,y,.06); b.castShadow=true; g.add(b); });
  const inner=new THREE.Mesh(new THREE.BoxGeometry(.46,.46,.01), SMAT(0x0a0a0a,.9)); inner.position.set(0,1.15,.065); g.add(inner);
  const env=new THREE.Mesh(new THREE.BoxGeometry(.22,.02,.15), SMAT(0xd8c8a0,.8)); env.position.set(-.04,.95,.1); g.add(env);
  const card=new THREE.Mesh(new THREE.BoxGeometry(.09,.004,.055), SMAT(0xe8c33a,.3,.6,0x332200)); card.position.set(.08,.945,.1); card.rotation.y=.3; g.add(card);
  const door=new THREE.Group(); door.position.set(-.23,1.15,.125); g.add(door); g.userData.door=door;
  const dp=new THREE.Mesh(new THREE.BoxGeometry(.46,.46,.04), st); dp.position.set(.23,0,0); dp.castShadow=true; door.add(dp);
  const pad=new THREE.Mesh(new THREE.PlaneGeometry(.12,.16), new THREE.MeshBasicMaterial({ map:entTex(96,128,(c,w,h)=>{ c.fillStyle='#111'; c.fillRect(0,0,w,h); c.fillStyle='#3f3'; c.fillRect(8,8,80,22); c.fillStyle='#9a9a9a'; for (let i=0;i<12;i++){ c.fillRect(10+(i%3)*28,38+Math.floor(i/3)*22,22,16); } }) })); pad.position.set(.34,.05,.021); door.add(pad);
  const hd=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.03,16), br); hd.rotation.x=PI/2; hd.position.set(.14,0,.035); door.add(hd);
  const hb=new THREE.Mesh(new THREE.BoxGeometry(.11,.016,.016), br); hb.position.set(.14,0,.055); door.add(hb); g.userData.handle=hb;
  const led=new THREE.Mesh(new THREE.SphereGeometry(.01,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.2,.1) })); led.position.set(.34,.17,.022); door.add(led); g.userData.led=led;
  return g;
}
const TEX_ASH=()=>wTex('ash',(c,w,h)=>{ c.filter='blur(5px)'; wBlob(c,128,128,108,'rgba(70,68,64,.7)',24); wBlob(c,128,128,80,'rgba(40,38,36,.85)',22); c.filter='none'; for (let i=0;i<500;i++){ const a=Math.random()*6.28, d=Math.random()*96, v=Math.random()<.2?170:40+Math.random()*50; c.fillStyle=`rgba(${v},${v*.97},${v*.92},${.3+Math.random()*.6})`; c.fillRect(128+Math.cos(a)*d,128+Math.sin(a)*d,1+Math.random()*3,1+Math.random()*3); } });
const TEX_SCUFF=()=>wTex('scuff',(c,w,h)=>{ c.lineCap='round'; for (let s=0;s<3;s++){ const ox=26+Math.random()*30, oy=50+s*62+Math.random()*16, ang=-.3+Math.random()*.6; for (let k=0;k<4;k++){ const y0=oy+k*11, L=180+Math.random()*30;
    const path=()=>{ c.beginPath(); c.moveTo(ox,y0); c.bezierCurveTo(ox+L*.35,y0+ang*40,ox+L*.7,y0+ang*70,ox+L,y0+ang*95); };
    c.strokeStyle='rgba(225,212,190,.75)'; c.lineWidth=7; path(); c.stroke(); c.strokeStyle='rgba(20,12,8,.95)'; c.lineWidth=3; path(); c.stroke(); } } });
const TEX_CEIL=()=>wTex('ceil',(c,w,h)=>{ c.filter='blur(6px)'; wBlob(c,128,128,110,'rgba(110,70,30,.35)',26); c.filter='blur(3px)'; wBlob(c,128,128,85,'rgba(90,30,15,.55)',24); wBlob(c,120,135,55,'rgba(60,10,6,.8)',20); c.filter='none'; c.strokeStyle='rgba(70,35,15,.6)'; c.lineWidth=3; for (let r=60;r<120;r+=14){ c.beginPath(); for (let i=0;i<=30;i++){ const a=i/30*6.283, rr=r*(.85+Math.random()*.25); c.lineTo(128+Math.cos(a)*rr,128+Math.sin(a)*rr); } c.stroke(); } });
function spawnTasks(si, rng){
  const n=(a,b)=>a+Math.floor(rng()*(b-a+1)), put=(t,k)=>{ for (let i=0;i<k;i++) addTask(t,rng); };
  const T=[ {paper:[3,5],glass:[0,1]}, {paper:[2,4],chair:[3,5],glass:[1,3]}, {paper:[3,4],chair:[1,2],crust:[3,5],lamp:[2,3],glass:[1,2],ceil:[1,2]}, {crust:[2,4],acid:[3,5],egg:[2,3],lamp:[1,2],ash:[2,4],scuff:[1,2]}, {crust:[2,3],acid:[2,4],egg:[2,4],bag:[3,4],flood:[2,3],ash:[1,2],ceil:[1,2],scuff:[2,3]}, {acid:[3,5],egg:[3,5],bag:[3,5],flood:[2,4],scuff:[2,4],ceil:[1,3]}, {paper:[3,4],glass:[2,3],ceil:[2,3],scuff:[2,3],ash:[1,2],chair:[2,3]} ][si]||{};
  if (!lv('pole')) delete T.ceil;
  for (const t in T){ const k=n(...T[t]);
    if (t==='lamp'){ const br=L.fx.filter(f=>f.st===0 && reachable(f.x,f.z) && circleFree(f.x,f.z,.35)).sort(()=>rng()-.5).slice(0,k); br.forEach(f=>{ const a=[f.x,f.z]; a.fx=f; addTask('lamp',rng,a); }); }
    else put(t,k); }
  // secchio per sciacquare il mocio, vicino all'ingresso
  { let best=null, bd=1e9; for (let k=0;k<160;k++){ const p=freePoint(rng,.45); if (!p || !reachable(p[0],p[1])) continue; const d=Math.abs(Math.hypot(p[0],p[1]+1.6)-1.6); if (d<bd && Math.hypot(p[0],p[1])>1.6){ bd=d; best=p; } } if (best) addTask('bucket',rng,best); }
  // cassaforte di piano + indizio con la combinazione (finché non l'hai aperta)
  if (si<=5 && !(S.safes||[]).includes(si)){ const w=wallSpot(rng,1.4); if (w){ const sm=addTask('safe',rng,Object.assign([w.x+w.nx*.12,w.z+w.nz*.12],{ wall:w })); if (sm){
    let ok=null; if (si===3||si===5){ for (let k=0;k<12 && !ok;k++){ const w2=wallSpot(rng,1.6); if (w2 && Math.hypot(w2.x-w.x,w2.z-w.z)>5) ok=addTask('note',rng,Object.assign([w2.x+w2.nx*.12,w2.z+w2.nz*.12],{ wall:w2 })); } }
    else { const ds=L.desks.slice().sort(()=>rng()-.5); for (const d of ds){ if (Math.hypot(d.x-w.x,d.z-w.z)<4) continue; ok=addTask('note',rng,Object.assign([d.x+(rng()-.5)*.6,d.z+(rng()-.5)*.3],{ y:.765 })); if (ok) break; }
      if (!ok){ const fp=freePoint(rng,.4); if (fp) ok=addTask('note',rng,fp); } }
    if (!ok){ sm.done=true; sm.g.visible=false; } } } }
  // imprevisti del turno
  if (si>=0 && rng()<.22+si*.03){ const w=wallSpot(rng,1.2); const lk=w?addTask('locker',rng,Object.assign([w.x+w.nx*.27,w.z+w.nz*.27],{ wall:w })):null; if (lk){ const pool=L.messes.filter(m=>!m.custom && !m.wall); if (pool.length){ const km=pick(pool,rng); km.key=true; } } }
  if (si>=1 && rng()<.25+si*.02){ const w=wallSpot(rng,1.4); if (w) addTask('mate',rng,Object.assign([w.x+w.nx*.35,w.z+w.nz*.35],{ wall:w })); }
  // tritarifiuti vicino all'uscita
  L.chute=null;
  if (L.messes.some(m=>m.type==='bag')){ let best=null, bd=1e9; for (let k=0;k<120;k++){ const p=freePoint(rng,.6); if (!p || !reachable(p[0],p[1])) continue; const d=Math.hypot(p[0],p[1]+2.2); if (d<bd && d>1.6){ bd=d; best=p; } }
    if (best){ const c=chuteMesh(); c.position.set(best[0],0,best[1]); c.rotation.y=Math.atan2(-best[0],-.3-best[1]); L.group.add(c); L.chute={ x:best[0], z:best[1], g:c }; L.col.push({ x0:best[0]-.42, x1:best[0]+.42, z0:best[1]-.42, z1:best[1]+.42 }); } }
}
// ---------- avanzamento di un compito ----------
function taskStep(m, pw, dt, main){
  if (m.type==='locker' && !G.key){ if (main && !G.lockMsg){ G.lockMsg=true; toast('Armadietto chiuso con il lucchetto. La chiave è nascosta sotto uno dei residui.','',3800); A.play('handle',{vol:.5}); } return; }
  m.hp-=pw*dt; const r=clamp(m.hp/m.max,0,1), t=m.type;
  if (t==='paper') m.papers.forEach((d,i)=>{ const k=clamp((1-r)*m.papers.length-i,0,1); d.position.y=.004+k*.5; d.scale.setScalar((1-k)*.4+.001); });
  if (t==='chair'){ m.chair.rotation.z=PI/2*r; m.chair.position.y=.24*r; if (main && Math.random()<dt*3) A.play('creak',{vol:.25,rate:1.4}); }
  if (t==='glass'){ m.shards.forEach((d,i)=>{ const k=clamp((1-r)*m.shards.length-i,0,1); d.scale.setScalar(Math.max(.001,(1-k)*d.userData.s0)); d.visible=k<1; });
    if (main && curTool()!=='broom' && Math.random()<dt*.9){ lensBlood(1,false); A.play('glass',{vol:.3,rate:1.3,dur:.3}); vib([25]); if (!G.glassMsg){ G.glassMsg=true; toast(lv('broom')?'Ti tagli: usa la SCOPA.':'Ti tagli con i vetri. Serve SCOPA E PALETTA (FORNITURE).','red',3200); } }
    if (main && Math.random()<dt*5) A.play('glass',{vol:.12,rate:1.8+Math.random(),dur:.15}); }
  if (t==='ceil'){ m.dec.material.userData.dis.value=(1-r)*.95; if (main && curTool()!=='pole' && !G.ceilMsg){ G.ceilMsg=true; toast('Il soffitto è troppo alto. Serve l\'ASTA TELESCOPICA (FORNITURE).','',3000); } if (Math.random()<dt*10) emit(m.x+rnd(-.3,.3),WH-.05,m.z+rnd(-.3,.3),rnd(-.3,.3),rnd(-1.5,-.5),rnd(-.3,.3),.8,.7,.55,.4); }
  if (t==='ash'||t==='scuff'){ m.dec.material.userData.dis.value=(1-r)*.95; if (m.lumps) m.lumps.forEach(l=>l.scale.setScalar(Math.max(.01,r))); if (t==='ash' && Math.random()<dt*14) emit(m.x+rnd(-.4,.4),.05,m.z+rnd(-.4,.4),rnd(-.4,.4),rnd(.3,.9),rnd(-.4,.4),1.2,.45,.43,.4); }
  if (t==='bucket'){ if (m.hp<=0){ m.hp=m.max; actBucket(m); } return; }
  if (t==='seat'){ if (m.hp<=0 && !m.done){ m.hp=0; m.done=true; presFinale(); } return; }
  if (t==='note'){ if (m.hp<=0){ m.hp=0; completeMess(m); readClue(m); } return; }
  if (t==='safe'){ if (m.locked){ m.hp=m.max; if (main && !G.safeMsg2){ G.safeMsg2=true; toast('Tastierino bloccato fino al prossimo turno.','red',2400); } return; } m.userHandle=(m.userHandle||0)+dt; m.sf.userData.handle.rotation.z=Math.sin(G.t*12)*.15; if (m.hp<=0){ m.hp=m.max; openKeypad(m); } return; }
  if (t==='crust'||t==='acid'||t==='flood'){ m.dec.material.userData.dis.value=(1-r)*.95; if (m.lumps) m.lumps.forEach(l=>l.scale.setScalar(Math.max(.01,r))); }
  if (t==='egg'){ m.egg.userData.sacs.forEach((s,i)=>{ const k=clamp((1-r)*m.egg.userData.sacs.length-i,0,1); s.scale.set(1+k*.5,Math.max(.05,1-k),1+k*.5); }); if (main && Math.random()<dt*6){ A.squish(); lensBlood(1,false); } }
  if (t==='lamp'){ m.tube.rotation.z=.45*r; m.tube.position.y=WH-.45+.3*(1-r); if (Math.random()<dt*8) emit(m.x+rnd(-.2,.2),WH-.3,m.z+rnd(-.2,.2),rnd(-1,1),rnd(-.5,.5),rnd(-1,1),rnd(.3,.7),4,2,.6); if (main && Math.random()<dt*2) A.zapAt(m.x,m.z); }
  if (t==='locker'){ m.lk.userData.lock.rotation.z=(1-r)*1.2; if (m.hp<=m.max*.5) m.lk.userData.door.rotation.y=-(1-r*2)*1.9; }
  if (t==='mate' && m.hum){ if (m.faked) return; if (main && Math.random()<dt*1.2) A.play('groan_s',{vol:.4,rate:1.05}); if (m.fake && r<.5 && !m.faked){ m.faked=true; mateHumanFake(m); return; } }
  else if (t==='mate'){ if (m.faked) return; const lift=(1-r); m.mate.userData.piv.rotation.x=-lift*.95+Math.sin(G.t*30)*.01*(r<1?1:0); if (main && Math.random()<dt*3) A.play('metal_hit',{vol:.15,rate:.5+Math.random()*.2,dur:.3}); if (main && Math.random()<dt*1.2) A.play('groan_s',{vol:.4,rate:1.05}); if (m.fake && r<.5 && !m.faked){ m.faked=true; fakeMate(m); return; } }
  if (t==='bag' && main && Math.random()<dt*4) A.play('drag',{vol:.3,dur:.4});
  // suoni e particelle per attrezzo
  if (main && !isHand(m)){ G.scrubSnd=(G.scrubSnd||0)-dt; if (G.scrubSnd<=0){ const k=curTool(); G.scrubSnd=k==='vac'?.5:k==='spray'?.22:.3;
      if (k==='scraper') A.play('scrape',{vol:.35,rate:.9+Math.random()*.4,dur:.35}); else if (k==='spray') A.play('splash',{vol:.18,rate:2.2,dur:.18}); else if (k==='vac') A.play('vent',{vol:.35,rate:1.7,dur:.55}); else A.squish(); }
    toolFx(m,dt);
    if (t==='acid' && curTool()!=='spray' && Math.random()<dt*2){ A.play('slime',{vol:.3,rate:1.8,dur:.4}); for (let i=0;i<6;i++) emit(m.x+rnd(-.3,.3),.05,m.z+rnd(-.3,.3),rnd(-.2,.2),rnd(.5,1.3),rnd(-.2,.2),1,.5,.8,.2); if (!G.acidMsg){ G.acidMsg=true; toast('L\'acido corrode il mocio. Serve il NEUTRALIZZANTE.','red',3200); } } }
  if (m.hp<=0){ if (m.grab) grabBag(m); else completeMess(m); }
}
function toolFx(m,dt){
  const ud=vmTool&&vmTool.userData, tip=ud&&ud.tip?ud.tip.getWorldPosition(_wv3):null, ty=m.wall?m.y:.05;
  if (Math.random()>dt*40) return;
  if (ud&&ud.kind==='vac' && tip){ const sx=m.x+rnd(-.5,.5), sz=m.z+rnd(-.5,.5); emit(sx,ty,sz,(tip.x-sx)*2.2,(tip.y-ty)*2.2,(tip.z-sz)*2.2,.45,.35,.32,.3); return; }
  if (tip){ const col=ud.kind==='spray'?[.7,1,.5]:[.8,1,.9]; emit(tip.x,tip.y,tip.z,(m.x-tip.x)*3+rnd(-.3,.3),(ty-tip.y)*3+rnd(0,.5),(m.z-tip.z)*3+rnd(-.3,.3),.5,...col); return; }
  const dust=curTool()==='scraper'; emit(m.x+rnd(-.3,.3),ty+.05,m.z+rnd(-.3,.3),rnd(-.6,.6),rnd(.4,1.4),rnd(-.6,.6),.7, dust?.35:.9, dust?.22:.9, dust?.12:.85);
}
// ---------- sacchi: si trascinano fino al tritarifiuti ----------
const carryMax=()=>1+lv('cart');
function grabBag(m){
  G.carry=G.carry||[]; if (G.carry.length>=carryMax()){ m.hp=m.max*.2; if (!G.fullMsg){ G.fullMsg=true; toast(`Puoi portare ${carryMax()} sacc${carryMax()>1?'hi':'o'} alla volta. Il carrello in FORNITURE ne porta di più.`,'',3200); } return; }
  m.done=true; m.carried=true; m.g.visible=false; G.carry.push(m); A.play('bodyfall',{vol:.25,rate:1.5}); vib([25]);
  toast(`Sacco preso (${G.carry.length}/${carryMax()}). Portalo al TRITARIFIUTI.`,'',2600); updCarryVM();
}
function updCarryVM(){
  if (!G.carryVM){ G.carryVM=new THREE.Group(); camera.add(G.carryVM); const b=bagMesh(mulberry32(5)); b.children[2].visible=false; b.scale.setScalar(.55); G.carryVM.add(b); G.carryVM.position.set(-.34,-.52,-.5); G.carryVM.rotation.set(.2,.4,.1); gloveOn(G.carryVM,0,.3,0); }
  G.carryVM.visible=!!(G.carry&&G.carry.length) && G.state==='shift';
}
function updCarry(dt){
  if (!G.carry || !G.carry.length){ if (G.carryVM) G.carryVM.visible=false; return; }
  if (G.carryVM){ G.carryVM.visible=G.state==='shift'; G.carryVM.position.y=-.52+Math.abs(Math.sin(G.step*PI))*.03*G.moveAmt; G.carryVM.rotation.z=.1+Math.sin(G.step*PI)*.06*G.moveAmt; }
  const c=L.chute; if (c){ c.g.userData.led.material.color.setRGB(.2,2+Math.sin(G.t*6)*1.2,.4); if (Math.hypot(c.x-P.x,c.z-P.z)<1.5){
    for (const m of G.carry){ m.carried=false; completeMess(m); } A.play('crunch1',{vol:.7}); A.play('door_motor',{vol:.3,rate:1.6,dur:1.2}); G.shake=Math.max(G.shake,.03); vib([60,40,60]);
    toast(`Sacc${G.carry.length>1?'hi':'o'} nel tritarifiuti.`,'grn',2000); G.carry=[]; updCarryVM(); } }
}
function spdMod(){ let k=G.coffee&&G.state==='shift'?1.08:1; if (G.carry&&G.carry.length) k*=lv('cart')?.85:.68; if (G.inFlood) k*=.72; return k; }
// ---------- armadietto e collega ----------
function lockerShow(m, obj, y=1.0){ obj.position.set(.0,y,-.02); obj.traverse(o=>{ if (o.isMesh) o.castShadow=true; }); m.lk.add(obj); m.lk.userData.inside=obj; }
function lockerReward(m){
  const n=night(), r=Math.random();
  // interno dell'armadietto: mensole e una giacca appesa, sempre
  { const sh=new THREE.Mesh(new THREE.BoxGeometry(.44,.015,.42), SMAT(0x2a2e31,.6,.4)); sh.position.set(0,1.45,0); m.lk.add(sh); const sh2=sh.clone(); sh2.position.y=.9; m.lk.add(sh2);
    const jk=new THREE.Mesh(organic(new THREE.CylinderGeometry(.13,.16,.55,12,4),.01,20,m.x), SMAT(0x3a3f2e,.95)); jk.scale.z=.4; jk.position.set(.05,1.15,-.12); m.lk.add(jk); }
  if (n>=3 && r<.2){ // dentro c'è qualcuno
    A.play('bodyfall',{vol:.9}); A.play('stinger2',{vol:.7}); scare(1); G.flash=.3; lensBlood(4,true);
    const hb=humOK()?makeHuman(Math.random()<.5?'worker':'clerk',{ pale:true }):null; if (hb){ const ry=m.g.rotation.y; hb.g.position.set(m.x+Math.sin(ry)*.1,0,m.z+Math.cos(ry)*.1); hb.g.rotation.y=ry; L.group.add(hb.g); hb.play('fall',{ once:true, speed:1.2 }); } else { const body=new THREE.Mesh(remainsGeo(mulberry32(9),SECT[S.sector].exp), fleshMat); body.position.set(m.x,0,m.z+.4); L.group.add(body); } toast('Nell\'armadietto c\'era il suo proprietario.','red',3400); return; }
  if (r<.45 && (S.tapes||[]).length<TAPES.length){ const got=S.tapes||(S.tapes=[]); const i=TAPES.findIndex((_,k)=>!got.includes(k)); if (i>=0){ const cs=new THREE.Group(); const b=new THREE.Mesh(new THREE.BoxGeometry(.1,.064,.016), SMAT(0x1d1d1f,.4)); cs.add(b); const lb=new THREE.Mesh(new THREE.PlaneGeometry(.08,.02), SMAT(0xd8d0b8,.8)); lb.position.set(0,.015,.0085); cs.add(lb); cs.rotation.set(-.3,0,.2); lockerShow(m,cs,.94); got.push(i); save(); A.tapeStart(); toast(`<b>NASTRO TROVATO</b><br>${TAPES[i][0]}`,'item',3800); checkMsgs(); checkAch(); return; } }
  const avail=ITEMS.map((_,i)=>i).filter(i=>ITEMS[i].s<=S.sector && !S.items.includes(i));
  if (r<.7 && avail.length){ const it=pick(avail); const o=itemModel(it); o.g.scale.setScalar(o.doc?.5:1.4); lockerShow(m,o.g,o.doc?.95:.98); foundItem(it); return; }
  const env=new THREE.Mesh(new THREE.BoxGeometry(.2,.012,.11), SMAT(0xe8e2cc,.8)); env.rotation.set(0,.3,0); lockerShow(m,env,.915);
  const v=Math.round(40*SECT[S.sector].mult*payMult()); G.pend+=v; popup('+₡'+fmt(v)); toast(`Nell\'armadietto: una busta paga mai ritirata. +₡${fmt(v)}`,'grn',3000);
}
const MATE_LINES=['Grazie… non andare nel corridoio a sinistra. C\'è qualcosa sul soffitto.','Mi chiamo… non me lo ricordo. Avevo un numero. #00{n}?','Ti ho visto anche ieri. Eri qui anche ieri? Eri tu?','Dì alla Supervisione che il cliente ha fame prima del solito.','Non pulire le uova. Schiacciale. Se le lasci, si aprono.','Il tritarifiuti… non chiederti cosa ci finisce.'];
function mateDone(m){
  const v=Math.round(60*SECT[S.sector].mult*payMult()); G.pend+=v; popup('+₡'+fmt(v));
  hsub(`<b>COLLEGA:</b> ${pick(MATE_LINES).replace('{n}',String(30+Math.floor(Math.random()*16)))}`,6); A.play('groan',{vol:.4});
  m.helped=true; if (m.hum) mateHumanDone(m); else m.crawl=0; setTimeout(()=>A.play('drag',{vol:.5,dur:2.5}),900); S.stats.helped=(S.stats.helped||0)+1; checkAch();
}
function fakeMate(m){
  // sotto non c'è nessuno: solo la testa e il braccio
  const g=m.mate; g.userData.under.visible=false; g.userData.piv.rotation.x=-.95; A.play('ghost',{vol:.8}); A.play('crunch2',{vol:.6,rate:1.4}); let t=0;
  const hr=g.userData.hands[0], h=g.userData.head;
  const iv=setInterval(()=>{ t+=.05; h.rotation.x=Math.min(1.2,t*4); if (hr) hr.root.position.z+=.04; if (t>.7){ clearInterval(iv); scare(1,'stinger'); G.flash=.35; lensBlood(3,true); m.g.visible=false; m.done=true; m.dieT=0; toast('Sotto non c\'era nessuno. Solo quello che restava.','red',3000); } },50);
}
// ---------- uova: se non le distruggi in tempo si schiudono ----------
function updTasks(dt){
  G.inFlood=false;
  for (const m of L.messes){ if (!m.custom || m.done) continue;
    if (m.type==='egg'){ m.hatch-=dt; const fast=m.hatch<12; const s=1+Math.sin(G.t*(fast?14:3)+m.x)*(fast?.06:.025); m.egg.scale.set(s,1/s,s); m.egg.userData.mat.emissiveIntensity=fast?1.5+Math.sin(G.t*14):1;
      if (fast && !m.warned && Math.hypot(m.x-P.x,m.z-P.z)<14){ m.warned=true; A.playAt('crying',m.x,.3,m.z,{vol:.5,rate:1.6}); toast('Senti qualcosa che si muove dentro le uova.','red',2600); }
      if (m.hatch<=0) hatch(m); }
    if (m.type==='acid'){ if (Math.random()<dt*3) emit(m.x+rnd(-m.r*.6,m.r*.6),.03,m.z+rnd(-m.r*.6,m.r*.6),0,rnd(.2,.5),0,rnd(.4,.9),.6,1,.2);
      if (Math.hypot(m.x-P.x,m.z-P.z)<m.r*.8){ G.stam=Math.max(0,G.stam-dt*1.2); if (!G.acidT || G.t-G.acidT>1.2){ G.acidT=G.t; A.play('slime',{vol:.25,rate:2}); vib([20]); } } }
    if (m.type==='flood' && Math.hypot(m.x-P.x,m.z-P.z)<m.r*.9) G.inFlood=true;
    if (m.type==='ceil'){ m.drip-=dt; if (m.drip<=0){ m.drip=rnd(1.2,3.5); emit(m.x+rnd(-.2,.2),WH-.05,m.z+rnd(-.2,.2),0,-.2,0,1.6,.45,.12,.06); if (Math.hypot(m.x-P.x,m.z-P.z)<7) A.playAt('drip',m.x,.1,m.z,{vol:.35,dur:.6}); } }
    if (m.type==='mate'){ m.groanT-=dt; if (m.groanT<=0){ m.groanT=rnd(5,9); const hp=m.hum?m.hum.g.position:m; A.playAt(m.fake?'whisper2':'groan_s',hp.x,.4,hp.z,{vol:.7}); } }
  }
  updCarry(dt); updUrgent(dt); updMates(dt);
}
function hatch(m){
  m.done=true; m.hatched=true; G.total--; A.screechAt(m.x,m.z,.9); A.playAt('gore1',m.x,.2,m.z,{vol:.9});
  for (let i=0;i<40;i++) emit(m.x+rnd(-.2,.2),.2,m.z+rnd(-.2,.2),rnd(-2,2),rnd(1,3),rnd(-2,2),rnd(.6,1.2),.6,.08,.04);
  m.egg.userData.sacs.forEach(s=>{ s.scale.set(1.4,.15,1.4); }); m.egg.userData.mat.emissiveIntensity=0;
  const a=addMess('acid',Math.random,[m.x+.6,m.z+.3]); if (a) G.total++;
  const d=Math.hypot(m.x-P.x,m.z-P.z); if (d<9){ scare(.7,'stinger'); G.shake=Math.max(G.shake,.06); }
  DIR.ten=Math.min(1,DIR.ten+.35); toast('Le uova si sono schiuse.','red',2600);
  if (night()>=5 && !DIR.patrol && Math.random()<.35 && G.time>25) setTimeout(()=>{ if (G.state==='shift' && !DIR.patrol) startPatrol(); },4000);
}
// ---------- commessa urgente ----------
function updUrgent(dt){
  if (G.state!=='shift') return;
  if (!G.urgDone && G.time<G.tmax*.7 && G.time>40){ G.urgDone=true; if (Math.random()<.55){ const c=L.messes.filter(m=>!m.done && !m.custom && Math.hypot(m.x-P.x,m.z-P.z)>7); if (c.length){ const m=pick(c); m.urgent=true; G.urgent={ m, t:38 }; A.osdBeep('red'); vib([30,60,30]); sup('Commessa urgente: un residuo segnalato sul radar. Hai 38 secondi. Paga tripla.',5200); } } }
  const u=G.urgent; if (!u) return; u.t-=dt;
  if (u.m.done){ G.urgent=null; return; }
  if (u.t<=0){ u.m.urgent=false; G.urgent=null; toast('Commessa urgente scaduta.','red',2200); }
}
// ---------- esca ----------
let baitMesh=null;
function throwBait(){
  if (!lv('bait') || G.bait) return; const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw); let x=P.x, z=P.z;
  for (let d=4.5; d>1; d-=.5){ const tx=P.x+fx*d, tz=P.z+fz*d; if (inMap(tx,tz) && circleFree(tx,tz,.25) && los(P.x,P.z,tx,tz) && reachable(tx,tz)){ x=tx; z=tz; break; } }
  S.up.bait--; save(); G.bait={ x, z, t:8 }; A.play('whoosh',{vol:.6}); setTimeout(()=>A.playAt('gore1',x,.1,z,{vol:.8}),350);
  if (!baitMesh){ baitMesh=new THREE.Mesh(remainsGeo(mulberry32(3),1), fleshMat); baitMesh.scale.setScalar(.45); scene.add(baitMesh); }
  baitMesh.position.set(x,0,z); baitMesh.visible=true; flowFrom(x,z); G.baitFF=0; vib([30]);
  if (DIR.patrol){ const Q=DIR.patrol; if (Q.st!=='emerge'){ Q.st='wander'; Q.sus=0; Q.wp=[x,z]; flowFrom(x,z); Q.t=Math.min(Q.t,Q.dur-8); } }
  if (HUNT.st==='charge'||HUNT.st==='spot') HUNT.st='hunt';
  toast('Esca lanciata.','',1500); updBaitBtn();
}
function updBait(dt){
  const b=G.bait; if (!b) return; b.t-=dt; const bp=BEAST.g.position, d=Math.hypot(bp.x-b.x,bp.z-b.z);
  if (d<1.4 && BEAST.g.visible){ if (!b.eat){ b.eat=true; A.play('eat1',{vol:.8}); } if (Math.random()<dt*1.5) A.playAt(pick(['eat2','eat3','crunch1']),b.x,.3,b.z,{vol:.7}); }
  if (b.t<=0){ G.bait=null; if (baitMesh) baitMesh.visible=false; if (DIR.patrol && DIR.patrol.st==='wander'){ DIR.patrol.wp=randReach()||DIR.patrol.wp; flowFrom(DIR.patrol.wp[0],DIR.patrol.wp[1]); } }
}
function updBaitBtn(){ const e=$('#btnBait'); if (!e) return; const on=lv('bait')>0 && !G.bait && ((G.state==='dying' && HUNT.rel>=0) || (G.state==='shift' && DIR.patrol)); show(e,on); if (on) e.querySelector('b').textContent='ESCA ×'+lv('bait'); }
// ---------- modelli in mano dei nuovi attrezzi ----------
function buildKit(kind){
  const g=new THREE.Group(), alu=M(0xc4ccd4,.28,.9), dark=M(0x161616,.7,.2), rng=mulberry32(11);
  g.userData.kind=kind;
  if (kind==='scraper'||kind==='vac'){
    const stick=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,1.3,12), kind==='vac'?M(0x2b2f33,.5,.3):alu); stick.position.y=-.65; g.add(stick);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.02,.018,.22,12), kind==='vac'?M(0xd8c21a,.5):M(0xc0392b,.45)); grip.position.y=-.06; g.add(grip);
    const head=new THREE.Group(); head.position.y=-1.32; g.add(head); g.userData.head=head;
    if (kind==='scraper'){
      const yoke=new THREE.Mesh(new THREE.BoxGeometry(.05,.07,.04), dark); yoke.position.y=.02; head.add(yoke);
      const plate=new THREE.Mesh(new THREE.BoxGeometry(.32,.09,.012), M(0x30343a,.5,.4)); plate.position.set(0,-.03,.01); plate.rotation.x=-.5; head.add(plate);
      const blade=new THREE.Mesh(new THREE.BoxGeometry(.31,.03,.004), M(0xe8eef2,.15,1)); blade.position.set(0,-.085,.038); blade.rotation.x=-.5; head.add(blade); g.userData.blade=blade;
      for (let i=0;i<6;i++){ const s=new THREE.Mesh(new THREE.BoxGeometry(.02+rng()*.03,.012,.006), M(0x4a1a0c,.9)); s.position.set(-.12+rng()*.24,-.07,.03); s.rotation.x=-.5; head.add(s); }
    } else {
      const bend=new THREE.Mesh(new THREE.TorusGeometry(.05,.016,8,16,PI/2), M(0x2b2f33,.5,.3)); bend.rotation.y=PI/2; bend.position.set(0,.0,-.05); head.add(bend);
      const noz=new THREE.Mesh(new THREE.BoxGeometry(.34,.04,.09), M(0x3a3f45,.6,.2)); noz.position.set(0,-.06,-.07); head.add(noz);
      const lip=new THREE.Mesh(new THREE.BoxGeometry(.33,.012,.02), M(0x0a0a0a,.9)); lip.position.set(0,-.085,-.03); head.add(lip);
      const tip=new THREE.Object3D(); tip.position.set(0,-.08,-.06); head.add(tip); g.userData.tip=tip;
      const hose=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,.02,.0),new THREE.Vector3(.0,.06,.07),new THREE.Vector3(.03,.04,.16),new THREE.Vector3(.05,-.02,.2)]),16,.02,8), M(0x5b6066,.6)); head.add(hose);
      const hose2=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1.2,8), M(0x5b6066,.6)); hose2.position.set(.035,-.66,.03); g.add(hose2); g.userData.hose2=hose2;
    }
    g.position.set(.3,-.26,-.3); g.rotation.set(1.25,0,-.3); gloveOn(g,0,.0,0); Object.assign(g.userData,{ stick, L:1.32, sY:-.65, hH:kind==='vac'?.09:.1 });
  } else if (kind==='broom'){ // scopa da interni con paletta agganciata al manico
    const wood=M(0x8a6238,.7), stick=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,1.25,10), wood); stick.position.y=-.62; g.add(stick);
    const head=new THREE.Group(); head.position.y=-1.26; g.add(head); g.userData.head=head;
    const blk=new THREE.Mesh(new THREE.BoxGeometry(.36,.05,.06), M(0x2a5a8a,.55)); head.add(blk);
    const br=new THREE.Mesh(new THREE.BoxGeometry(.35,.11,.05), M(0x1a1a18,.95)); br.position.set(0,-.075,.0); head.add(br);
    for (let i=0;i<18;i++){ const f=new THREE.Mesh(new THREE.BoxGeometry(.004,.12,.004), M(0x26241f,.9)); f.position.set(-.17+i*.02,-.08,.028); f.rotation.x=-.12; head.add(f); }
    const pan=new THREE.Group(); pan.position.set(.07,-.95,.06); g.add(pan);
    const tray=new THREE.Mesh(new THREE.BoxGeometry(.24,.012,.18), M(0xc8b21a,.5)); tray.rotation.x=.3; pan.add(tray);
    const lip=new THREE.Mesh(new THREE.BoxGeometry(.24,.06,.012), M(0xc8b21a,.5)); lip.position.set(0,.03,-.09); pan.add(lip);
    const tip=new THREE.Object3D(); tip.position.set(0,-.12,.03); head.add(tip); g.userData.tip=tip;
    g.position.set(.3,-.24,-.3); g.rotation.set(1.2,0,-.35); gloveOn(g,0,-.04,0); Object.assign(g.userData,{ stick, L:1.26, sY:-.62, hH:.14 });
  } else if (kind==='pole'){ // asta telescopica in alluminio col panno in cima
    const s1=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,1.1,12), alu); s1.position.y=.55; g.add(s1);
    const s2=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1.1,12), M(0xdfe4e8,.25,.9)); s2.position.y=1.5; g.add(s2); g.userData.ext=s2;
    const clamp1=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.05,12), M(0x1f6fbf,.5)); clamp1.position.y=1.08; g.add(clamp1);
    const head=new THREE.Group(); head.position.y=2.05; g.add(head); g.userData.head=head; s2.add(new THREE.Object3D());
    const piv=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.05), dark); head.add(piv);
    const pad=new THREE.Mesh(new THREE.BoxGeometry(.42,.03,.13), M(0x1f6fbf,.6)); pad.position.y=.04; head.add(pad);
    const fib=new THREE.Mesh(new THREE.BoxGeometry(.44,.03,.15), M(0x8a9095,1)); fib.position.y=.07; head.add(fib); g.userData.fib=fib;
    const tip=new THREE.Object3D(); tip.position.set(0,.1,0); head.add(tip); g.userData.tip=tip;
    g.position.set(.26,-.42,-.42); g.rotation.set(-.62,0,-.18); gloveOn(g,0,.04,0); Object.assign(g.userData,{ stick:null, L:2.05, up:true, hH:.1 });
  } else if (kind==='polish'){ // lucidatrice monospazzola: manubrio, colonna e disco
    const red=M(0xb02a1e,.45,.2), col=new THREE.Mesh(new THREE.CylinderGeometry(.02,.022,1.15,12), M(0x2b2f33,.4,.6)); col.position.y=-.58; g.add(col);
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.38,10), M(0x2b2f33,.4,.6)); bar.rotation.z=PI/2; g.add(bar);
    [-1,1].forEach(sd=>{ const gr=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.1,10), dark); gr.rotation.z=PI/2; gr.position.x=sd*.16; g.add(gr); });
    const head=new THREE.Group(); head.position.y=-1.18; g.add(head); g.userData.head=head;
    const mot=new THREE.Mesh(new THREE.CylinderGeometry(.11,.13,.2,20), red); mot.position.y=.08; head.add(mot);
    const hood=new THREE.Mesh(new THREE.CylinderGeometry(.24,.25,.06,28), M(0x6a7075,.4,.5)); hood.position.y=-.04; head.add(hood);
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.03,28), M(0x30343a,.9)); disc.position.y=-.085; head.add(disc); g.userData.disc=disc;
    for (let i=0;i<6;i++){ const n=new THREE.Mesh(new THREE.BoxGeometry(.2,.032,.012), M(0x101215,.9)); n.rotation.y=i/6*PI; n.position.y=-.086; disc.add(n); }
    const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.05,-.1,0),new THREE.Vector3(.14,-.4,.05),new THREE.Vector3(.12,-.9,.02),new THREE.Vector3(.06,-1.05,0)]),20,.008,6), M(0xe8c21a,.6)); g.add(cable);
    const tip=new THREE.Object3D(); tip.position.set(0,-.1,0); head.add(tip); g.userData.tip=tip;
    g.position.set(.0,-.17,-.36); g.rotation.set(1.12,0,0); g.userData.twoHand=true;
    const gl=gloveOn(g,.16,0,0); gl.rotation.z=PI/2; Object.assign(g.userData,{ stick:col, L:1.18, sY:-.58, hH:.1, bar:true });
  } else { // spray: flacone a pompa con lancia
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(.055,.06,.2,20), new THREE.MeshMatcapMaterial({ color:0xe8d83a, matcap:MATCAP })); tank.position.set(0,-.12,.06); g.add(tank);
    const liq=new THREE.Mesh(new THREE.CylinderGeometry(.052,.057,.12,20), new THREE.MeshBasicMaterial({ color:new THREE.Color(.4,1.1,.2), transparent:true, opacity:.55 })); liq.position.set(0,-.16,.06); g.add(liq); g.userData.tank=liq;
    const lab=new THREE.Mesh(new THREE.CylinderGeometry(.061,.061,.08,20,1,true), new THREE.MeshBasicMaterial({ map:entTex(256,64,(c,w,h)=>{ c.fillStyle='#111'; c.fillRect(0,0,w,h); c.fillStyle='#e8d83a'; c.font='bold 28px monospace'; c.fillText('⚠ NEUTRA-7',20,42); }) })); lab.position.set(0,-.08,.06); g.add(lab);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,.05,14), dark); top.position.set(0,.0,.06); g.add(top);
    const pump=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.08,8), alu); pump.position.set(0,.06,.06); g.add(pump); g.userData.pump=pump;
    const knob=new THREE.Mesh(new THREE.BoxGeometry(.06,.018,.03), dark); knob.position.set(0,.1,.06); pump.add(knob); knob.position.set(0,.04,0);
    const body=new THREE.Mesh(new THREE.BoxGeometry(.045,.06,.11), dark); body.position.set(0,.01,-.03); g.add(body);
    const trig=new THREE.Mesh(new THREE.BoxGeometry(.012,.045,.018), M(0xc81f1f,.4)); trig.position.set(0,-.03,-.03); trig.rotation.x=.3; g.add(trig); g.userData.trig=trig;
    const lance=new THREE.Mesh(new THREE.CylinderGeometry(.007,.009,.42,10), alu); lance.rotation.x=PI/2; lance.position.set(0,.02,-.29); g.add(lance);
    const noz=new THREE.Mesh(new THREE.CylinderGeometry(.014,.009,.04,10), M(0xd8c21a,.5)); noz.rotation.x=PI/2; noz.position.set(0,.02,-.51); g.add(noz);
    const tip=new THREE.Object3D(); tip.position.set(0,.02,-.54); g.add(tip); g.userData.tip=tip;
    g.position.set(.24,-.25,-.48); g.scale.setScalar(.9); gloveOn(g,0,-.03,-.01,.3);
  }
  g.traverse(o=>{ if (o.isMesh){ o.castShadow=false; o.receiveShadow=false; } });
  g.userData.base=[g.position.x,g.position.y,g.position.z]; g.userData.rot=[g.rotation.x,g.rotation.y,g.rotation.z];
  return g;
}
// ===== RIG DEGLI ATTREZZI A MANICO: spazio del corpo (solo yaw), testa appoggiata sul pavimento/sul bersaglio =====
const RG={ q:new THREE.Quaternion(), qb:new THREE.Quaternion(), qh:new THREE.Quaternion(), m:new THREE.Matrix4(), e:new THREE.Euler(0,0,0,'ZXY'), G:new THREE.Vector3(), T:new THREE.Vector3(), H:new THREE.Vector3(), d:new THREE.Vector3(), X:new THREE.Vector3(), Y:new THREE.Vector3(), Z:new THREE.Vector3(), w:new THREE.Vector3(), Hs:new THREE.Vector3() };
function bodyFromWorld(out,x,y,z){ const yaw=camera.rotation.y, dx=x-camera.position.x, dy=y-camera.position.y, dz=z-camera.position.z, c=Math.cos(yaw), s=Math.sin(yaw); return out.set(dx*c-dz*s, dy, dx*s+dz*c); }
function rigStick(dt){
  const ud=vmTool.userData, tg=G.target, hand=G.cleaning&&tg&&isHand(tg), act=G.cleaning&&tg&&!isHand(tg);
  G.vmC=lerp(G.vmC,act?1:0,Math.min(1,dt*6)); G.handK=lerp(G.handK||0,hand?1:0,Math.min(1,dt*8)); const c=G.vmC, w=G.t*14, sw=G.swapT>0?G.swapT/.35:0, ma=G.moveAmt||0;
  const floorY=-camera.position.y, bob=Math.sin(G.step*PI)*.012*ma, bob2=Math.abs(Math.cos(G.step*PI))*.01*ma;
  // impugnatura (mano alta) nello spazio del corpo
  const Gp=ud.bar ? RG.G.set(bob, lerp(-.3,-.28,c)+bob2-G.handK*.5-sw*.4, lerp(-.36,-.4,c)) : RG.G.set(lerp(.24,.15,c)+bob, lerp(-.21,-.26,c)+bob2-G.handK*.5-sw*.4, lerp(-.34,-.37,c));
  // bersaglio della testa
  const T=RG.T; let wall=null, ceil=false;
  if (act){ const ty=tg.fy!==undefined?tg.fy:(tg.wall?tg.y:0); bodyFromWorld(T,tg.x,ty,tg.z); if (tg.wall){ wall=tg; } if (tg.type==='ceil') ceil=true; }
  else if (ud.up) T.set(.4,.55,-1.5); else T.set(.1+Math.sin(G.t*.7)*.02, floorY, -.72+ma*.12);
  if (!wall && !ceil && !ud.up) T.y=floorY;
  // direzioni orizzontali: u verso il bersaglio, v laterale
  let ux=T.x-Gp.x, uz=T.z-Gp.z; const dT=Math.hypot(ux,uz)||1; ux/=dT; uz/=dT; const vx=-uz, vz=ux;
  const k=ud.kind||'mop', s1=Math.sin(w*.6), s2=Math.sin(w*1.2); let fu=0, fv=0;
  if (c>.01){ if (k==='scraper'){ const st=Math.sin(w*.55); fu=(st>0?st*.14:st*.05); fv=Math.sin(w*.13)*.06; }
    else if (k==='broom'){ fv=Math.sin(w*.7)*.22; fu=Math.abs(Math.sin(w*.7))*.05; }
    else if (k==='vac'){ fv=Math.sin(w*.3)*.2; fu=Math.cos(w*.6)*.04; }
    else if (k==='polish'){ fv=Math.sin(w*.25)*.24; fu=Math.cos(w*.25)*.08; }
    else if (k==='pole'){ fv=s1*.14; fu=Math.cos(w*.6)*.1; }
    else { fv=s1*.17; fu=s2*.08; } }
  const H=RG.H, L0=ud.L;
  if (ud.up){ H.set(T.x+vx*fv*c+ux*fu*c, T.y-(ceil?.1:0), T.z+vz*fv*c+uz*fu*c); }
  else if (wall){ H.set(T.x+vx*fv*c, T.y+fu*c*1.2, T.z+vz*fv*c); }
  else { const dy=Gp.y-(floorY+ud.hH), hmax=Math.sqrt(Math.max(.04,(L0*1.12)**2-dy*dy)); const hd=clamp(dT,.4,hmax)+fu*c; H.set(Gp.x+ux*hd+vx*fv*c, floorY+ud.hH, Gp.z+uz*hd+vz*fv*c); }
  // non far entrare la testa nei muri
  { const yaw=camera.rotation.y, c0=Math.cos(yaw), s0=Math.sin(yaw); for (let i=0;i<6;i++){ const wx=camera.position.x+H.x*c0+H.z*s0, wz=camera.position.z-H.x*s0+H.z*c0; if (wall||los(P.x,P.z,wx,wz)) break; H.x=lerp(Gp.x,H.x,.75); H.z=lerp(Gp.z,H.z,.75); } }
  // lunghezza: troppo lontano -> la testa si stacca da terra nella direzione giusta
  const d=RG.d.subVectors(H,Gp); let len=d.length(); const lmax=L0*1.25; if (len>lmax){ d.multiplyScalar(lmax/len); len=lmax; H.copy(Gp).add(d); } d.normalize();
  // orientamento del manico: Y locale lungo il manico, Z locale verso chi guarda
  const Y=RG.Y.copy(d).multiplyScalar(ud.up?1:-1), Z=RG.Z.set(0,.25,1); Z.addScaledVector(Y,-Z.dot(Y)).normalize(); const X=RG.X.crossVectors(Y,Z);
  RG.m.makeBasis(X,Y,Z); RG.qb.setFromRotationMatrix(RG.m);
  // testa: piatta sul pavimento / sul soffitto, contro il muro
  if (ud.head){ ud.head.position.y=ud.up?len:-len;
    if (wall){ const n=RG.w.set(wall.nx||0,0,wall.nz||0); bodyFromWorld(RG.Hs,camera.position.x+n.x,camera.position.y,camera.position.z+n.z); RG.Hs.y=0; RG.Hs.normalize(); RG.qh.setFromUnitVectors(RG.w.set(0,-1,0), RG.Hs.multiplyScalar(-1)); }
    else RG.qh.setFromAxisAngle(RG.w.set(0,1,0), Math.atan2(-ux,-uz)+(k==='polish'?0:Math.sin(w*.6)*.25*c));
    ud.head.quaternion.copy(RG.qb).invert().multiply(RG.qh); }
  if (ud.stick){ const sc=len/L0; ud.stick.scale.y=sc; ud.stick.position.y=ud.sY*sc; if (ud.hose2){ ud.hose2.scale.y=sc; ud.hose2.position.y=-.66*sc; } }
  if (ud.ext){ ud.ext.position.y=1.5+(len-2.05); }
  // mani: polso girato verso la spalla
  vmTool.children.forEach(o=>{ if (!o.userData.side) return; const sd=o.userData.side==='l'?-1:1; if (!o.userData.qBase) o.userData.qBase=o.quaternion.clone(); const qB=o.userData.qBase; const sh=RG.w.set(sd*.2,-.36,.12).sub(Gp).applyQuaternion(RG.q.copy(RG.qb).invert()).sub(o.position).applyQuaternion(RG.q.copy(qB).invert()); o.quaternion.copy(qB).multiply(RG.q.setFromAxisAngle(RG.Hs.set(0,1,0),Math.atan2(sh.x,sh.z)-Math.atan2(.9*sd,.45))); });
  // dal corpo alla camera
  RG.e.set(-camera.rotation.x,0,-camera.rotation.z,'ZXY'); RG.q.setFromEuler(RG.e);
  vmTool.position.copy(Gp).applyQuaternion(RG.q); vmTool.quaternion.copy(RG.q).multiply(RG.qb); vmTool.visible=G.handK<.95;
  // dettagli per attrezzo
  if (ud.fringe){ ud.fringe.rotation.y+=dt*(c*4+ma*1.5); ud.fringe.scale.y=lerp(ud.fringe.scale.y,1-c*.18,Math.min(1,dt*10)); ud.fringe.scale.x=ud.fringe.scale.z=lerp(ud.fringe.scale.x,1+c*.22,Math.min(1,dt*10)); }
  if (ud.spin) ud.spin.rotation.y+=dt*(4+c*30);
  if (ud.disc){ ud.disc.rotation.y+=dt*(4+c*40); if (c>.1 && Math.random()<dt*2) A.play('vent',{vol:.25,rate:2.4,dur:.5}); }
  if (ud.blade && c>.3 && Math.random()<dt*10){ const p=ud.head.getWorldPosition(_wv3); emit(p.x,p.y+.02,p.z,rnd(-.4,.4),rnd(.2,.7),rnd(-.4,.4),.5,.35,.22,.12); }
}
function animKit(dt,c){
  const ud=vmTool.userData, b=ud.base, r0=ud.rot, w=G.t*14, hand=G.cleaning&&G.target&&isHand(G.target), sw=G.swapT>0?G.swapT/.35:0;
  const low=Math.max(hand?1:0, sw)*.0; G.handK=lerp(G.handK||0, hand?1:0, Math.min(1,dt*8));
  const bob=Math.sin(G.step*PI)*.014*G.moveAmt, bob2=Math.abs(Math.cos(G.step*PI))*.012*G.moveAmt, dn=G.handK*.28+sw*.35;
  if (ud.kind==='scraper'){ const k=c*(1-G.handK), s=Math.sin(w*.55), push=(s>0?s:s*.4)*k;
    vmTool.position.set(b[0]+bob, b[1]+bob2+k*.03-dn, b[2]-push*.13); vmTool.rotation.set(r0[0]-push*.1, r0[1], r0[2]); if (ud.head) ud.head.rotation.x=lerp(ud.head.rotation.x,-.3*k,Math.min(1,dt*8)); }
  else if (ud.kind==='vac'){ const k=c*(1-G.handK), s=Math.sin(w*.3);
    vmTool.position.set(b[0]+bob+s*.06*k, b[1]+bob2+k*.02-dn, b[2]+Math.cos(w*.3)*.02*k); vmTool.rotation.set(r0[0], r0[1], r0[2]+s*.12*k); if (ud.head) ud.head.rotation.z=s*.2*k; }
  else if (ud.kind==='broom'){ const k=c*(1-G.handK), s=Math.sin(w*.7), sw=s*k;
    vmTool.position.set(b[0]+bob+sw*.07, b[1]+bob2-dn+k*.02, b[2]-Math.abs(sw)*.04); vmTool.rotation.set(r0[0]+Math.abs(sw)*.08, r0[1], r0[2]+sw*.22); if (ud.head) ud.head.rotation.z=-sw*.3; }
  else if (ud.kind==='pole'){ const tg=G.target, up=c*(1-G.handK)*(tg&&tg.type==='ceil'?1:.4), s=Math.sin(w*.55)*up;
    G.poleUp=lerp(G.poleUp||0, tg&&tg.type==='ceil'&&G.cleaning?1:0, Math.min(1,dt*4)); const pu=G.poleUp;
    vmTool.position.set(b[0]+bob+s*.05-pu*.12, b[1]+bob2-dn+pu*.04, b[2]+s*.05*pu); vmTool.rotation.set(r0[0]-pu*.55+s*.06, r0[1], r0[2]+pu*.12+s*.08);
    if (ud.ext) ud.ext.position.y=1.5+pu*.25; if (ud.head){ ud.head.position.y=2.05+pu*.25; ud.head.rotation.x=lerp(0,.62+.55,pu); } }
  else if (ud.kind==='polish'){ const k=c*(1-G.handK), vib=k?(Math.random()-.5)*.006:0, s=Math.sin(w*.25)*k;
    vmTool.position.set(b[0]+bob+s*.1+vib, b[1]+bob2-dn+vib, b[2]); vmTool.rotation.set(r0[0]+vib*2, r0[1]+s*.18, r0[2]+s*.05); if (ud.disc) ud.disc.rotation.y+=dt*(4+k*40);
    if (k>.1 && Math.random()<dt*2) A.play('vent',{vol:.25,rate:2.4,dur:.5}); }
  else { const k=c*(1-G.handK), rec=k*(.5+.5*Math.sin(w*2.2));
    vmTool.position.set(b[0]+bob, b[1]+bob2-dn+k*.02, b[2]+rec*.012); vmTool.rotation.set(r0[0]+rec*.03, r0[1], r0[2]);
    if (ud.trig) ud.trig.rotation.x=.3-k*.4; if (ud.pump) ud.pump.position.y=.06-Math.max(0,Math.sin(G.t*1.3))*.0; if (ud.tank){ ud.tank.material.opacity=.45+.15*Math.sin(G.t*2); } }
}

// ---------- telecamere portatili ----------
function placeCam(){
  G.cams=G.cams||[]; if (G.cams.length>=lv('cams') || G.state!=='shift') return;
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw), x=P.x+fx*.7, z=P.z+fz*.7;
  const g=new THREE.Group(), dk=SMAT(0x1a1c1e,.5,.4), met=SMAT(0x8a8f96,.35,.8);
  for (let k=0;k<3;k++){ const a=k/3*6.283, l=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.55,6), met); l.position.set(Math.cos(a)*.12,.26,Math.sin(a)*.12); l.rotation.set(Math.sin(a)*.42,0,-Math.cos(a)*.42); g.add(l); }
  const body=new THREE.Mesh(new THREE.BoxGeometry(.1,.08,.14), dk); body.position.y=.56; g.add(body);
  const lens=new THREE.Mesh(new THREE.CylinderGeometry(.03,.034,.05,14), dk); lens.rotation.x=PI/2; lens.position.set(0,.56,-.09); g.add(lens);
  const gl=new THREE.Mesh(new THREE.CircleGeometry(.026,14), new THREE.MeshBasicMaterial({ color:0x223344 })); gl.position.set(0,.56,-.116); gl.rotation.y=PI; g.add(gl);
  const led=new THREE.Mesh(new THREE.SphereGeometry(.01,8,6), new THREE.MeshBasicMaterial({ color:new THREE.Color(3,.2,.1) })); led.position.set(.035,.61,-.06); g.add(led);
  g.position.set(x,0,z); g.rotation.y=P.yaw; L.group.add(g);
  const c={ x, z, g, led, cd:0, alertT:0, n:G.cams.length+1 }; G.cams.push(c); A.clunk(.3); vib([20]); toast(`Telecamera ${c.n} piazzata (${G.cams.length}/${lv('cams')})`,'',1800); updCamBtn();
}
function updCams(dt){
  if (!G.cams || !G.cams.length) return; const b=BEAST.g.position, vis=BEAST.g.visible && (G.beast || G.glimpse>0 || DIR.patrol);
  for (const c of G.cams){ c.cd-=dt; c.alertT-=dt; c.led.visible=c.alertT>0 ? (G.t*10|0)%2===0 : (G.t*1.5|0)%2===0;
    if (vis && c.cd<=0){ const d=Math.hypot(b.x-c.x,b.z-c.z); if (d<8 && los(c.x,c.z,b.x,b.z)){ c.cd=7; c.alertT=4; A.osdBeep('red'); A.trackPing(1); vib([40,40,40]); toast(`<b>CAM ${c.n}</b> · MOVIMENTO`,'red',2200); S.stats.camSpot=(S.stats.camSpot||0)+1; checkAch(true); } } }
}
function updCamBtn(){ const e=$('#btnCam'); if (!e) return; const n=(G.cams||[]).length, on=G.state==='shift' && lv('cams')>n; show(e,on); if (on) e.querySelector('b').textContent=`CAM ${n}/${lv('cams')}`; }

// ================= LO SGABUZZINO: vita tra un turno e l'altro =================
const RL = { items:[], coffeeCup:null, radioMesh:null, board:null, boardTex:null, steam:0 };
const DREAMS=[
  ['Sogni l\'ascensore. Sette pulsanti. Premi l\'ultimo, quello col sole.','Le porte si aprono su un ufficio enorme e vuoto. Una scrivania. Una poltrona girata verso la finestra.','La poltrona scricchiola. Qualcuno ti sta aspettando da molto prima che tu nascessi.'],
  ['Sogni di pulire un pavimento che non finisce mai.','Ogni volta che strizzi il mocio, nel secchio c\'è qualcosa di più grande.','L\'ultima volta, nel secchio, c\'è la tua faccia.'],
  ['Sogni la Segreteria. Una donna con la cuffia ti sorride e scrive il tuo numero su un registro.','Il registro è pieno. Pagine e pagine dello stesso numero, con grafie diverse.','"Il Presidente la riceverà", dice. "Tutti, prima o poi, li riceve."'],
  ['Sogni lei. Non ha fame, stanotte. Sta seduta in fondo a un corridoio e ti guarda pulire.','Quando hai finito, si alza e se ne va verso l\'alto, piano dopo piano.','Ti accorgi che stai andando anche tu nella stessa direzione.'],
  ['Sogni il rinnovo del contratto. Una penna d\'oro. Una firma che non è la tua.','"Si firma col nome di chi c\'era prima", dice una voce dietro una porta chiusa.','"Così nessuno se ne va davvero."'],
];
function buildRoomLife(g){
  const add=(geo,mat,x,y,z,ry=0,par=g)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.y=ry; m.castShadow=m.receiveShadow=true; par.add(m); return m; };
  const S1=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m });
  // branda lungo il muro di sinistra
  const cot=new THREE.Group(); cot.position.set(-2.08,0,2.35); g.add(cot);
  add(new THREE.BoxGeometry(.78,.06,1.9), S1(0x2f3a2e,.95), 0,.38,0,0,cot);
  add(new THREE.BoxGeometry(.7,.08,1.82), S1(0x56604f,1), 0,.45,0,0,cot);
  const pil=add(new THREE.BoxGeometry(.5,.1,.3), S1(0xd8d2c0,1), 0,.53,-.72,0,cot); pil.rotation.x=.1;
  const bl=add(new THREE.BoxGeometry(.72,.05,.9), S1(0x6b3a2e,1), 0,.5,.35,0,cot); bl.rotation.z=.02;
  [[-.35,-.9],[.35,-.9],[-.35,.9],[.35,.9]].forEach(([x,z])=>add(new THREE.CylinderGeometry(.015,.015,.38,6), S1(0x888c90,.4,.8), x,.19,z,0,cot));
  R.col.push({ x0:-2.5, x1:-1.68, z0:1.4, z1:3.3 });
  // distributore automatico di caffè (fronte verso -z), con vano erogazione incassato
  const cm=new THREE.Group(); cm.position.set(-.33,0,3.72); g.add(cm);
  const blk=S1(0x16181b,.4,.4), sil=S1(0x9aa2a8,.25,.85), red=S1(0x7a1612,.45,.2);
  add(new THREE.BoxGeometry(.64,1.82,.5), blk, 0,.91,.03,0,cm);
  for (const sx of [-1,1]) add(new THREE.BoxGeometry(.03,1.82,.52), sil, sx*.33,.91,.02,0,cm);
  add(new THREE.BoxGeometry(.66,.05,.54), sil, 0,1.845,.02,0,cm);
  // pannello illuminato
  const art=textCanvas(256,300,(c,w,h)=>{ const gr=c.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#3a1c0c'); gr.addColorStop(1,'#120804'); c.fillStyle=gr; c.fillRect(0,0,w,h);
    c.fillStyle='#f0e2c8'; c.font='bold 30px serif'; c.textAlign='center'; c.fillText('MERIDIAN',w/2,44); c.font='italic 22px serif'; c.fillStyle='#e8b060'; c.fillText('caffè',w/2,72);
    c.save(); c.translate(w/2,190); c.fillStyle='#efe9df'; c.beginPath(); c.moveTo(-46,-50); c.lineTo(46,-50); c.lineTo(36,40); c.lineTo(-36,40); c.closePath(); c.fill(); c.fillStyle='#3b1d0c'; c.beginPath(); c.ellipse(0,-50,46,10,0,0,7); c.fill(); c.fillStyle='#c98a4a'; c.beginPath(); c.ellipse(-8,-52,18,4,0,0,7); c.fill();
    c.strokeStyle='rgba(255,255,255,.5)'; c.lineWidth=3; for (let i=0;i<3;i++){ c.beginPath(); c.moveTo(-20+i*20,-66); c.bezierCurveTo(-30+i*20,-90,-10+i*20,-100,-20+i*20,-125); c.stroke(); } c.restore();
    c.fillStyle='#e8b060'; c.font='bold 18px monospace'; c.fillText('ESPRESSO · ₡',w/2,h-18); }).t;
  const pan=add(new THREE.PlaneGeometry(.4,.47), new THREE.MeshStandardMaterial({ map:art, emissive:0xffffff, emissiveMap:art, emissiveIntensity:.45, color:0x404040, roughness:.85 }), -.07,1.42,-.226,PI,cm); pan.castShadow=false;
  add(new THREE.BoxGeometry(.44,.51,.02), sil, -.07,1.42,-.218,0,cm);
  // colonna comandi
  add(new THREE.BoxGeometry(.13,.72,.02), S1(0x23262a,.35,.5), .23,1.3,-.228,0,cm);
  const lcd=add(new THREE.PlaneGeometry(.1,.045), new THREE.MeshBasicMaterial({ map:textCanvas(128,56,(c,w,h)=>{ c.fillStyle='#071a0a'; c.fillRect(0,0,w,h); c.fillStyle='#5f5'; c.font='bold 18px monospace'; c.fillText('SCEGLI',14,24); c.fillText('₡ OK',14,46); }).t, toneMapped:false }), .23,1.58,-.24,PI,cm); lcd.castShadow=false;
  RL.cmBtns=[]; for (let i=0;i<6;i++){ const b=add(new THREE.BoxGeometry(.05,.03,.015), new THREE.MeshStandardMaterial({ color:0x3a3d40, emissive:0xffa030, emissiveIntensity:.12, roughness:.4 }), .23,1.48-i*.055,-.24,0,cm); RL.cmBtns.push(b); }
  add(new THREE.BoxGeometry(.06,.012,.01), S1(0x050505,.5), .23,1.1,-.24,0,cm); // fessura monete
  // vano di erogazione incassato
  add(new THREE.BoxGeometry(.6,.62,.02), blk, 0,.31,-.23,0,cm);
  add(new THREE.BoxGeometry(.6,.1,.02), blk, 0,1.1,-.23,0,cm);
  add(new THREE.BoxGeometry(.08,.3,.02), blk, -.26,.9,-.23,0,cm); add(new THREE.BoxGeometry(.18,.3,.02), blk, .21,.9,-.23,0,cm);
  const niche=add(new THREE.BoxGeometry(.34,.3,.02), S1(0x080808,.8), -.05,.9,-.1,0,cm);
  for (const sx of [-1,1]) add(new THREE.BoxGeometry(.01,.3,.13), S1(0x2a2d30,.5,.5), -.05+sx*.17,.9,-.165,0,cm);
  add(new THREE.BoxGeometry(.34,.01,.13), sil, -.05,1.05,-.165,0,cm);
  const grille=add(new THREE.BoxGeometry(.32,.015,.12), S1(0x5a6066,.3,.8), -.05,.76,-.165,0,cm);
  for (let i=0;i<7;i++) add(new THREE.BoxGeometry(.3,.004,.006), S1(0x0a0a0a,.6), -.05,.769,-.21+i*.016,0,cm);
  add(new THREE.CylinderGeometry(.012,.008,.04,8), sil, -.05,1.025,-.16,0,cm);
  const nl=new THREE.PointLight(0xffd8a0,0,.6); nl.position.set(-.05,1.0,-.18); cm.add(nl); RL.nicheLight=nl;
  add(new THREE.PlaneGeometry(.5,.12), new THREE.MeshBasicMaterial({ map:textCanvas(256,64,(c,w,h)=>{ c.fillStyle='#16181b'; c.fillRect(0,0,w,h); c.fillStyle='#7a1612'; c.fillRect(0,0,w,10); c.fillStyle='#9aa2a8'; c.font='bold 22px monospace'; c.textAlign='center'; c.fillText('PRELEVARE',w/2,44); }).t }), -.05,.5,-.242,PI,cm);
  RL.coffeeCup=add(new THREE.CylinderGeometry(.035,.027,.085,16,1,true), new THREE.MeshStandardMaterial({ color:0xf0eee8, roughness:.35, side:THREE.DoubleSide }), -.05,.81,-.16,0,cm); RL.coffeeCup.visible=false;
  RL.coffeeFill=new THREE.Mesh(new THREE.CylinderGeometry(.031,.027,.075,14), S1(0x2a1408,.15)); RL.coffeeFill.position.set(0,-.04,0); RL.coffeeCup.add(RL.coffeeFill);
  RL.coffeeStream=add(new THREE.CylinderGeometry(.003,.003,.16,6), new THREE.MeshStandardMaterial({ color:0x3a1c0a, roughness:.1 }), -.05,.93,-.16,0,cm); RL.coffeeStream.visible=false;
  R.col.push({ x0:-.66, x1:0, z0:3.45, z1:4.0 });
  // lavandino con specchio
  const sk=new THREE.Group(); sk.position.set(.65,0,3.78); g.add(sk);
  add(new THREE.BoxGeometry(.6,.16,.42), S1(0xe8e6e0,.25), 0,.82,0,0,sk);
  add(new THREE.BoxGeometry(.48,.06,.32), S1(0x9aa1a6,.2,.6), 0,.88,0,0,sk);
  add(new THREE.CylinderGeometry(.04,.05,.72,10), S1(0xe8e6e0,.25), 0,.36,.06,0,sk);
  const tap=add(new THREE.CylinderGeometry(.012,.012,.18,8), S1(0xcfd4d8,.15,1), 0,.98,.15,0,sk); tap.rotation.x=PI/2-.4;
  const mir=new Reflector(new THREE.PlaneGeometry(.5,.62), { textureWidth:320, textureHeight:400, color:0xa8b0b4, clipBias:.003 }); mir.position.set(0,1.55,.2); mir.rotation.y=PI; sk.add(mir); RL.mirror=mir;
  const mfr=[[.56,.03,0,.325],[.56,.03,0,-.325],[.03,.68,.265,0],[.03,.68,-.265,0]]; mfr.forEach(([w,h,x,y])=>add(new THREE.BoxGeometry(w,h,.025), S1(0xb8bcc0,.3,.8), x,1.55+y,.205,0,sk));
  const grime=add(new THREE.PlaneGeometry(.5,.62), new THREE.MeshBasicMaterial({ map:textCanvas(128,160,(c,w,h)=>{ c.clearRect(0,0,w,h); for (let i=0;i<40;i++){ c.fillStyle=`rgba(60,50,40,${Math.random()*.18})`; c.beginPath(); c.arc(Math.random()*w,Math.random()*h,2+Math.random()*12,0,7); c.fill(); } const g=c.createRadialGradient(w/2,h/2,40,w/2,h/2,95); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(40,32,24,.55)'); c.fillStyle=g; c.fillRect(0,0,w,h); }).t, transparent:true, depthWrite:false }), 0,1.55,.199,PI,sk); grime.castShadow=false;
  RL.water=add(new THREE.CylinderGeometry(.006,.006,.12,6), new THREE.MeshBasicMaterial({ color:0x9fc4d8, transparent:true, opacity:.6 }), 0,.92,.08,0,sk); RL.water.visible=false;
  R.col.push({ x0:.33, x1:.97, z0:3.55, z1:4.0 });
  // bacheca di sughero sopra la scrivania
  RL.boardTex=textCanvas(512,360,()=>{}); RL.board=add(new THREE.PlaneGeometry(1.0,.7), new THREE.MeshStandardMaterial({ map:RL.boardTex.t, roughness:.9 }), 2.462,1.72,3.35,-PI/2);
  add(new THREE.BoxGeometry(.03,.76,1.06), S1(0x5a3d22,.7), 2.485,1.72,3.35);
  // radio sulla scrivania
  const rd=new THREE.Group(); rd.position.set(2.28,.765,3.15); rd.rotation.y=-PI/2-.3; g.add(rd);
  add(new THREE.BoxGeometry(.3,.17,.11), S1(0x5b3a24,.6), 0,.085,0,0,rd);
  add(new THREE.PlaneGeometry(.12,.11), S1(0x1a1a1a,.9), -.07,.085,.056,0,rd);
  RL.radioLed=add(new THREE.SphereGeometry(.008,6,4), new THREE.MeshBasicMaterial({ color:0x331100 }), .09,.13,.057,0,rd);
  add(new THREE.CylinderGeometry(.004,.004,.32,4), S1(0xaaaaaa,.3,1), .12,.3,-.03,0,rd);
  buildRoomLocker(g);
  drawBoard();
  // punti di interazione
  RL.items=[
    { id:'term', label:'TERMINALE', x:2.0, y:1.0, z:2.6, r:1.9 },
    { id:'coffee', label:'CAFFÈ', x:-.33, y:1.0, z:3.6, r:1.5 },
    { id:'sink', label:'LAVA IL MOCIO', x:.65, y:.9, z:3.7, r:1.4 },
    { id:'cot', label:'DORMI', x:-2.0, y:.5, z:2.35, r:1.6 },
    { id:'locker', label:'ARMADIETTO', x:-2.2, y:1.2, z:3.4, r:1.4 },
    { id:'board', label:'BACHECA', x:2.45, y:1.7, z:3.35, r:1.7 },
    { id:'radio', label:'RADIO', x:2.28, y:.85, z:3.15, r:1.4 },
  ];
}
function roomTarget(){
  const fx=-Math.sin(P.yaw)*Math.cos(P.pitch), fy=Math.sin(P.pitch), fz=-Math.cos(P.yaw)*Math.cos(P.pitch); let best=null, bs=-1;
  for (const it of RL.items){ const dx=it.x-P.x, dy=it.y-1.55, dz=it.z-P.z, d=Math.hypot(dx,dz); if (d>it.r+.4) continue; const l=Math.hypot(dx,dy,dz)||1, c=(dx*fx+dy*fy+dz*fz)/l; if (c<.72) continue; const sc=c-d*.08; if (sc>bs){ bs=sc; best=it; } }
  return best;
}
function drawBoard(){
  if (!RL.boardTex) return; const c=RL.boardTex.c.getContext('2d'), w=512, h=360, r=mulberry32(7);
  c.fillStyle='#a07a4c'; c.fillRect(0,0,w,h); for (let i=0;i<3000;i++){ c.fillStyle=`rgba(${60+r()*60},${40+r()*30},20,${r()*.25})`; c.fillRect(r()*w,r()*h,2,2); }
  const pins=[]; let k=0;
  const items=(S.items||[]).slice(-14), tapes=(S.tapes||[]).length, files=(S.files||[]).length;
  items.forEach((i,n)=>{ const x=20+(n%7)*70+r()*10, y=20+Math.floor(n/7)*95+r()*10; c.save(); c.translate(x+28,y+36); c.rotate((r()-.5)*.25); c.fillStyle='#ece6d6'; c.fillRect(-28,-36,56,72); c.fillStyle=ITEMS[i].r==='cursed'?'#4a0a08':ITEMS[i].r==='rare'?'#6a5410':'#2a2a2a'; c.fillRect(-23,-31,46,46); c.fillStyle='#222'; c.font='9px monospace'; c.fillText(ITEMS[i].name.slice(0,9),-25,28); c.restore(); pins.push([x+28,y+4]); });
  for (let t=0;t<Math.min(tapes,8);t++){ const x=30+t*58, y=240; c.fillStyle='#1d1d1f'; c.fillRect(x,y,50,32); c.fillStyle='#d8d0b8'; c.fillRect(x+6,y+5,38,10); c.fillStyle='#555'; c.beginPath(); c.arc(x+16,y+23,5,0,7); c.arc(x+34,y+23,5,0,7); c.fill(); pins.push([x+25,y]); }
  for (let f=0;f<files;f++){ const x=30+f*75, y=292; c.fillStyle='#d9c48a'; c.fillRect(x,y,62,48); c.fillStyle='#a3241c'; c.fillRect(x+4,y+6,40,6); pins.push([x+31,y]); }
  c.strokeStyle='rgba(170,20,16,.85)'; c.lineWidth=2; for (let i=1;i<pins.length;i+=2){ const a=pins[i-1], b=pins[Math.min(pins.length-1,i+1)]; c.beginPath(); c.moveTo(a[0],a[1]); c.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2+20,b[0],b[1]); c.stroke(); }
  pins.forEach(([x,y])=>{ c.fillStyle='#c81f1f'; c.beginPath(); c.arc(x,y,4,0,7); c.fill(); });
  if (!pins.length){ c.fillStyle='#ece6d6'; c.fillRect(170,130,170,90); c.fillStyle='#333'; c.font='16px monospace'; c.fillText('Appendi qui ciò',185,165); c.fillText('che trovi.',185,190); }
  RL.boardTex.t.needsUpdate=true;
}
function roomUse(it){
  if (!it) return;
  if (it.id==='term') return openTerm();
  if (it.id==='coffee'){ const cost=Math.max(5,Math.round(12*SECT[S.sector].mult));
    if (S.buff&&S.buff.coffee){ toast('Ne hai già bevuto uno. Il cuore ti batte abbastanza.','',2200); return; }
    if (S.cr<cost){ toast(`Un caffè costa ₡${fmt(cost)}.`,'red',2000); return; }
    S.cr-=cost; S.buff=Object.assign(S.buff||{},{ coffee:true }); save(); toast(`-₡${fmt(cost)}`,'',1200); actCoffee(); return; }
  if (it.id==='sink'){ actSink(); return; }
  if (it.id==='cot'){ if (S.buff&&S.buff.rest){ toast('Hai già riposato. Il prossimo turno ti aspetta.','',2200); return; }
    S.buff=Object.assign(S.buff||{},{ rest:true }); S.dream=(S.dream||0); const dr=DREAMS[S.dream%DREAMS.length]; S.dream++; save(); A.play('creak',{vol:.5});
    actSleep(dr); return; }
  if (it.id==='locker') return actLocker();
  if (it.id==='board'){ drawBoard(); openBoard(); return; }
  if (it.id==='radio'){ G.radio=((G.radio||0)+1)%3; RL.radioLed.material.color.setHex(G.radio?0xff8a20:0x331100); A.play('radio',{vol:.5,dur:.6});
    if (G.radio===1){ radioTalk(); toast('Radio Meridian · 87.9','',1800); } else if (G.radio===2) toast('Notturno · musica','',1800); else toast('Radio spenta','',1400); }
}
const RADIO_LINES=['…bollettino interno. Nessun incidente da segnalare negli ultimi trecento turni…','…si ricorda ai dipendenti che la Segreteria del Presidente è aperta tutte le notti, dalle 22 alle 22…','…e ora le condizioni del tempo: pioggia. Pioggia. Pioggia sugli annunci di lavoro…','…dedica speciale per il dipendente #{n}, da parte di un collega che non ricorda il suo nome…','…il Presidente ringrazia il personale delle pulizie per la discrezione…','…interrompiamo le trasmissioni. C\'è qualcosa nel vano dell\'ascensore. Riprenderemo tra…'];
function radioTalk(){ if (G.radio!==1 || G.state!=='room') return; hsub(`<b>RADIO:</b> ${pick(RADIO_LINES).replace('{n}',pad(S.emp))}`,6); A.play('radio',{vol:.25,dur:5}); clearTimeout(radioTalk.h); radioTalk.h=setTimeout(radioTalk,14000); }
const GLOVES=[['Giallo',0xd9ac22,0],['Blu nitrile',0x3a6fd0,3],['Nero',0x1a1a1a,8],['Bianco',0xe8e6e0,15],['Rosso',0xa3241c,25]];
const SLEEVES=[['Blu Meridian','#3d4b63',0],['Grigio',"#5a5d61",5],['Verde ospedale','#4f6b5a',12],['Arancio alta visibilità','#c86a1a',20]];
function openLocker(onClose){
  const f=$('#form'); const gs=GLOVES.map((g,i)=>`<label style="opacity:${S.shifts>=g[2]?1:.4}"><input type="radio" name="gl" value="${i}" ${(S.glove||0)===i?'checked':''} ${S.shifts>=g[2]?'':'disabled'}> ${g[0]}${S.shifts>=g[2]?'':` (turno ${g[2]})`}</label>`).join('');
  const ss=SLEEVES.map((g,i)=>`<label style="opacity:${S.shifts>=g[2]?1:.4}"><input type="radio" name="sl" value="${i}" ${(S.sleeve||0)===i?'checked':''} ${S.shifts>=g[2]?'':'disabled'}> ${g[0]}${S.shifts>=g[2]?'':` (turno ${g[2]})`}</label>`).join('');
  f.innerHTML=`<div class="fp" style="position:absolute;right:3vw;top:6vh;max-width:360px;max-height:86vh;overflow:auto"><div class="fh"><b>ARMADIETTO</b> · DIPENDENTE #${pad(S.emp)}</div><div class="fr"><span>Guanti</span>${gs}</div><div class="fr"><span>Divisa</span>${ss}</div><div class="fs">Dentro, in fondo, un biglietto di chi lo usava prima: <i>"non lasciare niente di tuo qui. lo trovano."</i></div><button class="fb" id="formX">CHIUDI</button></div>`;
  show(f,true); requestAnimationFrame(()=>f.classList.add('on')); A.play('handle',{vol:.5});
  f.oninput=e=>{ const t=e.target; if (t.name==='gl'){ S.glove=+t.value; applyOutfit(); } if (t.name==='sl'){ S.sleeve=+t.value; applyOutfit(); } save(); };
  $('#formX').onclick=()=>{ A.play('handle',{vol:.4}); f.classList.remove('on'); setTimeout(()=>show(f,false),350); onClose&&onClose(); };
}
function applyOutfit(){ const g=GLOVES[S.glove||0]; if (rubberMat.m) rubberMat.m.color.setHex(g[1]).multiplyScalar(g[1]===0xd9ac22?1:1.25); const sm=sleeveMat.m; if (sm) sm.color.set(SLEEVES[S.sleeve||0][1]).multiplyScalar(2.4); if (RL.uniMat) RL.uniMat.color.set(SLEEVES[S.sleeve||0][1]); if (R.bucketWater) R.bucketWater.material.color.setRGB(lerp(.32,.23,S.dirt||0),lerp(.38,.04,S.dirt||0),lerp(.42,.03,S.dirt||0)); }
function updRoomLife(dt){
  if (RL.steam>0 && RL.coffeeCup){ RL.steam-=dt; if (Math.random()<dt*10){ const p=RL.coffeeCup.getWorldPosition(_wv3); emit(p.x,p.y+.06,p.z,rnd(-.05,.05),rnd(.2,.4),rnd(-.05,.05),1.2,.8,.8,.8); } if (RL.steam<=0) RL.coffeeCup.visible=!!(S.buff&&S.buff.coffee); }
}

// ================= AZIONI ANIMATE (sgabuzzino) =================
// La camera si sposta da sola, le mani fanno il gesto, poi il controllo torna al giocatore.
const ACT={ cur:null };
function startAct(def){
  const p0={ x:P.x, z:P.z, y:1.62, yaw:P.yaw, pitch:P.pitch, roll:0 };
  ACT.cur=Object.assign({ t:0, p0, keys:[] }, def); G.ract=true; G.cleaning=false;
}
function actPose(a){
  const ks=[Object.assign({t:0},a.p0), ...a.keys]; let i=0; while (i<ks.length-1 && a.t>ks[i+1].t) i++;
  const A0=ks[i], B=ks[Math.min(ks.length-1,i+1)], k=B===A0?1:ease(clamp((a.t-A0.t)/(B.t-A0.t),0,1));
  let dy=(B.yaw??A0.yaw)-A0.yaw; while (dy>PI) dy-=2*PI; while (dy<-PI) dy+=2*PI;
  const g=(f,d)=>lerp(A0[f]??d,B[f]??A0[f]??d,k);
  return { x:g('x',P.x), z:g('z',P.z), y:g('y',1.62), yaw:A0.yaw+dy*k, pitch:g('pitch',0), roll:g('roll',0) };
}
function updAct(dt){
  const a=ACT.cur; if (!a) return; a.t+=dt; if (ACT.freeze!==undefined) a.t=ACT.freeze; const p=actPose(a); a.pose=p;
  const bob=Math.sin(a.t*7)*.012*(a.walk&&a.t<a.walk?1:0);
  camera.position.set(p.x,p.y+bob,p.z); camera.rotation.set(p.pitch,p.yaw,p.roll);
  a.upd&&a.upd(a.t,dt);
  if (a.t>=a.dur){ const e=a.keys[a.keys.length-1]||a.p0; P.x=e.x??P.x; P.z=e.z??P.z; P.yaw=e.yaw??P.yaw; P.pitch=e.pitch??P.pitch; ACT.cur=null; G.ract=false; G.vmHide=false; VM.position.set(0,0,0); VM.rotation.set(0,0,0); a.end&&a.end(); }
}
const seg01=(t,a,b)=>clamp((t-a)/(b-a),0,1);
// --- lavare il mocio ---
function actSink(){
  const d0=S.dirt||0; let snd=0;
  if (RL.sinkMop){ RL.sinkMop.parent&&RL.sinkMop.parent.remove(RL.sinkMop); } RL.sinkMop=buildTool(Math.min(1,toolTier())); { const len=Math.hypot(.28,.69,.5)+.35; RL.sinkMop.scale.setScalar(Math.min(1,len/1.34)); } RL.sinkMop.position.set(0,0,0); RL.sinkMop.rotation.set(0,0,0); RL.sinkMop.visible=false; R.group.add(RL.sinkMop);
  RL.sinkMop.userData.head&&RL.sinkMop.userData.head.traverse(o=>{ if (o.isMesh&&o.material&&o.material.color){ o.material=o.material.clone(); o.material.userData.base=o.material.color.clone(); } });
  startAct({ dur:5.2, walk:.9, keys:[{t:.9,x:.78,z:3.0,yaw:PI+.12,pitch:-.72},{t:4.6,x:.78,z:3.0,yaw:PI+.12,pitch:-.72},{t:5.2,x:.65,z:2.9,yaw:PI,pitch:-.25}],
    upd:(t,dt)=>{
      const on=t>1.0&&t<4.3; RL.water.visible=on; if (on){ RL.water.scale.set(1,1+Math.sin(t*40)*.08,1); if (Math.random()<dt*30){ const w=RL.water.getWorldPosition(_wv3); emit(w.x+rnd(-.03,.03),.9,w.z+rnd(-.03,.03),rnd(-.4,.4),rnd(.3,.9),rnd(-.4,.4),.4,.75,.85,.95); } }
      snd-=dt; if (on && snd<=0){ snd=.9; A.play('drip',{vol:.5,rate:.8}); }
      // il mocio (copia nel mondo) entra nel lavandino, su e giù, poi viene strizzato girando il manico
      G.vmHide=t>.9&&t<4.9; const mp=RL.sinkMop; mp.visible=G.vmHide;
      const dip=seg01(t,.9,1.5)*(1-seg01(t,4.3,4.9)), wr=seg01(t,3.2,4.2), bounce=t>1.6&&t<3.2?Math.abs(Math.sin((t-1.6)*6.5)):0;
      const head=_wv3.set(.62,.93,3.72), grip=new THREE.Vector3(.9,1.62,3.22), dir=new THREE.Vector3().subVectors(head,grip).normalize();
      mp.position.copy(grip).addScaledVector(dir,-.35*(1-dip)+.0+bounce*.07-.05*wr); mp.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
      mp.rotateY(Math.sin(wr*PI*4)*1.4*(1-seg01(t,4.1,4.3))); faceGlovesWorld(mp);
      if (t>1.6&&t<3.2 && Math.random()<dt*14){ A.play(pick(['splash','mop']),{vol:.35,rate:1+Math.random()*.3,dur:.3}); const w=RL.water.getWorldPosition(_wv3); for (let i=0;i<6;i++) emit(w.x+rnd(-.15,.15),.9,w.z-.08+rnd(-.1,.1),rnd(-.8,.8),rnd(.6,1.6),rnd(-.8,.8),.6, d0*.6+.25*(1-d0)+.2, .25+.5*(1-S.dirt), .25+.55*(1-S.dirt)); }
      if (t>3.2&&t<4.2 && Math.random()<dt*20){ const w=RL.water.getWorldPosition(_wv3); emit(w.x+rnd(-.08,.08),1.05,w.z-.1,0,-1.2,0,.5,.5+.3*S.dirt,.3,.3); }
      S.dirt=d0*(1-seg01(t,1.6,3.6)); RL.sinkMop.userData.head&&RL.sinkMop.userData.head.traverse(o=>{ if (o.isMesh&&o.material&&o.material.userData.base) o.material.color.copy(o.material.userData.base).lerp(_c.setRGB(.32,.03,.02),S.dirt*.75); });
    }, end:()=>{ S.dirt=0; save(); RL.sinkMop.visible=false; toast(d0>.05?'Mocio pulito, acqua cambiata.':'Il mocio era già pulito.','',2200); } });
}
// --- caffè ---
function actCoffee(){
  if (!RL.cupVM){ RL.cupVM=new THREE.Group(); camera.add(RL.cupVM); const cup=new THREE.Mesh(new THREE.CylinderGeometry(.034,.027,.08,16), new THREE.MeshStandardMaterial({ color:0xf0eee8, roughness:.35 })); RL.cupVM.add(cup);
    const cof=new THREE.Mesh(new THREE.CircleGeometry(.03,16), new THREE.MeshStandardMaterial({ color:0x2a1408, roughness:.15 })); cof.rotation.x=-PI/2; cof.position.y=.034; RL.cupVM.add(cof); gloveOn(RL.cupVM,0,-.005,.01,.25); RL.cupVM.visible=false; }
  const liq=RL.coffeeLiq; let snd=0;
  startAct({ dur:5.8, walk:.9, keys:[{t:.9,x:-.38,z:2.95,yaw:PI,pitch:-.12},{t:1.3,x:-.38,z:2.95,yaw:PI,pitch:-.82},{t:2.9,x:-.38,z:2.95,yaw:PI,pitch:-.84},{t:3.5,x:-.38,z:2.95,yaw:PI,pitch:-.3},{t:4.3,x:-1.38,z:3.0,yaw:PI,pitch:.08},{t:5.8,x:-1.2,z:2.8,yaw:PI-.3,pitch:-.1}],
    upd:(t,dt)=>{
      if (t>.95 && !ACT.cur.btn){ ACT.cur.btn=true; A.play('typeClick'); A.beep&&A.beep(1); if (RL.cmBtns){ RL.cmBtns[1].material.emissiveIntensity=2.5; setTimeout(()=>RL.cmBtns[1].material.emissiveIntensity=.12,1800); } }
      if (RL.nicheLight) RL.nicheLight.intensity=t>1.1&&t<3.1?.6:0;
      const pour=t>1.3&&t<2.8; RL.coffeeCup.visible=t>1.1&&t<3.0; RL.coffeeStream.visible=pour; if (pour){ RL.coffeeStream.scale.set(1,1,1); snd-=dt; if (snd<=0){ snd=.7; A.play('drip',{vol:.4,rate:.6}); } }
      RL.coffeeFill.scale.y=Math.max(.01,seg01(t,1.3,2.8)); RL.coffeeFill.position.y=-.04+.035*seg01(t,1.3,2.8);
      if (t>1.2&&t<1.4 && !ACT.cur.v){ ACT.cur.v=true; A.play('vending',{vol:.5}); A.play('printer',{vol:.2,rate:1.8,dur:1.4}); }
      // la tazzina in mano e alla bocca
      G.vmHide=t>.6&&t<5.4; RL.cupVM.visible=t>3.0&&t<5.2;
      const up=seg01(t,3.0,3.6), drink=seg01(t,3.7,4.3)*(1-seg01(t,4.7,5.1));
      RL.cupVM.position.set(lerp(.2,.04,up)-.03*drink, lerp(-.5,-.17,up)+.06*drink, lerp(-.45,-.34,up)+.2*drink); RL.cupVM.rotation.set(1.05*drink,0,.1*(1-drink));
      if (drink>.5 && !ACT.cur.sip){ ACT.cur.sip=true; A.play('slime',{vol:.18,rate:.5,dur:.5}); }
      if (Math.random()<dt*8 && RL.cupVM.visible){ const p=RL.cupVM.getWorldPosition(_wv3); emit(p.x,p.y+.06,p.z,rnd(-.04,.04),rnd(.15,.3),rnd(-.04,.04),1,.85,.85,.85); }
    }, end:()=>{ RL.cupVM.visible=false; toast('<b>CAFFÈ</b><br><span style="font-size:12px">Prossimo turno: fiato che torna più in fretta, passo più svelto.</span>','grn',3200); } });
}
// --- dormire ---
function actSleep(dr){
  startAct({ dur:3.0, walk:1.0, keys:[{t:1.0,x:-1.35,z:2.45,yaw:PI/2,pitch:-.45},{t:2.2,x:-2.0,z:2.15,y:.78,yaw:PI/2+.2,pitch:1.25,roll:.15},{t:3.0,x:-2.0,z:2.15,y:.76,yaw:PI/2+.2,pitch:1.3,roll:.15}],
    upd:(t)=>{ G.vmHide=t>.9; if (t>1.0 && !ACT.cur.c){ ACT.cur.c=true; A.play('creak',{vol:.6}); } if (t>2.3) fade(true); },
    end:()=>{ G.vmHide=true; story(dr, ()=>{ show(H.hud,true); fade(false); startAct({ dur:1.8, keys:[{t:.0,x:-2.0,z:2.15,y:.76,yaw:PI/2+.2,pitch:1.3,roll:.15},{t:1.0,x:-1.9,z:2.3,y:1.1,yaw:PI/2,pitch:.1,roll:0},{t:1.8,x:-1.3,z:2.45,y:1.62,yaw:-PI/2,pitch:-.1}], upd:(t)=>{ G.vmHide=t<1.6; if (t>.2 && !ACT.cur.c){ ACT.cur.c=true; A.play('creak',{vol:.5}); } }, end:()=>toast('<b>RIPOSATO</b><br><span style="font-size:12px">Prossimo turno: pulisci il 10% più in fretta.</span>','grn',3000) }); }, { btn:'SVEGLIATI' }); } });
}
// --- armadietto dello sgabuzzino ---
function actLocker(){
  startAct({ dur:1.7, walk:.9, keys:[{t:.9,x:-1.05,z:3.38,yaw:PI/2+.12,pitch:-.08}], upd:(t)=>{ G.vmHide=t>.8; const o=seg01(t,1.0,1.6); RL.lockDoor.rotation.y=-o*1.75; RL.lockLight.intensity=o*2.2; if (t>1.0 && !ACT.cur.c){ ACT.cur.c=true; A.play('handle',{vol:.6}); A.play('door_creak',{vol:.4,rate:1.4}); } },
    end:()=>{ G.ract=true; G.vmHide=true; openLocker(()=>{ startAct({ dur:.8, keys:[{t:.8,x:-1.25,z:3.3,yaw:PI/2+.3,pitch:-.1}], upd:(t)=>{ G.vmHide=t<.6; RL.lockDoor.rotation.y=-1.75*(1-seg01(t,0,.5)); RL.lockLight.intensity=2.2*(1-seg01(t,0,.4)); if (t>.45 && !ACT.cur.c){ ACT.cur.c=true; A.play('metal_hit',{vol:.35,rate:1.5}); } } }); }); } });
}
function buildRoomLocker(g){
  const L2=new THREE.Group(); L2.position.set(-2.2,0,3.66); L2.rotation.y=PI/2; g.add(L2);
  const ll=new THREE.PointLight(0xfff0d8,0,1.6,1.5); ll.position.set(0,1.75,.15); L2.add(ll); RL.lockLight=ll;
  const met=new THREE.MeshStandardMaterial({ color:0x5d6a70, roughness:.45, metalness:.55 }), dk=new THREE.MeshStandardMaterial({ color:0x262b2e, roughness:.7, metalness:.3 });
  const box=(w,h,d,x,y,z,m=met,p=L2)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=b.receiveShadow=true; p.add(b); return b; };
  box(.56,1.9,.02,0,.95,-.24); box(.02,1.9,.5,-.27,.95,0); box(.02,1.9,.5,.27,.95,0); box(.56,.02,.5,0,1.9,0); box(.56,.06,.5,0,.03,0); box(.52,.015,.46,0,1.55,0,dk);
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.5,8), new THREE.MeshStandardMaterial({ color:0xcfd4d8, roughness:.2, metalness:1 })); rod.rotation.z=PI/2; rod.position.set(0,1.45,-.02); L2.add(rod);
  // divisa appesa (colore = divisa scelta)
  const uni=new THREE.Group(); uni.position.set(0,1.42,-.02); L2.add(uni); RL.uniMat=new THREE.MeshStandardMaterial({ color:0x3d4b63, roughness:.95 });
  const hang=new THREE.Mesh(new THREE.TorusGeometry(.12,.006,6,20,PI), new THREE.MeshStandardMaterial({ color:0x8a6a44, roughness:.6 })); hang.position.y=-.05; uni.add(hang);
  const tor=new THREE.Mesh(organic(new THREE.CylinderGeometry(.16,.19,.62,16,6),.008,22,3), RL.uniMat); tor.scale.z=.45; tor.position.y=-.38; uni.add(tor);
  [-1,1].forEach(s=>{ const sl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.55,10), RL.uniMat); sl.position.set(s*.2,-.4,0); sl.rotation.z=s*.08; uni.add(sl); });
  const tag=new THREE.Mesh(new THREE.PlaneGeometry(.08,.03), new THREE.MeshBasicMaterial({ map:textCanvas(128,48,(c,w,h)=>{ c.fillStyle='#e8e2cc'; c.fillRect(0,0,w,h); c.fillStyle='#222'; c.font='bold 26px monospace'; c.fillText('#'+pad(S.emp),8,34); }).t })); tag.position.set(.08,-.22,.09); uni.add(tag); RL.uniTag=tag;
  // guanti sulla mensola (stesso materiale dei guanti in mano)
  [['l',-.1],['r',.1]].forEach(([sd,x])=>{ const h=makeHand(sd, rubberMat()); if (!h) return; L2.add(h.root); placeHand(h,new THREE.Vector3(x,1.58,.05),new THREE.Vector3(0,0,1),new THREE.Vector3(0,1,0)); poseHand(h,RELAX,.2,.1); h.root.traverse(o=>{ if (o.isSkinnedMesh){ o.renderOrder=0; o.castShadow=true; } }); });
  // anta con foto e biglietto
  RL.lockDoor=new THREE.Group(); RL.lockDoor.position.set(-.27,0,.25); L2.add(RL.lockDoor);
  const dp=new THREE.Mesh(new THREE.BoxGeometry(.54,1.86,.02), met); dp.position.set(.27,.95,0); dp.castShadow=true; RL.lockDoor.add(dp);
  for (let k=0;k<5;k++){ const v=new THREE.Mesh(new THREE.BoxGeometry(.3,.012,.01), dk); v.position.set(.27,1.6-k*.04,.012); RL.lockDoor.add(v); }
  const ph=new THREE.Mesh(new THREE.PlaneGeometry(.12,.14), new THREE.MeshStandardMaterial({ map:textCanvas(128,150,(c,w,h)=>{ c.fillStyle='#ece6d6'; c.fillRect(0,0,w,h); c.fillStyle='#55605a'; c.fillRect(8,8,112,100); c.fillStyle='#d8b89a'; [[40,58],[70,52],[95,62]].forEach(([x,y])=>{ c.beginPath(); c.arc(x,y,11,0,7); c.fill(); c.fillRect(x-12,y+10,24,40); }); c.fillStyle='#333'; c.font='italic 14px serif'; c.fillText('estate \'09',30,135); }).t, roughness:.8 })); ph.position.set(.3,1.25,-.012); ph.rotation.y=PI; RL.lockDoor.add(ph);
  const nt=new THREE.Mesh(new THREE.PlaneGeometry(.11,.08), new THREE.MeshStandardMaterial({ map:textCanvas(128,96,(c,w,h)=>{ c.fillStyle='#f3eba0'; c.fillRect(0,0,w,h); c.fillStyle='#222'; c.font='13px monospace'; ['non lasciare','niente di tuo','qui. lo trovano.'].forEach((s,i)=>c.fillText(s,6,26+i*22)); }).t, roughness:.8 })); nt.position.set(.22,1.05,-.012); nt.rotation.y=PI; nt.rotation.z=.08; RL.lockDoor.add(nt);
  R.col.push({ x0:-2.5, x1:-1.93, z0:3.36, z1:3.96 });
}
// ================= MANI PER I LAVORI A MANO =================
function updHandVM(dt){
  if (G.grabT>0) G.grabT-=dt; const grab=G.grabT>0 && G.state==='shift';
  const tg=grab?{type:'grab'}:G.target, on=grab || (G.state==='shift' && G.cleaning && tg && isHand(tg) && !tg.done);
  if (!G.handVM){ if (!on) return; G.handVM=new THREE.Group(); camera.add(G.handVM); G.handVM.userData.h=[];
    [['l',-1],['r',1]].forEach(([sd,s])=>{ const h=makeHand(sd, rubberMat()); if (!h) return; const gg=new THREE.Group(); G.handVM.add(gg); gg.add(h.root); placeHand(h,new THREE.Vector3(0,0,0),new THREE.Vector3(0,-.35,-1),new THREE.Vector3(0,1,-.3)); poseHand(h,RELAX,.25,.15); G.handVM.userData.h.push({ gg, h, s }); }); }
  const vm=G.handVM; G.handK2=lerp(G.handK2||0,on?1:0,Math.min(1,dt*7)); vm.visible=G.handK2>.02; if (!vm.visible) return;
  const t=G.t, k=G.handK2, type=tg&&tg.type;
  for (const e of vm.userData.h){ let x=e.s*.11, y=-.5+.26*k, z=-.42, rx=0;
    if (type==='mate'){ const sh=Math.sin(t*31)*.006; x=e.s*.16; y=-.46+.3*k+sh+.04*Math.sin(t*1.5); z=-.42; rx=.6; } // sollevi il mobile, con fatica
    else if (type==='chair'||type==='bag'){ x=e.s*.17; y=-.48+.24*k+Math.sin(t*3)*.01; z=-.4; rx=-.2; }
    else if (type==='lamp'){ x=e.s*.09; y=-.2+.32*k; z=-.4; rx=.9; }
    else if (type==='grab'){ const u=1-G.grabT/2.6, r=Math.sin(Math.min(1,u*1.6)*PI); if (e.s<0){ y=-1; } else { const h2=Math.min(1,Math.max(0,(u-.45)*3)); x=lerp(.1,.2,h2); y=lerp(-.5+.22*k-r*.08,-.27,h2); z=lerp(-.38-r*.2,-.42,h2); rx=lerp(-.5-r*.4,.5,h2); } }
    else if (type==='locker'){ x=e.s*.06+.03; y=-.36+.18*k+Math.sin(t*9+e.s)*.008; z=-.36; }
    else { const r=Math.max(0,Math.sin(t*4+e.s*1.5)); x=e.s*.12; y=-.48+.2*k-r*.04; z=-.4-r*.08; rx=-.3; }
    e.gg.position.set(x,y+.1,z); e.gg.rotation.set(rx,0,type==='locker'?Math.sin(t*5)*.5*e.s:0);
    // dita: presa, pizzico, spinta a mano aperta
    let c=.3; if (type==='chair'||type==='bag') c=.25+.75*k; else if (type==='paper') c=.2+.7*Math.max(0,Math.sin(t*4+e.s*1.5)); else if (type==='lamp') c=.65; else if (type==='locker') c=.8; else if (type==='mate') c=m2c(t); else if (type==='grab') c=.15+.85*Math.min(1,Math.max(0,(1-G.grabT/2.6-.3)*3)); 
    poseHand(e.h, curlPose(c), .2, .1); }
}
function m2c(t){ return .55+.35*Math.max(0,Math.sin(t*2)); }
function curlPose(c){ return { thumb:[c*.55,c*.6], index:[c,c*1.15,c*.7], middle:[c*1.05,c*1.2,c*.75], ring:[c*1.1,c*1.25,c*.8], pinky:[c*1.15,c*1.3,c*.85] }; }
// cornetta del telefono: la porti all'orecchio mentre ascolti
function updPhoneVM(dt){
  const on=(G.phoneT||0)>0; if (on) G.phoneT-=dt; if (!G.phoneVM){ if (!on) return; const g=new THREE.Group(); camera.add(g); G.phoneVM=g;
    const mat=new THREE.MeshStandardMaterial({ color:0x1d1f22, roughness:.35 }); const bar=new THREE.Mesh(new THREE.CapsuleGeometry(.022,.15,4,10),mat); bar.rotation.z=PI/2; g.add(bar);
    [-1,1].forEach(s=>{ const cup=new THREE.Mesh(new THREE.CylinderGeometry(.034,.03,.04,14),mat); cup.position.set(s*.09,-.02,0); g.add(cup); });
    gloveOn(g,0,0,.0,.0); }
  const g=G.phoneVM, k=G.phoneK=lerp(G.phoneK||0,on?1:0,Math.min(1,dt*(on?5:7))); g.visible=k>.02; if (!g.visible) return;
  g.position.set(lerp(.32,.17,k), lerp(-.55,-.04,k), lerp(-.45,-.16,k)); g.rotation.set(-.2, lerp(.2,-1.25,k), lerp(.6,-1.35,k)); if (on) G.vmHide=true; else if (G.phoneWas && !G.ract) G.vmHide=false; G.phoneWas=on;
}

// ================= UMANI VERI (MakeHuman CC0 + motion capture CMU) =================
const HUM={ list:[], src:{} };
const HUM_MOVE={ crawl:1, hurtwalk:1, limp:1, zombie:1, sweep:1, look:1 };
function loadHumans(){
  const ld=new GLTFLoader();
  return Promise.all(['worker','clerk'].map(k=>new Promise(r=>ld.load(`models/humans/${k}.json`,g=>{ HUM.src[k]=prepHuman(g); r(); },undefined,()=>r()))));
}
function prepHuman(g){
  const clips={};
  for (const c of g.animations){
    const nm=c.name.replace(/\.\d+$/,''), cl=c.clone(); cl.name=nm;
    // il movimento in avanti lo gestisce il gioco: tolgo lo spostamento orizzontale dei fianchi nei cicli
    const pt=cl.tracks.find(t=>/Hips\.position$/.test(t.name));
    if (pt){ const v=pt.values, n=v.length/3, x0=v[0], z0=v[2];
      const dx=v[(n-1)*3]-x0, dz=v[(n-1)*3+2]-z0; cl.userData={ speed:Math.hypot(dx,dz)/Math.max(.1,cl.duration) };
      for (let i=0;i<n;i++){ if (HUM_MOVE[nm]){ v[i*3]=0; v[i*3+2]=0; } else { v[i*3]-=x0; v[i*3+2]-=z0; } } }
    clips[nm]=cl;
  }
  g.scene.traverse(o=>{ if (o.isMesh){ o.userData.noLM=true; o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false; if (o.material){ const ms=Array.isArray(o.material)?o.material:[o.material]; const thin=/hair|short|bob|pony|long|brow|lash/i.test(o.name); ms.forEach(m=>{ if (m.map) m.map.anisotropy=4; m.roughness=Math.max(.45,m.roughness??.8); m.opacity=1; m.transparent=false; m.alphaTest=thin?.35:0; m.depthWrite=true; }); } } });
  return { scene:g.scene, clips };
}
const humOK=()=>!!(HUM.src.worker||HUM.src.clerk);
function makeHuman(kind, opt={}){
  const s=HUM.src[kind]||HUM.src.worker||HUM.src.clerk; if (!s) return null;
  const g=SkeletonUtils.clone(s.scene); const mixer=new THREE.AnimationMixer(g);
  g.traverse(o=>{ if (o.isMesh){ o.frustumCulled=false; if (opt.ghost){ o.material=(Array.isArray(o.material)?o.material[0]:o.material).clone(); o.material.transparent=true; o.material.opacity=.55; o.material.depthWrite=false; o.material.emissive=new THREE.Color(.25,.3,.35); o.material.color.multiplyScalar(.6); } if (opt.pale){ o.material=(Array.isArray(o.material)?o.material[0]:o.material).clone(); o.material.color.lerp(new THREE.Color(.8,.82,.86),.45); } } });
  const h={ g, mixer, act:null, name:'', clips:s.clips, alive:true,
    play(name, o={}){ const c=this.clips[name]; if (!c) return null; const a=mixer.clipAction(c); a.reset(); a.setLoop(o.once?THREE.LoopOnce:THREE.LoopRepeat); a.clampWhenFinished=!!o.once; a.timeScale=o.speed??1; if (o.at!==undefined) a.time=o.at*c.duration;
      if (this.act && this.act!==a) this.act.crossFadeTo(a, o.fade??.35, false); a.play(); this.act=a; this.name=name; return a; },
    speed(){ const c=this.clips[this.name]; return c&&c.userData&&c.userData.speed ? c.userData.speed*(this.act?this.act.timeScale:1) : 0; },
    remove(){ this.alive=false; mixer.stopAllAction(); g.parent&&g.parent.remove(g); } };
  HUM.list.push(h); return h;
}
function updHumans(dt){ for (const h of HUM.list) if (h.alive) h.mixer.update(dt); HUM.list=HUM.list.filter(h=>h.alive); }
function humanFacing(h, x, z){ h.g.rotation.y=Math.atan2(x-h.g.position.x, z-h.g.position.z); }
function moveHuman(h, tx, tz, dt, k=1){ const p=h.g.position, d=Math.hypot(tx-p.x,tz-p.z); if (d<.05) return d; const sp=Math.min(d, h.speed()*k*dt); const yaw=Math.atan2(tx-p.x,tz-p.z); let dy=yaw-h.g.rotation.y; while(dy>PI) dy-=2*PI; while(dy<-PI) dy+=2*PI; h.g.rotation.y+=dy*Math.min(1,dt*4);
  p.x+=Math.sin(h.g.rotation.y)*sp; p.z+=Math.cos(h.g.rotation.y)*sp; if (L.col){ const [cx,cz]=collideList(p.x,p.z,.25,L.col); p.x=cx; p.z=cz; } return d; }
// --- collega ferito vero ---
function mateHumanSetup(m){
  const h=makeHuman(Math.random()<.6?'worker':'clerk'); if (!h) return false;
  m.hum=h; h.g.position.set(m.x,0,m.z); h.g.rotation.y=Math.random()*6.28; m.g.add(new THREE.Object3D()); L.group.add(h.g);
  h.play('crawl',{ speed:.32, at:Math.random() });
  let hl=null; h.g.traverse(o=>{ if (!hl && o.isMesh && o.material && o.material.emissive) hl=o; }); m.hl=hl||m.hl;
  const bl=texDecal(wTex('mbl',(c)=>{ c.filter='blur(3px)'; wBlob(c,128,128,95,'rgba(90,4,2,.88)'); }),1.6,1.2,{ rough:.06 }); bl.position.set(m.x,.006,m.z); L.group.add(bl); m.blood=bl;
  return true;
}
function mateHumanUpd(m, dt){
  const h=m.hum; if (!h || !h.alive) return; const p=h.g.position, d=Math.hypot(P.x-p.x,P.z-p.z);
  if (m.phase==='leave'){ m.lt-=dt; if (h.name==='getup' && h.act && !h.act.isRunning()){ h.play('hurtwalk',{ speed:.85 }); }
    if (h.name==='hurtwalk'){ moveHuman(h, m.dest[0], m.dest[1], dt, 1); }
    if (m.lt<=0){ const v=_wv3.set(p.x,1,p.z).project(camera); if (Math.abs(v.x)>1.1 || v.z>1 || d>9 || m.lt<-6){ h.remove(); } } return; }
  if (m.phase==='fake'){ if (h.name==='getup' && h.act && !h.act.isRunning()){ h.play('zombie',{ speed:1.9 }); A.play('screech1',{vol:.7}); }
    if (h.name==='zombie'){ moveHuman(h, P.x, P.z, dt, 2.2); const d2=Math.hypot(P.x-p.x,P.z-p.z); m.st=(d2>(m.pd??99)-dt*.3)?(m.st||0)+dt:0; m.pd=d2; if (m.st>1.2){ p.x=P.x-Math.sin(P.yaw)*.9; p.z=P.z-Math.cos(P.yaw)*.9; humanFacing(h,P.x,P.z); R.flick=.3; } if (d2<1.1){ h.remove(); scare(1,'stinger'); G.flash=.35; lensBlood(3,true); m.done=true; toast('Non era un collega.','red',2600); } } return; }
  if (!m.done && G.target!==m){ if (d<6 && d>1.5){ humanFacing(h,P.x,P.z); moveHuman(h,P.x,P.z,dt,.25); } }
  if (G.target===m && G.cleaning){ h.act && (h.act.timeScale=.08); } else if (h.act && h.name==='crawl') h.act.timeScale=.32;
}
function mateHumanDone(m){
  const h=m.hum; if (!h) return; m.phase='leave'; m.lt=6; humanFacing(h,P.x+(Math.random()-.5),P.z+(Math.random()-.5));
  h.play('getup',{ once:true, speed:1.5, fade:.5 }); let dest=null; for (let k=0;k<30;k++){ const a=Math.random()*6.28, r=6+Math.random()*4, x=h.g.position.x+Math.cos(a)*r, z=h.g.position.z+Math.sin(a)*r; if (inMap(x,z) && reachable(x,z) && los(h.g.position.x,h.g.position.z,x,z)){ dest=[x,z]; break; } } m.dest=dest||[h.g.position.x,h.g.position.z-5];
}
function mateHumanFake(m){ const h=m.hum; if (!h) return false; m.phase='fake'; humanFacing(h,P.x,P.z); h.play('getup',{ once:true, speed:2.4, fade:.2 }); A.play('crunch2',{vol:.6,rate:1.4}); A.play('ghost',{vol:.6}); return true; }
// --- apparizione: una persona in fondo al corridoio ---
let FIGH=null;
function apparitionHuman(x,z){
  if (!humOK()) return false; if (!FIGH){ FIGH=makeHuman(Math.random()<.5?'clerk':'worker',{ pale:true }); scene.add(FIGH.g); }
  FIGH.g.visible=true; FIGH.g.position.set(x,0,z); humanFacing(FIGH,P.x,P.z); FIGH.mode=night()>=3&&Math.random()<.5?'zombie':'look'; FIGH.play(FIGH.mode,{ speed:FIGH.mode==='zombie'?.6:.5 }); return true;
}
// --- il vecchio addetto che spazza, di notte ---
let SWEEP=null;
function sweeperEvent(){
  if (!humOK()) return false; const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw);
  for (const d of [9,8,7,10]) for (const da of [.4,-.4,.7,-.7]){ const c=Math.cos(da), s=Math.sin(da), dx=fx*c-fz*s, dz=fx*s+fz*c, x=P.x+dx*d, z=P.z+dz*d;
    if (!inMap(x,z) || !circleFree(x,z,.5) || !los(P.x,P.z,x,z)) continue;
    if (!SWEEP){ SWEEP=makeHuman('worker',{ ghost:true }); scene.add(SWEEP.g); }
    SWEEP.g.visible=true; SWEEP.g.position.set(x,0,z); SWEEP.g.rotation.y=Math.random()*6.28; SWEEP.play('sweep',{ speed:.9 }); SWEEP.t=7; A.playAt('mop',x,.2,z,{vol:.5,dur:2}); return true; }
  return false;
}
function updSweeper(dt){ if (!SWEEP || !SWEEP.g.visible) return; SWEEP.t-=dt; const p=SWEEP.g.position, d=Math.hypot(P.x-p.x,P.z-p.z);
  if (Math.random()<dt*.8) A.playAt('mop',p.x,.2,p.z,{vol:.35,dur:.8});
  const lit=lv('light')>0 && inFlash(p.x,1.2,p.z) && d<9;
  if (SWEEP.t<=0 || d<4.5 || (lit && SWEEP.t<5.5)){ SWEEP.g.visible=false; R.flick=.3; A.play('whisper1',{vol:.5}); if (d<4.5||lit){ egg('sweeper'); DIR.fear=Math.max(DIR.fear,.6); } } }

// ================= PIANO 6: L'UFFICIO DEL PRESIDENTE =================
const PRES={ on:false };
function presFurnish(b,g,place,wallPlace,corner,rng){
  const cx=(b.x0+b.x1)/2, zN=b.z0, wood=SMAT(0x3b2416,.45), dk=SMAT(0x0d0e10,.5,.3), gold=SMAT(0xb8933a,.3,.9), leath=SMAT(0x2a1310,.55);
  const add=(geo,mat,x,y,z,col)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=m.receiveShadow=true; g.add(m); if (col) L.col.push(col); return m; };
  // muro di monitor: una sola tela per tutti gli schermi
  const cw=1024, ch=384, cv=document.createElement('canvas'); cv.width=cw; cv.height=ch; const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(4.6,1.75,.12), dk, cx, 1.72, zN+.06);
  const scr=add(new THREE.PlaneGeometry(4.4,1.6), new THREE.MeshBasicMaterial({ map:tex, toneMapped:false }), cx, 1.72, zN+.125); scr.castShadow=false;
  // consolle sotto i monitor
  add(new THREE.BoxGeometry(3.8,.08,.8), wood, cx, .76, zN+.55, { x0:cx-1.92, x1:cx+1.92, z0:zN, z1:zN+.97 });
  add(new THREE.BoxGeometry(3.7,.7,.06), wood, cx, .37, zN+.9);
  for (const sx of [-1,1]) add(new THREE.BoxGeometry(.08,.72,.76), wood, cx+sx*1.85, .36, zN+.55);
  add(new THREE.BoxGeometry(.5,.02,.18), dk, cx, .81, zN+.62); // tastiera
  const ph=add(new THREE.BoxGeometry(.2,.07,.22), SMAT(0x1a1210,.4), cx+1.2, .835, zN+.6); const hs=add(new THREE.CapsuleGeometry(.025,.16,4,8), SMAT(0x1a1210,.4), cx+1.2, .89, zN+.6); hs.rotation.z=PI/2;
  const lampG=new THREE.Group(); lampG.position.set(cx-1.3,.8,zN+.55); g.add(lampG); const lb=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,.03,16),gold); lampG.add(lb); const lp=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.4,8),gold); lp.position.y=.2; lampG.add(lp); const lh=new THREE.Mesh(new THREE.ConeGeometry(.14,.16,18,1,true), SMAT(0x1d4a2a,.5,.2,0x0)); lh.position.y=.42; lh.material.side=THREE.DoubleSide; lampG.add(lh);
  // poltrona, girata verso i monitor
  const chX=cx, chZ=zN+1.95, CH=new THREE.Group(); CH.position.set(chX,0,chZ); g.add(CH);
  const seat=new THREE.Mesh(organic(new THREE.BoxGeometry(.66,.16,.6,4,1,4),.012,9,2), leath); seat.position.y=.5; CH.add(seat);
  const back=new THREE.Mesh(organic(new THREE.BoxGeometry(.66,1.0,.16,4,6,1),.015,7,3), leath); back.position.set(0,1.02,.3); back.rotation.x=.1; CH.add(back);
  for (const sx of [-1,1]){ const ar=new THREE.Mesh(organic(new THREE.BoxGeometry(.12,.2,.56,1,1,3),.01,9,sx), leath); ar.position.set(sx*.36,.68,.02); CH.add(ar); }
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,.4,12), gold); base.position.y=.22; CH.add(base); for (let i=0;i<5;i++){ const a=i/5*6.283, l=new THREE.Mesh(new THREE.BoxGeometry(.34,.04,.05), gold); l.position.set(Math.cos(a)*.17,.04,Math.sin(a)*.17); l.rotation.y=-a; CH.add(l); }
  CH.traverse(o=>{ if (o.isMesh){ o.castShadow=o.receiveShadow=true; } }); L.col.push({ x0:chX-.4, x1:chX+.4, z0:chZ-.38, z1:chZ+.42 });
  // tappeto
  const rug=new THREE.Mesh(new THREE.PlaneGeometry(5.2,3.6), new THREE.MeshStandardMaterial({ map:entTex(512,360,(c,w,h)=>{ c.fillStyle='#4a0d0b'; c.fillRect(0,0,w,h); c.strokeStyle='#b8933a'; c.lineWidth=10; c.strokeRect(18,18,w-36,h-36); c.lineWidth=3; c.strokeRect(40,40,w-80,h-80); c.fillStyle='rgba(184,147,58,.5)'; c.beginPath(); c.arc(w/2,h/2,70,0,7); c.fill(); c.fillStyle='#4a0d0b'; c.beginPath(); c.arc(w/2,h/2,52,0,7); c.fill(); c.strokeStyle='rgba(184,147,58,.6)'; for (let i=0;i<16;i++){ const a=i/16*6.283; c.beginPath(); c.moveTo(w/2+Math.cos(a)*60,h/2+Math.sin(a)*60); c.lineTo(w/2+Math.cos(a)*100,h/2+Math.sin(a)*100); c.stroke(); } }), roughness:1 }));
  rug.rotation.x=-PI/2; rug.position.set(cx,.004,zN+3.6); rug.receiveShadow=true; g.add(rug);
  // ritratto sul muro laterale
  const pt=new THREE.Mesh(new THREE.PlaneGeometry(.9,1.2), new THREE.MeshStandardMaterial({ map:entTex(256,340,(c,w,h)=>{ c.fillStyle='#1a120c'; c.fillRect(0,0,w,h); const gr=c.createRadialGradient(w/2,h*.38,10,w/2,h*.38,120); gr.addColorStop(0,'#6a5040'); gr.addColorStop(1,'#1a120c'); c.fillStyle=gr; c.fillRect(0,0,w,h); c.fillStyle='#0c0806'; c.beginPath(); c.ellipse(w/2,h*.36,48,62,0,0,7); c.fill(); c.fillRect(w/2-80,h*.55,160,200); c.fillStyle='#b8933a'; c.font='bold 18px serif'; c.textAlign='center'; c.fillText('IL PRESIDENTE',w/2,h-24); c.fillStyle='rgba(255,240,200,.9)'; c.beginPath(); c.arc(w/2-16,h*.34,3,0,7); c.arc(w/2+16,h*.34,3,0,7); c.fill(); }), roughness:.5 }));
  pt.position.set(b.x1-.02,1.7,zN+3.0); pt.rotation.y=-PI/2; g.add(pt); const fr=add(new THREE.BoxGeometry(.05,1.32,1.02), gold, b.x1-.035,1.7,zN+3.0); fr.castShadow=false; pt.position.x-=.03;
  wallPlace('shelf',b,4); corner('plant',b); corner('plant',b); wallPlace('cab',b,1);
  Object.assign(PRES, { on:true, cv, ctx:cv.getContext('2d'), tex, t:0, chX, chZ, zN, cx, ready:false, end:false, lampG, pres:null, mode:'cams', phone:[cx+1.2,zN+.6] });
}
function presStart(){
  if (!PRES.on) return; G.pres=true; const h=humOK()?makeHuman('worker',{ pale:true }):null;
  if (h){ PRES.pres=h; h.g.position.set(PRES.chX,.08,PRES.chZ+.05); h.g.rotation.y=PI; L.group.add(h.g); const a=h.play('sit',{ at:PRES_SIT, fade:0 }); if (a) a.timeScale=0; }
  setTimeout(()=>{ if (G.pres && G.state==='shift') toast('<b>PIANO 6</b><br><span style="font-size:12px">Pulizia annuale. Il Presidente non va disturbato.</span>','item',4200); },1600);
}
let PRES_SIT=.5;
function presDraw(){
  const c=PRES.ctx, W=1024, Hh=384, cw=W/6, chh=Hh/3; c.fillStyle='#000'; c.fillRect(0,0,W,Hh);
  for (let i=0;i<18;i++){ const x=(i%6)*cw, y=Math.floor(i/6)*chh; c.save(); c.beginPath(); c.rect(x+6,y+6,cw-12,chh-12); c.clip();
    const fin=PRES.mode==='end', live=fin || (i===7);
    const gr=c.createRadialGradient(x+cw/2,y+chh/2,10,x+cw/2,y+chh/2,cw*.7); gr.addColorStop(0,fin?'#3d5a46':'#33403a'); gr.addColorStop(1,'#070908'); c.fillStyle=gr; c.fillRect(x,y,cw,chh);
    // corridoio stilizzato
    c.strokeStyle=fin?'rgba(190,255,200,.6)':'rgba(190,215,200,.5)'; c.lineWidth=3; const vx=x+cw/2+(i%3-1)*14, vy=y+chh*.45;
    c.beginPath(); c.moveTo(x+6,y+chh-6); c.lineTo(vx-14,vy); c.lineTo(vx+14,vy); c.lineTo(x+cw-6,y+chh-6); c.moveTo(x+6,y+6); c.lineTo(vx-14,vy-16); c.lineTo(vx+14,vy-16); c.lineTo(x+cw-6,y+6); c.stroke();
    if (fin){ c.fillStyle='rgba(10,10,10,.95)'; c.beginPath(); c.ellipse(vx+((i*37)%30-15),vy+18,6,9,0,0,7); c.fill(); c.fillRect(vx+((i*37)%30-15)-6,vy+24,12,22); }
    else if (i===7){ c.fillStyle='rgba(5,5,5,.9)'; c.beginPath(); c.ellipse(vx,vy+14,5,7,0,0,7); c.fill(); c.fillRect(vx-5,vy+19,10,18); }
    else if ((i*13+Math.floor(PRES.t*.3))%11===0){ c.fillStyle='rgba(60,8,6,.8)'; c.beginPath(); c.ellipse(vx,vy+30,22,6,0,0,7); c.fill(); }
    for (let k=0;k<110;k++){ const v=60+Math.random()*120; c.fillStyle=`rgba(${v},${v},${v},.35)`; c.fillRect(x+Math.random()*cw,y+Math.random()*chh,2,1); }
    c.fillStyle='rgba(0,0,0,.25)'; for (let yy=y;yy<y+chh;yy+=3) c.fillRect(x,yy,cw,1);
    c.fillStyle=fin?'#bfb':'#e8fff0'; c.font='bold 15px monospace'; const lab=fin?`SGABUZZINO · #${pad(S.emp+1+i)}`:i===7?'PIANO 6 · CAM 1':`PIANO ${i%6} · CAM ${1+Math.floor(i/6)}`; c.fillText(lab,x+10,y+20);
    if (live && Math.floor(PRES.t*2)%2) { c.fillStyle='#f33'; c.beginPath(); c.arc(x+cw-16,y+16,4,0,7); c.fill(); }
    c.restore(); }
  PRES.tex.needsUpdate=true;
}
function updPres(dt){
  if (!PRES.on || !G.pres) return; PRES.t+=dt; PRES.dt=(PRES.dt||0)-dt; if (PRES.dt<=0){ PRES.dt=.12; presDraw(); }
  if (PRES.slump!==undefined && PRES.pres && PRES.slump<1){ PRES.slump=Math.min(1,PRES.slump+dt*.9); const k=PRES.slump*PRES.slump; PRES.pres.g.rotation.x=k*1.35; PRES.pres.g.position.z=PRES.chZ+.05-k*.45; }
  if (!PRES.ready && G.total>0 && G.cleaned>=G.total){ PRES.ready=true; G.time=Math.max(G.time,90); R.flick=.6; A.play('power_down',{vol:.5}); A.play('creak',{vol:.7,rate:.6});
    const h=PRES.pres; if (h){ h.g.rotation.order='YXZ'; PRES.slump=0; setTimeout(()=>A.playAt('bodyfall',PRES.chX,.3,PRES.chZ,{vol:1.2}),1100); }
    setTimeout(()=>{ if (!G.pres) return; A.play('whisper1',{vol:.9}); toast('<i>Si accomodi.</i>','sup',4200); const m=addTask('seat',Math.random,[PRES.chX,PRES.chZ]); if (m){ m.opt=true; m.keep=true; m.dry=true; m.fy=.6; m.hl=null; } },3800); }
}
function presFinale(){
  PRES.end=true; G.presEnd=true; IN.clean=false; A.play('creak',{vol:.6}); A.setAmb(0,0);
  if (PRES.pres){ PRES.pres.g.visible=false; }
  const x=PRES.chX, z=PRES.chZ;
  startAct({ dur:9999, walk:1.2, keys:[{t:1.2,x:x+.8,z:z-.05,yaw:PI/2,pitch:-.15},{t:2.8,x:x+.05,z:z-.02,y:1.2,yaw:.05,pitch:.04},{t:5,x,z:z-.02,y:1.16,yaw:0,pitch:.08}],
    upd:(t)=>{ G.vmHide=true; if (t>2.8 && !ACT.cur.a){ ACT.cur.a=true; A.play('sub',{vol:.8}); } if (t>4.2 && PRES.mode!=='end'){ PRES.mode='end'; A.play('mon1',{vol:.4}); }
      if (t>6.5 && !ACT.cur.b){ ACT.cur.b=true; BEAST.g.position.set(x+1.4,0,z+1.6); BEAST.g.visible=true; BEAST.g.rotation.y=Math.atan2(x-BEAST.g.position.x,z-BEAST.g.position.z); A.playAt('breath',x+1.2,.6,z+1.4,{vol:.9}); }
      if (t>9 && !ACT.cur.c){ ACT.cur.c=true; presStory(); } } });
}
function presStory(){
  endingDone('presidente');
  story([
    'La pelle della poltrona è ancora calda.',
    'Sui monitor, diciotto inquadrature dello stesso sgabuzzino. In ognuna, un addetto nuovo prende il mocio dalla parete.',
    `Il primo cartellino in rastrelliera dice #${pad(S.emp+1)}.`,
    'Qualcosa di enorme entra nella stanza alle tue spalle. Non hai paura. Si accuccia ai piedi della poltrona, come un cane che torna a casa.',
    'Adesso capisci perché il Presidente non scendeva mai. Non c\'è bisogno di scendere. Da qui si vede tutto.',
    'Lei mangia. Loro puliscono. Tu guardi.',
    'Il contratto si rinnova. Sempre con chi pulisce l\'ufficio.',
    '',
    'FINALE · IL PRESIDENTE',
    'RESIDUI — Creato da AgonyApp'
  ], ()=>{ presCleanup(); ACT.cur=null; G.ract=false; S.emp++; S.sen=0; save(); BEAST.g.visible=false; respawn(); rebuildEntrance(); startTitle(); A.setAmb(1,.25); }, { btn:'TORNA ALL\'INGRESSO', cls:'true' });
}
function presCleanup(){ if (S.presRun){ S.presRun=false; S.sector=S.secBack??5; save(); } G.pres=false; G.presEnd=false; PRES.on=false; PRES.mode='cams'; if (PRES.pres){ PRES.pres.remove(); PRES.pres=null; } }

// ================= SCOPERTE: scritte, apparizioni, easter egg, finali =================
const WRITS=['NON SEI IL PRIMO','CONTA I CARTELLINI','LEI NON MANGIA. PULISCE.','NON APRIRE LA PORTA','#{emp} TOCCA A TE','IL SUPERVISORE NON ESISTE','GIÀ TIMBRATO','SIAMO ANCORA QUI','SOTTO IL PAVIMENTO RESPIRA','ASCOLTA I NASTRI','SETTE OCCHI','TORNA PRIMA DELLO ZERO','CI HA RICONOSCIUTI','QUESTA NON È VERNICE'];
const EGGS={ cctv:'Ti osservano', poster:'Il volantino', knock:'Qualcuno risponde', dead:'Cartellini cessati', ora:'Ora morta', xmas:'Festa annullata', self:'Chiamata da te stesso', resign:'Dimissioni', apparition:'Il collega', head:'Non guardarlo negli occhi', clock:'Diagnostica', sweeper:'Il turno di notte' };
const ENDINGS={ promo:'Promozione', vero:'Riconoscimento', dimissioni:'Dimissioni', presidente:'Il Presidente' };
function egg(id){ const e=S.eggs||(S.eggs=[]); if (e.includes(id)) return; e.push(id); save(); setTimeout(()=>{ toast(`<b>SCOPERTA</b><br>${EGGS[id]} · ${e.length}/${Object.keys(EGGS).length}`,'item',3200); A.itemSting(); checkAch(); },600); }
function writTex(text){
  return entTex(1024,256,(c,w,h)=>{ c.clearRect(0,0,w,h); c.font='bold 92px "Courier New",monospace'; c.textAlign='center'; c.textBaseline='middle';
    const tw=Math.min(w-40,c.measureText(text).width); c.save(); c.translate(w/2,h/2-16); c.scale(Math.min(1,(w-60)/c.measureText(text).width),1);
    for (let k=0;k<3;k++){ c.fillStyle=`rgba(${100+k*20},${6+k*4},${4+k*3},${.55+k*.15})`; c.fillText(text,(Math.random()-.5)*4,(Math.random()-.5)*4); } c.restore();
    c.fillStyle='rgba(110,8,6,.8)'; for (let i=0;i<26;i++){ const x=w/2-tw/2+Math.random()*tw, y=h/2+10+Math.random()*16, L=10+Math.random()*90; c.fillRect(x,y,2+Math.random()*3,L); c.beginPath(); c.arc(x+2,y+L,3,0,7); c.fill(); } });
}
let WRIT_MESH=[];
function placeWritings(){
  WRIT_MESH=[]; const n=night(); if (n<2 || !L.walls) return;
  const seen=S.writs||(S.writs=[]); const cnt=n>=6?2:1;
  for (let k=0;k<cnt;k++){
    let id=WRITS.findIndex((_,i)=>!seen.includes(i) && !WRIT_MESH.some(m=>m.userData.id===i)); if (id<0) id=Math.floor(Math.random()*WRITS.length);
    const w=wallSpotM(Math.random,1.05); if (!w) continue; const text=WRITS[id].replace('{emp}',pad(S.emp));
    const m=new THREE.Mesh(new THREE.PlaneGeometry(2.0,.5), new THREE.MeshStandardMaterial({ map:writTex(text), transparent:true, depthWrite:false, roughness:.35, polygonOffset:true, polygonOffsetFactor:-2 }));
    m.position.set(w.x+w.nx*.015,1.25+Math.random()*.4,w.z+w.nz*.015); m.rotation.y=Math.atan2(w.nx,w.nz); m.userData.id=id; L.group.add(m); WRIT_MESH.push(m);
  }
}
function updWritings(){
  for (const m of WRIT_MESH){ if (m.userData.seen) continue; const d=Math.hypot(m.position.x-P.x,m.position.z-P.z); if (d>4.5) continue;
    if (!inFlash(m.position.x,m.position.y,m.position.z) && d>2.5) continue; if (!los(P.x,P.z,m.position.x,m.position.z)) continue;
    m.userData.seen=true; const seen=S.writs||(S.writs=[]); if (!seen.includes(m.userData.id)){ seen.push(m.userData.id); save(); setTimeout(()=>toast(`<b>SCRITTA</b> ${seen.length}/${WRITS.length}`,'',2400),300); checkAch(); }
    A.play('whisper2',{vol:.3,dur:2.5,fade:.8}); DIR.fear=Math.max(DIR.fear,.5); }
}
// il collega: una figura umana immobile in fondo al corridoio, sparisce se la illumini o ti avvicini
let FIG=null;
function apparition(){
  if (!ASSETS.head) return false;
  if (!FIG){ FIG=new THREE.Group(); const hm=new THREE.Mesh(headGeo(), new THREE.MeshStandardMaterial({ map:ASSETS.headCol, normalMap:ASSETS.headNrm, color:new THREE.Color(.75,.78,.85), roughness:.6, emissive:new THREE.Color(.09,.1,.12) })); hm.scale.setScalar(.028); hm.position.y=1.58; hm.rotation.y=PI;
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.2,1.05,4,10), new THREE.MeshStandardMaterial({ color:0x15181c, roughness:.95 })); body.position.y=.82; body.scale.set(1,1,.6);
    const arms=new THREE.Mesh(new THREE.CapsuleGeometry(.06,.62,3,6), body.material); arms.position.set(-.25,.95,0); const arms2=arms.clone(); arms2.position.x=.25;
    FIG.add(hm,body,arms,arms2); FIG.visible=false; scene.add(FIG); }
  if (inRoom()) return false;
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw);
  for (const d of [11,9.5,8,7,6.5]) for (const da of [0,.25,-.25,.5,-.5,PI]){ const ca=Math.cos(da), sa=Math.sin(da), dx=fx*ca-fz*sa, dz=fx*sa+fz*ca; const x=P.x+dx*d, z=P.z+dz*d; if (!inMap(x,z) || !circleFree(x,z,.4) || !los(P.x,P.z,x,z)) continue; if (da===PI && night()<4) continue;
    if (apparitionHuman(x,z)){ FIG.visible=false; G.fig=3.2; A.playAt('whisper1',x,1.6,z,{vol:.8}); return true; }
    FIG.position.set(x,0,z); FIG.rotation.y=Math.atan2(P.x-x,P.z-z); FIG.visible=true; G.fig=2.8; A.playAt('whisper1',x,1.6,z,{vol:.8}); return true; }
  return false;
}
function updFig(dt){
  if (FIGH && FIGH.g.visible){ G.fig-=dt; const p=FIGH.g.position, d=Math.hypot(p.x-P.x,p.z-P.z); if (FIGH.mode==='zombie') moveHuman(FIGH,P.x,P.z,dt,.6); else humanFacing(FIGH,P.x,P.z);
    const lit=lv('light')>0 && inFlash(p.x,1.4,p.z) && d<11;
    if (G.fig<=0 || d<4.5 || (lit && G.fig<2.4)){ FIGH.g.visible=false; R.flick=.35; A.play('ghost',{vol:.7}); if (lit || d<4.5){ egg('apparition'); DIR.fear=Math.max(DIR.fear,.8); G.shake=Math.max(G.shake,.05); } } return; }
  if (!FIG || !FIG.visible) return; G.fig-=dt; const d=Math.hypot(FIG.position.x-P.x,FIG.position.z-P.z);
  FIG.rotation.y=Math.atan2(P.x-FIG.position.x,P.z-FIG.position.z);
  const lit=lv('light')>0 && inFlash(FIG.position.x,1.4,FIG.position.z) && d<11;
  if (G.fig<=0 || d<5.5 || (lit && G.fig<2.2)){ FIG.visible=false; R.flick=.35; A.play('ghost',{vol:.7}); if (lit || d<5.5){ egg('apparition'); DIR.fear=Math.max(DIR.fear,.8); G.shake=Math.max(G.shake,.05); } }
}
// ---------- racconti finali (sovrimpressione a tutto schermo) ----------
function story(lines, onDone, opt={}){
  const el=$('#story'); el.innerHTML=`<div class="st-in"></div><button class="vhsb" id="stX">${opt.btn||'CONTINUA'}</button>`; show(el,true); el.className='ov'+(opt.cls?' '+opt.cls:''); show(H.hud,false);
  const box=el.querySelector('.st-in'); let i=0;
  const next=()=>{ if (i>=lines.length){ $('#stX').classList.add('on'); return; } const p=document.createElement('p'); box.appendChild(p); const t=lines[i++]; if (/^(FINALE|RESIDUI)/.test(t)) p.className='hl'; let ch=0;
    const iv=setInterval(()=>{ ch+=2; p.textContent=t.slice(0,ch); if (ch%6===0) A.typeClick(); if (ch>=t.length){ clearInterval(iv); setTimeout(next, t?900:400); } },28); };
  setTimeout(next,700); $('#stX').onclick=()=>{ A.uiClick(); show(el,false); el.innerHTML=''; onDone&&onDone(); };
}
function endingDone(id){ const e=S.endings||(S.endings=[]); if (!e.includes(id)){ e.push(id); save(); } checkAch(); }
function trueEnding(){
  G.state='ending'; BEAST.g.visible=true; endingDone('vero'); A.setAmb(0,0); A.play('sub',{vol:1});
  const nums=[]; for (let n=31;n<S.emp;n++) nums.push('#'+pad(n));
  setTimeout(()=>story([
    'La bestia si ferma a un passo da te.',
    'Non attacca. Abbassa la testa, lentamente, finché i suoi occhi sono all\'altezza dei tuoi.',
    'Il TRACK-7 vibra. Sul radar non c\'è un segnale solo: ce ne sono tanti, sovrapposti.',
    nums.join(' · '),
    'Ogni cartellino cessato. Ogni dipendente che non è tornato.',
    'Non ti sta cacciando. Ti sta riconoscendo.',
    'Lei pulisce quello che resta. Tu pulisci quello che resta di lei. Meridian incassa.',
    'Quando la luce torna, la porta del locale di servizio è aperta. Fuori piove.',
    'Non timbri il cartellino. Esci e basta.',
    '',
    'FINALE · RICONOSCIMENTO',
    'RESIDUI — Creato da AgonyApp'
  ], ()=>{ S.emp++; S.sen=0; save(); BEAST.g.visible=false; respawn(); rebuildEntrance(); startTitle(); A.setAmb(1,.25); }, { btn:'TORNA ALL\'INGRESSO', cls:'true' }),900);
}
function resignEnding(){
  ENT.phase='cine'; endingDone('dimissioni'); egg('resign'); A.play('paper',{vol:.8}); A.play('bodyfall',{vol:.4,rate:1.6});
  story([
    'Lasci cadere il cartellino nel sacco della spazzatura.',
    'Nessuno ti ferma. La telecamera ti segue fino all\'uscita.',
    'A casa dormi per la prima volta da settimane.',
    'Alle 21:58 il telefono squilla. Non rispondi.',
    'La mattina dopo, nella rastrelliera all\'ingresso, c\'è un cartellino nuovo.',
    '#'+pad(S.emp+1)+' · NUOVO ASSUNTO',
    '',
    'FINALE · DIMISSIONI'
  ], ()=>{ S.emp++; S.sen=0; S.shifts=Math.max(0,S.shifts); save(); rebuildEntrance(); startTitle(); }, { btn:'RICOMINCIA' });
}
function rebuildEntrance(){ ENT.built=false; if (ENT.g){ scene.remove(ENT.g); ENT.g=null; } [ENT.tag,ENT.ghost,ENT.card].forEach(o=>o&&o.parent&&o.parent.remove(o)); ENT.hits=[]; }
function isXmas(){ const d=new Date(), m=d.getMonth(), g=d.getDate(); return (m===11) || (m===0 && g<=6); }

// ================= UPDATE =================
let lastSave=0;
function update(dt){
  G.t+=dt;
  G.audT=(G.audT||0)-dt; G.musAcc=(G.musAcc||0)+dt; const audNow=G.audT<=0; if (audNow) G.audT=1/15;
  S.cr += idleRate()/60*dt;
  if (G.t-lastSave>6){ lastSave=G.t; save(); }
  if (G.state==='terminal'){ if ((G.t*4|0)!==(G.t*4-dt*4|0)) { $('#tBal').textContent='₡ '+fmt(S.cr); } }
  const play = canPlay();
  // --- movimento ---
  let mx=IN.mx, my=IN.my;
  if (IN.keys.KeyW||IN.keys.ArrowUp) my+=1; if (IN.keys.KeyS||IN.keys.ArrowDown) my-=1; if (IN.keys.KeyA||IN.keys.ArrowLeft) mx-=1; if (IN.keys.KeyD||IN.keys.ArrowRight) mx+=1;
  const ml=Math.hypot(mx,my); if (ml>1){ mx/=ml; my/=ml; }
  if (!play){ mx=0; my=0; }
  // corsa: levetta spinta fino in fondo in avanti (o Shift)
  const wantRun = play && (G.state==='shift'||G.state==='dying') && !G.cleaning && !(G.carry&&G.carry.length) && my>.35 && (Math.hypot(IN.mx,IN.my)>.94 || IN.keys.ShiftLeft || IN.keys.ShiftRight);
  G.running = wantRun && G.stam>0;
  if (G.running){ G.stam=Math.max(0,G.stam-dt); if (!G.sprinted){ G.sprinted=true; conTrack('sprint'); } }
  else G.stam=Math.min(stamMax(), G.stam+dt*(my>.1?.35:.7)*(G.coffee?1.5:1));
  if (G.state==='shift' && G.stam<stamMax()*.25){ G.pantCd-=dt; if (G.pantCd<=0){ G.pantCd=.95; A.pant(); } }
  const sp=moveSpd()*(G.cleaning?.55:1)*(G.running?1.65:1), fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw), rx=Math.cos(P.yaw), rz=-Math.sin(P.yaw);
  if (G.state==='cine') updCine(dt);
  else if (G.state==='title') updTitle(dt);
  else {
    const k=1-Math.exp(-dt*10);
    P.vx=lerp(P.vx,(fx*my+rx*mx)*sp,k); P.vz=lerp(P.vz,(fz*my+rz*mx)*sp,k);
    [P.x,P.z]=collide(P.x+P.vx*dt, P.z+P.vz*dt, .3);
  }
  const spd=Math.hypot(P.vx,P.vz); G.moveAmt=clamp(spd/2.4,0,1.3);
  G.step+=spd*dt*.85;
  if (Math.floor(G.step)!==G.lastStep){ G.lastStep=Math.floor(G.step);
    const wet=!inRoom()&&L.group&&L.messes.some(m=>!m.done&&!m.wall&&Math.hypot(m.x-P.x,m.z-P.z)<m.r);
    A.stepS(wet, inRoom()?'vinyl':SECT[S.sector].th.floorT);
    if (wet) G.bloody=7; else if (G.bloody>0 && !inRoom() && L.group) footprint();
    if (G.running) G.shake=Math.max(G.shake,.012); }
  // --- porta ---
  R.doorOpen=clamp(R.doorOpen+Math.sign(R.doorTarget-R.doorOpen)*dt*1.15,0,1);
  if (Math.abs(R.doorTarget-R.doorOpen)<.01) R.doorOpen=R.doorTarget;
  R.doorKick*=Math.exp(-dt*9);
  R.door.position.set(R.doorOpen*1.26+(Math.random()-.5)*R.doorKick*.3, 1.1, .08+R.doorKick);
  if (L.group) L.group.visible = !(R.doorOpen<.01 && inRoom());
  // --- stati ---
  if (G.state==='shift' && play){
    if (!TUT.hold && !G.presEnd) G.time-=dt*(DIR.patrol && DIR.patrol.st!=='charge' ? .5 : 1);
    if (P.z<-.6) G.left=true;
    if (G.left && P.z>.5) beginClosing();
    else if (G.time<=0){ G.time=0; if (P.z>.2) beginClosing(); else beginDying(); }
    else {
      const sec=Math.ceil(G.time);
      if (G.time<=10 && sec!==G.beepSec){ G.beepSec=sec; A.beep(sec<=5); }
      if (G.time<=15 && !G.sirened){ G.sirened=true; A.siren(); toast('Il turno sta per terminare. Torna allo stanzino.','red',3200); }
      if (G.time<=12){ G.heartCd-=dt; if (G.heartCd<=0){ A.heart(); G.heartCd=.5+G.time*.03; } }
      const ex=SECT[S.sector].exp;
      G.ambCd-=dt; if (G.ambCd<=0){ G.ambCd=rnd(5,12)/(1+ex*.15); const r=Math.random(), an=Math.random()*PI*2, dd=rnd(4,11), ax=P.x+Math.cos(an)*dd, az=P.z+Math.sin(an)*dd;
        if (r<.4) A.scratchAt(ax,az,.3+ex*.06); else if (r<.7) A.thumpAt(ax,az,.4+ex*.07); else if (r<.85) A.ventAt(P.x+rnd(-3,3),P.z+rnd(-3,3)); else A.whisper(); }
      updEvents(dt); dirUpd(dt);
      if (ex>=2 && G.time>15){ G.glimpseCd-=dt; if (G.glimpseCd<=0 && G.glimpse<=0){ G.glimpseCd=rnd(22,45)/(1+(ex-2)*.25); if (tryGlimpse()) A.breathAt(BEAST.g.position.x,BEAST.g.position.z,2.5); } }
      if (G.glimpse>0){ G.glimpse-=dt; animBeast(dt,false); faceBeast(); if (G.glimpse<=0 || Math.hypot(BEAST.g.position.x-P.x,BEAST.g.position.z-P.z)<6.5){ BEAST.g.visible=false; G.glimpse=0; R.flick=.3; } }
      updTasks(dt); updBait(dt); updCams(dt); updSweeper(dt); updPres(dt);
      // pulizia
      G.target=findTarget();
      const wantClean=IN.clean||IN.mclean||IN.keys.KeyE||IN.keys.Space;
      G.cleaning=!!(wantClean && G.target);
      if (G.cleaning && G.target!==G.autoT){ G.autoT=G.target; const bt=bestTool(G.target,true); if (bt && bt!==curTool() && (TOOLEFF[curTool()][G.target.type]??1)<.6){ S.tool=bt; setTool(); G.swapT=.35; A.play('handle',{vol:.35,rate:1.3}); updToolBtn(); } }
      if (G.cleaning){ const pw=powerFor(G.target); cleanStep(G.target,pw,dt,true); const fr=G.target.custom?0:foamR(); if (fr>0 && G.target) for (const m of L.messes) if (!m.done && !m.custom && m!==G.target && Math.hypot(m.x-G.target.x,m.z-G.target.z)<fr+m.r*.5) cleanStep(m,pw*.4,dt,false); if (G.target&&G.target.done) G.target=null; }
    }
    G.danger=lerp(G.danger, G.time<15?.25+(15-G.time)/15*.35:0, dt*2);
  }
  if (G.state==='closing'){ G.closeT+=dt; if (G.closeT>=1 && !G.paid) pay(); }
  if (G.state==='after'){
    G.afterT+=dt;
    for (const b of G.bangs) if (!b.done && G.afterT>=b.t){ b.done=true; A.bang(0,b.p); vib([Math.round(70*b.p)]); R.doorKick=.05*b.p; G.shake=Math.max(G.shake,.1*b.p); R.flick=.45; }
    G.danger=lerp(G.danger, G.afterT>4&&G.afterT<12?.2:0, dt*2);
    if (G.afterT>(G.afterDur||12)) endAfter();
  }
  if (G.state==='dying'){ updHunt(dt); updBait(dt); updCams(dt); }
  if (G.swapT>0) G.swapT-=dt;
  if (G.state==='jump') updJump(dt);
  if (G.state==='cine'){
    if (BEAST.g.visible){ if (G.cineBeast==='run'){ const bx=BEAST.g.position, dx=P.x-bx.x, dz=P.z-bx.z, d=Math.hypot(dx,dz)||1; const v=Math.min(Math.max(0,d-1.1), 9*dt); bx.x+=dx/d*v; bx.z+=dz/d*v; } faceBeast(); animBeast(dt, G.cineBeast==='run'); }
    G.danger=lerp(G.danger, G.cineDanger||0, dt*2);
  }
  // --- luce torcia ---
  let fl=1;
  if (G.state==='dying'){ const bd=BEAST.g.visible?HUNT.dist:99; fl=(bd<8 && Math.random()<.4*(1-bd/8)) ? .06 : (HUNT.st==='spot'&&Math.random()<.5 ? .1 : (Math.random()<.008?.3:1)); }
  else if (G.state==='jump') fl = Math.random()<.3?.2:1.3;
  else if (G.state==='shift' && G.time<8 && Math.random()<.04) fl=.2;
  // esposizione automatica: la torcia si adatta alla superficie più vicina davanti
  { const cp=Math.cos(P.pitch), sp2=Math.sin(-P.pitch); let nd=sp2>.05?1.55/sp2:9;
    const lists=[R.col]; if (L.group && L.group.visible) lists.push(L.col); if (doorClosed()) lists.push([DOORBOX]);
    for (let d=.35; d<Math.min(nd*cp,4); d+=.3){ const x=P.x+fx*d, z=P.z+fz*d; let hit=false; for (const li of lists){ for (const b of li){ if (x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1){ hit=true; break; } } if (hit) break; } if (hit){ nd=Math.min(nd,d/Math.max(.2,cp)); break; } }
    G.expo=lerp(G.expo||1, clamp((nd-.15)/2.8,.12,1), Math.min(1,dt*6)); }
  if (DIR.flashOff>0) fl=0;
  G.vmcT=(G.vmcT||0)-dt; if (G.vmcT<=0){ G.vmcT=.5; vmClampTree(camera); vmLayers(); applyOutfit(); if (G.state!=='room' && G.radio){ G.radio=0; if (RL.radioLed) RL.radioLed.material.color.setHex(0x331100); } if (L.group) lmTree(L.group); lmTree(BEAST.g); }
  lmUpd(dt); updRoomLife(dt); updHumans(dt);
  { // la torcia contro un muro vicino non deve bruciare l'immagine: si attenua con la distanza dall'ostacolo davanti
    const fx=-Math.sin(P.yaw)*Math.cos(P.pitch), fz=-Math.cos(P.yaw)*Math.cos(P.pitch), fy=Math.sin(P.pitch); let d=2.2;
    if (fy>.25) d=Math.min(d,(WH-1.62)/fy*.8);
    if (fy<-.75) d=Math.min(d,1.6/(-fy)); else for (let t=.15;t<2.2;t+=.1){ const x=P.x+fx*t, z=P.z+fz*t; let hit=false; for (const lst of [L.group&&L.group.visible?L.col:null, R.col]){ if (!lst) continue; for (const b of lst){ if (x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1){ hit=true; break; } } if (hit) break; } if (hit){ d=t; break; } }
    G.flashNear=lerp(G.flashNear||1, clamp(d/1.8,.3,1), Math.min(1,dt*10)); }
  flash.intensity = (lv('light')>0 ? (12.5+2.5*(lv('light')-1))*fl*G.expo*G.flashNear : (G.state==='dying'||G.state==='jump' ? 1.4 : .5)*(fl<.5?.3:1));
  if (lv('light')===0) flash.color.setRGB(G.state==='dying'?1:1, G.state==='dying'?.18:.62, G.state==='dying'?.1:.3);
  // --- stanzino ---
  R.flick=Math.max(0,R.flick-dt);
  const rf = R.flick>0 ? (Math.random()<.5?.08:1) : (Math.random()<.004?.3:1);
  { const k=rf*(G.state==='dying'||G.state==='jump'?0:G.state==='cine'&&G.cineDark?.3:1); roomLight.intensity = 2.6*k; roomSpot.intensity = 16*k; if (G.state==='shift' && P.z<-8) roomSpot.intensity=0; }
  R.tubeMat.color.setRGB(2.4*rf,2.3*rf,2.1*rf);
  exitLight.color.setRGB(G.blackout?1:.19, G.blackout?.05:1, G.blackout?.03:.47);
  exitLight.intensity = L.group && L.group.visible ? 2.2 : 0;
  // --- audio ambiente ---
  const inOff=!inRoom()&&L.group&&L.group.visible;
  if (audNow){ A.setAmb(inOff?1:.6, G.state==='shift'?.3+(1-G.time/Math.max(1,G.tmax))*.7:G.state==='dying'?1:G.state==='after'?.6:.15); A.setScrub(G.cleaning?1:0, G.t); }
  // --- vari ---
  updDevice(dt); updFocus(); updLens(dt); updInspect(dt); FXU.uGlitch.value=Math.max(0,FXU.uGlitch.value-dt*.8);
  updFixtures(dt); if (G.state!=='jump' && G.state!=='title') updPool(dt); tutUpd(dt); if (L.group) updMesses(dt); updParticles(dt); updDust(dt); updWet(dt); updMini(dt);
  if (phoneLed && phoneLed.visible) phoneLed.scale.setScalar((G.t*3|0)%2?1:.3);
  // audio 3D: ascoltatore, ronzio dei neon vicini, colonna sonora
  if (audNow){ A.listen(P.x,1.62,P.z,P.yaw); POOL.forEach((e,i)=>A.setHum(i, e.l.position.x, e.l.position.z, e.fix && L.group && L.group.visible ? e.fade*Math.max(0,e.fix.cur) : 0)); }
  const ten = G.state==='shift' ? .15+.85*clamp(1-G.time/Math.max(1,G.tmax),0,1) : G.state==='dying'||G.state==='jump' ? 1 : G.state==='after' ? .55 : G.state==='cine' ? .35+G.cineDanger : .1;
  if (audNow){ A.musicTick(G.musAcc, ten, (S.set.music && ['shift','dying','after','cine','closing'].includes(G.state)) || (G.state==='room' && G.radio===2)); G.musAcc=0; }
  G.crtT-=dt; if (G.crtT<=0){ G.crtT=.5; drawCRT(); }
  // --- camera ---
  G.shake*=Math.exp(-dt*5);
  const ma=Math.min(1,G.moveAmt), yawV=(P.yaw-G.lastYaw)/Math.max(dt,1e-3); G.lastYaw=P.yaw;
  G.roll=lerp(G.roll, clamp(-yawV*.012,-.06,.06), Math.min(1,dt*6));
  const br=Math.sin(G.t*1.25)*(.006+G.danger*.012)+(G.stam<stamMax()*.3&&G.state==='shift'?Math.sin(G.t*5)*.006:0);
  const bob=(Math.abs(Math.sin(G.step*PI))*.05-.025)*ma*(G.running?1.4:1), sway=Math.sin(G.step*PI)*.022*ma;
  camera.position.set(P.x+rx*sway+(Math.random()-.5)*G.shake*.25, 1.62+bob+br*.8+(Math.random()-.5)*G.shake*.2, P.z+rz*sway+(Math.random()-.5)*G.shake*.25);
  camera.rotation.set(P.pitch+br*.3+(Math.random()-.5)*G.shake*.06, P.yaw+(Math.random()-.5)*G.shake*.06, G.roll+Math.sin(G.step*PI)*.008*ma);
  SEAT.k=clamp(SEAT.k+(SEAT.target-SEAT.k)*Math.min(1,dt*4.5),0,1); if (Math.abs(SEAT.target-SEAT.k)<.002) SEAT.k=SEAT.target;
  if (SEAT.k>0 && R.scr){ const sp=seatPose(), e=ease(SEAT.k); camera.position.lerp(new THREE.Vector3(sp.x,sp.y+Math.sin(G.t*1.1)*.0007,sp.z), e);
    let dy=sp.yaw-camera.rotation.y; while (dy>PI) dy-=2*PI; while (dy<-PI) dy+=2*PI; camera.rotation.set(lerp(camera.rotation.x,0,e), camera.rotation.y+dy*e, lerp(camera.rotation.z,0,e)); }
  if (ACT.cur) updAct(dt);
  if (G.state==='terminal'){ termEl.classList.toggle('on', SEAT.k>.92 && !INS.g); if (SEAT.k>.5) fitTerm(); }
  DIR.fovKick*=Math.exp(-dt*4); const fovT=lerp(G.baseFov+(G.running?7:0)+G.danger*5-DIR.fovKick, 40, ease(SEAT.k)); if (Math.abs(camera.fov-fovT)>.05){ camera.fov=lerp(camera.fov,fovT,Math.min(1,dt*5)); camera.updateProjectionMatrix(); }
  // attrezzo
  VM.visible = ['room','shift','closing','after','prep'].includes(G.state) && SEAT.k<.05 && !G.vmHide && !(G.grabT>.15);
  updHandVM(dt); updPhoneVM(dt); tintToolDirt(); if (RL.mirror) RL.mirror.visible=P.z>.4 && SEAT.k<.5;
  if (vmTool && vmTool.userData.L){ rigStick(dt); }
  else if (vmTool && vmTool.userData.kind){ G.vmC=lerp(G.vmC,G.cleaning?1:0,dt*10); animKit(dt,G.vmC); }
  else if (vmTool){ const b=vmTool.userData.base, r0=vmTool.userData.rot; G.vmC=lerp(G.vmC,G.cleaning&&!(G.target&&isHand(G.target))?1:0,dt*10); const c=G.vmC, w=G.t*14; G.handK=lerp(G.handK||0,G.cleaning&&G.target&&isHand(G.target)?1:0,Math.min(1,dt*8)); const dn=G.handK*.28+(G.swapT>0?G.swapT:0);
    vmTool.position.set(b[0]+Math.sin(G.step*PI)*.014*G.moveAmt+Math.cos(w)*.04*c, b[1]+Math.abs(Math.cos(G.step*PI))*.012*G.moveAmt+c*.04-dn, b[2]+Math.sin(w)*.07*c);
    vmTool.rotation.set(r0[0]+Math.sin(w)*.08*c, r0[1], r0[2]+Math.cos(w)*.05*c);
    const ud=vmTool.userData;
    if (ud.head){ ud.head.rotation.x=lerp(ud.head.rotation.x, -.25*c+Math.sin(G.step*PI)*.12*G.moveAmt, Math.min(1,dt*8)); ud.head.rotation.z=Math.sin(w*.5)*.12*c; }
    if (ud.fringe){ ud.fringe.rotation.y+=dt*(c*4+G.moveAmt*1.5); ud.fringe.scale.y=lerp(ud.fringe.scale.y,1-c*.18,Math.min(1,dt*10)); ud.fringe.scale.x=ud.fringe.scale.z=lerp(ud.fringe.scale.x,1+c*.22,Math.min(1,dt*10)); }
    if (ud.spin) ud.spin.rotation.y+=dt*(4+c*30);
    if (ud.trig) ud.trig.rotation.x=.3-c*.35;
    if (ud.tank){ const k=1+.25*Math.sin(G.t*3)+c*.35; ud.tank.material.color.setRGB(.1*k,.75*k,.35*k); } }
  // post fx
  G.flash=Math.max(0,G.flash-dt*1.2);
  FXU.uTime.value=G.t; FXU.uDanger.value=G.danger; FXU.uFlash.value=G.flash*.6;
  // fps adattivo
  if (['shift','room','cine'].includes(G.state)){ G.fpsT+=dt; G.fpsN++; if (G.fpsT>1.6){ const fps=G.fpsN/G.fpsT; G.fpsT=0; G.fpsN=0;
    if (fps<50 && PRS.k>.52){ PRS.k=Math.max(.5,PRS.k-(fps<35?.15:.07)); applyQuality(); }
    else if (fps>58.5 && PRS.k<1){ PRS.k=Math.min(1,PRS.k+.04); applyQuality(); }
    else if (fps<32 && PRS.k<=.52 && S.set.q>0 && G.lowered<2 && G.state==='shift'){ S.set.q--; G.lowered++; PRS.k=.8; applyQuality(); save(); toast('Qualità grafica ridotta per fluidità'); } } }
  G.hudT=(G.hudT||0)-dt; if (G.hudT<=0){ G.hudT=.05; updHUD(); }
}
function tryGlimpse(){
  const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw);
  for (const d of [13,11,9.5,8]){ const x=P.x+fx*d, z=P.z+fz*d; if (!inMap(x,z) || !circleFree(x,z,.55) || !los(P.x,P.z,x,z)) continue;
    BEAST.g.position.set(x,0,z); faceBeast(); BEAST.g.visible=true; G.glimpse=1.1; A.whisper(); if (!S.glimpsed){ S.glimpsed=true; } return true; }
  return false;
}

// ================= LOOP =================
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  if (now-last < 15.2) return; // massimo ~60 fps anche su schermi a 120 Hz
  const dt=Math.min(.05,(now-last)/1000); last=now;
  if (G.state==='boot') return;
  if (G.paused){ renderer.shadowMap.needsUpdate=true; syncVmCam(); composer.render(dt); return; }
  update(dt);
  if (G.state==='dead'||G.state==='ending') return;
  if (G.cutBlack){ renderer.setRenderTarget(null); renderer.setClearColor(0x000000,1); renderer.clear(); if (G.snapReq){ G.snapReq=false; takeSnap(); } return; }
  G.fN=(G.fN||0)+1; renderer.shadowMap.needsUpdate = S.set.q===2 || (G.fN&1)===0;
  syncVmCam(); composer.render(dt);
  if (G.snapReq){ G.snapReq=false; takeSnap(); }
}

// ================= AVVIO =================
function boot(){
  const msg=$('#bootMsg'), btn=$('#bootBtn');
  msg.textContent='Preparazione degli uffici…';
  setTimeout(async ()=>{
    await loadAssets(); await loadProps(); await loadHumans(); if (S.presRun){ S.presRun=false; S.sector=S.secBack??5; }
    grimeTex=texGrime(256);
    furnMat=new THREE.MeshLambertMaterial({ vertexColors:true, map:grimeTex });
    fleshMat=new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.24, metalness:0, envMapIntensity:.9 });
    glintMat=new THREE.MeshBasicMaterial({ color:new THREE.Color(4,3,.8) });
    fixMat=new THREE.MeshBasicMaterial({ color:0xffffff });
    makeAO(); makeConeMat(); buildEnv(); makePools();
    flash.map = flashCookie();
    makeDecalTextures(); buildRoom(); buildBeast(); M(0); buildDevice(); setTool(); applyLight(); makeLens();
    checkAch(true);
    themeMats(S.sector);
    applyQuality();
    camera.position.set(P.x,1.62,P.z); camera.rotation.set(P.pitch,P.yaw,0);
    syncVmCam(); composer.render(.016);
    window.__ready=true; startTitle();
    $('#boot').classList.add('ready'); msg.textContent='Tocca per entrare in servizio · consigliate le cuffie';
  }, 60);
  requestAnimationFrame(frame);
}
boot();
