const fs = require('fs'), vm = require('vm');
const el = () => { const e = {style:{}, children:[], value:'', dataset:{}, addEventListener(){}, setAttribute(){}, remove(){}, classList:{toggle(){},remove(){},add(){}}, querySelector(){ return el(); }, append(){}, appendChild(){}}; Object.defineProperty(e,'innerHTML',{set(){}, get(){ return ''; }}); return e; };
const mk = file => { const sb = {console, Math, Promise, Float32Array, Uint8Array, Set, Array, Object, Number, String, JSON, Date, document:{getElementById:() => el(), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }}, location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; }, AudioContext:function(){ throw 0; }};
  sb.window = sb; sb.self = sb; sb.addEventListener = () => {}; vm.createContext(sb); vm.runInContext(fs.readFileSync(file,'utf8'), sb); return sb; };
const N = +process.argv[2] || 2000, now = mk('page.js'), old = mk('baseline.js'), fail = [], bad = m => { if(fail.length<10) fail.push(m); };
const firstB = S => S.intro+S.macro.indexOf('B')*S.secBars-S.intro, hist = {}, histOld = {}; let len = 0, lenOld = 0, bass = {holds:0, moves:0}, bells = 0, dark = 0, tuneNew = 0, lvOk = 0;
for(let i=0;i<N;i++){ const seed = 46656+i*811, c = seed.toString(36).toUpperCase(), S = vm.runInContext(`song = makeSong(${seed}); arrRng = mulberry32(${seed} ^ 0x9e3779b9); arrPlan = []; pa = null; ovr = {}; song`, now), O = vm.runInContext(`makeSong(${seed})`, old);
  const a = firstB(S), b = firstB(O); hist[a] = (hist[a] || 0)+1; histOld[b] = (histOld[b] || 0)+1; if(a<16) bad(c+' B after '+a+' bars');
  len += S.intro+S.endBars+S.outro; lenOld += O.intro+O.endBars+O.outro;
  if(S.cycles<2 || S.endBars%(S.macro.length*S.secBars)) bad(c+' length');
  if(!S.jungle){ bass[S.bCon.bass]++; const nA = S.bassPat.filter(Boolean).length, nB = S.bassPatB.filter(Boolean).length; if(!S.atmos && S.bassKind!=='octave' && ((S.bCon.bass==='holds' && nB>2) || (S.bCon.bass==='moves' && nB<4))) bad(c+' bass '+nA+' '+nB); }
  if(S.bellEveryB===S.bellEvery || ![2,3,4].includes(S.bellEveryB)) bad(c+' bells'); if(S.leadCutB<1) dark++;
  const T = vm.runInContext(`makeSong(${seed},{tune:1})`, now); if(JSON.stringify(T.motifs)!==JSON.stringify(S.motifs) && JSON.stringify(T.chords)===JSON.stringify(S.chords)) tuneNew++; else bad(c+' new melody');
  // levels: the plan's own, and one changed by the listener
  if(i<300){ const blocks = (S.intro+S.endBars+S.outro)/4; let ok = true;
    for(let B=0;B<blocks;B++){ const st = vm.runInContext(`stateAt(${B*4})`, now); for(const k of ['pad','chord','lead','bell','bass','drum']){ const v = st.lv[k] || 0; if(!!st.cur[k]!==(v>0) || v>3) ok = false; } if(st.dl!==(st.lv.drum || 0)) ok = false; }
    const B = (S.intro>>2)+3, st0 = vm.runInContext(`stateAt(${B*4})`, now), st1 = vm.runInContext(`ovr['${B}:lead'] = 3; ovr['${B}:drum'] = 0; ovr['${B}:bass'] = 1; stateAt(${B*4})`, now), st2 = vm.runInContext(`stateAt(${B*4+4})`, now);
    if(!(st1.lv.lead===3 && st1.cur.lead && st1.lv.drum===0 && !st1.cur.drum && st1.dl===0 && st1.lv.bass===1 && /lead/.test(st1.focus))) ok = false;
    if(st2.lv.drum===undefined) ok = false;
    if(ok) lvOk++; else bad(c+' levels'); }
}
console.log('tapes', N, '| bars of A before the first B: now', JSON.stringify(hist), 'before', JSON.stringify(histOld));
console.log('mean length in bars: now', (len/N).toFixed(0), 'before', (lenOld/N).toFixed(0), '| B bass (not jungle)', JSON.stringify(bass), '| darker lead in B', (100*dark/N).toFixed(0)+'% | new melody keeps the chords', tuneNew, '| levels right on', lvOk, 'of 300');
console.log(fail.length ? 'FAIL\n'+fail.join('\n') : 'ALL OK');
