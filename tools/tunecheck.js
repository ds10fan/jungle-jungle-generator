const fs = require('fs'), vm = require('vm');
const el = () => { const e = {style:{}, children:[], value:'', dataset:{}, addEventListener(){}, setAttribute(){}, remove(){}, classList:{toggle(){},remove(){},add(){}}, querySelector(){ return el(); }, append(){}, appendChild(){}}; Object.defineProperty(e,'innerHTML',{set(){}, get(){ return ''; }}); return e; };
const mk = file => { const sb = {console, Math, Promise, Float32Array, Uint8Array, Set, Array, Object, Number, String, JSON, document:{getElementById:() => el(), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }}, location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; }, AudioContext:function(){ throw 0; }};
  sb.window = sb; sb.self = sb; sb.addEventListener = () => {}; vm.createContext(sb); vm.runInContext(fs.readFileSync(file,'utf8'), sb); return sb; };
const now = mk('page.js'), old = mk('baseline.js'), N = +process.argv[2] || 2000;
const kinds = {}, rounds = {}, fail = [], bad = m => { if(fail.length<12) fail.push(m); };
let notesNew = 0, notesOld = 0, material = {}, held = 0, heldFit = 0, sameAB = 0, a2diff = 0, smN = 0, two = 0, restBars = 0, one = 0, maxN = 0, minN = 99;
const key = b => b.map((e,i) => e ? i+':'+e.idx+':'+e.len.toFixed(1) : '').join(',');
for(let i=0;i<N;i++){
  const seed = 46656+i*811, S = vm.runInContext(`song = makeSong(${seed}); song`, now), O = vm.runInContext(`makeSong(${seed})`, old), code = seed.toString(36).toUpperCase();
  for(const [M,F,T,chs,cb,MO,FO] of [[S.motifs,S.form,S.phr,S.chords,S.chordBars,O.motifs,O.form],[S.motifsB,S.formB,S.phrB,S.chordsB,S.chordBarsB,O.motifsB,O.formB]]){
    kinds[T.kind] = (kinds[T.kind] || 0)+1;
    if(F.length!==4 || F.some(k => !M[k] || M[k].length!==32)) bad(code+' form '+F);
    const bars = []; for(const k of F){ bars.push(M[k].slice(0,16)); bars.push(M[k].slice(16)); }
    const full = bars.filter(b => b.some(Boolean)), distinct = new Set(full.map(key)).size, n = bars.flat().filter(Boolean).length;
    material[distinct] = (material[distinct] || 0)+1; restBars += 8-full.length;
    if(distinct<4) bad(code+' only '+distinct+' different bars ('+T.kind+')');
    if(T.kind==='four' && cb*chs.length>4) bad(code+' four-bar tune over a longer round');
    notesNew += n; maxN = Math.max(maxN,n); minN = Math.min(minN,n);
    notesOld += FO.reduce((a,k) => a+MO[k].filter(Boolean).length,0);
    bars.forEach((b,bi) => b.forEach((e,p) => { if(!e) return;
      if(!(e.midi>=40 && e.midi<=96) || S.ladder[e.idx]!==e.midi || !(e.len>0 && e.len<=14) || !(e.vel>0 && e.vel<=1)) bad(code+' note '+JSON.stringify(e));
      if(p+e.len>16.01+ (bi%2===0 ? 16 : 0)) bad(code+' note runs over its unit');
      if(e.len>=8){ held++; const c = chs[Math.floor(bi/cb)%chs.length], sh = c.sh || 0; if(c.pad.some(q => ((q-sh-e.midi)%12+12)%12===0)) heldFit++; } }));
  }
  const r = S.chords.length===1 ? 'one chord' : (S.chords.length*S.chordBars)+' bars'; rounds[r] = (rounds[r] || 0)+1; if(S.chords.length===1) one++;
  if(JSON.stringify(S.chords.map(c => c.pad))===JSON.stringify(S.chordsB.map(c => c.pad))) sameAB++;
  // A and A' bar by bar
  const secs = {}; for(let b=S.intro;b<S.intro+S.macro.length*S.secBars;b++){ const A = vm.runInContext(`sectionAt(${b})`, now); if(A.sec==='A' || A.sec==='A2'){ const c = vm.runInContext(`chordAtBar(${b})`, now); (secs[A.sec] = secs[A.sec] || {})[A.sb] = c.pad.join(); } }
  if(secs.A && secs.A2 && JSON.stringify(secs.A)!==JSON.stringify(secs.A2)) a2diff++;
  const sm = S.drums.sm; if(sm){ smN++; if(sm.biB!==undefined){ two++; if(sm.biB===sm.bi || !sm.fillsB || sm.B[3].length<1) bad(code+' second break'); } }
}
console.log('tapes', N, '| tunes', 2*N);
console.log('kinds', JSON.stringify(kinds));
console.log('different bars of tune per phrase', JSON.stringify(material));
console.log('notes per 8 bars: now', (notesNew/2/N).toFixed(1), '(min', minN, 'max', maxN+') | before', (notesOld/2/N).toFixed(1), '| empty bars per phrase now', (restBars/2/N).toFixed(2));
console.log('held notes', held, 'on a note of their chord', (100*heldFit/held).toFixed(0)+'%');
console.log('rounds in A', JSON.stringify(rounds));
console.log('B has A\'s chords:', sameAB, '| A\' differs from A:', a2diff);
console.log('tapes with a recorded break', smN, '| with another break in B', two, '('+(100*two/smN).toFixed(0)+'%)');
console.log(fail.length ? 'FAIL\n'+fail.join('\n') : 'ALL OK');
