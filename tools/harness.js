// Runs the page script against a strict mock of the DOM and Web Audio, to catch runtime errors and bad automation values.
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(process.argv[2], 'utf8');
let now = 0, calls = 0;
const fin = (...a) => { for(const v of a) if(typeof v!=='number' || !isFinite(v)) throw new Error('non-finite automation value '+v); };
const param = (v=0) => ({value:v,
  setValueAtTime(v,t){ fin(v,t); if(t<0) throw new Error('neg time'); calls++; return this; },
  linearRampToValueAtTime(v,t){ fin(v,t); calls++; return this; },
  exponentialRampToValueAtTime(v,t){ fin(v,t); if(!(v>0)) throw new Error('exp ramp to '+v); calls++; return this; },
  setTargetAtTime(v,t,tc){ fin(v,t,tc); if(tc<0) throw new Error('neg tc'); calls++; return this; },
  cancelScheduledValues(){ return this; }});
const PARAMS = ['gain','frequency','detune','Q','delayTime','pan','playbackRate','threshold','ratio','attack','release','knee'];
const node = () => { const n = {connect(){ }, disconnect(){ }, start(t=0,o=0,l=1){ fin(t,o,l); if(o<0 || l<0) throw new Error('neg offset or duration'); }, stop(t=0){ fin(t); }, getByteTimeDomainData(a){ a.fill(128); }};
  for(const p of PARAMS) n[p] = param(); return n; };
class AC { constructor(){ this.sampleRate = 48000; this.destination = node(); }
  get currentTime(){ return now; }
  resume(){ return Promise.resolve(); }
  createBuffer(c,len,sr){ if(!Number.isInteger(len)) throw new Error('buffer length '+len); const ch = Array.from({length:c}, () => new Float32Array(len)); return {length:len, sampleRate:sr, duration:len/sr, numberOfChannels:c, getChannelData:i => ch[i]}; }
}
for(const k of ['Gain','Oscillator','Delay','WaveShaper','BiquadFilter','DynamicsCompressor','Analyser','Convolver','StereoPanner','BufferSource']) AC.prototype['create'+k] = node;
const el = () => { const e = {style:{}, children:[], value:'', textContent:'', className:'', _l:{},
  addEventListener(t,f){ (e._l[t] = e._l[t]||[]).push(f); }, setAttribute(){}, getAttribute(){ return null; }, remove(){},
  classList:{toggle(){}, add(){}, remove(){}}, querySelector(){ return el(); }, append(){}, appendChild(c){ e.children.push(c); }, blur(){},
  getBoundingClientRect(){ return {width:1000,height:480}; }, closest(){ return null; },
  hidden:false, files:[], click(){}, getContext(){ return new Proxy({}, {get:(t,p) => p==='createImageData' ? ((w,h) => ({data:new Uint8ClampedArray(w*h*4)})) : (...a) => ({addColorStop(){}}), set(){ return true; }}); }};
  Object.defineProperty(e,'firstChild',{get(){ return e.children[0] || el(); }});
  Object.defineProperty(e,'innerHTML',{set(v){ e.children = []; }, get(){ return ''; }});
  return e; };
const els = {};
const sb = {console, Math, Promise, Float32Array, Uint8Array, Uint8ClampedArray, Set, Array, Object, Number, String, parseInt, isFinite, JSON,
  document:{getElementById:id => els[id] || (els[id] = el()), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }},
  location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), ResizeObserver:class{ observe(){} },
  requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(f){ return 1; }, AudioContext:AC};
sb.window = sb; sb.self = sb; sb.addEventListener = () => {};
vm.createContext(sb);
vm.runInContext(code, sb, {filename:'page.js'});
const run = src => vm.runInContext(src, sb);
sb.__setNow = v => { now = v; };

(async () => {
  await run('play()');
  // 1 every tape composes, and every section of it schedules, including both bridges and every event
  const out = run(`(() => {
    const seen = {}, fxk = {}, stats = [];
    for(let n=0;n<__N;n++){
      const code = 46656+((n*7919+13)%1632960);
      loadTape(code);
      for(const b of song.bridges) seen[b] = (seen[b]||0)+1;
      fxk[song.fx.kind+'/'+song.fx.noise] = 1;
      if(song.bridges[0]===song.bridges[1]) throw new Error('duplicate bridge');
      // (a tape that goes round only twice keeps two of its three bridges, so the original one may be absent)
      const span = song.macro.length*song.bridges.length, per = song.secBars*16;
      if(n%__EVERY===0){
        for(let a=0;a<span;a++){ const from = a*per, to = from+(n%(__EVERY*8)===0 ? per : 64); for(let st=from;st<to;st++){ __setNow(st*.05); scheduleStep(st, st*.05+.3); } }
        for(const [label,fn] of FX) fn();
        if(n%(__EVERY*4)===0) stats.push([codeOf(code), song.fx.kind, song.fx.noise, G.lvl.toFixed(2), G.thump.toFixed(2), G.f0.toFixed(0)].join(' '));
      }
    }
    return {seen, combos:Object.keys(fxk).length, stats};
  })()`.replace(/__N/g, process.argv[3] || '400').replace(/__EVERY/g, process.argv[4] || '4'));
  console.log(JSON.stringify(out.seen), 'fx combos', out.combos);
  console.log(out.stats.slice(0,14).join('\n'));
  // 2 old sound of a code is untouched: compare the composition fields with the original script
  if(process.argv[5]){
    const sb2 = {...sb}; delete sb2.window; const keep = Object.assign({}, sb, {document:{getElementById:() => el(), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }}});
    keep.window = keep; keep.self = keep; vm.createContext(keep); vm.runInContext(fs.readFileSync(process.argv[5],'utf8'), keep);
    const pick = `(c => { const S = makeSong(c); const o = {}; for(const k of Object.keys(S)) if(!['X','bridges','fx','voice','scale','samp','col','secBars','bassSmp','lp','alt','acid','wob','chd'].includes(k)) o[k] = S[k]; return JSON.stringify(o); })`;
    let same = 0; for(let n=0;n<300;n++){ const c = 46656+n*4001; if(vm.runInContext(pick,sb)(c)===vm.runInContext(pick,keep)(c)) same++; else { console.log('DIFF at', c); break; } }
    console.log('compositions identical to the original for', same, 'of 300 codes');
  }
  // 3 found sound: every mode on bursty, unbroken and tiny recordings
  run(`(() => { const mk = (name,sec,fn) => { const b = ctx.createBuffer(1,Math.floor(48000*sec),48000), d = b.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = fn(i/48000); return {name, buf:b, segs:slices(b)}; };
    bank = [mk('bursts',9,t => (t%1.3<.8 ? Math.sin(t*900)*.3 : 0)), mk('steady',7,t => Math.sin(t*500)*.2), mk('tiny',.3,t => .1), mk('silent',3,t => 0), mk('blip',.05,t => .5)];
    const one = (sec,f) => kitSample(mk('k',sec,t => Math.sin(t*6.2832*f)*Math.exp(-t*3)*.4).buf, f ? 69+12*Math.log2(f/440) : 0);
    kit = {vibes:[one(2,262),one(2,1046)], kalimba:[one(1,494)], bowed:[one(3,330)], glass:[one(3,622)], low:[one(.5,0)], mbass:[one(2,87)], ub1:[one(2,65)], ub2:[one(2,65)], ub3:[one(1,65)], ub4:[one(2,65)], ub5:[one(1,65)], ub6:[one(2,65)], ub7:[one(1,65)], pbass:[one(2,55),one(2,110)], snap:[one(.3,0)], shake:[one(.1,0)], click:[one(.2,0)]}; kitOK = true;
    globalThis.__tonal = bank.map(c => c.name+':'+c.segs.map(s => s.midi ? s.midi.toFixed(1) : '-').join(',')).join('  ');
    globalThis.__segs = bank.map(c => c.name+':'+c.segs.length+'['+c.segs.slice(0,3).map(s => s.a.toFixed(2)+'-'+s.b.toFixed(2)).join(' ')+']').join('  ');
    for(const mode of ['whole','reverse','chop']) for(let c=0;c<5;c++) for(let w=0;w<song.speakers.length;w++) for(const at of [0,.5,.999]){ const e = samplePhrase(G,song,ctx.currentTime+.05,{who:w,clip:(c+.5)/5,at,mode},.18,0); if(!(e>=ctx.currentTime)) throw new Error('end '+e); }
    forced.chord = true;
    chordSet = [[[0,4,7],0,'strum',.4],[[0,3,7],9,'strum',.4],[[0,3,6],11,'strum',.4],[[0,4,7,11],2,'u1',2],[[0,3,7,10],4,'u2',3],[[0,7],4,'u3',3]].map(([pcs,root,fam,sec]) => ({...kitSample(mk('c',sec,t => Math.sin(t*2000)*.3).buf,1), root, cents:-20, pcs, fam, long:sec>1}));
    for(let n=0;n<30;n++){ loadTape(50000+n*9973); for(let st=0;st<song.secBars*16*song.macro.length;st+=1){ if(st%16===0) __setNow(st*.05); scheduleStep(st, st*.05+.3); } FX.find(f => f[0]==='Sample')[1](); }
    ownBank = [bank[0]]; FX.find(f => f[0]==='Sample')[1](); ownBank = null; })()`);
  console.log(sb.__segs); console.log('pitches', sb.__tonal);
  // 5 section jumps reach both bridges
  run(`(() => { loadTape(100000); const tags = Object.keys(secEls); if(tags.filter(k => k[0]==='X').length<2) throw new Error('tags '+tags);
    for(const k of tags){ step = 16*3+5; pendingSec = null; jumpTo(k); } })()`);
  await new Promise(r => setImmediate(r));
  console.log('pending after jumps:', run('pendingSec'), run('Object.keys(secEls).join(" | ")'), '| automation calls', calls);
  run('stop()');
  console.log('ALL OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
