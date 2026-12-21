// Statistics over many tapes: scales, harmony styles, chords, ladders and melodies.
const fs = require('fs'), vm = require('vm');
const el = () => { const e = {style:{}, children:[], value:'', dataset:{}, addEventListener(){}, setAttribute(){}, remove(){}, classList:{toggle(){}, remove(){}, add(){}}, querySelector(){ return el(); }, append(){}, appendChild(){}}; Object.defineProperty(e,'innerHTML',{set(){}, get(){ return ''; }}); return e; };
const sb = {console, Math, Promise, Float32Array, Uint8Array, Set, Array, Object, Number, String, JSON, document:{getElementById:() => el(), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }},
  location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; }, AudioContext:function(){ throw 0; }};
sb.window = sb; sb.self = sb; sb.addEventListener = () => {};
vm.createContext(sb); vm.runInContext(fs.readFileSync(process.argv[2],'utf8'), sb);
const N = 3000, cnt = {}, bump = (k,v) => { cnt[k] = cnt[k] || {}; cnt[k][v] = (cnt[k][v] || 0)+1; };
let bad = 0, fixedIn = 0, fixedN = 0, notes = 0, tapes = 0, clash = 0, leadN = 0, fifth = 0;
const scales = new Set();
for(let i=0;i<N;i++){
  const seed = 46656+i*541, S = vm.runInContext(`makeSong(${seed})`, sb), m = S.mode, st = m.map((x,k) => (k<6 ? m[k+1] : 12)-x);
  const fail = why => { if(bad++<8) console.log('BAD', seed, why, JSON.stringify(m)); };
  if(m.length!==7 || m[0]!==0 || new Set(m).size!==7 || st.some(x => x<1 || x>3) || st.filter(x => x===1).length<2) fail('scale');
  scales.add(m.join(',')); if(m.includes(7)) fifth++;
  bump('harmony',S.harm); bump('melody',S.mel); bump('half steps',st.filter(x => x===1).length); bump('third voice',S.alt==='wobble' ? 'wobble '+S.wob.kind : S.alt); bump('ladder length',S.ladder.length); bump('chord notes',S.chords[0].pad.length);
  for(let k=1;k<S.ladder.length;k++) if(S.ladder[k]<=S.ladder[k-1]) fail('ladder order');
  if(S.ladder[0]<50 || S.ladder[S.ladder.length-1]>104) fail('ladder range '+S.ladder[0]+'..'+S.ladder[S.ladder.length-1]);
  for(const set of [S.chords,S.chordsB,S.chordsX]) for(const c of set){
    if(!c.pad.length || c.pad.some(x => !Number.isFinite(x)) || c.bass<28 || c.bass>47 || c.pad[0]<36 || c.pad[c.pad.length-1]>86) fail('chord '+JSON.stringify(c));
  }
  for(const M of [S.motifs.A,S.motifs.B,S.motifsB.A,S.motifsB.B]){ const n = M.filter(Boolean).length; notes += n; tapes++; if(n<4 || n>14) fail('motif notes '+n); for(const e of M) if(e && (!Number.isFinite(e.midi) || e.idx<0 || e.idx>=S.ladder.length || !(e.len>0))) fail('motif event'); }
  if(S.harm==='fixed'){ fixedN++; const pcs = sb.CHORDS ? null : null; const P = vm.runInContext(`CHORDS[${S.chd.fix}][3]`, sb); if(P.every(q => m.includes(q))) fixedIn++; }
  // how often a melody note sits a semitone (or minor ninth) above a note of its chord
  S.chords.forEach((c,ci) => { for(const e of S.motifs.A) if(e){ leadN++; if(c.pad.some(p => ((e.midi+c.sh-p)%12+12)%12===1)) clash++; } });
  for(const k of Object.keys(S.X)) for(const c of S.X[k].chords) if(!c.pad.length || c.pad.some(x => !Number.isFinite(x))) fail('bridge chord '+k);
}
for(const k in cnt) console.log(k.padEnd(14), Object.entries(cnt[k]).sort().map(([a,b]) => a+' '+(100*b/N).toFixed(0)+'%').join(' | '));
console.log('distinct scales', scales.size, '| with a perfect fifth', (100*fifth/N).toFixed(0)+'%', '| notes per two-bar melody', (notes/tapes).toFixed(1), '| fixed chord fully inside its scale', fixedIn+'/'+fixedN, '| melody notes a semitone above a chord note', (100*clash/leadN).toFixed(0)+'%', '| bad', bad);
