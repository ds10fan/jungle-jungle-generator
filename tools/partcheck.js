const fs = require('fs'), vm = require('vm');
const el = () => { const e = {style:{}, children:[], value:'', dataset:{}, addEventListener(){}, setAttribute(){}, remove(){}, classList:{toggle(){},remove(){},add(){}}, querySelector(){ return el(); }, append(){}, appendChild(){}}; Object.defineProperty(e,'innerHTML',{set(){}, get(){ return ''; }}); return e; };
const mk = file => { const sb = {console, Math, Promise, Float32Array, Uint8Array, Set, Array, Object, Number, String, JSON, Date, document:{getElementById:() => el(), createElement:el, addEventListener(){}, hidden:false, querySelectorAll(){ return []; }}, location:{hash:''}, history:{replaceState(){}}, matchMedia:() => ({matches:false}), requestAnimationFrame(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; }, AudioContext:function(){ throw 0; }};
  sb.window = sb; sb.self = sb; sb.addEventListener = () => {}; vm.createContext(sb); vm.runInContext(fs.readFileSync(file,'utf8'), sb); return sb; };
const canon = o => JSON.stringify(o, (k,v) => v && typeof v==='object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a,x) => (a[x] = v[x], a), {}) : v);
const N = +process.argv[2] || 400, now = mk('page.js'), old = mk('baseline.js'), fail = [], bad = m => { if(fail.length<14) fail.push(m); };
const FP = {tune:S => [S.motifs,S.form,S.motifsB,S.formB], lead:S => [S.leadKind,S.lv.mode], padP:S => [S.padRhythm,S.padPulse,S.padRhythmB,S.padPulseB], padK:S => [S.padKind,S.padOscs,S.padCut], chdP:S => [S.chd.rhythm,S.chd.strum,S.chd.up], chdK:S => [S.chd.fam,S.chd.fix],
  altP:S => [S.bellEvery,S.bellSeq,S.acid.steps,S.wob.rates,S.wob.hits,S.bellEveryB], alt:S => [S.alt,S.bellKind,S.wob.kind,S.bellRatio], bassP:S => [S.bassPat,S.bassPatB], bassK:S => [S.bassKind,S.bassSmp], drumP:S => [S.drums.A,S.drums.B,S.kick], drumK:S => [S.kickTune,S.drums.sm && [S.drums.sm.bi,S.drums.sm.biB,S.drums.sm.biX]]};
const keys = Object.keys(FP), changed = {}, total = {}; let same = 0, dead = 0;
for(let i=0;i<N;i++){ const seed = 46656+i*811, c = seed.toString(36).toUpperCase(), S = vm.runInContext(`makeSong(${seed})`, now), O = vm.runInContext(`makeSong(${seed})`, old);
  if(canon(S)===canon(O)) same++; else bad(c+' changed with nothing asked');
  const f0 = {}; for(const k of keys) f0[k] = JSON.stringify(FP[k](S));
  for(const k of keys){ let T, T2; try { T = vm.runInContext(`makeSong(${seed},{${k}:1})`, now); T2 = vm.runInContext(`makeSong(${seed},{${k}:2})`, now); } catch(e){ bad(c+' '+k+' threw '+e.message); continue; }
    total[k] = (total[k] || 0)+1; const f1 = JSON.stringify(FP[k](T)), f2 = JSON.stringify(FP[k](T2));
    if(f1!==f0[k]) changed[k] = (changed[k] || 0)+1; else if(k==='chdK' && S.chd.fix>=0) dead++; else bad(c+' '+k+' changed nothing');
    if(f2===f1 && !(k==='chdK' && S.chd.fix>=0)) bad(c+' '+k+' second press same as first');
    if(k==='drumP' && S.jungle && JSON.stringify(T.drums.sm.A)===JSON.stringify(S.drums.sm.A)) bad(c+' drumP left the chops');
    if(k==='drumP' && S.drums.sm && T.drums.sm.bi!==S.drums.sm.bi) bad(c+' drumP changed the break');
    for(const o of keys){ if(o===k) continue; if(JSON.stringify(FP[o](T))===f0[o]) continue;
      if(k==='drumK' && S.jb && (o==='bassP' || o==='padP' || o==='chdP')) continue;   // on a jungle tape the band is written to the break
      if(k==='padP' && o==='padK') continue; bad(c+' '+k+' also changed '+o); }
    if(T.jungle!==S.jungle || T.bpm!==S.bpm || T.drums.brk!==S.drums.brk || JSON.stringify(T.chords)!==JSON.stringify(S.chords) || JSON.stringify(T.macro)!==JSON.stringify(S.macro)) bad(c+' '+k+' changed the tape itself');
    for(const P of [T.bassPat,T.bassPatB,T.bassPatX]) if(P.length!==16) bad(c+' '+k+' bass length'); if(T.padPulse.length<1 || T.chd.rhythm.length<1) bad(c+' '+k+' empty rhythm');
  } }
console.log('tapes', N, '| unchanged when nothing is asked', same, '| a press changes its part:', keys.map(k => k+' '+(changed[k] || 0)+'/'+total[k]).join(', '), '| chords on one recording with no other of the same chord', dead);
console.log(fail.length ? 'FAIL\n'+fail.join('\n') : 'ALL OK');
