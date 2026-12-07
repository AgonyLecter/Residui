// RESIDUI — motore audio procedurale (Web Audio). Nessun file esterno.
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
  ambient();
}
export function setVol(v){ if(AU.master) AU.master.gain.value=v; }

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
export function setAmb(hum, drone){ if(!ctx) return; AU.hum.gain.setTargetAtTime(hum*.03,ctx.currentTime,.3); AU.drone.gain.setTargetAtTime(drone*.18,ctx.currentTime,.6); }
export function setScrub(a, tm){ if(!ctx) return; const m=.55+.45*Math.sin(tm*15); AU.scrub.gain.setTargetAtTime(a*.13*m,ctx.currentTime,.03); AU.squish.gain.setTargetAtTime(a*.07*(1-m),ctx.currentTime,.03); }

export function step(wet){
  if(!ctx) return; const t=T(); const n=noise(false), f=filt('bandpass', wet?1300+Math.random()*400:420+Math.random()*200, wet?3:1), g=gain();
  n.connect(f); f.connect(g); g.connect(AU.sfx); env(g,t,.005,wet?.22:.16,.02,.08); n.start(t, Math.random()); n.stop(t+.2);
}
export function ding(){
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
  if(!ctx) return; const t=T(), dur=.9;
  const o=osc('sawtooth',close?80:70), l=filt('lowpass',260), g=gain(); o.connect(l); l.connect(g); g.connect(AU.sfx);
  o.frequency.setValueAtTime(close?90:60,t); o.frequency.linearRampToValueAtTime(close?60:95,t+dur); env(g,t,.05,.18,dur-.15,.1); o.start(t); o.stop(t+dur+.2);
  const n=noise(false), b=filt('bandpass',3200,1.2), ng=gain(); n.connect(b); b.connect(ng); ng.connect(AU.sfx); env(ng,t,.02,.06,.25,.3); n.start(t); n.stop(t+.7);
  if(close) clunk(dur);
  else buzzer();
}
export function clunk(w=0){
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
  if(!ctx) return; [0,.18].forEach((d,i)=>{ const t=T(d), o=osc('sine',i?48:56), g=gain(); o.connect(g); g.connect(AU.sfx); o.frequency.setValueAtTime(i?60:70,t); o.frequency.exponentialRampToValueAtTime(35,t+.15); env(g,t,.005,i?.3:.4,.02,.15); o.start(t); o.stop(t+.25); });
}

// ======= VOCI / CREATURA =======
export function scream(dest, w, base=380, dur=1.6, vol=.5){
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
  if(!ctx) return; const t=T(w), out=gain(); out.connect(dest||AU.muf);
  const pre=gain(1), ws=ctx.createWaveShaper(); ws.curve=distCurve(60);
  [[52,'sawtooth'],[55.5,'sawtooth'],[108,'square']].forEach(([f,ty])=>{ const o=osc(ty,f); o.frequency.setValueAtTime(f*.8,t); o.frequency.linearRampToValueAtTime(f*1.6,t+dur*.3); o.frequency.linearRampToValueAtTime(f*.7,t+dur); o.connect(pre); o.start(t); o.stop(t+dur+.1); });
  const n=noise(false), nb=filt('bandpass',380,.6), ng=gain(.9); n.connect(nb); nb.connect(ng); ng.connect(pre); n.start(t,Math.random()); n.stop(t+dur+.1);
  const am=gain(.6), lfo=osc('sine',24), lg=gain(.4); lfo.connect(lg); lg.connect(am.gain); lfo.start(t); lfo.stop(t+dur+.1);
  pre.connect(ws); ws.connect(am); const lp=filt('lowpass',500,3); lp.frequency.setValueAtTime(350,t); lp.frequency.linearRampToValueAtTime(1500,t+dur*.3); lp.frequency.linearRampToValueAtTime(300,t+dur); am.connect(lp); lp.connect(out);
  out.gain.setValueAtTime(0.0001,t); out.gain.linearRampToValueAtTime(vol,t+.15); out.gain.setValueAtTime(vol,t+dur*.6); out.gain.exponentialRampToValueAtTime(0.0001,t+dur);
}
export function bang(w, power=1){
  if(!ctx) return; const t=T(w); const lp=filt('lowpass',1400); lp.connect(AU.sfx); const rv=gain(.3); lp.connect(rv); rv.connect(AU.rev);
  const o=osc('sine',75), g=gain(); o.connect(g); g.connect(lp); o.frequency.setValueAtTime(80,t); o.frequency.exponentialRampToValueAtTime(32,t+.3); env(g,t,.002,.9*power,.03,.35); o.start(t); o.stop(t+.5);
  const n=noise(false), nl=filt('lowpass',600), ng=gain(); n.connect(nl); nl.connect(ng); ng.connect(lp); env(ng,t,.002,.6*power,.02,.15); n.start(t,Math.random()); n.stop(t+.3);
  [196,291,433].forEach(fr=>{ const r=osc('triangle',fr*(.97+Math.random()*.06)), rg=gain(); r.connect(rg); rg.connect(lp); env(rg,t,.002,.08*power,.01,.9); r.start(t); r.stop(t+1); });
}
export function crunch(dest, w, n=7){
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
  if(!ctx) return; const t=T(); [233,247,311,349,466,494].forEach(fr=>{ const o=osc('sawtooth',fr), g=gain(), f=filt('lowpass',3000); o.connect(f); f.connect(g); g.connect(AU.sfx); g.connect(AU.rev); o.frequency.setValueAtTime(fr,t); o.frequency.exponentialRampToValueAtTime(fr*.5,t+1.5); env(g,t,.005,.12,.3,1.2); o.start(t); o.stop(t+1.7); });
  const n=noise(false), g=gain(); n.connect(g); g.connect(AU.sfx); env(g,t,.003,.5,.1,.6); n.start(t); n.stop(t+1);
}
export function klaxon(){
  if(!ctx) return; for(let i=0;i<3;i++){ const t=T(i*.8), o=osc('sawtooth',180), o2=osc('sawtooth',184), f=filt('bandpass',700,1.5), g=gain(); o.connect(f); o2.connect(f); f.connect(g); g.connect(AU.far); g.connect(AU.sfx); env(g,t,.02,.25,.45,.1); o.start(t); o2.start(t); o.stop(t+.7); o2.stop(t+.7); }
}
export const now = () => ctx ? ctx.currentTime : 0;
export function auSuspend(on){ if (!ctx) return; try { on ? ctx.suspend() : ctx.resume(); } catch(e){} }
