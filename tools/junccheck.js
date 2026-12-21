// Runs the scheduler over many bars (no rendering) and reads what the log would say: are events bundled, and how often does each bundle occur?
const fs = require('fs'), vm = require('vm');
const {OfflineAudioContext} = require('node-web-audio-api');
const el = () => { const e = {style:{}, children:[], value:'', dataset:{}, addEventListener(){}, setAttribute(){}, remove(){}, classList:{toggle(){}, remove(){}, add(){}}, querySelector(){ return el(); }, append(){}, appendChild(){}}; Object.defineProperty(e,'innerHTML',{set(){}, get(){ return ''; }}); return e; };
const els = {}, sb = {console, Math, Promise, Float32Array, Uint8Array, Set, Array, Object, Number, String, JSON, document:{getElementById:id => els[id] || (els[id] = el()), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }},
  location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; },
  AudioContext:function(){ const c = new OfflineAudioContext(2, 48000, 48000); c.resume = () => Promise.resolve(); return c; }};
sb.window = sb; sb.self = sb; sb.addEventListener = () => {}; vm.createContext(sb); vm.runInContext(fs.readFileSync('page.js','utf8'), sb);
const run = src => vm.runInContext(src, sb);
(async () => {
  const count = {}; let lone = 0, juncs = 0, bars = 0, show = 1, soloLens = new Set(), rots = 0;
  for(const code of [46669, 100000, 250013, 400321, 612345, 800777, 1000001, 1234567, 1500003, 1650000, 77777, 909090]){
    run(`loadTape(${code}); stop();`); await run('play()');
    const S = run('song'), K = S.X.solo; soloLens.add([K.k.length,K.sn.length,K.h.length,K.tom.length].join('/'));
    const log = run(`(() => { const d = 60/bpm/4, out = []; uiQ = []; for(let i=0;i<16*96;i++){ scheduleStep(i, 1+i*d); if(i%16===15){ const u = uiQ[uiQ.length-1]; out.push({bar:u.bar, ev:u.ev.slice(), sb:u.sb}); } } return out; })()`);
    for(const e of log){ bars++; const ev = e.ev.filter(x => !/sung/.test(x)).map(x => /heard a bar early/.test(x) ? 'a layer is heard a bar early' : x); if(e.bar%4===3) juncs++; if(ev.length && e.bar%4!==3 && e.bar%4!==0) lone++;
      for(const x of ev){ const k = x.replace(/high-pass|low-pass/,'X-pass').replace(/riser|tape sweep/,'riser/sweep').replace(/stutter|spin-down/,'stutter/spin'); count[k] = (count[k] || 0)+1; if(/patterns move/.test(x)) rots++; } }
    if(show-->0) for(const e of log.slice(0,34)) if(e.ev.length) console.log('  bar', String(e.bar+1).padStart(3), e.ev.join('; '));
    run('stop()');
  }
  console.log('\nbars', bars, '| junction bars', juncs, '| bars with an event that is neither a junction nor a landing', lone, '| solo arrays', [...soloLens].join(' '));
  for(const k of Object.keys(count).sort((a,b) => count[b]-count[a])) console.log(String(count[k]).padStart(5), k);
})();
