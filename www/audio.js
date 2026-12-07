// RESIDUI — motore audio: registrazioni reali (sfx/, CC0) + sintesi procedurale di riserva (Web Audio).
export const AU = { ctx:null, ok:false };
let ctx, noiseB, brownB;

function mkNoise(sec, brown){
  const b = ctx.createBuffer(1, ctx.sampleRate*sec, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i=0;i<d.length;i++){ const w = Math.random()*2-1; if (brown){ last = (last + .02*w)/1.02; d[i] = last*3.5; } else d[i] = w; }
  return b;
}
function impulse(dur, decay){
  const n = ctx.sampleRate*dur, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c=0;c<2;c++){ const d=b.getChannelData(c); for (let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n, decay); }
  return b;
}
function distCurve(k){ const n=1024, c=new Float32Array(n); for(let i=0;i<n;i++){ const x=i*2/n-1; c[i]=(3+k)*x*20*Math.PI/180/(Math.PI+k*Math.abs(x)); } return c; }
const T = w => ctx.currentTime + (w||0);
function noise(loop=true, b){ const s=ctx.createBufferSource(); s.buffer=b||noiseB; s.loop=loop; return s; }
function filt(type, f, q=1){ const b=ctx.createBiquadFilter(); b.type=type; b.frequency.value=f; b.Q.value=q; return b; }
function gain(v=0){ const g=ctx.createGain(); g.gain.value=v; return g; }
function env(g, t, a, peak, hold, r){ g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.setValueAtTime(peak,t+a+hold); g.gain.exponentialRampToValueAtTime(0.0001,t+a+hold+r); return t+a+hold+r; }
function osc(type,f){ const o=ctx.createOscillator(); o.type=type; o.frequency.value=f; return o; }

export function auInit(vol){
  if (ctx){ ctx.resume(); return; }
  try { ctx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ return; }
  AU.ctx = ctx; AU.ok = true;
  noiseB = mkNoise(2,false); brownB = mkNoise(4,true);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=5; comp.connect(ctx.destination);
  AU.master = gain(vol); AU.master.connect(comp);
  AU.sfx = gain(1); AU.sfx.connect(AU.master);
  AU.rev = ctx.createConvolver(); AU.rev.buffer = impulse(3,2.4);
  const rg = gain(.55); AU.rev.connect(rg); rg.connect(AU.master);
  // dietro la porta: ovattato
  AU.muf = filt('lowpass',620,.7); const mg=gain(1.6); AU.muf.connect(mg); mg.connect(AU.master); const ms=gain(.5); AU.muf.connect(ms); ms.connect(AU.rev);
  // lontano: riverbero
  AU.far = gain(.8); const fl=filt('lowpass',2600); AU.far.connect(fl); fl.connect(AU.rev); const fd=gain(.35); fl.connect(fd); fd.connect(AU.master);
  ambient(); loadBank('sfx/');
}
export function setVol(v){ if(AU.master) AU.master.gain.value=v; }

// ======= REGISTRAZIONI (banca campioni) =======
const BANK = {}; let bankReady = false;
async function loadBank(base){
  try {
    const man = await (await fetch(base+'manifest.json')).json();
    await Promise.all(Object.entries(man).map(async ([k,v])=>{ try { const ab = await (await fetch(base+v.f)).arrayBuffer(); BANK[k] = { b: await new Promise((res,rej)=>ctx.decodeAudioData(ab,res,rej)), s: v.s||null }; } catch(e){} }));
    bankReady = true; startLoops();
  } catch(e){}
}
const BK = (...ks)=>{ const a=ks.filter(k=>BANK[k]); return a.length ? a[Math.random()*a.length|0] : null; };
function smp(k, dest, o={}){
  const e = BANK[k]; if (!e || !ctx) return null;
  const s = ctx.createBufferSource(); s.buffer = e.b; s.playbackRate.value = o.rate||1;
  const g = gain(o.vol===undefined?1:o.vol); s.connect(g);
  let out = g; if (o.lp){ const f=filt('lowpass',o.lp,.7); g.connect(f); out=f; }
  out.connect(dest||AU.sfx); if (o.rev){ const rg=gain(o.rev); out.connect(rg); rg.connect(AU.rev); }
  const t = T(o.w); let off = o.off||0, dur = o.dur;
  if (o.slice!==undefined && e.s && e.s.length){ const sl = e.s[(o.slice<0?Math.random()*e.s.length|0:o.slice)%e.s.length]; off=sl[0]; dur=sl[1]; }
  if (o.rnd && e.b.duration>(o.dur||1)+.2) off = Math.random()*(e.b.duration-(o.dur||1)-.1);
  if (o.loop){ s.loop=true; s.start(t, off); }
  else { const d = dur || (e.b.duration-off); s.start(t, off, d+.05); const ff=Math.min(o.fade||.06, d*.4); g.gain.setValueAtTime(o.vol===undefined?1:o.vol, t+Math.max(0,d-ff)); g.gain.linearRampToValueAtTime(0.0001, t+d); }
  return { s, g };
}
export function hasBank(){ return bankReady; }
export function playAt(k,x,y,z,o={}){ if (!ctx||!BANK[k]) return null; return smp(k, pan(x,y,z,o.ref||2,o.roll||.5), o); }
export function has(k){ return !!BANK[k]; }
export function play(k, o={}){ return smp(k, o.dest, o); }
function startLoops(){
  const L=(k,g)=>{ if (BANK[k]) smp(k, g, { loop:true, vol:1 }); };
  AU.humS=gain(0); AU.humS.connect(AU.master); L('amb_hum',AU.humS);
  AU.droneS=gain(0); AU.droneS.connect(AU.master); L('drone',AU.droneS);
  AU.ventS=gain(0); const vl=filt('lowpass',1800); AU.ventS.connect(vl); vl.connect(AU.master); L('vent',AU.ventS);
  AU.rainS=gain(0); const rl=filt('lowpass',900); AU.rainS.connect(rl); rl.connect(AU.master); L('rain',AU.rainS);
  AU.mopS=gain(0); AU.mopS.connect(AU.sfx); L('mop',AU.mopS);
}
export function setRain(v){ if (AU.rainS) AU.rainS.gain.setTargetAtTime(v*.5,ctx.currentTime,.4); }


function ambient(){
  // ronzio neon
  const h1=osc('sawtooth',50), h2=osc('sine',100), hl=filt('lowpass',220); AU.hum=gain(0);
  h1.connect(hl); h2.connect(hl); hl.connect(AU.hum); AU.hum.connect(AU.master); h1.start(); h2.start();
  // rumore di fondo stanza
  const rn=noise(true,brownB), rl=filt('lowpass',380); AU.room=gain(.06); rn.connect(rl); rl.connect(AU.room); AU.room.connect(AU.master); rn.start();
  // drone di tensione
  const d1=osc('sine',41), d2=osc('sine',41.8), d3=osc('triangle',61.5); AU.drone=gain(0);
  const dl=filt('lowpass',300); d1.connect(dl); d2.connect(dl); d3.connect(dl); dl.connect(AU.drone); AU.drone.connect(AU.master); d1.start(); d2.start(); d3.start();
  // strofinio (loop pilotato)
  const sn=noise(), sb=filt('bandpass',1500,.9); AU.scrub=gain(0); sn.connect(sb); sb.connect(AU.scrub); AU.scrub.connect(AU.sfx); sn.start();
  const wn=noise(), wb=filt('bandpass',650,2.5); AU.squish=gain(0); wn.connect(wb); wb.connect(AU.squish); AU.squish.connect(AU.sfx); wn.start();
}
export function setAmb(hum, drone){ if(!ctx) return; const t=ctx.currentTime;
  if (AU.humS){ AU.humS.gain.setTargetAtTime(hum*.16,t,.3); AU.droneS.gain.setTargetAtTime(drone*.45,t,.6); AU.ventS.gain.setTargetAtTime(.05+drone*.05,t,.6); AU.hum.gain.setTargetAtTime(hum*.008,t,.3); AU.drone.gain.setTargetAtTime(drone*.08,t,.6); return; }
  AU.hum.gain.setTargetAtTime(hum*.03,t,.3); AU.drone.gain.setTargetAtTime(drone*.18,t,.6); }
export function setScrub(a, tm){ if(!ctx) return; const m=.55+.45*Math.sin(tm*15);
  if (AU.mopS){ AU.mopS.gain.setTargetAtTime(a*.55,ctx.currentTime,.05); AU.scrub.gain.setTargetAtTime(a*.02*m,ctx.currentTime,.03); AU.squish.gain.setTargetAtTime(a*.03*(1-m),ctx.currentTime,.03); if (a>.3 && Math.random()<.02) smp(BK('slime','squelch'),AU.sfx,{vol:.25*a,rate:.9+Math.random()*.3,dur:.5,rnd:true}); return; } AU.scrub.gain.setTargetAtTime(a*.13*m,ctx.currentTime,.03); AU.squish.gain.setTargetAtTime(a*.07*(1-m),ctx.currentTime,.03); }

export function step(wet){
  if(!ctx) return; const t=T(); const n=noise(false), f=filt('bandpass', wet?1300+Math.random()*400:420+Math.random()*200, wet?3:1), g=gain();
  n.connect(f); f.connect(g); g.connect(AU.sfx); env(g,t,.005,wet?.22:.16,.02,.08); n.start(t, Math.random()); n.stop(t+.2);
}
export function ding(){
  if (BANK.ding&&ctx){ smp('ding',AU.sfx,{vol:.45}); return; }
  if(!ctx) return; [[1046,0],[1568,.07]].forEach(([fr,d])=>{ const o=osc('sine',fr), g=gain(); o.connect(g); g.connect(AU.sfx); const t=T(d); env(g,t,.005,.07,.02,.35); o.start(t); o.stop(t+.5); });
}
export function beep(hi){
  if(!ctx) return; const o=osc('square',hi?1180:880), g=gain(), f=filt('lowpass',2500); o.connect(f); f.connect(g); g.connect(AU.sfx); const t=T(); env(g,t,.003,.045,.06,.04); o.start(t); o.stop(t+.15);
}
export function uiClick(){ if(!ctx) return; const o=osc('square',2200), g=gain(); o.connect(g); g.connect(AU.sfx); const t=T(); env(g,t,.001,.025,.005,.02); o.start(t); o.stop(t+.05); }
export function itemSting(){
  if(!ctx) return; [523,659,784,1046].forEach((fr,i)=>{ const o=osc('triangle',fr), g=gain(); o.connect(g); g.connect(AU.sfx); g.connect(AU.rev); const t=T(i*.09); env(g,t,.01,.06,.05,.9); o.start(t); o.stop(t+1.2); });
}
export function doorMotor(close){
  if (BANK.door_motor&&ctx){ smp('door_motor',AU.sfx,{vol:.8,rate:close?.95:1.05}); if (close) clunk(1.2); else if (BANK.buzzer_unlock) smp('buzzer_unlock',AU.sfx,{vol:.5,dur:1.2}); return; }
  if(!ctx) return; const t=T(), dur=.9;
  const o=osc('sawtooth',close?80:70), l=filt('lowpass',260), g=gain(); o.connect(l); l.connect(g); g.connect(AU.sfx);
  o.frequency.setValueAtTime(close?90:60,t); o.frequency.linearRampToValueAtTime(close?60:95,t+dur); env(g,t,.05,.18,dur-.15,.1); o.start(t); o.stop(t+dur+.2);
  const n=noise(false), b=filt('bandpass',3200,1.2), ng=gain(); n.connect(b); b.connect(ng); ng.connect(AU.sfx); env(ng,t,.02,.06,.25,.3); n.start(t); n.stop(t+.7);
  if(close) clunk(dur);
  else buzzer();
}
export function clunk(w=0){
  if (BANK.door_close&&ctx){ smp('door_close',AU.sfx,{w,vol:.9,rate:.8,rev:.3}); return; }
  if(!ctx) return; const t=T(w); const o=osc('sine',120), g=gain(); o.connect(g); g.connect(AU.sfx); g.connect(AU.rev); o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(38,t+.25); env(g,t,.002,.6,.02,.35); o.start(t); o.stop(t+.5);
  const n=noise(false), l=filt('lowpass',900), ng=gain(); n.connect(l); l.connect(ng); ng.connect(AU.sfx); env(ng,t,.002,.35,.01,.12); n.start(t); n.stop(t+.2);
  [233,347].forEach(fr=>{ const r=osc('triangle',fr), rg=gain(); r.connect(rg); rg.connect(AU.sfx); env(rg,t,.002,.05,.01,.7); r.start(t); r.stop(t+.8); });
}
export function buzzer(){
  if(!ctx) return; const t=T(); const o=osc('square',110), o2=osc('square',113), f=filt('lowpass',900), g=gain(); o.connect(f); o2.connect(f); f.connect(g); g.connect(AU.sfx); env(g,t,.01,.08,.55,.05); o.start(t); o2.start(t); o.stop(t+.7); o2.stop(t+.7);
}
export function siren(){
  if(!ctx) return; const t=T(); const o=osc('sawtooth',520), f=filt('bandpass',900,2), g=gain(); o.connect(f); f.connect(g); g.connect(AU.sfx); g.connect(AU.rev);
  for(let i=0;i<6;i++){ o.frequency.setValueAtTime(i%2?440:620,t+i*.3); } env(g,t,.02,.12,1.6,.2); o.start(t); o.stop(t+2);
}
export function heart(){
  if (BANK.heart&&ctx){ smp('heart',AU.sfx,{slice:-1,vol:.9}); return; }
  if(!ctx) return; [0,.18].forEach((d,i)=>{ const t=T(d), o=osc('sine',i?48:56), g=gain(); o.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(i?60:70,t); o.frequency.exponentialRampToValueAtTime(35,t+.15); env(g,t,.005,i?.3:.4,.02,.15); o.start(t); o.stop(t+.25); });
}

// ======= VOCI / CREATURA =======
export function scream(dest, w, base=380, dur=1.6, vol=.5){
  { const k=BK('scr_m1','scr_m2','scr_f1','scr_f2','scr_f3','scr_f4','scr_attack'); if (k&&ctx){ smp(k,dest||AU.muf,{w,vol:Math.min(1.6,vol*2.4),rate:Math.max(.75,Math.min(1.25,base/420))*(.94+Math.random()*.12),rev:.25}); return; } }
  if(!ctx) return; const t=T(w), out=gain(); out.connect(dest||AU.muf);
  const o=osc('sawtooth',base); o.frequency.setValueAtTime(base*.7,t); o.frequency.exponentialRampToValueAtTime(base*1.65,t+.22); o.frequency.exponentialRampToValueAtTime(base*1.35,t+dur*.65); o.frequency.exponentialRampToValueAtTime(base*.55,t+dur);
  const lfo=osc('sine',5+Math.random()*4), lg=gain(base*.07); lfo.connect(lg); lg.connect(o.frequency);
  const lfo2=osc('sine',11+Math.random()*5), lg2=gain(base*.03); lfo2.connect(lg2); lg2.connect(o.frequency);
  const ws=ctx.createWaveShaper(); ws.curve=distCurve(8); o.connect(ws);
  [[820,7,1],[1180,9,.7],[2850,11,.35],[3600,12,.15]].forEach(([f,q,gv])=>{ const b=filt('bandpass',f*(.9+Math.random()*.2),q), gg=gain(gv); ws.connect(b); b.connect(gg); gg.connect(out); });
  const n=noise(false), nb=filt('bandpass',2600,.8), ng=gain(.12); n.connect(nb); nb.connect(ng); ng.connect(out);
  out.gain.setValueAtTime(0.0001,t); out.gain.linearRampToValueAtTime(vol,t+.07); out.gain.setValueAtTime(vol*.9,t+dur*.7); out.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  [o,lfo,lfo2].forEach(x=>{x.start(t); x.stop(t+dur+.1);}); n.start(t,Math.random()); n.stop(t+dur+.1);
}
export function roar(dest, w, dur=2, vol=.7){
  { const k=BK('roar1','roar2','roar3','mon1','mon3'); if (k&&ctx){ smp(k,dest||AU.muf,{w,vol:vol*1.7,rate:.8+Math.random()*.2,rev:.3}); return; } }
  if(!ctx) return; const t=T(w), out=gain(); out.connect(dest||AU.muf);
  const pre=gain(1), ws=ctx.createWaveShaper(); ws.curve=distCurve(60);
  [[52,'sawtooth'],[55.5,'sawtooth'],[108,'square']].forEach(([f,ty])=>{ const o=osc(ty,f); o.frequency.setValueAtTime(f*.8,t); o.frequency.linearRampToValueAtTime(f*1.6,t+dur*.3); o.frequency.linearRampToValueAtTime(f*.7,t+dur); o.connect(pre); o.start(t); o.stop(t+dur+.1); });
  const n=noise(false), nb=filt('bandpass',380,.6), ng=gain(.9); n.connect(nb); nb.connect(ng); ng.connect(pre); n.start(t,Math.random()); n.stop(t+dur+.1);
  const am=gain(.6), lfo=osc('sine',24), lg=gain(.4); lfo.connect(lg); lg.connect(am.gain); lfo.start(t); lfo.stop(t+dur+.1);
  pre.connect(ws); ws.connect(am); const lp=filt('lowpass',500,3); lp.frequency.setValueAtTime(350,t); lp.frequency.linearRampToValueAtTime(1500,t+dur*.3); lp.frequency.linearRampToValueAtTime(300,t+dur); am.connect(lp); lp.connect(out);
  out.gain.setValueAtTime(0.0001,t); out.gain.linearRampToValueAtTime(vol,t+.15); out.gain.setValueAtTime(vol,t+dur*.6); out.gain.exponentialRampToValueAtTime(0.0001,t+dur);
}
export function bang(w, power=1){
  { const k=BK('bang1','bang2','bang3'); if (k&&ctx){ smp(k,AU.sfx,{w,vol:Math.min(1.5,.75*power),rate:.85+Math.random()*.25,lp:2600,rev:.35}); if (power>1.1) smp(BK('slam','metal_hit'),AU.sfx,{w,vol:.9,rev:.5}); return; } }
  if(!ctx) return; const t=T(w); const lp=filt('lowpass',1400); lp.connect(AU.sfx); const rv=gain(.3); lp.connect(rv); rv.connect(AU.rev);
  const o=osc('sine',75), g=gain(); o.connect(g); g.connect(lp); o.frequency.setValueAtTime(80,t); o.frequency.exponentialRampToValueAtTime(32,t+.3); env(g,t,.002,.9*power,.03,.35); o.start(t); o.stop(t+.5);
  const n=noise(false), nl=filt('lowpass',600), ng=gain(); n.connect(nl); nl.connect(ng); ng.connect(lp); env(ng,t,.002,.6*power,.02,.15); n.start(t,Math.random()); n.stop(t+.3);
  [196,291,433].forEach(fr=>{ const r=osc('triangle',fr*(.97+Math.random()*.06)), rg=gain(); r.connect(rg); rg.connect(lp); env(rg,t,.002,.08*power,.01,.9); r.start(t); r.stop(t+1); });
}
export function crunch(dest, w, n=7){
  { const k=BK('crunch1','crunch2','gore1','bite','eat1','eat2','eat3'); if (k&&ctx){ smp(k,dest||AU.muf,{w,vol:1.6,dur:Math.min(2.6,.25*n),rnd:k==='crunch1',rate:.9+Math.random()*.2}); return; } }
  if(!ctx) return; for(let i=0;i<n;i++){ const t=T(w+i*(.05+Math.random()*.09)); const s=noise(false), b=filt('bandpass',700+Math.random()*2200,2+Math.random()*3), g=gain(); s.connect(b); b.connect(g); g.connect(dest||AU.muf); env(g,t,.002,.35+Math.random()*.3,.01,.05+Math.random()*.08); s.start(t,Math.random()); s.stop(t+.2); }
  const t=T(w), o=osc('sine',90), g=gain(); o.connect(g); g.connect(dest||AU.muf); o.frequency.setValueAtTime(140,t); o.frequency.exponentialRampToValueAtTime(40,t+.4); env(g,t,.01,.4,.05,.3); o.start(t); o.stop(t+.5);
}
export function murmur(w, dur=3, voices=3){
  if(!ctx) return; for(let v=0;v<voices;v++){
    const t0=T(w+v*.4), base=110+Math.random()*120, o=osc('sawtooth',base), f1=filt('bandpass',600,6), f2=filt('bandpass',1300,8), g=gain(0), og=gain(.7);
    o.connect(f1); o.connect(f2); f1.connect(og); f2.connect(og); og.connect(g); g.connect(AU.muf);
    let t=t0; while(t<t0+dur){ const syl=.08+Math.random()*.16; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.12+Math.random()*.1,t+syl*.3); g.gain.linearRampToValueAtTime(0,t+syl); f1.frequency.setValueAtTime(400+Math.random()*500,t); f2.frequency.setValueAtTime(1000+Math.random()*1200,t); o.frequency.setValueAtTime(base*(.9+Math.random()*.25),t); t+=syl+(Math.random()<.2?.25:.02); }
    o.start(t0); o.stop(t0+dur+.3);
  }
}
export function feet(w, dur=2){ if(!ctx) return; for(let t=0;t<dur;t+=.22+Math.random()*.2){ const tt=T(w+t), n=noise(false), f=filt('bandpass',350+Math.random()*200,1), g=gain(); n.connect(f); f.connect(g); g.connect(AU.muf); env(g,tt,.005,.25,.02,.07); n.start(tt,Math.random()); n.stop(tt+.15); } }
export function scratch(w=0, vol=.4){
  if(!ctx) return; const t0=T(w); for(let i=0;i<10+Math.random()*10;i++){ const t=t0+i*(.05+Math.random()*.07); const n=noise(false), f=filt('highpass',2200+Math.random()*1500), g=gain(); n.connect(f); f.connect(g); g.connect(AU.far); env(g,t,.002,vol*(.5+Math.random()*.5),.01,.04); n.start(t,Math.random()); n.stop(t+.1); }
}
export function thump(w=0, vol=.5){ if(!ctx) return; const t=T(w), o=osc('sine',60), g=gain(); o.connect(g); g.connect(AU.far); o.frequency.setValueAtTime(70,t); o.frequency.exponentialRampToValueAtTime(30,t+.3); env(g,t,.01,vol,.05,.4); o.start(t); o.stop(t+.6); }
export function whisper(){
  if(!ctx) return; const t=T(); const n=noise(false), f=filt('bandpass',3000,3), g=gain(); n.connect(f); f.connect(g); g.connect(AU.far); env(g,t,.3,.25,.3,.8); n.start(t); n.stop(t+1.6);
  const o=osc('sine',36), og=gain(); o.connect(og); og.connect(AU.sfx); env(og,t,.05,.5,.2,1.2); o.start(t); o.stop(t+1.6);
}
export function stinger(){
  { const k=BK('stinger1','stinger2'); if (k&&ctx){ smp(k,AU.sfx,{vol:.8,dur:4,fade:1.5}); return; } }
  if(!ctx) return; const t=T(); [233,247,311,349,466,494].forEach(fr=>{ const o=osc('sawtooth',fr), g=gain(), f=filt('lowpass',3000); o.connect(f); f.connect(g); g.connect(AU.sfx); g.connect(AU.rev); o.frequency.setValueAtTime(fr,t); o.frequency.exponentialRampToValueAtTime(fr*.5,t+1.5); env(g,t,.005,.12,.3,1.2); o.start(t); o.stop(t+1.7); });
  const n=noise(false), g=gain(); n.connect(g); g.connect(AU.sfx); env(g,t,.003,.5,.1,.6); n.start(t); n.stop(t+1);
}
export function klaxon(){
  if (BANK.klaxon&&ctx){ smp('klaxon',AU.sfx,{vol:.7,rev:.5}); return; }
  if(!ctx) return; for(let i=0;i<3;i++){ const t=T(i*.8), o=osc('sawtooth',180), o2=osc('sawtooth',184), f=filt('bandpass',700,1.5), g=gain(); o.connect(f); o2.connect(f); f.connect(g); g.connect(AU.far); g.connect(AU.sfx); env(g,t,.02,.25,.45,.1); o.start(t); o2.start(t); o.stop(t+.7); o2.stop(t+.7); }
}
export const now = () => ctx ? ctx.currentTime : 0;
export function auSuspend(on){ if (!ctx) return; try { on ? ctx.suspend() : ctx.resume(); } catch(e){} }

// ================= AUDIO 3D POSIZIONALE =================
const lp_ = (a,b,t) => a+(b-a)*Math.max(0,Math.min(1,t));
export function listen(x,y,z,yaw){
  if (!ctx) return; const L=ctx.listener, fx=-Math.sin(yaw), fz=-Math.cos(yaw), t=ctx.currentTime;
  try {
    if (L.positionX){ L.positionX.setTargetAtTime(x,t,.02); L.positionY.setTargetAtTime(y,t,.02); L.positionZ.setTargetAtTime(z,t,.02); L.forwardX.setTargetAtTime(fx,t,.02); L.forwardY.setTargetAtTime(0,t,.02); L.forwardZ.setTargetAtTime(fz,t,.02); L.upX.value=0; L.upY.value=1; L.upZ.value=0; }
    else { L.setPosition(x,y,z); L.setOrientation(fx,0,fz,0,1,0); }
  } catch(e){}
}
function pan(x,y,z,ref=1.6,rev=.3){
  const p=ctx.createPanner(); p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=ref; p.rolloffFactor=1.35; p.maxDistance=80;
  if (p.positionX){ p.positionX.value=x; p.positionY.value=y; p.positionZ.value=z; } else p.setPosition(x,y,z);
  p.connect(AU.sfx); const s=gain(rev); p.connect(s); s.connect(AU.rev); return p;
}
function movePan(p,x,y,z,t){ if (p.positionX){ p.positionX.linearRampToValueAtTime(x,t); p.positionY.linearRampToValueAtTime(y,t); p.positionZ.linearRampToValueAtTime(z,t); } }
function burst(dest,t,type,f,q,peak,dur){ const n=noise(false), b=filt(type,f,q), g=gain(); n.connect(b); b.connect(g); g.connect(dest); env(g,t,.002,peak,.005,dur); n.start(t,Math.random()); n.stop(t+dur+.1); }
export function scratchAt(x,z,vol=.5){ if (!ctx) return; const p=pan(x,1.4,z), t0=T(); const n=12+Math.random()*12; for (let i=0;i<n;i++) burst(p,t0+i*(.04+Math.random()*.07),'highpass',2000+Math.random()*2500,1,vol*(.4+Math.random()*.6),.04); }
export function thumpAt(x,z,vol=.7){ if (!ctx) return; const p=pan(x,1,z,2), t=T(); const o=osc('sine',65), g=gain(); o.connect(g); g.connect(p); o.frequency.setValueAtTime(75,t); o.frequency.exponentialRampToValueAtTime(30,t+.35); env(g,t,.005,vol,.05,.45); o.start(t); o.stop(t+.7); burst(p,t,'lowpass',500,1,vol*.5,.15); }
export function slamAt(x,z){ if (!ctx) return; if (BANK.slam){ smp('slam',pan(x,1.2,z,2.5,.6),{vol:1.3}); return; } const p=pan(x,1.2,z,2.5,.6), t=T(); burst(p,t,'lowpass',1200,1,1,.25); const o=osc('sine',90), g=gain(); o.connect(g); g.connect(p); o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(35,t+.4); env(g,t,.002,1,.04,.5); o.start(t); o.stop(t+.8); [180,262,397].forEach(f=>{ const r=osc('triangle',f), rg=gain(); r.connect(rg); rg.connect(p); env(rg,t,.002,.12,.01,1.2); r.start(t); r.stop(t+1.4); }); }
export function knockAt(x,z,n=3){ if (!ctx) return; if (BANK.bang1){ const p=pan(x,1.3,z,2); for (let i=0;i<n;i++) smp('bang1',p,{w:i*.38,vol:.45,rate:1.3,dur:.35}); return; } const p=pan(x,1.3,z,2), t0=T(); for (let i=0;i<n;i++){ const t=t0+i*.38; burst(p,t,'bandpass',700,2,.6,.08); const o=osc('sine',120), g=gain(); o.connect(g); g.connect(p); env(g,t,.002,.35,.01,.1); o.start(t); o.stop(t+.15); } }
export function zapAt(x,z){ if (!ctx) return; const p=pan(x,2.8,z,1.2), t0=T(); for (let i=0;i<8;i++) burst(p,t0+Math.random()*.35,'highpass',3500,1,.25+Math.random()*.3,.015+Math.random()*.03); const o=osc('sawtooth',120), g=gain(), f=filt('bandpass',240,3); o.connect(f); f.connect(g); g.connect(p); env(g,t0,.005,.12,.25,.1); o.start(t0); o.stop(t0+.45); }
export function stepsAt(path, dur){ if (!ctx || path.length<2) return; const p=pan(path[0][0],.3,path[0][1],1.8), t0=T(); const seg=dur/(path.length-1);
  path.forEach((q,i)=>{ if (i) movePan(p,q[0],.3,q[1],t0+i*seg); });
  for (let t=0;t<dur;t+=.42+Math.random()*.12){ burst(p,t0+t,'bandpass',260+Math.random()*120,1.1,.5,.08); const o=osc('sine',55), g=gain(); o.connect(g); g.connect(p); env(g,t0+t,.003,.35,.01,.09); o.start(t0+t); o.stop(t0+t+.14); } }
export function ventAt(x,z){ if (!ctx) return; const p=pan(x,2.9,z,1.5), t=T(), d=1.6+Math.random(); const n=noise(false), b=filt('bandpass',900,2), g=gain(), am=gain(.5), lfo=osc('square',16+Math.random()*8), lg=gain(.5);
  lfo.connect(lg); lg.connect(am.gain); n.connect(b); b.connect(am); am.connect(g); g.connect(p); env(g,t,.1,.5,d,.3); n.start(t); n.stop(t+d+.5); lfo.start(t); lfo.stop(t+d+.5);
  for (let i=0;i<4;i++){ const tt=t+Math.random()*d; const r=osc('triangle',300+Math.random()*500), rg=gain(); r.connect(rg); rg.connect(p); env(rg,tt,.001,.15,.01,.25); r.start(tt); r.stop(tt+.3); } }
export function breathAt(x,z,dur=3){ if (!ctx) return; { const k=BK('breath','growl1','growl2'); if (k){ smp(k,pan(x,2.0,z,1.5,.4),{vol:1.2,dur:Math.min(dur,2.6),rnd:true,rate:.85+Math.random()*.2}); return; } } const p=pan(x,2.2,z,1.5,.4), t0=T();
  for (let t=0;t<dur;t+=1.3){ [0,.62].forEach((o,k)=>{ const n=noise(false), b=filt('bandpass',k?380:520,1.5), g=gain(); n.connect(b); b.connect(g); g.connect(p); env(g,t0+t+o,.18,k?.35:.28,.12,.3); n.start(t0+t+o,Math.random()); n.stop(t0+t+o+.7); }); }
  const o=osc('sawtooth',48), g=gain(), f=filt('lowpass',160); o.connect(f); f.connect(g); g.connect(p); env(g,t0,.6,.25,dur-.8,.6); o.start(t0); o.stop(t0+dur+.3); }
export function ringAt(x,z){ if (!ctx) return ()=>{};
  if (BANK.phone){ const p=pan(x,.9,z,2.2,.35), r=smp('phone',p,{loop:true,vol:.7}); return ()=>{ try { r.g.gain.setTargetAtTime(0,ctx.currentTime,.05); r.s.stop(ctx.currentTime+.3); } catch(e){} }; } const p=pan(x,.9,z,2.2,.35), t0=T(), out=gain(); out.connect(p);
  for (let k=0;k<14;k++){ const t=t0+k*3; [440,480].forEach(f=>{ const o=osc('sine',f); o.connect(out); o.start(t); o.stop(t+1.8); }); }
  const am=out.gain; am.setValueAtTime(0,t0); for (let k=0;k<14;k++){ const t=t0+k*3; for (let j=0;j<36;j++){ am.setValueAtTime(j%2?0:.16,t+j*.05); } am.setValueAtTime(0,t+1.8); }
  return () => { try { am.cancelScheduledValues(ctx.currentTime); am.setValueAtTime(0,ctx.currentTime); } catch(e){} };
}
export function phoneVoice(dur=4){ if (!ctx) return; const t0=T(), out=gain(), bp=filt('bandpass',1400,1.2); out.connect(bp); bp.connect(AU.sfx);
  const base=150+Math.random()*90, o=osc('sawtooth',base), f1=filt('bandpass',700,6), f2=filt('bandpass',1700,8); o.connect(f1); o.connect(f2); f1.connect(out); f2.connect(out);
  let t=t0; out.gain.setValueAtTime(0,t0); while (t<t0+dur){ const s=.07+Math.random()*.15; out.gain.setValueAtTime(0,t); out.gain.linearRampToValueAtTime(.18,t+s*.3); out.gain.linearRampToValueAtTime(0,t+s); f1.frequency.setValueAtTime(400+Math.random()*600,t); f2.frequency.setValueAtTime(1100+Math.random()*1200,t); o.frequency.setValueAtTime(base*(.85+Math.random()*.3),t); t+=s+(Math.random()<.18?.3:.02); }
  o.start(t0); o.stop(t0+dur+.2); burst(AU.sfx,t0,'highpass',4000,1,.05,dur); }
export function powerDown(){ if (!ctx) return; if (BANK.power_down){ smp('power_down',AU.sfx,{vol:.8,rev:.4}); clunk(1.4); return; } const t=T(), o=osc('sawtooth',380), g=gain(), f=filt('lowpass',900); o.connect(f); f.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(380,t); o.frequency.exponentialRampToValueAtTime(30,t+1.6); env(g,t,.01,.14,1.2,.4); o.start(t); o.stop(t+1.8); clunk(1.4); }
export function powerUp(){ if (!ctx) return; const t=T(); [0,.25,.55].forEach(d=>burst(AU.sfx,t+d,'bandpass',2200,3,.2,.04)); const o=osc('sawtooth',40), g=gain(), f=filt('lowpass',700); o.connect(f); f.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(40,t); o.frequency.exponentialRampToValueAtTime(240,t+1.2); env(g,t,.2,.1,.8,.4); o.start(t); o.stop(t+1.6); }
export function pant(){ if (!ctx) return; const t=T(); [0,.45].forEach((d,k)=>{ const n=noise(false), b=filt('bandpass',k?900:1300,1), g=gain(); n.connect(b); b.connect(g); g.connect(AU.sfx); env(g,t+d,.08,.07,.08,.18); n.start(t+d,Math.random()); n.stop(t+d+.4); }); }
export function typeClick(){ if (!ctx) return; if (BANK.typing){ smp('typing',AU.sfx,{slice:-1,vol:.35,rate:.95+Math.random()*.1}); return; } const t=T(); burst(AU.sfx,t,'bandpass',2500+Math.random()*1500,4,.06,.02); }
export function crtOn(){ if (!ctx) return; const t=T(), o=osc('sine',9000), g=gain(); o.connect(g); g.connect(AU.sfx); env(g,t,.05,.015,.4,.5); o.start(t); o.stop(t+1); const d=osc('sine',60), dg=gain(); d.connect(dg); dg.connect(AU.sfx); env(dg,t,.01,.25,.05,.4); d.start(t); d.stop(t+.5); burst(AU.sfx,t,'bandpass',1800,.8,.12,.25); }
export function squish(){ if (!ctx) return; const t=T(), n=noise(false), b=filt('bandpass',500,4), g=gain(); n.connect(b); b.connect(g); g.connect(AU.sfx); b.frequency.setValueAtTime(400,t); b.frequency.exponentialRampToValueAtTime(1600,t+.12); env(g,t,.005,.18,.03,.1); n.start(t,Math.random()); n.stop(t+.25); }
export function stepS(wet, surf){
  if (ctx && BANK.steps_tile){ smp(surf==='carpet'&&BANK.steps_carpet?'steps_carpet':'steps_tile',AU.sfx,{slice:-1,vol:surf==='carpet'?.5:.42,rate:surf==='concrete'?.85:surf==='vinyl'?1.05:.95+Math.random()*.1,lp:surf==='carpet'?1400:6000}); if (wet&&BANK.slime) smp('slime',AU.sfx,{vol:.18,dur:.35,rnd:true,rate:1.2}); return; }
  if (!ctx) return; const t=T(); const f = wet?1250 : surf==='carpet'?320 : surf==='concrete'?650 : surf==='vinyl'?1050 : 850, q = wet?3 : surf==='carpet'?.8 : 1.4;
  burst(AU.sfx,t,'bandpass',f*(.85+Math.random()*.3),q, wet?.22 : surf==='carpet'?.11 : .17, surf==='carpet'?.09:.06);
  if (surf!=='carpet') burst(AU.sfx,t+.012,'highpass',3200,1,.045,.02);
  if (surf==='concrete') burst(AU.sfx,t+.02,'highpass',5000,1,.03,.05);
  const o=osc('sine',62+Math.random()*20), og=gain(); o.connect(og); og.connect(AU.sfx); env(og,t,.002,.13,.01,.06); o.start(t); o.stop(t+.12);
  if (wet) squish();
}
// ronzio dei neon, posizionato sulle lampade vicine
const HUMS=[];
export function setHum(i,x,z,a){
  if (!ctx) return;
  if (!HUMS[i]){ const p=pan(x,2.9,z,1.2,.1), o1=osc('sawtooth',100), o2=osc('sine',50), f=filt('bandpass',150,2), g=gain(0), cr=noise(), cf=filt('highpass',5000), cg=gain(0);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(p); cr.connect(cf); cf.connect(cg); cg.connect(p); o1.start(); o2.start(); cr.start(); HUMS[i]={p,g,cg}; }
  const h=HUMS[i], t=ctx.currentTime; if (h.p.positionX){ h.p.positionX.setTargetAtTime(x,t,.05); h.p.positionZ.setTargetAtTime(z,t,.05); }
  h.g.gain.setTargetAtTime(a*.05,t,.03); h.cg.gain.setTargetAtTime(a>0&&a<.9?.02:0,t,.02);
}
// ================= COLONNA SONORA GENERATIVA =================
const MUS={ next:3, pulse:0 };
const CH=[[55,58.27,82.41],[49,51.91,73.42],[61.74,65.41,92.5],[46.25,49,69.3],[41.2,43.65,61.74]];
function musBus(){ if (!AU.mus){ AU.mus=gain(0); AU.mus.connect(AU.master); const s=gain(.6); AU.mus.connect(s); s.connect(AU.rev); } return AU.mus; }
function padChord(ch,dur,vol){ const t=T(), out=gain(), lp=filt('lowpass',300,1.5); lp.frequency.setValueAtTime(180,t); lp.frequency.linearRampToValueAtTime(820,t+dur*.5); lp.frequency.linearRampToValueAtTime(200,t+dur); lp.connect(out); out.connect(musBus());
  ch.forEach(f=>[1,1.006,.4985].forEach(m=>{ const o=osc('sawtooth',f*m*2); o.connect(lp); o.start(t); o.stop(t+dur+.1); }));
  out.gain.setValueAtTime(0.0001,t); out.gain.linearRampToValueAtTime(vol,t+dur*.42); out.gain.linearRampToValueAtTime(0.0001,t+dur); }
function screech(ten){ const t=T(), d=3+Math.random()*2, f0=900+Math.random()*900, o=osc('sawtooth',f0), b=filt('bandpass',f0,12), g=gain(), lfo=osc('sine',5.5), lg=gain(f0*.012);
  lfo.connect(lg); lg.connect(o.frequency); o.frequency.setValueAtTime(f0,t); o.frequency.linearRampToValueAtTime(f0*(1.06+ten*.1),t+d); o.connect(b); b.connect(g); g.connect(musBus());
  g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(.05+ten*.05,t+d*.7); g.gain.linearRampToValueAtTime(0.0001,t+d); o.start(t); o.stop(t+d+.1); lfo.start(t); lfo.stop(t+d+.1); }
function drum(v){ const t=T(), o=osc('sine',72), g=gain(); o.connect(g); g.connect(musBus()); o.frequency.setValueAtTime(80,t); o.frequency.exponentialRampToValueAtTime(38,t+.3); env(g,t,.003,v,.02,.35); o.start(t); o.stop(t+.5); burst(musBus(),t,'lowpass',300,1,v*.4,.1); }
export function musicTick(dt, ten, on){
  if (!ctx) return; const bus=musBus(); bus.gain.setTargetAtTime(on?1:0, ctx.currentTime, .9);
  if (!on) return;
  MUS.next-=dt; if (MUS.next<=0){ MUS.next=lp_(13,5,ten)+Math.random()*4; padChord(CH[Math.floor(Math.random()*CH.length)], lp_(8,4.5,ten), .045+ten*.05); if (ten>.5 && Math.random()<.45) screech(ten); }
  if (ten>.72){ MUS.pulse-=dt; if (MUS.pulse<=0){ MUS.pulse=lp_(1.05,.42,(ten-.72)/.28); drum(.22+ten*.22); } }
}
// ===== suoni dell'interfaccia VHS =====
export function osdBeep(cls){ if (!ctx) return; const t=T(), f=cls==='red'?520:cls==='item'?1320:cls==='grn'?990:1700; const o=osc('square',f), g=gain(), lp=filt('lowpass',3000); o.connect(lp); lp.connect(g); g.connect(AU.sfx); env(g,t,.002,.03,.03,.03); o.start(t); o.stop(t+.1); if (cls==='red'){ const o2=osc('square',f*.75), g2=gain(); o2.connect(g2); g2.connect(AU.sfx); env(g2,t+.12,.002,.03,.05,.03); o2.start(t+.12); o2.stop(t+.25); } }
export function rewind(){ if (!ctx) return; const t=T(), n=noise(false), b=filt('bandpass',800,1.5), g=gain(); n.connect(b); b.connect(g); g.connect(AU.sfx); b.frequency.setValueAtTime(400,t); b.frequency.exponentialRampToValueAtTime(5000,t+1.3); env(g,t,.05,.25,1.1,.2); n.start(t); n.stop(t+1.5);
  const o=osc('sawtooth',90), og=gain(), f=filt('lowpass',600); o.connect(f); f.connect(og); og.connect(AU.sfx); o.frequency.setValueAtTime(60,t); o.frequency.exponentialRampToValueAtTime(900,t+1.3); env(og,t,.05,.08,1.1,.2); o.start(t); o.stop(t+1.5); }
export function staticNoise(d=2){ if (!ctx) return; const t=T(), n=noise(false), b=filt('highpass',800), g=gain(); n.connect(b); b.connect(g); g.connect(AU.sfx); env(g,t,.01,.22,d,.4); n.start(t); n.stop(t+d+.5); }
export function tapeStart(){ if (!ctx) return; const t=T(); clunk(0); const o=osc('sawtooth',40), g=gain(), f=filt('lowpass',400); o.connect(f); f.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(30,t+.2); o.frequency.linearRampToValueAtTime(120,t+1.1); env(g,t+.2,.1,.08,.6,.3); o.start(t+.2); o.stop(t+1.4); }
// ===== CACCIA =====
export function roarAt(x,z,dur=2.2,vol=.9){ if (!ctx) return; roar(pan(x,1.6,z,2.2,.55),0,dur,vol); }
export function screamAt(x,z,base=420,dur=1.8,vol=.5){ if (!ctx) return; scream(pan(x,1.6,z,2,.5),0,base,dur,vol); }
export function screechAt(x,z,vol=.8){ if (!ctx) return; { const k=BK('screech1','screech2','screech3'); if (k){ smp(k,pan(x,1.8,z,2.5,.5),{vol:vol*1.5,rate:.9+Math.random()*.15}); return; } } const p=pan(x,1.8,z,2.5,.5), t=T(), d=1.5;
  [1,1.013,1.49].forEach((m,k)=>{ const o=osc('sawtooth',1500*m), g=gain(), f=filt('bandpass',2400,2), v=osc('sine',23+k*7), vg=gain(160); v.connect(vg); vg.connect(o.frequency); o.connect(f); f.connect(g); g.connect(p);
    o.frequency.setValueAtTime(800*m,t); o.frequency.linearRampToValueAtTime(2200*m,t+.22); o.frequency.exponentialRampToValueAtTime(650*m,t+d); env(g,t,.015,vol*(k==2?.22:.38),d*.45,d*.5); o.start(t); o.stop(t+d+.1); v.start(t); v.stop(t+d+.1); });
  const n=noise(false), nf=filt('bandpass',3200,1.4), ng=gain(); n.connect(nf); nf.connect(ng); ng.connect(p); env(ng,t,.01,vol*.45,d*.35,d*.5); n.start(t); n.stop(t+d+.2);
  const lo=osc('sawtooth',70), lg=gain(), lf=filt('lowpass',300); lo.connect(lf); lf.connect(lg); lg.connect(p); env(lg,t,.02,vol*.5,d*.5,.5); lo.start(t); lo.stop(t+d+.2); }
export function clickAt(x,z,vol=.6){ if (!ctx) return; if (BANK.clicks){ smp('clicks',pan(x,1.1,z,1.6,.4),{vol:vol*1.6,dur:1.6,rnd:true,rate:.8+Math.random()*.3}); return; } const p=pan(x,1.1,z,1.6,.4), t0=T(); let t=0; const n=16+(Math.random()*22|0);
  for (let i=0;i<n;i++){ const tt=t0+t; burst(p,tt,'bandpass',800+Math.random()*600,7,vol*(.5+Math.random()*.5),.012); const o=osc('square',80+Math.random()*40), g=gain(), f=filt('lowpass',500); o.connect(f); f.connect(g); g.connect(p); env(g,tt,.001,vol*.22,.006,.02); o.start(tt); o.stop(tt+.05); t+=.022+Math.random()*.035*(1-i/n); } }
export function clawAt(x,z,vol=.35){ if (!ctx) return; const p=pan(x,.1,z,1.6,.35), t=T(); burst(p,t,'highpass',2600+Math.random()*1500,1,vol,.03); burst(p,t+.012,'bandpass',300,1,vol*.9,.07); }
export function hatchAt(x,z){ if (!ctx) return; if (BANK.hatch){ const p=pan(x,1,z,3,.6); smp('hatch',p,{vol:1.4,rate:.7}); smp('slam',p,{vol:1,w:.5,rate:.8}); return; } const p=pan(x,1,z,3,.6), t=T(); burst(p,t,'lowpass',900,1,1,.35);
  [140,211,333,467,621].forEach((f,i)=>{ const r=osc('triangle',f), g=gain(); r.connect(g); g.connect(p); env(g,t,.003,.12/(1+i*.3),.02,2.6); r.start(t); r.stop(t+2.8); });
  const n=noise(false), h=filt('highpass',2800), g=gain(); n.connect(h); h.connect(g); g.connect(p); env(g,t+.25,.05,.4,1.1,.9); n.start(t+.25); n.stop(t+2.6);
  for (let i=0;i<9;i++) burst(p,t+.4+i*.11+Math.random()*.04,'bandpass',1800+Math.random()*900,4,.25,.05); }
export function breakerAt(x,z){ if (!ctx) return; if (BANK.breaker){ smp('breaker',pan(x,2.8,z,1.4,.3),{vol:.9,rate:.9+Math.random()*.2}); return; } const p=pan(x,2.8,z,1.4,.3), t=T(); burst(p,t,'bandpass',1900,3,.4,.02); const o=osc('sine',130), g=gain(); o.connect(g); g.connect(p); o.frequency.setValueAtTime(130,t); o.frequency.exponentialRampToValueAtTime(38,t+.25); env(g,t,.002,.35,.02,.3); o.start(t); o.stop(t+.45);
  const b=osc('sawtooth',100), bg=gain(), bf=filt('lowpass',800); b.connect(bf); bf.connect(bg); bg.connect(p); env(bg,t,.002,.06,.05,.12); b.start(t); b.stop(t+.25); }
export function trackPing(k){ if (!ctx) return; const t=T(), o=osc('sine',880+k*620), g=gain(); o.connect(g); g.connect(AU.sfx); env(g,t,.003,.08,.035,.16); o.start(t); o.stop(t+.25); const o2=osc('sine',(880+k*620)*.5), g2=gain(); o2.connect(g2); g2.connect(AU.rev); env(g2,t,.003,.04,.02,.3); o2.start(t); o2.stop(t+.4); }
export function flatline(w=0){ if (!ctx) return; const t=T(w); [0,.42].forEach(d=>{ const o=osc('sine',1000), g=gain(); o.connect(g); g.connect(AU.sfx); env(g,t+d,.003,.1,.06,.05); o.start(t+d); o.stop(t+d+.2); });
  const o=osc('sine',1000), g=gain(); o.connect(g); g.connect(AU.sfx); env(g,t+.9,.005,.11,2.6,.5); o.start(t+.9); o.stop(t+4.2); }
export function crtOff(w=0){ if (!ctx) return; const t=T(w), o=osc('sawtooth',1400), g=gain(), f=filt('lowpass',3000); o.connect(f); f.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(1400,t); o.frequency.exponentialRampToValueAtTime(40,t+.3); env(g,t,.003,.12,.12,.2); o.start(t); o.stop(t+.5); burst(AU.sfx,t+.28,'lowpass',400,1,.4,.15); }
export function stampHit(){ if (!ctx) return; const t=T(); burst(AU.sfx,t,'lowpass',700,1,.9,.12); const o=osc('sine',80), g=gain(); o.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(40,t+.2); env(g,t,.002,.7,.03,.25); o.start(t); o.stop(t+.4); burst(AU.rev,t,'bandpass',900,1,.3,.1); }
export function biteAt(){ if (!ctx) return; if (BANK.bite){ smp('bite',AU.sfx,{vol:1.4}); smp(BK('crunch2','gore1'),AU.sfx,{vol:1.2,w:.05}); smp('screech1',AU.sfx,{vol:.7,dur:.9}); return; } const t=T(); crunch(AU.sfx,0,14); burst(AU.sfx,t,'lowpass',500,1,1,.3); const o=osc('sine',50), g=gain(); o.connect(g); g.connect(AU.sfx); env(g,t,.002,.9,.1,.5); o.start(t); o.stop(t+.8); }
