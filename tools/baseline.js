/* ?diag in the address: errors and playback numbers are also sent to the server that served the page, as requests for diag.gif that show up in its log */
if(/[?&]diag\b/.test(location.search)){
  window.diagSend = t => { try { new Image().src = 'diag.gif?'+encodeURIComponent(t)+'&'+Date.now(); } catch(_){} };
  diagSend('ua '+navigator.userAgent+' | cores '+navigator.hardwareConcurrency+' | mem '+navigator.deviceMemory+' | '+innerWidth+'x'+innerHeight+'@'+devicePixelRatio);
  addEventListener('error', e => diagSend('error '+e.message+' @'+e.lineno+':'+e.colno));
  addEventListener('unhandledrejection', e => diagSend('rejection '+(e.reason && (e.reason.stack || e.reason.message) || e.reason)));
}

"use strict";
/* ---------- helpers ---------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let tuneMul = 1;   // per-song tape speed
const mtof = m => 440*tuneMul*Math.pow(2,(m-69)/12);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const $ = id => document.getElementById(id);
/* Two recent additions are kept behind switches, so that either can be taken out again by setting it to false. With a switch off, every tape is exactly what it was
   before the addition: atmos, the atmospheric-jungle tapes (one in ten) and their entry under New tapes; mid, the distorted mid-range bass that replaces half the acid lines */
const OPT = {atmos:true, mid:true, acid:false, flute:false, whistle:false};   // acid: the 303-style line as a third voice; flute, whistle: two of the leads. All three switched off at the owner's wish; the code is kept
const NOTE = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
/* a tape's scale: seven notes picked at random. It always holds the notes its harmony needs, between two and four half steps,
   no gap wider than a minor third and never three half steps in a row */
function makeScale(q, must){
  for(let tries=0;tries<600;tries++){
    const set = new Set(must.slice(0,6).map(x => ((x%12)+12)%12)); set.add(0);
    while(set.size<7) set.add(1+((q()*11)|0));
    const m = [...set].sort((a,b) => a-b), st = m.map((x,i) => (i<6 ? m[i+1] : 12)-x), halves = st.filter(x => x===1).length;
    if(halves<2 || halves>4 || Math.max(...st)>3) continue;
    if(st.some((x,i) => x===1 && st[(i+1)%7]===1 && st[(i+2)%7]===1)) continue;
    return m;
  }
  return [0,2,3,5,7,8,11];
}
const LAYERS = [['pad','Pads'],['chord','Chords'],['lead','Lead'],['bell','Bells'],['bass','Bass'],['drum','Drums'],['fx','Swooshes'],['voice','Samples'],['smp','Sample instrument']];
const BRIDGE = {
  drift:{name:'drift', act:{pad:true,bell:true,lead:false,bass:false,drum:false,chord:false}},      // beatless, chords held four bars, slow bells
  halftime:{name:'half-time', act:{pad:true,bass:true,drum:true}},                     // half-time beat, long bass, melody stretched
  lift:{name:'key lift', act:{pad:true,lead:true,bass:true,drum:true}},                // full band in a new key
  pedal:{name:'pedal', act:{pad:true,bell:true,bass:true,drum:false}},                 // bass holds the root, chords move over it, bells arpeggiate
  radio:{name:'radio', act:{pad:true,drum:true,lead:false,bass:false}},                // band squeezed into a radio band, found sound talks over it
  fifths:{name:'sequence', act:{pad:true,lead:true,bass:true}},                        // the motive sequenced on the tape's own chord moved in parallel
  counter:{name:'counterpoint', act:{pad:true,lead:true,bell:true,bass:true,drum:false,chord:false}},   // a fugato: four voices enter one after another with the motive
  solo:{name:'drum solo', act:{pad:false,lead:false,bell:false,bass:true,drum:true,chord:false}},  // drum break over stretto entries of the motive in the bass
  drive:{name:'rhythmic pedal', act:{pad:true,lead:true,bell:true,bass:true}},         // the bass drums on one note under fragments of the melodies in imitation
  sampler:{name:'sampled band', act:{pad:false,lead:false,bell:false,bass:false,drum:false,chord:false}},   // the tape's tune on sampled instruments only
  collage:{name:'tape collage', act:{pad:false,lead:false,bell:false,bass:false,drum:false,chord:false}}    // cut only from the recordings
};
const LEADK = {
  synth:{att:.025,sus:.65,dec:.25,vibR:4.8,vibD:9,det:9,q:1.5,cut:1,lvl:1},
  flute:{wave:'sine',att:.07,sus:.85,dec:.6,vibR:5.2,vibD:16,det:4,q:.7,cut:1.4,breath:.08,lvl:1.3},
  pluck:{wave:'sawtooth',att:.005,sus:0,dec:.16,vibR:4,vibD:4,det:7,q:3,cut:1.2,lvl:1.1},
  whistle:{wave:'sine',att:.04,sus:.8,dec:.5,vibR:6.2,vibD:14,det:0,q:.7,cut:2,oct:12,lvl:1.1},
  reed:{wave:'square',att:.04,sus:.75,dec:.4,vibR:5,vibD:7,det:5,q:4,cut:.6,lvl:.9}
};
const ADJ = ['sunlit','faded','copper','amber','hollow','distant','northern','magnetic','paper','slow','weathered','quiet','overexposed','pale','drifting','borrowed','salt','mineral','analog','half-remembered','clouded','gentle'];
const NOUN = ['meadow','aquifer','telemetry','pylons','orchard','reservoir','filmstrip','lighthouse','classroom','transmitter','heron','quarry','daylight','footpath','weather station','planetarium','shoreline','carousel','field trip','radio mast','tide pool','slide projector','glasshouse','afternoon'];
const PALS = [
  {top:'#4f9a98',bot:'#e9d7a8',sun:'#f8e7b8',hills:['#7fae9d','#5c8f84','#3d6b66','#234845'],leak:'#f08a3c'},
  {top:'#8a6f9a',bot:'#f1c9a0',sun:'#fbe6c2',hills:['#b08a9b','#8a6680','#5e4763','#3a2d45'],leak:'#ff7a59'},
  {top:'#9bb38a',bot:'#f0e3ae',sun:'#fff1c4',hills:['#a9b77e','#7f965f','#58734a','#33492f'],leak:'#e8a23a'},
  {top:'#6f93b8',bot:'#f2cdbd',sun:'#fde9d6',hills:['#8fa3bd','#6a7fa3','#485c82','#2b3a59'],leak:'#f2a07a'},
  {top:'#c79a5b',bot:'#f3dfb0',sun:'#fff0c8',hills:['#c08a55','#9a6840','#6f4a30','#452e20'],leak:'#e0523a'}
];

/* ---------- composition: everything about a piece follows from its seed ---------- */
/* no two notes of a chord sit a semitone apart: the lower one goes up an octave (or the upper one down), which turns the grating second into a major seventh */
function openUp(pad,max){
  pad = [...new Set(pad)].sort((a,b) => a-b);
  for(let k=0;k<6;k++){ const i = pad.findIndex((m,j) => j && m-pad[j-1]===1); if(i<0) break; if(pad[i-1]+12<=max) pad[i-1] += 12; else pad[i] -= 12; pad = [...new Set(pad)].sort((a,b) => a-b); }
  return pad;
}
function makeSong(seed,M){
  M = M || {};   // the listener's changes to this tape: how many times each part was written again, or given another sound
  const again = n => Math.imul(n,0x9e3779b1);
  const strm = (c,n) => mulberry32(seed ^ c ^ again(n)), other = (list,now,n,c) => { const rest = list.filter(x => x!==now), oq = mulberry32(seed ^ c); for(let i=rest.length-1;i>0;i--){ const j = (oq()*(i+1))|0; [rest[i],rest[j]] = [rest[j],rest[i]]; } return rest[(n-1)%rest.length]; };
  let rr = mulberry32(seed); const r = () => rr(), pick = a => a[(r()*a.length)|0], chance = p => r()<p;
  const withRng = (q,f) => { const keep = rr; rr = q; try { return f(); } finally { rr = keep; } };   // runs f on another stream of numbers, then goes back to the tape's own
  const S = {seed};
  // atmospheric jungle, one tape in ten: a sampled break at double time, a little slower than the other jungle tapes, under long pads on one recorded major-seventh,
  // ninth or eleventh chord; a plain sine sub-bass in long notes; glass bells and, on most, a choir on "aah"; a deep reverb, a clean echo or a chorus as its effect;
  // more reverb on the break; and a wash of reverb over the band whenever the drums drop out, pulled back when the break comes in again
  const atm = OPT.atmos && mulberry32(seed ^ 0x5f356495)()<.1; S.atmos = atm;
  S.title = pick(ADJ)+' '+pick(NOUN)+(chance(.4) ? ' '+(1968+((r()*19)|0)) : '');
  S.pal = pick(PALS);
  S.vis = {sx:.22+r()*.56, sy:.24+r()*.16, ph:[r()*9,r()*9,r()*9,r()*9,r()*9,r()*9,r()*9,r()*9]};

  let root = 48+((r()*12)|0); if(root>55) root-=12;          // 44..55
  S.root = root;
  // how this tape makes its harmony, and the scale it is made in: from their own random stream
  const hq = mulberry32(seed ^ 0x51ed270b), hp = a => a[(hq()*a.length)|0];
  S.harm = hp(['modal','plane','plane','plane','plane','slip','slip','fixed','fixed']);
  const bq = mulberry32(seed ^ 0x6a09e667), bright = bq()<.22 || atm;   // some tapes are built on one recorded major-seventh, ninth or eleventh chord, moved around
  if(bright) S.harm = 'fixed';
  S.rich = bright;
  const richChord = P => P.includes(11) || (P.includes(2) && P.includes(4)) || (P.includes(2) && P.includes(5) && P.includes(7) && !P.includes(3));   // major sevenths, major and added ninths, elevenths
  const fixI = S.harm==='fixed' ? hp(CHORDS.map((c,i) => i).filter(i => bright ? richChord(CHORDS[i][3]) : CHORDS[i][3].length>=3)) : -1, fixP = fixI>=0 ? CHORDS[fixI][3] : null;
  const mode = makeScale(hq, fixP || (hq()<.7 ? [0,7] : [0]));
  S.mode = mode;
  const deg = d => root + mode[((d%7)+7)%7] + 12*Math.floor(d/7);
  S.bpm = 66+((r()*30)|0);
  S.swing = .06+r()*.16;

  // harmony: one chord shape, counted in steps of the scale. On a tape built on a recorded chord it is that chord's own notes, seconds opened out to ninths;
  // on a Scriabin-like tape it is a stack of fourths
  let shape = [];
  if(fixP){ let low = -9; for(const x of fixP.map(pc => mode.indexOf(pc)).filter(x => x>=0).sort((a,b) => a-b)){ if(x-low===1) shape.push(x+7); else { shape.push(x); low = x; } } }
  hq(); const shapeR = pick([[0,4,6,9],[0,4,8,9],[0,4,7,8],[0,2,4,8],[0,4,9],[0,6,9,11],[0,3,6,9],[0,1,4,8],[0,4,5,9],[0,3,4,8]]);
  if(shape.length<3) shape = shapeR;
  const fold = x => (((x+5)%12)+12)%12-5;   // a shift of up to a tritone either way
  const mk = (d,sh=0,par=false) => {         // the shape on a step of the scale, then moved bodily by some semitones
    sh = fold(sh);
    let pad = shape.map(o => { let m = deg(d+o); while(m>root+21) m-=12; return m+sh; });
    pad = openUp(pad,root+30);
    let bass = deg(d)-12+sh; while(bass>47) bass-=12; while(bass<31) bass+=12;
    return {pad, bass, bell: pad.map(m => m+12), sh, par, d};
  };
  const stepSh = d => deg(d)-root, fixDim0 = d => (deg(d+4)-deg(d)===6) ? (d+2)%7 : d;
  // Prokofiev's trick: one chord of an ordinary progression slips sideways into a distant key, and the tune goes with it
  const slipIn = chs => { const k = chs.length===2 ? 1 : hp([1,2,2,3]); chs[k] = mk(chs[k].d, hp([-1,1,1,-1,3,-4,4,6])); return chs; };
  let prog = pick([[0,5,3,4],[0,3,5,4],[5,3,0,4],[0,2,3,5],[3,0,5,4],[0,6,5,3],[0,4,5,3],[1,4,0,3],[0,3],[0,5],[0,6],[3,0],[0,2,5,3],[5,4,0,0]]).map(fixDim0);
  // parallel chords: the same chord moved whole, along the notes of the scale. (The bare hq() calls stand where another way of moving it once drew its numbers, so that tape codes keep their pieces)
  hq(); const lineA = hp([[0,1,2,1],[0,-1,-2,-1],[0,2,1,0],[0,1,0,-1],[0,-2,-1,0],[0,1,3,2],[0,-1],[0,1],[0,2],[0,-2,1,-1]]);
  hq(); const lineB = hp([[3,2,1,2],[4,3,4,5],[2,3,4,3],[3,4],[4,2],[5,4,3,4]]);
  if(S.harm==='fixed') hq();
  const par = S.harm==='plane' || S.harm==='fixed';
  S.chords = par ? lineA.map(d => mk(0,stepSh(d),true)) : prog.map(d => mk(d));
  if(S.harm==='slip') slipIn(S.chords);
  S.chordBars = S.chords.length===2 ? pick([2,4]) : pick([1,2,2]);
  // the chords' round may be short: two chords of a bar each, or one chord under the whole of A. The tune over it is four to eight bars long all the same.
  // A' has A's chords; B has a progression of its own
  const cq = mulberry32(seed ^ 0x3c6ef372), cShort = cq(), cOne = cq(), cShortB = cq();
  if(S.chords.length===2 && cShort<.4) S.chordBars = 1;
  if((S.harm==='modal' || S.harm==='plane') && cOne<.12){ S.chords = [mk(0,0,par)]; S.chordBars = 4; }

  // lead: a ladder of scale notes to move on. Five of the seven, all seven, or the ones the chord leaves out, so that tune and chord complete each other
  S.mel = S.harm==='fixed' ? 'complement' : hp(S.harm==='plane' ? ['complement','five','whole'] : S.harm==='slip' ? ['whole','whole','five'] : ['five','whole']);
  const inChord = shape.map(o => o%7), cutA = 1+((hq()*6)|0), cutB0 = 1+((hq()*5)|0), cutB = cutB0>=cutA ? cutB0+1 : cutB0;
  let pent = [0,1,2,3,4,5,6];
  if(S.mel==='complement'){ pent = pent.filter(x => !inChord.includes(x)); for(const x of [4,0,2,6]) if(pent.length<4 && !pent.includes(x)) pent.push(x); pent.sort((a,b) => a-b); }
  else if(S.mel==='five') pent = pent.filter(x => x!==cutA && x!==cutB);
  let leadOct = pick([1,1,2]); if(root>50) leadOct = 1;
  const ladder = []; for(let o=0;o<2;o++) for(const p of pent) ladder.push(deg(p+7*(o+leadOct)));
  ladder.push(deg(7*(2+leadOct)));
  // a melody is one bar's cell, a rhythm and a contour, and then that cell developed: moved, turned over, answered, stretched or cut short
  const top = Math.max(5,ladder.filter(m => m<=91).length-1), per = pent.length,   // melodies stay below the piercing top of the ladder
    wrap = i => { i = Math.abs(i); return clamp(i>top ? 2*top-i : i,0,top); };
  S.leapy = S.harm==='slip' || hq()<.25;
  const RH = [[0,3,6,8],[0,2,4,8],[0,6,8,12],[0,4,6,8,12],[2,4,6,8],[0,3,6,10,12],[0,8,10,12],[0,6,10],[0,2,3,6,8],[4,6,8,14],[0,4,10,12],[0,3,4,8,11],[0,2,8,10],[0,6,7,8]];
  const develop = (rh,mv,start) => {   // the second bar: the cell moved, turned over, answered, given a new ending, stretched or cut short
    const dev = pick(['tail','sequence','invert','answer','augment','echo','sequence','answer']);
    let rh2 = rh, mv2 = mv.slice(), from2 = start;
    if(dev==='sequence') from2 = start+pick([-2,-1,1,2]);
    else if(dev==='invert') mv2 = mv.map(x => -x);
    else if(dev==='answer') mv2 = mv.map((x,i) => i ? pick([-2,-1,-1,1,1,2]) : 0);
    else if(dev==='tail') mv2[mv2.length-1] = pick([-2,-1,1,2,3]);
    else if(dev==='augment'){ rh2 = [...new Set(rh.slice(0,Math.max(2,Math.ceil(rh.length/2))).map(x => Math.min(14,x*2)))]; mv2 = mv.slice(0,rh2.length); }
    else { rh2 = rh.slice(0,2); mv2 = mv.slice(0,2); }
    return {dev, rh2, mv2, from2};
  };
  function motif(base){
    const rh = base ? base.rh : pick(RH), start = base ? base.start : 2+((r()*(top-3))|0), mv = base ? base.mv : rh.map((x,i) => i ? pick([-2,-1,-1,1,1,2,0]) : 0);
    if(!base && S.leapy && rh.length>2){ const k = 1+((r()*(rh.length-1))|0), up = chance(.5) ? per : -per; mv[k] += up; if(k+1<mv.length && chance(.7)) mv[k+1] -= up; }   // a leap of an octave, which usually falls straight back
    const {dev, rh2, mv2, from2} = develop(rh,mv,start);
    const ev = new Array(32).fill(null);
    const put = (rhy,moves,at,from) => { let idx = wrap(from); rhy.forEach((p,i) => {
      idx = wrap(idx+moves[i]);
      const gap = (i+1<rhy.length ? rhy[i+1] : 16)-p, last = i===rhy.length-1;
      ev[at+p] = {midi:ladder[idx], idx, len:(last ? Math.min(gap,8) : Math.min(gap,6)*(gap>2 && chance(.25) ? .5 : 1))*.9, vel:(p%8===0 ? .85 : .7)+r()*.15};
    }); };
    put(rh,mv,0,start); put(rh2,mv2,16,from2);
    ev.base = {rh, mv, start}; ev.dev = dev;
    return ev;
  }
  // A tune is four to eight bars long, however short the chords' round under it. Its head is the two-bar idea above (the cell and its development); the rest of
  // the phrase is grown from the same cell, in two-bar units, four to the eight bars:
  //   sentence  the idea; the idea again on another step; fragments of the cell's first notes, moving on; a held ending
  //   period    the idea; a new bar and a held note left open; the idea developed the other way; the new bar again and a held note that closes
  //   arch      the idea; the cell climbing to a held high note; the cell upside down, falling; fragments and a close
  //   six       the idea; the cell moved and answered; a new bar and a close; two bars of rest
  //   four      the idea; an answer and a close. Four bars, played twice: only where the chords come round in four bars or fewer
  // A held ending lands on a note of the chord sounding in its bar, where the tune's ladder has one within reach
  function phrase(M,chs,cb,q,pool){
    const qp = a => a[(q()*a.length)|0], {rh, mv, start} = M.A.base, NO = () => new Array(16).fill(null), pc = m => ((m%12)+12)%12;
    const note = (i,len,vel) => ({midi:ladder[wrap(i)], idx:wrap(i), len:len*.9, vel:vel+q()*.12});
    const bar = (rhy,moves,from) => { const ev = NO(); let idx = wrap(from); rhy.forEach((p,i) => { idx = wrap(idx+moves[i]); const gap = (i+1<rhy.length ? rhy[i+1] : 16)-p; ev[p] = note(idx,Math.min(gap,i===rhy.length-1 ? 8 : 6),p%8===0 ? .85 : .7); }); return ev; };
    const last = b => { let e = null; for(const x of b) if(x) e = x; return e ? e.idx : wrap(start); };
    const high = b => Math.max(...b.filter(Boolean).map(e => e.idx),0);
    const move = (u,k) => u.map(e => e && {...e, idx:wrap(e.idx+k), midi:ladder[wrap(e.idx+k)]});
    const net = mv.reduce((a,x) => a+x,0);
    const cell = k => bar(rh,mv,start+k), turned = from => bar(rh,mv.map(x => -x),from);
    const answer = from => bar(rh,mv.map((x,i) => i ? (net>0 ? qp([-2,-1,-1,1]) : qp([2,1,1,-1])) : 0),from);
    const rh2 = qp((pool || RH.filter(x => x.length<=4)).filter(x => x.join()!==rh.join())), mv2 = rh2.map((x,i) => i ? qp([-2,-1,-1,1,1,2]) : 0);
    const fresh = (from,again) => bar(rh2,again ? mv2.map((x,i) => i===mv2.length-1 ? (-x || 1) : x) : mv2,from);   // a new bar; when it comes again, its last step turns the other way
    const frag = (from,k) => { const f = rh.filter(p => p<8).slice(0,3), ff = f.length ? f : [0], m = ff.map((p,i) => i ? mv[i] : 0), run = m.reduce((a,x) => a+x,0);   // the cell's first notes, twice in a bar, the second time k steps away
      return bar([...ff,...ff.map(p => p+8)],[...m,...m.map((x,i) => i ? x : k-run)],from); };
    const land = (b,i,open) => { const c = chs[Math.floor(b/cb)%chs.length], sh = c.sh || 0, tones = c.pad.map(p => pc(p-sh)), rootPc = pc(c.bass-sh), near = [0,-1,1,-2,2,-3,3].map(k => wrap(i)+k).filter(j => j>=0 && j<=top);
      const t = near.find(j => tones.includes(pc(ladder[j])) && (pc(ladder[j])===rootPc)!==!!open), u = near.find(j => tones.includes(pc(ladder[j])));
      return t!==undefined ? t : u!==undefined ? u : wrap(i); };
    const hold = (from,to,lead) => { const ev = NO(), dir = to>=from ? 1 : -1; let at = 0;   // one long note, sometimes walked into by two short ones
      if(lead){ ev[0] = note(to-2*dir,2,.7); ev[2] = note(to-dir,2,.75); at = 4; }
      ev[at] = note(to,14-at,.85); return ev; };
    const U = (a,b) => [...a,...b], idea2 = M.A.slice(16), k1 = qp([-2,-1,1,2]), round = cb*chs.length;
    const same = (a,b) => a.every((e,i) => (e ? e.idx+':'+e.len : '')===(b[i] ? b[i].idx+':'+b[i].len : '')), idea1 = M.A.slice(0,16);
    let kind = qp(['sentence','sentence','sentence','period','period','period','arch','arch','six','six','six','four','four']);
    if(kind==='four' && (round>4 || same(idea1,idea2))) kind = 'period';
    let P1, P2, P3 = NO().concat(NO()), form = ['A','P1','P2','P3'], bars = 8;
    if(kind==='sentence'){
      P1 = move(M.A,k1);
      const d = k1>0 ? 1 : -1, f1 = frag(start+k1+d,d), f2 = q()<.6 ? frag(last(f1)+d,d) : fresh(last(f1));
      P2 = U(f1,f2);
      const e = last(f2); P3 = U(hold(e,land(6,e,false),true),q()<.4 ? bar(rh.slice(0,2),[0,mv[1] || 1],start) : NO());
    } else if(kind==='period'){
      const n1 = fresh(last(idea2)), e1 = last(n1); P1 = U(n1,hold(e1,land(3,e1+(q()<.5 ? 1 : -1),true),false));
      P2 = M.B;
      const n2 = fresh(last(M.B),true), e2 = last(n2); P3 = U(n2,hold(e2,land(7,e2,false),true));
      form = ['A','P1','B','P3'];
    } else if(kind==='arch'){
      const up = cell(qp([1,2])), peak = Math.min(top,Math.max(high(M.A),high(up))+1), hi = land(3,peak,true);
      P1 = U(up,hold(last(up),hi,true));
      const t1 = turned(hi); P2 = U(t1,move(t1,-qp([1,2])));
      const f = frag(last(P2),-1), e = last(f); P3 = U(f,hold(e,land(7,e,false),q()<.5));
    } else if(kind==='six'){
      const c2 = cell(k1); P1 = U(c2,answer(last(c2)));
      const n = fresh(last(P1)), e = last(n); P2 = U(n,hold(e,land(5,e,false),true));
    } else {
      const n = [q()<.5 ? answer(last(idea2)) : fresh(last(idea2)),fresh(last(idea2)),fresh(last(idea2)+1,true)].find(b => !same(b,idea1) && !same(b,idea2)) || fresh(start+2), e = last(n); P1 = U(n,hold(e,land(3,e,false),true));
      P2 = NO().concat(NO()); form = ['A','P1','A','P1']; bars = 4;
    }
    // every tune has at least four different bars: where a sparse cell left fewer, a bar is written anew
    const unit = k => ({A:M.A, B:M.B, P1, P2, P3})[k], count = () => { const bs = form.flatMap(k => [unit(k).slice(0,16),unit(k).slice(16)]).filter(b => b.some(Boolean)); return bs.filter((b,i) => !bs.slice(0,i).some(o => same(o,b))).length; };
    for(let t=0;t<5 && count()<4;t++){ const nb = fresh(start+t+1,t%2===1); if(form.includes('P2')) P2 = U(nb,P2.slice(16)); else P1 = U(nb,P1.slice(16)); }
    Object.assign(M,{P1, P2, P3});
    return {kind, form, bars:kind==='six' ? 6 : bars};
  }
  const mf = motif; let A = mf();
  S.motifs = {A, B:mf(A.base), C:new Array(32).fill(null)};   // B: the same first bar, developed another way
  pick([0,1,2,3,4]);   // (where the tune's order of two-bar units once drew its number)
  S.phr = phrase(S.motifs,S.chords,S.chordBars,mulberry32(seed ^ 0x7f4a7c15)); S.form = S.phr.form;
  S.leadWave = pick(['triangle','square','sawtooth','sine']);
  S.leadCut = 900+r()*1600;
  S.glide = chance(.5);

  // pads
  S.padWave = pick(['sawtooth','sawtooth','square']);
  S.padCut = 600+r()*900;
  S.padAttack = .25+r()*.9;
  S.padRelease = 1.2+r()*1.5;
  S.det = 7+r()*9;

  // bells: a short cycle that drifts against the bar
  S.bellEvery = pick([2,3,4]);
  S.bellSeq = Array.from({length:pick([3,4,5,6,7])}, () => chance(.3) ? null : (r()*5)|0);
  if(S.bellSeq.every(v => v===null)) S.bellSeq[0]=0;
  S.bellRatio = pick([2,3,3.5,4,1.5]);
  S.bellIndex = pick([.8,1.5,2.5]);

  // bass
  S.bassPat = new Array(16).fill(null);
  S.bassPat[0] = {off:0,len:pick([3,6,8]),vel:1};
  for(const s of pick([[10],[6,10],[7,8],[10,14],[8],[3,10],[11]])) S.bassPat[s] = {off:chance(.25)?12:chance(.2)?7:0, len:2, vel:.8};

  // drums: dusty boom-bap
  S.kick = new Array(16).fill(0); for(const s of pick([[0,10],[0,7,10],[0,3,10],[0,8,10],[0,6,9],[0,10,11],[0,5,8,13]])) S.kick[s] = s===0?1:.8;
  S.snare = new Array(16).fill(0);
  if(chance(.3)) S.snare[8]=1; else { S.snare[4]=1; S.snare[12]=1; }
  if(chance(.5)) S.snare[pick([7,9,15])] = .3;
  S.hat = new Array(16).fill(null);
  const hs = pick(['8','8','16','off']);
  for(let s=0;s<16;s++){
    if(hs==='8' && s%2===0) S.hat[s] = {vel:s%4===0?.8:.5};
    if(hs==='16') S.hat[s] = {vel:[.7,.3,.5,.3][s%4]};
    if(hs==='off' && s%4===2) S.hat[s] = {vel:.8};
  }
  if(chance(.35)) S.hat[14] = {vel:.7,open:true};
  S.kickTune = 42+r()*14; S.snareTone = 1300+r()*900; S.hatCut = 5500+r()*3000;
  // large-scale form: a contrasting B section, then A returns varied (A′)
  S.ladder = ladder;
  S.secBars = pick([16,16,32])/2;   // sections of 8 or 16 bars, so the form keeps moving
  S.macro = pick([['A','B','X','A2'],['A','A','B','X','A2'],['A','B','A2','X','B','A2']]);
  if(S.secBars===8 && S.macro[1]==='B') S.macro = ['A',...S.macro];   // B does not come early: A has at least sixteen bars first
  const progB = pick([[3,4],[5,3],[3,5,4,4],[5,4,3,4],[1,3,4,4],[3,6,5,4],[5,1,3,4]]).map(fixDim0);
  S.chordsB = par ? lineB.map(d => mk(0,stepSh(d),true)) : progB.map(d => mk(d));
  if(S.chordsB.map(c => c.pad.join()).join(' ')===S.chords.map(c => c.pad.join()).join(' ')) S.chordsB.reverse();   // B's chords are never A's over again
  if(S.harm==='slip' && hq()<.6) slipIn(S.chordsB);
  S.chordBarsB = S.chordsB.length===2 ? 2 : pick([1,2]);
  if(S.chordsB.length===2 && cShortB<.3) S.chordBarsB = 1;
  // B is set against A. Its chords do not begin on A's first chord and change at another rate than A's; its tune is made of longer notes than A's, or of a run of
  // shorter ones, and lies in the other half of the ladder, at least three steps from where A's begins; and its pads are played another way (further down)
  const bx = mulberry32(seed ^ 0x9e3779b9), bp = a => a[(bx()*a.length)|0];
  for(let i=0;i<S.chordsB.length && S.chordsB[0].pad.join()===S.chords[0].pad.join();i++) S.chordsB.push(S.chordsB.shift());
  if(S.chordsB[0].pad.join()===S.chords[0].pad.join()) S.chordsB[0] = mk(fixDim0((S.chords[0].d+3)%7));
  { const rates = (S.chordsB.length===2 ? [1,2,4] : [1,2]).filter(c => c!==S.chordBars); S.chordBarsB = bp(rates); }
  const D0 = mf(); mf(D0.base); pick([0,1,2]);   // (where B's tune once drew its numbers)
  const LONG = [[0,8],[0,6],[0,10],[0,4,12],[0,12],[2,8],[0,8,12],[0,6,12],[4,12]], RUN = [[0,2,4,6,8,12],[0,2,3,4,8,10],[0,3,6,8,11,14],[0,2,4,8,10,12],[0,2,4,6,10,12],[0,3,4,6,8,10]];
  const tuneB = (ab,bx,pq,LONG,RUN) => { const bp = a => a[(bx()*a.length)|0];
    const aN = ab.rh.length, aLow = ab.start<=top/2, bKind = aN<=3 ? 'run' : aN>=5 ? 'long' : bx()<.8 ? 'long' : 'run';
    const rhB = bp(bKind==='long' ? LONG : RUN), startB = aLow ? Math.min(top-1,Math.max(ab.start+3,Math.ceil(top*.6))+((bx()*2)|0)) : Math.max(1,Math.min(ab.start-3,Math.floor(top*.4))-((bx()*2)|0));
    let sB = startB; while(aLow && sB>ab.start+2 && ladder[sB]>84) sB--;   // a higher tune does not begin in the piercing top of the ladder
    const D = withRng(bx,() => mf({rh:rhB, mv:rhB.map((x,i) => i ? bp(aLow ? [-2,-1,-1,1,1] : [2,1,1,-1,-1]) : 0), start:sB}));
    S.motifsB = {A:D, B:withRng(bx,() => mf(D.base)), C:new Array(32).fill(null)};
    S.bCon = {tune:bKind, reg:aLow ? 'higher' : 'lower'};
    S.phrB = phrase(S.motifsB,S.chordsB,S.chordBarsB,pq,bKind==='long' ? LONG : RUN); S.formB = S.phrB.form;
  };
  tuneB(A.base,bx,mulberry32(seed ^ 0x1f83d9ab),LONG,RUN);
  if(M.tune){ const tq = mulberry32(seed ^ 0x632be5ab ^ again(M.tune));   // another melody was asked for: a new cell, new phrases from it, and B set against it again
    A = withRng(tq,() => mf()); S.motifs = {A, B:withRng(tq,() => mf(A.base)), C:new Array(32).fill(null)};
    S.phr = phrase(S.motifs,S.chords,S.chordBars,tq); S.form = S.phr.form; tuneB(A.base,tq,tq,LONG,RUN); }
  S.bassPatB = new Array(16).fill(null);
  S.bassPatB[0] = {off:0,len:pick([4,8,12]),vel:1};
  for(const s of pick([[8],[6,12],[10],[4,12]])) S.bassPatB[s] = {off:chance(.3)?7:0, len:2, vel:.75};
  { const kq = mulberry32(seed ^ 0x3ad8025f), kp = a => a[(kq()*a.length)|0], P = new Array(16).fill(null), moves = S.bassPat.filter(Boolean).length>=3;
    if(moves){ P[0] = {off:0,len:kp([10,12,14]),vel:1}; if(kq()<.5) P[14] = {off:kp([0,7]),len:2,vel:.7}; }                                   // A's line moves: B's holds
    else { P[0] = {off:0,len:3,vel:1}; for(const s of kp([[4,8,12],[3,6,10],[6,8,14],[4,10,12]])) P[s] = {off:kp([0,0,7,12]),len:2,vel:.75}; }   // A's line holds: B's moves
    S.bassPatB = P; S.bCon.bass = moves ? 'holds' : 'moves';
    S.bellEveryB = S.bellEvery===3 ? kp([2,4]) : 3; S.leadCutB = kq()<.5 ? .6 : 1.6; }
  // speakers: the ways a slice of found sound can be heard; each of a tape's six phrases belongs to one
  S.speakers = Array.from({length:2+((r()*3)|0)}, () => ({f0:pick([88,100,112,126,150,185,210,235]), whisper:chance(.18), fx:pick(['phone','phone','radio','room']), pace:pick([.7,.85,1,1,1.25])}));
  S.voice = Array.from({length:6}, () => ({who:(r()*S.speakers.length)|0, q:chance(.3), syl:Array.from({length:2+((r()*9)|0)}, () => ({v:(r()*5)|0, len:pick([1,1,1,2,2,3]), c:chance(.45)}))}));
  // bridge: one of five contrasting section types per song
  const fixDim = d => (deg(d+4)-deg(d)===6) ? (d+2)%7 : d;
  const buildX = (p,sh) => p.map(d => {
    let pad = shape.map(o => { let m = deg(d+o); while(m>root+21) m-=12; return m+sh; });
    pad = openUp(pad,root+30);
    let bass = deg(d)-12+sh; while(bass>47) bass-=12;
    return {pad, bass, bell: pad.map(m => m+12), sh};
  });
  S.bridge = pick(['drift','halftime','lift','pedal','radio']);
  S.shiftX = S.bridge==='lift' ? pick([3,5,2,-4]) : 0;
  const progX = pick(S.bridge==='pedal' ? [[0,3,4,3],[0,5,3,0],[0,1,3,1],[0,4,6,4]] : [[3,4,5,5],[5,6,3,4],[1,4,5,3],[3,1,4,4],[6,5,3,1]]).map(fixDim);
  S.chordBarsX = S.bridge==='drift' ? 4 : S.bridge==='halftime' ? 2 : pick([1,2]);
  S.chordsX = buildX(progX, S.shiftX);
  S.pedal = root-12;
  S.bassPatX = new Array(16).fill(null);
  if(S.bridge==='halftime') S.bassPatX[0] = {off:0,len:14,vel:1};
  else if(S.bridge==='pedal'){ S.bassPatX[0] = {off:0,len:6,vel:1}; S.bassPatX[8] = {off:0,len:6,vel:.8}; }
  else S.bassPat.forEach((h,i) => S.bassPatX[i] = h);
  S.kickH = new Array(16).fill(0); S.kickH[0] = 1; if(chance(.6)) S.kickH[pick([11,13,14])] = .7;
  S.snareH = new Array(16).fill(0); S.snareH[8] = 1;

  // ten song-unique traits, from their own random stream
  const q = mulberry32(seed ^ 0x2545f491), qp = a => a[(q()*a.length)|0];
  S.tune = Math.round(-45+q()*80);                                         // 1 tape running slow or fast
  S.padKind = qp(['analog','organ','glass','felt','strings']);              // 2 pad instrument
  S.padRhythm = qp(['held','held','pulse','swell','stab']);                // 3 how the chords are played
  S.padPulse = qp([[0,6,12],[0,8],[0,4,8,12],[0,3,6,10,12],[0,10]]);
  S.leadKind = qp(['synth','flute','pluck','whistle','reed']); if(S.leadKind==='flute' && !OPT.flute) S.leadKind = 'reed'; if(S.leadKind==='whistle' && !OPT.whistle) S.leadKind = 'synth';   // (a tape that drew the flute gets the reed; one that drew the whistle, the synth)             // 4 lead instrument
  S.bellKind = qp(['music box','mallet','glass','kalimba']);               // 5 bell instrument
  S.bassKind = qp(['sub','pluck','octave','fuzz']);                        // 6 bass instrument
  S.groove = qp(['boom-bap','broken','steady','shuffle','beatless']);      // 7 groove
  S.echo = qp([[3,4],[3,6],[2,4],[6,8],[4,6],[3,3]]); S.echoFb = .4+q()*.32;   // 8 echo pattern
  S.wowRate = .15+q()*.7; S.wowAmt = .5+q()*1.1; S.tilt = .6+q()*.8;       // 9 tape wear and colour
  S.temper = qp(['sparse','balanced','dense']);                            // 10 arrangement density
  if(atm){ S.padKind = ['strings','glass','strings','analog'][(q()*4)|0]; S.padRhythm = 'held'; S.bassKind = 'sub'; S.bellKind = ['glass','mallet'][(q()*2)|0]; S.temper = 'balanced'; }
  { const pq = mulberry32(seed ^ 0x85ebca6b)(); S.padRhythmB = atm ? 'held' : S.padRhythm==='held' ? ['pulse','stab','swell'][(pq*3)|0] : S.padRhythm==='swell' ? 'held' : ['held','held','swell'][(pq*3)|0]; }   // in B the pads are played another way than in A
  const dt = S.det;
  const PKS = {
    analog:{o:[[S.padWave,-dt,1],[S.padWave,dt,1],['triangle',0,.6]], pk:S.padWave==='square'?.04:.06},
    organ:{o:[['sine',0,1],['sine',1200,.55],['sine',1902,.3],['triangle',-1197,.35]], pk:.07, att:.04+q()*.1, cut:1.8},
    glass:{o:[['sine',-5,1],['sine',5,.8],['triangle',2404,.18]], pk:.075, cut:2.4},
    felt:{o:[['triangle',-6,1],['triangle',6,1],['sine',-1200,.5]], pk:.08, cut:.8},
    strings:{o:[['sawtooth',-dt*1.5,.8],['sawtooth',dt*1.5,.8],['sawtooth',3,.6],['sawtooth',1200,.22]], pk:.045, att:1.3+q()*1.2, cut:1.3}
  };
  const pad0 = {att:S.padAttack, cut:S.padCut}, setPad = k => { const PK = PKS[k]; S.padKind = k; S.padOscs = PK.o; S.padPeak = PK.pk; S.padAttack = PK.att || pad0.att; S.padCut = pad0.cut*(PK.cut || 1); };
  setPad(S.padKind);
  const setBell = k => { const BK = {'music box':[4,1.1,.22,12],'mallet':[1,.7,.5,0],'glass':[3.5,2.4,.9,12],'kalimba':[3,1.3,.16,0]}[k]; S.bellKind = k; S.bellRatio = BK[0]; S.bellIndex = BK[1]; S.bellDecay = BK[2]; S.bellOct = BK[3]; };
  setBell(S.bellKind);
  if(S.bassKind==='octave') for(const p of [S.bassPat,S.bassPatB]) for(const s of [2,6,10,14]) if(!p[s]) p[s] = {off:12,len:1.5,vel:.55};
  if(S.groove==='broken'){
    S.kick = new Array(16).fill(0); for(const s of qp([[0,7,10],[0,6,11],[0,3,9,14],[0,10,13]])) S.kick[s] = s?.75:1;
    S.snare = new Array(16).fill(0); S.snare[4] = 1; S.snare[qp([12,13])] = 1; S.snare[qp([7,15])] = .3;
    for(let s=0;s<16;s++) S.hat[s] = q()<.7 ? {vel:[.6,.25,.45,.3][s%4]} : null;
  } else if(S.groove==='steady'){
    S.kick = [1,0,0,0,.75,0,0,0,.8,0,0,0,.75,0,0,0];
    S.snare = new Array(16).fill(0); S.snare[4] = .7; S.snare[12] = .7;
    S.hat = S.hat.map((_,s) => s%4===2 ? {vel:.8} : null); S.swing = .02+q()*.04;
  } else if(S.groove==='shuffle'){
    S.swing = .26+q()*.1; S.hat = S.hat.map((_,s) => s%2===0 ? {vel:s%4===0?.7:.45} : (q()<.3 ? {vel:.2} : null));
  }
  if(S.groove==='beatless'){   // once a tape without drums; now its drums are simply sparse: a kick, a backbeat on three, hats on the beats
    S.groove = 'sparse'; S.kick = new Array(16).fill(0); S.kick[0] = 1; if(q()<.6) S.kick[10] = .6;
    S.snare = new Array(16).fill(0); S.snare[8] = .8; S.hat = S.hat.map((_,s) => s%4===0 ? {vel:.5} : null);
  }
  S.beatless = false;
  // which slices of found sound a tape uses, and how: a separate stream so tape codes keep their sound
  const w = mulberry32(seed ^ 0x7f4a7c15);
  for(const v of S.voice){ v.clip = w(); v.at = w(); v.mode = ['whole','whole','whole','reverse','chop'][(w()*5)|0]; }
  const ladDeg = []; for(let o=0;o<2;o++) for(const p of pent) ladDeg.push(p+7*(o+leadOct));
  ladDeg.push(7*(2+leadOct));
  // Jungle tapes: the band plays rhythms that belong with the break. A bar of the band is two bars of the break, so a step of the band is an eighth of the break
  // and a half step ("late") is one of its sixteenths; the band plays these tapes straight, without swing, so that the two fall together.
  //   bass    either locked to the break: a note on each of its kicks, some cut short where a snare falls; or one of seven written lines: three-three-two, a long
  //           note and pushes, a rolling line, stabs, a dub line, a line that leaves the downbeat to the kick, two long notes. B has another line than A
  //   chords  pads (where a section plays them short) and the recorded chords strike on a skank, three-three-two, rave stabs, a sixteenth ahead of the beat,
  //           in the gaps the break leaves after its hits, or with its snares
  //   tune    its one-bar cell has a three-three-two rhythm; B's tune, set against it, has long notes placed off the beat or a syncopated run
  const JBASS = {
    tresillo:['three-three-two',[[0,6,0],[6,6,0],[12,4,0],[16,6,0],[22,6,12],[28,4,7]]],
    push:['a long note, then notes pushed a sixteenth ahead of the beat',[[0,10,0],[12,4,0],[19,3,0],[22,6,0],[28,4,12]]],
    roll:['a rolling line',[[0,4,0],[6,2,0],[8,4,0],[14,2,12],[16,4,0],[22,2,0],[24,4,0],[30,2,7]]],
    stab:['short stabs between the drum hits',[[0,3,0],[4,2,0],[11,3,12],[16,3,0],[20,2,0],[27,5,7]]],
    dub:['one long note and a three-note answer at the end of the bar',[[0,14,0],[20,3,0],[23,3,0],[26,6,7]]],
    skip:['starting off the downbeat, which is left to the kick',[[3,3,0],[6,6,0],[14,2,12],[16,3,0],[22,6,0],[29,3,7]]],
    two:['two long notes a bar, the second one early',[[0,12,0],[14,14,0],[28,4,7]]]};
  const JCHORD = {skank:['an offbeat skank',[2,6,10,14]], tresillo:['three-three-two',[0,3,6,8,11,14]], rave:['rave stabs',[0,3,6,11]], after:['stabs after the beat',[3,6,11,14]], pushed:['stabs a sixteenth ahead of the beat',[3.5,7.5,11.5,15.5]], sparse:['two stabs a bar',[3,11]]};
  function jungleBand(){
    const jq = mulberry32(seed ^ 0x27d4eb2f), jp = a => a[(jq()*a.length)|0], sm = S.drums.sm;
    // what the break has on each of its sixteenths, over the two bars of it that a section starts from
    const slots = (bi,o) => { const KN = BRK[bi][7], nb = BRK[bi][3]; return Array.from({length:32}, (x,i) => KN[((o+(i>>4))%nb)*16+(i&15)]); };
    const kA = slots(sm.bi,0), kB = sm.biB!==undefined ? slots(sm.biB,0) : slots(sm.bi,1), s0 = drums0.sm, kA0 = slots(s0.bi,0), kB0 = s0.biB!==undefined ? slots(s0.biB,0) : slots(s0.bi,1);   // (kA0, kB0: the tape's own breaks)
    const toPat = hits => { const p = new Array(16).fill(null); for(const [at,len,off] of hits) p[at>>1] = {off, len:len/2, vel:at===0 ? 1 : .8, late:(at&1)*.5}; return p; };
    const locked = (K,q,pk) => { const ks = []; K.forEach((c,i) => { if(c==='K' && (!ks.length || i-ks[ks.length-1]>=3)) ks.push(i); });
      if(ks.length<3) return null;
      return toPat(ks.map((at,i) => { const next = i+1<ks.length ? ks[i+1] : 32, sn = K.findIndex((c,j) => j>at && c==='S'), end = Math.min(next,sn>at && q()<.5 ? sn : 99,at+12);
        return [at,Math.max(2,end-at-(end===next ? 1 : 0)),i && i===ks.length-1 ? pk([0,7,12]) : i && q()<.2 ? 12 : 0]; })); };
    const bass = (kind,K,or,q=jq,pk=jp) => { const p = kind==='lock' ? locked(K,q,pk) : null, k = kind==='lock' ? or : kind; return p ? {kind:'lock', text:'locked to the break: a note on each of its kicks', pat:p} : {kind:k, text:JBASS[k][0], pat:toPat(JBASS[k][1])}; };
    let bA = bass(jp(['lock','lock','lock','tresillo','push','roll','stab','skip']),kA0,'tresillo'), bB = bass(jp(['dub','two','lock','skip','push','dub'].filter(k => k!==bA.kind)),kB0,'dub');
    if(M.bassP || M.drumK){ const q2 = mulberry32(seed ^ 0x5a8f1c33 ^ again(M.bassP|0) ^ Math.imul(M.drumK|0,0x85ebca6b)), p2 = a => a[(q2()*a.length)|0], all = ['lock','tresillo','push','roll','stab','skip','dub','two'];   // another line was asked for, or another break to lock to
      const ka = M.bassP ? other(all,bA.kind,M.bassP,0x5a8f1c33) : bA.kind, kb = M.bassP ? other(all.filter(k => k!==ka),bB.kind,M.bassP,0x1c5a8f33) : bB.kind;
      bA = bass(ka,kA,ka==='tresillo' ? 'roll' : 'tresillo',q2,p2); bB = bass(kb,kB,bA.kind==='dub' ? 'two' : 'dub',q2,p2); }
    S.bassPat = bA.pat; S.bassPatB = bB.pat;
    if(S.bridge!=='halftime' && S.bridge!=='pedal') S.bassPatX = bA.pat;
    // chords: written rhythms, and two that are read off the break
    const gaps = K => { const out = []; for(let i=2;i<32;i++) if(K[i]!=='K' && K[i]!=='S' && (K[i-1]==='K' || K[i-1]==='S') && (!out.length || i-out[out.length-1]>=6)) out.push(i); return out.length>=2 ? out.slice(0,4).map(i => i/2) : null; };
    const onSn = K => { const out = []; K.forEach((c,i) => { if(c==='S' && (!out.length || i-out[out.length-1]>=6)) out.push(i); }); return out.length>=2 ? out.slice(0,4).map(i => i/2) : null; };
    const chord = (K,not,pk=jp,kind) => { const k = kind || pk(['skank','skank','tresillo','rave','after','pushed','sparse','gaps','gaps','snare'].filter(x => !not.includes(x))), read = k==='gaps' ? gaps(K) : k==='snare' ? onSn(K) : null;
      return read ? {kind:k, text:k==='gaps' ? 'in the gaps the break leaves after its hits' : 'with the break\'s snares', at:read} : {kind:k==='gaps' || k==='snare' ? 'skank' : k, text:JCHORD[k==='gaps' || k==='snare' ? 'skank' : k][0], at:JCHORD[k==='gaps' || k==='snare' ? 'skank' : k][1]}; };
    let cA = chord(kA,[]), cB = chord(kB,[cA.kind]), cR = chord(kA,[cA.kind,cB.kind,'tresillo','pushed']);
    const CK = ['skank','tresillo','rave','after','pushed','sparse','gaps','snare'];
    if(M.padP){ const ka = other(CK,cA.kind,M.padP,0x2e1b2138), kb = other(CK.filter(k => k!==ka),cB.kind,M.padP,0x212e1b38); cA = chord(kA,[],jp,ka); cB = chord(kB,[],jp,kb); }
    if(M.chdP) cR = chord(kA,[],jp,other(CK.filter(k => k!=='tresillo' && k!=='pushed'),cR.kind,M.chdP,0x4d2c6dfc));
    S.padPulse = cA.at; S.padPulseB = cB.at;
    // the tune: a three-three-two cell with the contour the tape already had, a phrase grown from it, and B set against it
    const JRH = [[0,3,6,8,11,14],[0,3,6,12],[0,6,11,14],[3,6,8,14],[0,3,8,11],[0,3,6,11],[6,8,11,14],[0,6,8,14],[0,3,6,8],[3,6,11,14]];
    const tq = M.tune ? mulberry32(seed ^ 0x27d4eb2f ^ again(M.tune)) : jq, tp = a => a[(tq()*a.length)|0];   // (another melody, when one was asked for)
    const rhA = tp(JRH), JA = withRng(tq,() => mf({rh:rhA, mv:rhA.map((x,i) => i ? (A.base.mv[i]!==undefined ? A.base.mv[i] : tp([-2,-1,-1,1,1,2])) : 0), start:A.base.start}));
    S.motifs = {A:JA, B:withRng(tq,() => mf(JA.base)), C:new Array(32).fill(null)};
    S.phr = phrase(S.motifs,S.chords,S.chordBars,tq,JRH.filter(x => x.length<=4)); S.form = S.phr.form;
    tuneB(JA.base,tq,tq,[[0,6],[0,11],[3,8],[0,6,11],[3,11],[0,14],[6,14],[3,14]],[[0,3,6,8,11,14],[0,2,3,6,8,11],[0,3,6,8,10,11],[0,3,5,6,11,14]]);
    S.jb = {bass:bA.text, bassB:bB.text, pad:cA.text, padB:cB.text, chd:cR.text, chdAt:cR.at, cell:rhA};
  }
  const drums0 = makeDrums(S,seed);   // the tape's own drums: what kind they are and which break, whatever is then changed
  if(M.drumP){ const gq = mulberry32(seed ^ 0x3243f6a8 ^ again(M.drumP)), gp = a => a[(gq()*a.length)|0];   // new patterns: a new kick line, backbeat and hats to build the grooves from
    S.kick = new Array(16).fill(0); for(const s of gp([[0,10],[0,7,10],[0,3,10],[0,8,10],[0,6,9],[0,10,11],[0,5,8,13],[0,6,10],[0,3,9,14],[0,10,13]])) S.kick[s] = s===0 ? 1 : .8;
    S.snare = new Array(16).fill(0); if(gq()<.25) S.snare[8] = 1; else { S.snare[4] = 1; S.snare[gp([12,12,13])] = 1; } if(gq()<.5) S.snare[gp([7,9,15])] = .3;
    const hs = gp(['8','8','16','off','broken']); S.hat = new Array(16).fill(null);
    for(let s=0;s<16;s++){ if(hs==='8' && s%2===0) S.hat[s] = {vel:s%4===0 ? .8 : .5}; if(hs==='16') S.hat[s] = {vel:[.7,.3,.5,.3][s%4]}; if(hs==='off' && s%4===2) S.hat[s] = {vel:.8}; if(hs==='broken' && gq()<.7) S.hat[s] = {vel:[.6,.25,.45,.3][s%4]}; }
    if(gq()<.35) S.hat[14] = {vel:.7, open:true}; }
  if(M.drumK){ const dq = mulberry32(seed ^ 0x19f3c1a5 ^ again(M.drumK)); S.kickTune = 42+dq()*14; S.snareTone = 1300+dq()*900; S.hatCut = 5500+dq()*3000; }   // another kit: its tuning
  S.drums = M.drumP || M.drumK ? makeDrums(S,seed,{part:M.drumP|0, shift:M.drumK|0, brk:drums0.brk, bi:drums0.sm ? drums0.sm.bi : undefined}) : drums0;
  S.jungle = S.drums.brk==='jungle';
  if(S.jungle){ const nq = mulberry32(seed ^ 0x6c8e9cf5), np = a => a[(nq()*a.length)|0];   // jungle tapes have jungle names; atmospheric ones their own kind
    S.title = atm ? np(['Deep','Liquid','Blue','Lunar','Aquatic','Distant','Weightless','Astral','Pacific','Nocturnal','Amber','Silver','Tropic','Hidden'])+' '+np(['Horizon','Tides','Orbit','Lagoon','Skyline','Currents','Transit','Mirage','Monsoon','Aurora','Canopy','Latitude','Vapour','Reef'])+np(['','','',' Suite',' (Part 2)',' (Dawn Mix)'])
      : np(['Rude','Rolling','Darkside','Raw','Tearing','Heavy','Junglist','Ruff','Wicked','Hardstep','Inner City','Late Night','Pirate','Concrete'])+' '+np(['Pressure','Massive','Selector','Rewind','Riddim','Rollers','Science','Soundboy','Champion','Sensi','Breaks','Chopper','Tekniq','Signal'])+np(['','',' (VIP)',' Dub',' \'93',' \'94',' \'95',' (Remix)']); }
  if(S.jungle){ S.swing = 0; if(!atm) jungleBand(); }
  addBridges(S, deg, shape, ladDeg, seed);
  S.fx = makeFx(seed);
  S.featPick = mulberry32(seed ^ 0x1e35a7bd)();   // which recording the tape features
  if(S.jungle){ const v = mulberry32(seed ^ 0x4f1bbcdc)(); S.bpm = atm ? 75+((v*8)|0) : 70+((v*19)|0); }   // 140 to 176 beats a minute for the drums (150 to 164 on atmospheric tapes); the band plays at half that
  const iq = mulberry32(seed ^ 0x45d9f3b1);   // four tapes in ten open on a single note, held for four bars, before A begins
  S.intro = iq()<.4 || atm ? 4 : 0; S.introVoice = iq()<.6 || LEADK[S.leadKind].sus===0 || atm ? 'pad' : 'lead';
  // the tape's signature effect: which one, which layers it sits on in A and in B, and how
  const xq = mulberry32(seed ^ 0x510e527f), xp = a => a[(xq()*a.length)|0], xk = xp(['flanger','flanger','chorus','phaser','pingpong','deepverb']);
  const xc = {flanger:['pad','drum','chord','bell','lead'], chorus:['pad','lead','bass','chord','bell'], phaser:['pad','chord','bell','drum','lead'], pingpong:['lead','bell','chord','drum'], deepverb:['lead','drum','chord','bell','voice']}[xk];
  const xa = xp(xc), xr = xc.filter(k => k!==xa), xb = xp(xr), xb2 = xq()<.5 ? xp(xr.filter(k => k!==xb)) : null;
  S.sfx = {kind:xk, A:{on:[xa], mode:xp(['hold','hold','swell']), rate:.08+xq()*.22, depth:.65+xq()*.35, fb:.35+xq()*.3, time:xp([[3,3],[3,6],[2,4]])},
    B:{on:xb2 ? [xb,xb2] : [xb], mode:xp(['hold','throw','throw','swell']), rate:.35+xq()*.9, depth:.3+xq()*.4, fb:.2+xq()*.35, time:xp([[3,3],[4,4],[2,3],[6,6]])}};
  if(atm){ S.sfx.kind = ['deepverb','deepverb','pingpong','chorus'][(xq()*4)|0]; S.sfx.A.on = ['pad']; S.sfx.A.mode = 'hold'; S.sfx.B.on = S.sfx.kind==='chorus' ? ['pad','lead'] : S.sfx.kind==='deepverb' ? ['lead'] : ['drum','lead']; S.sfx.B.mode = 'hold'; if(S.sfx.kind==='deepverb') S.sfx.lim = .5; }   // a deep reverb is fed at half strength, and not by the break
  const vq = mulberry32(seed ^ 0x1f123bb5);   // on some tapes a choir sings the lead on "aah": throughout, or only in one kind of section
  S.lv = {mode:['none','none','none','none','none','none','always','always','b','a2'][(vq()*10)|0], pick:vq()};
  if(atm) S.lv.mode = S.lv.pick<.6 ? 'always' : 'b';
  // how the lead's pitch moves: a vibrato on every tape, deeper on some, over a slow drift; and on the rest one of three ways of being out of tune besides
  const lq = mulberry32(seed ^ 0x4cf5ad43), lpk = a => a[(lq()*a.length)|0], lmode = lpk(['vibrato','vibrato','unison','scoop','shadow']);
  S.lp = {mode:lmode, rate:.22+lq()*.7, depth:lmode==='vibrato' ? 18+lq()*24 : 6+lq()*8, rate2:.07+lq()*.2, drift:lmode==='unison' ? 9+lq()*12 : 3+lq()*4, spread:6+lq()*9, scoop:lpk([-70,-45,-30,35]), shadow:lpk([702,-1200,1200])+4, vib:(1.8+lq()*1)*(lmode==='vibrato' ? 1.3 : 1), vibR:.9+lq()*.25};
  // the third voice: bells, or on some tapes a distorted acid line or wobble bass instead
  const aq = mulberry32(seed ^ 0x6d2b79f5);
  const ai = (aq()*8)|0; S.alt = ['bell','bell','bell','acid','acid','wobble','wobble','wobble'][ai]; if(OPT.mid && ai===4) S.alt = 'mid'; if(S.alt==='acid' && !OPT.acid) S.alt = ai===3 ? 'bell' : 'wobble'; if(atm) S.alt = 'bell';   // (without the acid line, its tapes get bells, or the mid bass or a wobble)
  const mq = mulberry32(seed ^ 0x2b992ddf);   // the mid-range bass: which bass sample, how hot, where its filter sits and how it moves, how hard the second distortion is driven
  S.mid = {smp:['ub1','ub2','ub3','ub4','ub5','ub6','ub7','mbass','pbass'][(mq()*9)|0], hot:5+mq()*6, cut:520+mq()*900, q:1.4+mq()*2.6, rate:.1+mq()*.4, drive:3+mq()*4, oct:mq()<.5 ? 12 : 24};
  S.acid = {wave:aq()<.6 ? 'sawtooth' : 'square', cut:260+aq()*420, env:2.4+aq()*2.4, q:8+aq()*9, decay:.07+aq()*.12, drive:3.2+aq()*.8,
    steps:Array.from({length:16}, (x,i) => ({on:aq()<(i%4===0 ? .9 : .6), n:(aq()*5)|0, acc:aq()<.25, slide:aq()<.22}))};
  S.wob = {cut:150+aq()*150, depth:2.6+aq()*1.6, q:3+aq()*6, drive:2+aq()*.4, tri:aq()<.5, rates:Array.from({length:16}, () => [.5,1,1,2,2,2,3,4,4,6][(aq()*10)|0]),
    hits:[[[0,16,0]],[[0,8,0],[8,8,0]],[[0,6,0],[6,10,1]],[[0,12,0],[12,4,2]],[[0,4,0],[6,10,0]]][(aq()*5)|0],
    kind:['classic','reese','vowel','growl','fold','nasal'][(aq()*6)|0], shape:['sine','triangle','sine','triangle','down','up'][(aq()*6)|0], wide:18+aq()*20, ratio:[1,2,3,.5][(aq()*4)|0], idx:3+aq()*5};
  if(S.wob.kind==='nasal') S.wob.kind = 'reese';   // the nasal wobble was removed at the owner's wish: its tapes get the reese
  { const wq = mulberry32(seed ^ 0x13198a2e);   // what the wobble bass goes through after its distortion: always a chorus, and one thing that gives it a character
    S.wob.fx = {char:['body','phaser','comb'][(wq()*3)|0], f1:500+wq()*400, f2:1400+wq()*1200, ct:.0025+wq()*.0035, rate:.15+wq()*.25, scoop:wq()<.5 ? 1+((wq()*3)|0) : (wq(),0), wide:.002+wq()*.0015}; }
  // sections made only of samples: every tape has one, as a third bridge
  S.scale = S.mode.map(x => (S.root+x)%12);
  const z = mulberry32(seed ^ 0x2f0b4a3c), zp = a => a[(z()*a.length)|0];
  S.samp = {mel:zp(['kalimba','vibes']), pad:zp(['glass','bowed']), arp:zp([[0,4,8,12],[0,3,6,8,11,14],[0,2,4,6,8,10,12,14],[0,6,8,14]])};
  S.col = {a:z(), b:z(), c:z(), tone:z(), mel:z(), up:zp([1,1.5,2,.75]), rhythm:zp([[0,6,10],[0,3,8,11],[0,7,10],[0,4,8,12],[0,3,6,10,12]]), tick:zp([[1,0,1,1],[1,1,0,1],[1,0,0,1,0,1]])};
  S.X.sampler = {chords:S.chords, cb:S.chordBars, bassPat:S.bassPat, sampled:true};
  S.X.collage = {chords:S.chords, cb:S.chordBars, bassPat:S.bassPat, sampled:true};
  S.bridges.push(z()<.5 ? 'sampler' : 'collage');
  S.samp.bass = zp(['mbass','pbass','ub1','ub2','ub3','ub4','ub5','ub6','ub7']);   // a sampled bass: marimba, piano or one of the owner's seven
  S.bassSmp = z()<.75 && !atm ? S.samp.bass : '';       // three tapes in four play their bass line on it throughout
  { const ms = mulberry32(seed ^ 0x243f6a88), pk = a => a[(ms()*a.length)|0];   // the mid bass as a synthesiser, and the 808 bass: their own stream
    Object.assign(S.mid,{det:15+ms()*15, cut:900+ms()*1100, q:2+ms()*2, drive:3+ms()*2, div:pk([.5,1,2,3]), depth:.3+ms()*.5, sq:ms()<.6, barRamp:pk(['up','up','down','']),
      shapes:Array.from({length:8},() => pk(['down','down','up','yoi','flat','down'])), dbl:ms()<.5});
    const r8 = ms(); if(S.jungle && !atm && (S.alt==='mid' && S.mid.dbl || r8<.15)){ S.bassKind = '808'; S.bassSmp = ''; } }   // an 808 under a doubled mid bass, and on about one jungle tape in seven besides
  S.chd = {src:z(), rhythm:zp([[0],[0,8],[0,6,12],[0,3,6,10],[4,12],[0,10]]), strum:zp([0,.012,.03,.05]), up:z()<.5, fam:zp(['strum','held','u1','u2','u3','u4','u1','u2','u3','u4'])};   // the Chords layer: when it strikes, and which family of recorded chords it prefers
  S.chd.fix = fixI;   // on a tape built on one recorded chord: which
  if(S.jb) S.chd.rhythm = S.jb.chdAt;
  if(atm){ S.bassPat = new Array(16).fill(null); S.bassPat[0] = {off:0,len:10,vel:1}; S.bassPat[10] = {off:0,len:5,vel:.8}; S.bassPatB = new Array(16).fill(null); S.bassPatB[0] = {off:0,len:15,vel:1}; }   // a rolling sub: long notes on the chord's root
  // the song's length: the form at least twice round and about ninety bars, then a four-bar outro that is cut off at a random sixteenth of its last bar.
  // A tape that goes round only twice keeps two of its three bridges
  S.cycles = Math.max(2,Math.ceil(88/(S.macro.length*S.secBars))); S.endBars = S.cycles*S.macro.length*S.secBars; S.outro = 4; S.cut = 3+((iq()*11)|0);
  if(S.cycles<S.bridges.length) S.bridges = [S.bridges[0],S.bridges[iq()<.5 ? 1 : 2]];
  // "B into A": on about half the tapes whose form allows it, one bridge gives up its place, once, to a section that is B with A's parts coming in one after another.
  // Only where B comes before it and A or A' after
  { const bq = mulberry32(seed ^ 0xa54ff53a), mc = S.macro, nSec = S.cycles*mc.length, spots = [];
    for(let a=1;a<nSec-1;a++) if(mc[a%mc.length]==='X' && mc[(a-1)%mc.length]==='B' && ['A','A2'].includes(mc[(a+1)%mc.length])) spots.push(a);
    const u = bq(), v = bq(); S.baAt = spots.length && u<.5 ? spots[(v*spots.length)|0] : -1; }
  // the tape's two samples, one for A and one for B: each has its stretch of bars inside its section, half the section long, the same every time round
  // how the tape begins and how it ends, each one of several ways
  { const eq = mulberry32(seed ^ 0xd1310ba6), u = eq(), v = eq(), w = eq(), hasBrk = S.drums.brk!=='none' && !S.beatless;
    S.introKind = atm ? 'note' : u<.3 ? 'none' : u<.45 ? 'pickup' : u<.65 ? 'note' : u<.85 ? 'sample' : 'stabs';
    S.intro = S.introKind==='none' || S.introKind==='pickup' ? 0 : S.introKind!=='sample' && v<.35 ? 8 : 4;
    if(S.introKind==='stabs') S.introVoice = 'pad';
    const kinds = ['cut','cut','loop','loop','fade','echo','echo'].concat(hasBrk ? ['break','break'] : [], S.intro ? ['bookend'] : []);
    S.outroKind = kinds[(w*kinds.length)|0]; S.outro = S.outroKind==='loop' || S.outroKind==='fade' ? 8 : 4;
    if(S.outroKind!=='cut') S.cut = S.outroKind==='echo' ? 8 : 15; }   // only the plain ending stops at a random sixteenth; the others have their own moment
  { const sq = mulberry32(seed ^ 0x9b05688c), spot = () => ({from:((sq()*3)|0)*S.secBars/4, len:S.secBars/2}); S.featPickB = sq(); S.smpPlan = {A:spot(), B:spot()}; }
  // ---- the listener's changes, part by part. "Another" steps through the others in an order of the tape's own; a rewritten part draws from a stream of its own
  if(M.lead){ const LK = ['synth',...(OPT.flute ? ['flute'] : []),'pluck',...(OPT.whistle ? ['whistle'] : []),'reed','choir'], k = LK[(LK.indexOf(S.lv.mode==='always' ? 'choir' : S.leadKind)+M.lead)%LK.length];   // lead: the five instruments and the choir, in turn
    if(k==='choir') S.lv.mode = 'always'; else { if(S.lv.mode==='always') S.lv.mode = 'none'; S.leadKind = k; }
    if(S.introVoice==='lead' && LEADK[S.leadKind].sus===0) S.introVoice = 'pad'; }
  if(M.padK) setPad(other(['analog','organ','glass','felt','strings'],S.padKind,M.padK,0x68e31da4));
  if(M.padP){ const q = strm(0x2e1b2138,M.padP), pk = a => a[(q()*a.length)|0];   // pads: another way of playing the chords, and other strokes
    S.padRhythm = other(['held','pulse','swell','stab'],S.padRhythm,M.padP,0x7c9e15a3);
    if(!S.jb) S.padPulse = pk([[0,6,12],[0,8],[0,4,8,12],[0,3,6,10,12],[0,10],[0,3,6],[2,6,10,14],[0,6,11],[0,3,8,11]].filter(x => x.join()!==S.padPulse.join()));
    S.padRhythmB = S.padRhythm==='held' ? pk(['pulse','stab','swell']) : S.padRhythm==='swell' ? 'held' : pk(['held','held','swell']); }
  if(M.chdP){ const q = strm(0x4d2c6dfc,M.chdP), pk = a => a[(q()*a.length)|0];   // recorded chords: when they strike
    if(!S.jb) S.chd.rhythm = other([[0],[0,8],[0,6,12],[0,3,6,10],[4,12],[0,10],[0,3,6],[2,10],[0,6,11,14]].map(x => x.join()),S.chd.rhythm.join(),M.chdP,0x4d2c6dfc).split(',').map(Number);
    S.chd.strum = pk([0,.012,.03,.05]); S.chd.up = q()<.5; }
  if(M.chdK){ const FAM = ['strum','held','u1','u2','u3','u4'];   // recorded chords: another set of recordings; on a tape built on one recording, another recording of the same chord
    if(S.chd.fix>=0){ const same = CHORDS.map((c,i) => i).filter(i => CHORDS[i][3].join()===CHORDS[S.chd.fix][3].join()); S.chd.fix = same[(same.indexOf(S.chd.fix)+M.chdK)%same.length]; }
    else S.chd.fam = FAM[(FAM.indexOf(S.chd.fam)+M.chdK)%FAM.length]; }
  if(M.alt){ const V = [...['music box','mallet','glass','kalimba'].map(k => 'bell:'+k),...(OPT.acid ? ['acid:'] : []),...(OPT.mid ? ['mid:'] : []),...['classic','reese','vowel','growl','fold'].map(k => 'wobble:'+k)];   // third voice: the four bells, the acid line, the mid bass, the five wobbles
    const v = other(V,S.alt+':'+(S.alt==='bell' ? S.bellKind : S.alt==='wobble' ? S.wob.kind : ''),M.alt,0x1b56c4e9).split(':'); S.alt = v[0]; if(v[0]==='bell') setBell(v[1]); if(v[0]==='wobble') S.wob.kind = v[1]; }
  if(M.altP){ const q = strm(0x41c64e6d,M.altP), pk = a => a[(q()*a.length)|0];   // third voice: the bells' cycle, the acid line's steps, the wobble's notes and rates
    S.bellEvery = pk([2,3,4]); S.bellSeq = Array.from({length:pk([3,4,5,6,7])}, () => q()<.3 ? null : (q()*5)|0); if(S.bellSeq.every(v => v===null)) S.bellSeq[0] = 0; S.bellEveryB = S.bellEvery===3 ? pk([2,4]) : 3;
    S.acid.steps = Array.from({length:16}, (x,i) => ({on:q()<(i%4===0 ? .9 : .6), n:(q()*5)|0, acc:q()<.25, slide:q()<.22}));
    S.wob.rates = Array.from({length:16}, () => pk([.5,1,1,2,2,2,3,4,4,6])); S.wob.hits = pk([[[0,16,0]],[[0,8,0],[8,8,0]],[[0,6,0],[6,10,1]],[[0,12,0],[12,4,2]],[[0,4,0],[6,10,0]]]); }
  if(M.bassK){ const v = other(['sub','pluck','fuzz','808','mbass','pbass','ub1','ub2','ub3','ub4','ub5','ub6','ub7'],S.bassSmp || S.bassKind,M.bassK,0x3c2a91d7);   // bass: four synthesised sounds and nine sampled ones
    if(['sub','pluck','fuzz','808'].includes(v)){ S.bassSmp = ''; S.bassKind = v; } else S.bassSmp = v; }
  if(M.bassP && !S.jb){ const q = strm(0x5a8f1c33,M.bassP), pk = a => a[(q()*a.length)|0], N = () => new Array(16).fill(null), A = N(), B = N();   // bass: a new line for A, and B's set against it again
    if(atm){ const LA = [[[0,10],[10,5]],[[0,15]],[[0,7],[8,7]],[[0,12],[12,3]],[[0,6],[6,9]]], LB = [[[0,15]],[[0,8],[8,7]],[[0,11],[12,3]]], a = LA[M.bassP%LA.length], b = LB[M.bassP%LB.length]; for(const [s,l] of a) A[s] = {off:0,len:l,vel:s ? .8 : 1}; for(const [s,l] of b) B[s] = {off:0,len:l,vel:s ? .8 : 1}; }
    else { const was = S.bassPat.map((h,i) => h && h.off!==12 ? i : -1).filter(i => i>0).join(), set = other([[10],[6,10],[7,8],[10,14],[8],[3,10],[11],[6,12],[3,6,11],[4,10,14]].map(x => x.join()),was,M.bassP,0x5a8f1c33).split(',').map(Number);
      A[0] = {off:0,len:pk([3,6,8]),vel:1}; for(const st of set) A[st] = {off:q()<.25 ? 12 : q()<.2 ? 7 : 0, len:2, vel:.8};
      const moves = A.filter(Boolean).length>=3;
      if(moves){ B[0] = {off:0,len:pk([10,12,14]),vel:1}; if(q()<.5) B[14] = {off:pk([0,7]),len:2,vel:.7}; }
      else { B[0] = {off:0,len:3,vel:1}; for(const st of pk([[4,8,12],[3,6,10],[6,8,14],[4,10,12]])) B[st] = {off:pk([0,0,7,12]),len:2,vel:.75}; }
      S.bCon.bass = moves ? 'holds' : 'moves';
      if(S.bassKind==='octave') for(const P of [A,B]) for(const st of [2,6,10,14]) if(!P[st]) P[st] = {off:12,len:1.5,vel:.55}; }
    S.bassPat.splice(0,16,...A); S.bassPatB = B;   // (A's line is changed in place: the sample bridges play it too)
    if(S.bridge!=='halftime' && S.bridge!=='pedal') A.forEach((h,i) => S.bassPatX[i] = h); }
  return S;
}
/* three more bridge types, drawn from their own stream so tape codes keep their sound */
function addBridges(S, deg, shape, ladDeg, seed){
  const b = mulberry32(seed ^ 0x3c6ef372), bp = a => a[(b()*a.length)|0], root = S.root;
  const chordOn = d => {
    let pad = shape.map(o => { let m = deg(d+o); while(m>root+21) m-=12; while(m<root-5) m+=12; return m; });
    pad = openUp(pad,root+30);
    let bass = deg(d)-12; while(bass>47) bass-=12; while(bass<30) bass+=12;
    return {pad, bass, bell: pad.map(m => m+12)};
  };
  // the motive: the busier bar of the A melody, as scale degrees
  const A = S.motifs.A, half = h => A.slice(h*16,h*16+16).map((e,i) => e && {pos:i, d:ladDeg[e.idx], len:Math.min(e.len,(16-i)*.9), vel:e.vel}).filter(Boolean);
  let mot = half(0).length>=half(1).length ? half(0) : half(1);
  if(mot.length<2) mot = [{pos:0,d:ladDeg[3],len:3.6,vel:.9},{pos:4,d:ladDeg[4],len:1.8,vel:.8},{pos:6,d:ladDeg[5],len:1.8,vel:.8},{pos:8,d:ladDeg[3],len:5.4,vel:.9}];
  S.X = {};

  // 1 a sequence in the tape's own harmony: its own chord, moved along in parallel. Three kinds:
  //   down by fifths of the scale: the chord on one degree after another, every note inside the tape's scale;
  //   bodily by a fixed step (whole tones or minor thirds down, or whole tones up): exactly the same chord each time, wherever that leads, stopping one step short of home;
  //   up the scale by steps.
  // No key is borrowed and there are no dominants: nothing here leads anywhere by function, as nothing does in the rest of the tape.
  // The harmonic rhythm changes once on the way. The motive is not simply repeated on every chord: it is ornamented, turned over, played backwards, displaced or thinned,
  // and where the chords come twice as fast it is cut down to its head or played at double speed
  const sq = mulberry32(seed ^ 0x165667b1), sp = a => a[(sq()*a.length)|0], pc12 = x => ((x%12)+12)%12;
  const N = S.secBars, wide = N===16 ? 2 : 1, D7 = [0,1,2,3,4,5,6];
  const par = o => ({rt:pc12(deg(o)-root), b:pc12(deg(o)-root), pcs:shape.map(x => pc12(deg(o+x)-root)), loc:D7.map(k => pc12(deg(o+k)-deg(o)))});   // the tape's chord on a degree of its scale, and the scale as heard from there
  const plane = t => ({rt:pc12(deg(0)-root+t), b:pc12(deg(0)-root+t), pcs:shape.map(x => pc12(deg(x)-root+t)), loc:D7.map(k => pc12(deg(k)-deg(0)))});   // the tape's first chord moved bodily, its scale with it
  const sKind = sp(['fifths','fifths','plane','plane','rise']);
  let chain, lay, sName;
  if(sKind==='fifths'){ lay = sp([[2,2,2,2,2,2,4],[2,2,1,1,1,1,1,1,1,1,1,1,1,1],[1,1,1,1,1,1,1,1,1,1,1,1,2,2]]); chain = lay.map((x,k) => par(3*k)); sName = 'chords falling by fifths of the scale'; }
  else if(sKind==='plane'){
    lay = sp([[2,2,2,2,2,2,1,1,1,1],[1,1,1,1,2,2,2,2,2,2],[2,2,2,2,4,4],[4,4,2,2,2,2]]);
    const t = sp([-2,-2,-3,2]), n = lay.length;
    chain = lay.map((x,k) => plane(t*(k-n))); sName = 'parallel chords '+({'-2':'falling by whole tones', '-3':'falling by minor thirds', '2':'rising by whole tones'})[t];
  } else { lay = sp([[2,2,2,2,2,2,2,1,1],[1,1,2,2,2,2,2,2,2]]); chain = lay.map((x,k) => par(k)); sName = 'chords climbing the scale'; }
  const QUAL = {'4,7,10':'7', '3,7,10':'m7', '4,7,11':'maj7', '3,6,10':'m7b5', '3,7,11':'m(maj7)', '4,8,11':'maj7#5', '3,6,9':'dim7'};
  const mkc = c => {
    const pad = openUp(c.pcs.map(p => { let m = root+p; while(m>root+8) m -= 12; return m; }),root+30);
    let bass = root-12+c.b; while(bass>47) bass -= 12; while(bass<33) bass += 12;
    const q = QUAL[c.pcs.slice(1).map(p => pc12(p-c.rt)).join(',')] || '';
    return {pad, bass, bell:pad.map(m => m+12), root:(root+c.rt)%12, own:c.pcs.map(p => (root+p)%12), key:c.loc.map(x => (root+c.rt+x)%12), name:NOTE[(root+c.rt)%12]+q+(c.b!==c.rt ? '/'+NOTE[(root+c.b)%12] : '')};
  };
  const grid = [], segStart = new Array(N*2).fill(0);
  lay.forEach((L,k) => { segStart[grid.length] = L*wide; for(let i=0;i<L*wide;i++) grid.push(k); });
  // the motive, counted from the keynote below it, so that it can be set on any chord
  const baseDeg = 7*Math.floor(Math.min(...mot.map(e => e.d))/7), tonic = deg(baseDeg), rel = mot.map(e => ({pos:e.pos, rd:e.d-baseDeg, len:e.len, vel:e.vel}));
  const pitchOn = (c,rd) => { let m = tonic+((c.rt+5)%12)-5+c.loc[((rd%7)+7)%7]+12*Math.floor(rd/7); while(m>93) m -= 12; while(m<55) m += 12; return m; };
  const VAR = {
    plain:m => m,
    ornament:m => { const out = []; m.forEach((e,i) => { const nx = m[i+1], gap = (nx ? nx.pos : 16)-e.pos; if(gap>=4){ out.push({...e, len:Math.min(e.len,gap/2*.9)}); out.push({pos:e.pos+gap/2, rd:nx ? nx.rd+(e.rd<nx.rd ? -1 : 1) : e.rd+1, len:gap/2*.9, vel:e.vel*.8}); } else out.push(e); }); return out; },   // passing and neighbour notes in the gaps
    invert:m => m.map(e => ({...e, rd:2*m[0].rd-e.rd})),
    reverse:m => m.map((e,i) => ({...e, rd:m[m.length-1-i].rd})),                                                   // the same rhythm, the notes in reverse order
    displace:m => m.map((e,i) => i===Math.max(1,m.length>>1) ? {...e, rd:e.rd+7} : e),                              // one note thrown up an octave
    thin:m => m.filter((e,i) => i===0 || i===m.length-1 || e.pos%8===0).map((e,i,a) => ({...e, len:Math.min(((a[i+1] ? a[i+1].pos : 16)-e.pos)*.9,7)})),
    dimin:m => m.map(e => ({...e, pos:e.pos>>1, len:Math.max(.9,e.len/2)})).filter((e,i,a) => !i || e.pos!==a[i-1].pos),   // twice as fast, so it fits half a bar
    head:m => { const h = m.filter(e => e.pos<8); return h.length>=2 ? h : m.slice(0,2).map((e,i) => ({...e, pos:i*4, len:3.4})); },
    headInv:m => VAR.invert(VAR.head(m)),
    held:m => [{pos:0, rd:m[0].rd, len:14, vel:.85}]
  };
  const full = ['ornament','invert','displace','reverse','thin','ornament','invert'], frag = ['dimin','head','headInv','dimin','head'];
  for(const a of [full,frag]) for(let i=a.length-1;i>0;i--){ const j = (sq()*(i+1))|0; [a[i],a[j]] = [a[j],a[i]]; }
  const fl = new Array(N*16).fill(null), used = [];
  let nf = 0, ng = 0, prevK = '';
  const lay2 = (c,at,vk) => { used.push(vk); for(const e of VAR[vk](rel)){ const p = at+Math.round(e.pos); if(e.pos<16 && p<fl.length) fl[p] = {midi:pitchOn(c,e.rd), len:e.len, vel:e.vel}; } };
  let hb = 0;
  lay.forEach((L,k) => {
    const steps = L*wide*8, bars = steps>>4, at0 = hb*8, lastSeg = k===lay.length-1;
    for(let j=0;j<bars;j++){
      let vk = k===0 && j===0 ? 'plain' : lastSeg && bars>=2 && j===bars-1 ? 'held' : full[nf++%full.length];
      if(vk===prevK) vk = full[nf++%full.length];
      lay2(chain[k],at0+j*16,vk); prevK = vk;
    }
    if(steps%16) lay2(chain[k],at0+bars*16,frag[ng++%frag.length]);
    hb += L*wide;
  });
  const fb = new Array(16).fill(null); fb[0] = {off:0,len:6,vel:1}; fb[8] = {off:0,len:2,vel:.85,half:true}; fb[10] = {off:12,len:2,vel:.7};
  const turn = lay.findIndex(x => x!==lay[0]);
  S.X.fifths = {chords:chain.map(mkc), cb:1, lead:fl, bassPat:fb, grid, start:segStart, name:sName,
    desc:sName+': '+chain.map(c => mkc(c).name).join(' - ')+'. From chord '+(turn+1)+' the chords come '+(lay[turn]<lay[0] ? 'faster' : 'slower')+'. The motive: '+[...new Set(used)].map(v => ({plain:'as it is', ornament:'ornamented', invert:'upside down', reverse:'backwards', displace:'with a note thrown up an octave', thin:'thinned out', dimin:'at double speed', head:'cut to its head', headInv:'its head upside down', held:'one held note'})[v]).join(', ')};

  // 2 counterpoint: four bars of fugato (no stretto and no cadence: the next section is the arrival). There is one subject, the tape's motive, and four voices enter with it a bar apart: lead, bells, the pads as a single line, and the bass,
  // alternately on the keynote and a fifth (or fourth) away. A voice that has stated the subject goes on under the next entry with a countersubject, and after
  // that with held notes; both are chosen by the real intervals against what is sounding. After the four entries comes a stretto: the subject entering every half bar, at the interval at which it clashes least
  // with itself. A bar of cadence closes it. A sixteen-bar section does all of this again with the subject upside down
  const sh = (ladDeg[0]>=14 ? -7 : 7) - 7*S.bellOct/12;
  const NB = 4, ORDER = ['lead','bell','pad','bass'], FV = {}; for(const v of ORDER) FV[v] = new Array(NB*16).fill(null);   // four bars: one entry in each
  const meanOf = (m,off) => m.reduce((a,e) => a+deg(e.d+off),0)/m.length, leadMean = clamp(meanOf(mot,0),62,84), TARGET = {lead:leadMean, bell:leadMean>72 ? leadMean-9 : leadMean+7, pad:62, bass:43};
  const OCT = [-6,-5,-4,-3,-2,-1,0,1,2,3,4,5];   // a voice answers in its own register, however far away the entry it answers
  const nearTo = (list,t) => list.reduce((a,b) => Math.abs(deg(b)-t)<Math.abs(deg(a)-t) ? b : a);
  const fit = (m,cls,t) => { let best = cls, bd = 1e9; for(let k=-6;k<=5;k++){ const x = Math.abs(meanOf(m,cls+7*k)-t); if(x<bd){ bd = x; best = cls+7*k; } } return best; };   // the octave of a transposition that suits a voice
  const strong = m => [0,8].map(h => m.filter(e => e.pos>=h && e.pos<h+8)[0] || m.filter(e => e.pos<h+8).pop() || m[0]);   // the note that governs each half bar
  const LIM = {lead:[55,96], bell:[50,91], pad:[43,79], bass:[28,55]}, inRange = (v,m) => { while(m>LIM[v][1]) m -= 12; while(m<LIM[v][0]) m += 12; return m; };
  const place = (v,at,evs) => { for(const e of evs){ const p = at+Math.round(e.pos); if(p>=0 && p<NB*16) FV[v][p] = {midi:inRange(v,e.midi), len:e.len, vel:e.vel}; } };
  const state = (v,at,m,off,vel) => place(v,at,m.map(e => ({pos:e.pos, midi:deg(e.d+off), len:e.len, vel:e.vel*vel})));
  // The voices that go with the subject choose their notes by ear, as it were: by the real intervals, in semitones, against everything sounding at the time.
  // Thirds and sixths are best; fourths and fifths are hollow; an octave or unison adds no voice; whole tones and minor sevenths rub; the tritone more; semitones and major sevenths most
  const RUF = [.7,3,1,0,0,.35,1.6,.35,0,0,1,3];
  const soundAt = (p,but) => { const out = []; for(const w of ORDER) if(w!==but) for(let q=p;q>=Math.max(0,p-15);q--){ const e = FV[w][q]; if(e){ if(q+e.len>p) out.push(e.midi); break; } } return out; };
  const rub = (v,p0,midi,len) => { let c = 0; for(let q=0;q<len && p0+q<NB*16;q++){ const p = p0+q; for(const x of soundAt(p,v)) c += RUF[Math.abs(x-midi)%12]*(p%4===0 ? 1.5 : 1); } return c; };
  const lastOf = (v,p0) => { for(let q=p0-1;q>=Math.max(0,p0-24);q--) if(FV[v][q]) return FV[v][q].midi; return null; };
  const choose = (v,p0,len,avoid) => { const was = lastOf(v,p0); let best = 0, bs = 1e9;   // the degree, in the voice's own register, that sits best; a small pull towards the middle of the register and against standing still
    for(let dg=-28;dg<=42;dg++){ const m = deg(dg); if(m<LIM[v][0] || m>LIM[v][1] || Math.abs(m-TARGET[v])>9 || dg===avoid) continue;
      const sc = rub(v,p0,m,len)+Math.abs(m-TARGET[v])*.04+(m===was ? .5 : 0)+(was!==null && Math.abs(m-was)>7 ? .4 : 0); if(sc<bs){ bs = sc; best = dg; } }
    return best; };
  const counterTo = (v,at,m,off) => [0,8].forEach((h0,h) => { const p0 = at+h0+2, d1 = choose(v,p0,4);   // enters off the beat, then steps on, to whichever neighbour sits better
    place(v,at+h0,[{pos:2, midi:deg(d1), len:3.4, vel:.75}]);
    const up = rub(v,p0+4,inRange(v,deg(d1+1)),2), dn = rub(v,p0+4,inRange(v,deg(d1-1)),2), st = up<dn ? 1 : dn<up ? -1 : (h ? -1 : 1);
    place(v,at+h0,[{pos:6, midi:deg(d1+st), len:1.7, vel:.6}]); });
  const holdTo = (v,at,m,off) => [0,8].forEach(h0 => place(v,at+h0,[{pos:0, midi:deg(choose(v,at+h0,7)), len:7, vel:.6}]));   // a held note that completes the harmony of the half bar
  const clash = (m,dl) => { let c = 0; for(let s=0;s<8;s++){ const a = m.filter(e => e.pos<=s+8 && e.pos+e.len>s+8), b = m.filter(e => e.pos<=s && e.pos+e.len>s); for(const x of a) for(const y of b) c += RUF[Math.abs(deg(y.d+dl)-deg(x.d))%12]; } return c; };
  const bend = (m,off) => m.reduce((a,e) => a+Math.abs((deg(e.d+off)-deg(m[0].d+off))-(deg(e.d)-deg(m[0].d))),0);   // how far a transposition bends the subject's intervals
  const fugato = (m,b0) => {
    const ans = bend(m,3)<bend(m,4) ? 3 : 4;   // the answer: a fifth up, or a fourth where that keeps the subject's shape better in this scale
    ORDER.forEach((v,i) => { const off = i ? fit(m,i%2 ? ans : 0,TARGET[v]) : 0, at = (b0+i)*16;   // the four entries
      state(v,at,m,off,1); if(i>=1) counterTo(ORDER[i-1],at,m,off); if(i>=2) holdTo(ORDER[i-2],at,m,off); });
    return [0,ans]; };
  const subj = mot.map(e => { let dd = e.d; while(dd-mot[0].d>6) dd -= 7; while(dd-mot[0].d<-5) dd += 7; return {...e, d:dd}; });   // the subject: the motive with any octave leaps folded in, so that it can be sung in every voice
  const [dl1,ans1] = fugato(subj,0);
  S.X.counter = {chords:[chordOn(0)], cb:NB, v:FV, desc:'four bars of fugato on the tape\'s motive: lead, bells, pads and bass enter a bar apart, on the keynote and a '+(ans1===3 ? 'fourth' : 'fifth')+' away, each going on with notes chosen to sound well against the others'};

  // 3 drum solo: an eight-bar break over stretto entries of the motive in the bass. Three bars are grooves made for the tape, four are drawn from a stock of
  // solo patterns, and the last is a snare roll into falling toms
  const SOLO = [   // each: kick, snare (x accent, g ghost), toms (1 high to 4 low), hats (x, - soft, O open)
    ['x..x..x...x.....','....x.......x.g.','..............12','x.x.x.x.x.x.x...'],
    ['x.....x..x......','..g.x.g...g.x...','.............234','x.xxx.x.x.xxx.x.'],
    ['x...x...x...x...','..x...x...x...x.','................','xxxxxxxxxxxxxxxx'],   // double time
    ['x..x..x..x..x...','................','.1..2..3..4..4.4','................'],   // toms in threes over the kick
    ['x.......x.......','....g.g.....g.g.','1.2.....3.4.....','..x.x.x...x.x.x.'],
    ['x..x....x..x....','...x..x....x..x.','................','O.......O.......'],   // stop-time stabs
    ['x.x...x.x...x...','....x.....x...xx','................','x.-.x.-.x.-.x.-.'],
    ['x...............','....x..x..x..x..','..............34','x.x.x.x.x.x.x...'],   // the snare in dotted eighths
    ['x.....x.....x...','................','..12....12....12','x.-.x.-.x.-.x.-.'],   // tom pairs answering the kick
    ['x.x.....x.x.....','....xg.g....xg.g','................','..x.x.x...x.x.x.'],
    ['x..............x','..gg.gg.x.gg.gg.','................','x...x...x...x...'],   // a ghosted shuffle on the snare
    ['x...x...x...x...','................','1234123412341234','................'],   // toms running in sixteenths
    ['x......x.x......','....x.......x...','...1..2.....3.4.','x.x.-.x.x.x.-.x.'],
    ['x.xx............','....x.x.xxx.x.xx','................','........O.......'],   // a long snare break
    ['x.....x...x.....','....x.......x...','..1...........4.','xx.xxx.xxx.xxx.x'],
    ['..x...x...x...x.','g...g...g...g...','................','x.x.x.x.x.x.x.x.']    // kicks off the beat under a ghosted pulse
  ];
  const dk = new Array(128).fill(0), dsn = new Array(128).fill(0), dh = new Array(128).fill(null), dtm = new Array(128).fill(0);
  [0,2,5].forEach((at,br) => {
    const o = at*16;
    for(const s of bp([[0,10],[0,3,10],[0,7,10,11],[0,6,9],[0,3,6,11],[0,5,8,13]])) dk[o+s] = s ? .8 : 1;
    for(const s of bp([[4,12],[4,12],[4,11,12],[4,7,12],[2,4,12]])) dsn[o+s] = 1;
    for(let s=1;s<16;s+=2) if(!dsn[o+s] && b()<.3) dsn[o+s] = .22;                       // ghost notes
    for(let s=0;s<16;s++) dh[o+s] = (s%2===0 || b()<.45) ? {vel:[.7,.3,.5,.3][s%4]} : null;
    if(br){ const s0 = bp([12,13,14]); for(let s=s0;s<16;s++){ dtm[o+s] = 1+((s-s0+br)%4); dsn[o+s] = 0; dh[o+s] = null; } }   // short tom answers
  });
  const stock = SOLO.map((x,i) => i); for(let i=stock.length-1;i>0;i--){ const j = (b()*(i+1))|0; [stock[i],stock[j]] = [stock[j],stock[i]]; }
  [1,3,4,6].forEach((at,i) => { const [K,Sn,T,H] = SOLO[stock[i]], o = at*16;
    for(let s=0;s<16;s++){ if(K[s]==='x') dk[o+s] = s ? .85 : 1; if(Sn[s]==='x') dsn[o+s] = 1; else if(Sn[s]==='g') dsn[o+s] = .24; if(T[s]!=='.') dtm[o+s] = +T[s]; if(H[s]!=='.') dh[o+s] = {vel:H[s]==='-' ? .35 : .7, open:H[s]==='O'}; } });
  const roll = bp([6,8,10]), R0 = 112;                                                   // last bar: a snare roll into falling toms
  for(let s=0;s<roll;s++) dsn[R0+s] = .25+.65*s/roll;
  for(let s=roll;s<14;s++) dtm[R0+s] = 1+Math.min(3,Math.floor((s-roll)*4/(14-roll)));
  dk[R0] = 1; dk[R0+14] = 1; dsn[R0+14] = 1;
  for(const s of [0,4,8,12]) dh[R0+s] = {vel:.5};
  const down = 7*Math.floor(Math.min(...mot.map(e => e.d))/7), sbass = Array.from({length:64}, () => []), gap = bp([8,8,6]);
  const entry = (at,o,vel) => { for(const e of mot){ const p = at+e.pos; if(p>=58) continue; let m = deg(e.d-down+o)-12; while(m>60) m-=12; sbass[p].push({midi:m, len:Math.min(e.len,3.6), vel:vel*e.vel}); } };
  [[0,0,.8],[gap,4,.65],[gap*2,7,.6],[gap*3,4,.55]].forEach(a => entry(...a));           // each entry starts before the last has finished
  [[32,0,.8],[36,4,.65],[40,7,.6],[44,4,.55],[48,0,.6]].forEach(a => entry(...a));        // then twice as close
  S.X.solo = {chords:S.chords, cb:S.chordBars, k:dk, sn:dsn, h:dh, tom:dtm, bass:sbass, order:[[0,1,2,3,4,5,6,7],[4,1,6,3,0,5,2,7]]};

  // 4 rhythmic pedal: the bass drums on one note while lead and bells trade fragments of the two melodies in imitation
  const c = mulberry32(seed ^ 0x5bd1e995), cq = a => a[(c()*a.length)|0];
  const barOf = (M,h) => M.slice(h*16,h*16+16).map((e,i) => e && {pos:i, d:ladDeg[e.idx], vel:e.vel}).filter(Boolean);
  const cell = L => { let p = 0; return L.slice(0,4).map((e,i,a) => { const gap = a[i+1] ? Math.min(a[i+1].pos-e.pos,4) : 3, o = {pos:p, d:e.d, vel:e.vel, len:gap*.9}; p += gap; return o; }); };   // a melody's opening notes, drawn together
  const MB = S.motifsB.A, nb = barOf(MB,0).length>=barOf(MB,1).length ? barOf(MB,0) : barOf(MB,1);
  const ca = cell(mot), cb2 = nb.length>1 ? cell(nb) : cell(mot.slice().reverse().map((e,i) => ({...e, pos:i*2})));   // from the A melody and the B melody
  const put = (arr,at,cl,inv,off,vel) => { for(const e of cl){ const q = at+e.pos; if(q<64){ let m = deg((inv ? 2*cl[0].d-e.d : e.d)+off); while(m>96) m-=12; arr[q] = {midi:m, len:e.len, vel:vel*e.vel}; } } };
  const lag = cq([2,4,6]), dl = [0,1,2,3].map(() => new Array(64).fill(null)), dbl = [0,1,2,3].map(() => new Array(64).fill(null));
  [0,1,2,3].forEach(tr => {   // four bars, restated a step higher each time round
    put(dl[tr],0,ca,false,tr,.9); put(dbl[tr],8,ca,true,tr+sh,.7);                                   // the bells answer upside down
    put(dl[tr],16,cb2,false,tr,.9); put(dbl[tr],16+lag,ca,false,tr+sh,.7);
    put(dl[tr],32,ca,true,tr,.9); put(dbl[tr],32+lag,cb2,false,tr+sh,.7); put(dl[tr],40,cb2,false,tr,.85);
    put(dl[tr],48,ca,false,tr,.9); put(dbl[tr],50,ca,false,tr+sh,.7); put(dl[tr],56,ca,true,tr,.9); put(dbl[tr],58,ca,true,tr+sh,.7);   // last bar: an eighth apart
  });
  const pat = cq([[0,3,6,8,11,14],[0,2,4,6,8,10,12,14],[0,3,6,9,12,14],[0,4,6,10,12,14],[0,2,3,6,8,10,11,14]]), hi = pat[1+((c()*(pat.length-1))|0)];
  const db = new Array(16).fill(null); for(const st of pat) db[st] = {off:st===hi ? 12 : 0, len:1.5, vel:st ? .8 : 1};
  const progD = cq([[0,3,4,3],[0,5,3,0],[0,1,3,1],[0,4,6,4],[0,6,5,6]]).map(d => (deg(d+4)-deg(d)===6) ? (d+2)%7 : d);
  S.X.drive = {chords:progD.map(chordOn), cb:wide, bassPat:db, padHits:pat.filter((x,i) => i%2===0), lead:dl, bell:dbl};

  // each tape alternates its first bridge with one of these
  let extra = bp(S.beatless ? ['fifths','counter'] : ['fifths','counter','solo']);
  if(extra==='solo' && S.jungle) extra = 'fifths';   // no drum solo on a jungle tape, where the drums are a break: it gets the sequence
  if(c()<.25) extra = 'drive';
  const order = b()<.5;
  if(extra!=='fifths' && mulberry32(seed ^ 0x7ed55d16)()<.3) extra = 'fifths';   // about half the tapes have a sequence bridge
  S.bridges = extra==='fifths' || order ? [extra,S.bridge] : [S.bridge,extra];   // where a tape has them, they are its first bridge
}
/* events: every swoosh, stutter and thump on a tape is cut from one source sound, and each tape has its own */
/* drums. A tape has two grooves, for the A and the B sections, and each comes at three levels: light (kick, a rim click for a backbeat, a few hats),
   normal (four variants of the bar) and busy (four more). The B groove has its own kick line, often a rim click or a clap for a backbeat and a ride or
   thinned-out hats on top. On break tapes the busy level, or every level, is a breakbeat: one of seven two-bar funk-style patterns written for this page,
   and at its busiest that break runs at double time, cut into eighths and re-ordered the way jungle does it */
const BREAKS = [   // two bars each: kick, snare (x accent, g ghost), hats (x, - soft, O open)
  [['x.x.......xx....','....x..g.g..x..g','x.x.x.x.x.x.x.x.'],['..xx......x.....','....x..g.g....x.','x.x.x.x.x.O.x.x.']],   // a syncopated two-bar break with the snare pushed late in bar two
  [['x.x...x...x..x..','....x.......x...','x.xxx.xxx.xxx.xx'],['x.x...x..xx.....','....x.......x..g','x.xxx.xxx.xxx.xx']],   // tambourine sixteenths over a busy kick
  [['x.x...x...x..x..','....x..g.g.gx..g','xxxxxxxOxxxxxOxx'],['x.x...x...x..x..','....x..g.g.gx.gg','xxxxxxxOxxxxxxxO']],   // sixteenth hats and ghosted snare
  [['x.....x.x.......','....x.......x...','x.x.x.x.x.x.x.x.'],['x.....x.x.....x.','....x.....g.x...','x.x.x.x.x.x.x.O.']],
  [['x..x....x.x.....','....x..g....x.g.','x.x.x.x.x.x.x.x.'],['x..x....x.x..x..','....x..g....x...','x.x.x.x.x.x.O.x.']],
  [['x.........x.....','....x.......x...','x.xxx.x.x.xxx.x.'],['x.......x.x.....','....x.....g.x..g','x.xxx.x.x.xxx.x.']],   // a skipping two-step
  [['x..x..x...x.....','....x.....g.x.gx','x.x.x.x.x.x.x.x.'],['x..x..x.....x...','....x..g.g..x...','x.x.x.x.O.x.x.x.']]
];
const BRK = [   // sampled breaks: file, name, tempo, bars, where the sound starts in the file, level, the start of each sixteenth (s), and what is on it (K kick, S snare, h hat, - ringing on, . quiet)
  ["samples/brk-amen-brother-no-bass-note.mp3","amen brother",137.91,4,0.0,1.09,[0.0,0.1088,0.2148,0.3263,0.4325,0.5438,0.6647,0.7614,0.8824,0.9789,1.0884,1.1964,1.2974,1.414,1.5325,1.6315,1.7473,1.849,1.965,2.0666,2.1914,2.2841,2.4207,2.5016,2.6355,2.7192,2.8444,2.9367,3.0534,3.1542,3.2856,3.3718,3.4975,3.5893,3.7181,3.8068,3.9329,4.0244,4.1593,4.2419,4.3741,4.4594,4.5743,4.677,4.8036,4.8945,5.0068,5.112,5.2361,5.3296,5.4451,5.5471,5.657,5.7646,5.8834,5.9822,6.0952,6.2142,6.3013,6.4172,6.526,6.6348,6.7338,6.8523],"K-K-S-h-h-K-S-h-K-K-S-h-h-K-S-h-K-K-S-h-h-S-h-S-h-K-S-h-hSK---S-"],
  ["samples/brk-cold-sweat.mp3","cold sweat",112.5,1,0.0017,1.15,[0.0,0.1333,0.2844,0.4,0.5399,0.6667,0.8156,0.9491,1.0681,1.2,1.3235,1.4667,1.608,1.7333,1.8808,2.0143],"K-h-S-hSK-K-S-hS"],
  ["samples/brk-hot-pants.mp3","hot pants",114.3,2,0.0,0.99,[0.0,0.1312,0.2757,0.4267,0.5254,0.6562,0.8127,0.9404,1.0681,1.2132,1.3235,1.46,1.5673,1.7241,1.8431,1.9708,2.1014,2.2552,2.3829,2.5107,2.6355,2.7951,2.9141,3.0447,3.1637,3.3059,3.4162,3.5672,3.6862,3.8255,3.9445,4.0838],"K-hhS-hShSKhShKKKKhhShhSKKShKSKS"],
  ["samples/brk-its-a-new-day.mp3","its a new day",94.6,1,0.0109,1.03,[0.004,0.1626,0.3233,0.4797,0.6367,0.7968,0.9647,1.1139,1.2724,1.4311,1.5888,1.7803,1.8906,2.0653,2.2128,2.4015],"K.S.S.h.h.KKS-hK"],
  ["samples/brk-new-orleans.mp3","new orleans",116.4,2,0.0003,1.06,[0.0,0.1289,0.267,0.3866,0.5312,0.6443,0.7732,0.9021,1.0681,1.1598,1.3003,1.4175,1.5673,1.6753,1.8041,1.9592,2.0869,2.1907,2.3336,2.4485,2.5977,2.7062,2.8351,2.9639,3.0928,3.2216,3.3727,3.4794,3.6082,3.7442,3.8864,4.0258],"K-h-S---h-K-S--SK-K-S-----K--SKh"],
  ["samples/brk-sesame-street.mp3","sesame street",122.2,1,0.0006,0.97,[0.0,0.1227,0.2525,0.3309,0.505,0.6137,0.7576,0.8592,0.9985,1.1047,1.2481,1.3502,1.489,1.5957,1.7299,1.8412],"K-hSS-h.S-S-h-h-"],
  ["samples/brk-soul-pride.mp3","soul pride",145.3,4,0.0002,0.97,[0.0,0.1032,0.2065,0.3097,0.4441,0.5162,0.6194,0.7226,0.8649,0.9291,1.0565,1.1356,1.2742,1.3421,1.4716,1.5485,1.6893,1.755,1.8924,1.9615,2.0782,2.1679,2.2872,2.3744,2.4874,2.6064,2.6761,2.7873,2.888,2.9838,3.097,3.2003,3.303,3.4067,3.51,3.6132,3.7268,3.8197,3.9561,4.049,4.1593,4.2609,4.3566,4.4391,4.5423,4.6456,4.7804,4.852,4.9553,5.0585,5.1617,5.265,5.4044,5.4714,5.6105,5.6779,5.805,5.8844,6.0024,6.0908,6.2113,6.2973,6.4006,6.5038],"K---S---K-K-h-S-S-K-S-K-KKS-KS--K---S-KSSKK---S-----S-K-K-S-K---"],
  ["samples/brk-sweet-pea.mp3","sweet pea",122.7,1,0.0004,0.97,[0.0,0.1222,0.2525,0.3667,0.4876,0.6112,0.7488,0.8649,0.9868,1.1,1.2161,1.3447,1.4629,1.5892,1.7038,1.8337],"K-K.S-KSKSK-S-S."],
  ["samples/brk-tighten-up.mp3","tighten up",134.75,2,0.0001,0.99,[0.0,0.1113,0.2226,0.334,0.4557,0.5566,0.6679,0.7792,0.8905,1.0019,1.1132,1.2245,1.3351,1.4471,1.5615,1.6698,1.7763,1.8924,1.9998,2.115,2.2291,2.3377,2.449,2.5603,2.6761,2.7829,2.8942,3.0056,3.1173,3.2282,3.3379,3.4508],"S---S-------S-S-S-S-S---S---S-S-"]
];
/* nineteen more loops the owner supplied, switched off: they are not fetched and no tape draws them. To switch them on, move the rows back into BRK (which
   changes which break every tape draws) and put their MP3 files, which are kept out of the repository, back in samples/ */
const BRK_OFF = [
  ["samples/ubrk-01.mp3","loop 1",170.0,2,0.0001,0.46,[0.0,0.0882,0.1741,0.2647,0.3483,0.4412,0.5254,0.624,0.7053,0.8011,0.8766,0.9706,1.0565,1.1471,1.2307,1.3235,1.4077,1.5,1.5848,1.6765,1.7589,1.8529,1.936,2.0376,2.113,2.2146,2.2901,2.3824,2.4671,2.5588,2.6442,2.7353],"K-K.S.hSKKK-S-h-K-K-S-hSKSK-S-K-"],
  ["samples/ubrk-02.mp3","loop 2",170.0,2,0.0002,0.5,[0.0,0.0882,0.1712,0.2647,0.3454,0.4412,0.5254,0.6176,0.6995,0.7941,0.8766,0.9706,1.0536,1.1471,1.2307,1.3235,1.4135,1.5,1.5819,1.6765,1.7589,1.8529,1.936,2.0294,2.1101,2.2059,2.2941,2.3824,2.4642,2.5588,2.6442,2.7353],"K-h.S.h.K-K-S.h.K-K-S-h-K---S.K-"],
  ["samples/ubrk-03.mp3","loop 3",170.0,2,0.0001,0.49,[0.0,0.0882,0.1765,0.2647,0.3483,0.4412,0.5254,0.6176,0.6995,0.7941,0.8766,0.9706,1.0536,1.1471,1.2307,1.3235,1.4077,1.5,1.5848,1.6765,1.7589,1.8529,1.936,2.0294,2.113,2.2059,2.293,2.3829,2.47,2.5588,2.6413,2.7353],"K---S.h.K-K-S-h.K-K.K-S.S-SSK-S-"],
  ["samples/ubrk-04.mp3","loop 4",170.0,2,0.0,0.69,[0.0,0.0882,0.18,0.2647,0.3483,0.4412,0.5283,0.6176,0.7082,0.7941,0.8795,0.9706,1.0565,1.1471,1.2365,1.3235,1.4135,1.4977,1.5877,1.6765,1.7589,1.8529,1.9389,2.0294,2.1188,2.2059,2.293,2.3824,2.4729,2.5588,2.6558,2.7353],"K-K-S-K-S-K-S-SKKKK-S-K-S-K-S-K-"],
  ["samples/ubrk-05.mp3","loop 5",170.0,2,0.001,0.64,[0.0,0.0882,0.1741,0.2647,0.3483,0.4412,0.5254,0.6182,0.7024,0.7953,0.8795,0.9706,1.0536,1.1471,1.2307,1.3235,1.4077,1.5,1.5848,1.6765,1.7589,1.8529,1.936,2.0317,2.113,2.2059,2.2901,2.3824,2.4671,2.5588,2.6442,2.7371],"K-K-S-hhhSK-S-hhK-S-S-hhhSK-S-hh"],
  ["samples/ubrk-06.mp3","loop 6",170.0,2,0.0039,0.69,[0.0,0.0882,0.18,0.2647,0.3541,0.4412,0.5294,0.624,0.7059,0.8011,0.8853,0.9706,1.0594,1.1471,1.2365,1.3235,1.4164,1.5296,1.5877,1.6765,1.7647,1.8529,1.9592,2.0294,2.1159,2.2059,2.293,2.3824,2.4706,2.5588,2.6558,2.7353],"K-h-S--S-SK-K.S-KKK.S-K-K.S---h."],
  ["samples/ubrk-07.mp3","loop 7",170.0,2,0.0004,0.71,[0.0,0.0882,0.1765,0.2647,0.3483,0.4412,0.5254,0.6182,0.7024,0.7941,0.8766,0.9665,1.0536,1.1471,1.2307,1.3206,1.4251,1.5,1.5877,1.6765,1.7589,1.8529,1.936,2.0288,2.1159,2.2059,2.2901,2.3859,2.4642,2.5588,2.6413,2.7312],"K---S-hKh.hKS-hSK-h.S-hKh.hKS-hS"],
  ["samples/ubrk-08.mp3","loop 8",170.0,2,0.0007,0.69,[0.0,0.0882,0.1712,0.2647,0.3483,0.4412,0.5283,0.6153,0.7024,0.7924,0.8795,0.9706,1.0536,1.1471,1.2365,1.3235,1.4077,1.5,1.5848,1.6765,1.7618,1.8529,1.9389,2.0294,2.113,2.2059,2.2901,2.3824,2.47,2.5588,2.6413,2.7353],"K-h.S-hKhKK-S-h.K-h.S-K-h.S-h.K-"],
  ["samples/ubrk-09.mp3","loop 9",170.0,4,0.0,0.45,[0.0,0.0882,0.1741,0.2647,0.3454,0.4412,0.5254,0.6176,0.7024,0.8069,0.8824,0.9706,1.0536,1.1471,1.2278,1.3235,1.4077,1.5,1.5848,1.6765,1.7589,1.8529,1.9389,2.0294,2.113,2.2059,2.2941,2.3824,2.4671,2.5588,2.6413,2.7353,2.8235,2.9118,3.0,3.0882,3.1695,3.2647,3.3495,3.4412,3.5265,3.631,3.7065,3.7941,3.8777,3.9706,4.0519,4.1471,4.2318,4.3235,4.4089,4.5,4.583,4.6765,4.7601,4.8529,4.94,5.0294,5.1142,5.2059,5.2709,5.3824,5.4654,5.5588],"K-K.S-h-hSK-K.S-K-K.S-h-h---K.S----.S-h-hSK-K.S-K-K.S-h-h-K-K.S-"],
  ["samples/ubrk-10.mp3","loop 10",170.0,2,0.0029,0.46,[0.0,0.0882,0.1771,0.2647,0.3512,0.4412,0.5283,0.6176,0.7024,0.7941,0.8795,0.9706,1.0565,1.1471,1.2336,1.3235,1.4106,1.5,1.5877,1.6765,1.7618,1.8529,1.9418,2.0294,2.1159,2.2059,2.293,2.3824,2.47,2.5588,2.6471,2.7353],"K-K.S-h.h.K-S-h.K-h.S-h.h.K-h-K-"],
  ["samples/ubrk-11.mp3","loop 11",170.0,2,0.0007,0.51,[0.0,0.0882,0.1712,0.2647,0.3483,0.4412,0.5254,0.6153,0.7024,0.7924,0.8795,0.9706,1.0565,1.1471,1.2336,1.3235,1.4106,1.5006,1.5877,1.6765,1.7589,1.8529,1.9389,2.0288,2.1159,2.2059,2.293,2.3824,2.4671,2.5588,2.6442,2.7353],"K-K-S.hShSK-S.hKhSK-S.hKh-K-h-S."],
  ["samples/ubrk-12.mp3","loop 12",170.0,2,0.0012,0.64,[0.0,0.0882,0.1771,0.2647,0.3483,0.4412,0.5341,0.6153,0.7111,0.7895,0.8824,0.9706,1.0652,1.1471,1.2307,1.3235,1.4193,1.5,1.5935,1.6765,1.7618,1.8529,1.9447,2.0346,2.1188,2.2175,2.2901,2.3824,2.4758,2.5571,2.6529,2.7312],"K-h.S-hhKh--K.S-K-K.S-hhhhS-hhhS"],
  ["samples/ubrk-13.mp3","loop 13",170.0,2,0.0008,0.49,[0.0,0.0882,0.1771,0.2647,0.3512,0.4412,0.5283,0.6176,0.7024,0.7941,0.8795,0.9706,1.0536,1.1471,1.2336,1.3293,1.4077,1.5,1.5848,1.6765,1.7589,1.8529,1.9389,2.0259,2.1159,2.2059,2.2901,2.38,2.4671,2.5588,2.6442,2.7353],"K-h-S-h-h-K-S-hhh-K-S-hSh-KSS-h-"],
  ["samples/ubrk-14.mp3","loop 14",170.0,2,0.0011,0.52,[0.0,0.0882,0.1741,0.267,0.3512,0.4412,0.5283,0.6176,0.7024,0.7941,0.8795,0.9706,1.0565,1.1471,1.2336,1.3235,1.4077,1.5006,1.5877,1.6805,1.7618,1.8529,1.9418,2.0317,2.1159,2.2059,2.293,2.3824,2.4671,2.5588,2.6442,2.7353],"K-hKh-h-h-K-S-hShShKh-hShSK-h-S-"],
  ["samples/ubrk-15.mp3","loop 15",170.0,2,0.0012,0.7,[0.0,0.0882,0.1771,0.2647,0.3483,0.4412,0.5254,0.6153,0.7053,0.7924,0.8824,0.9706,1.0565,1.1471,1.2307,1.3235,1.4106,1.5,1.5877,1.6765,1.7618,1.8529,1.9389,2.0294,2.1159,2.2059,2.2901,2.3824,2.4671,2.5588,2.6471,2.7429],"K-K.S.hShS--h.S-K-h.S-K-h.S-h-Kh"],
  ["samples/ubrk-16.mp3","loop 16",169.85,2,0.0011,0.7,[0.0,0.0883,0.1771,0.2649,0.3483,0.4416,0.5254,0.6153,0.7053,0.7924,0.8824,0.9714,1.0565,1.1481,1.2307,1.3206,1.413,1.5013,1.5906,1.678,1.7618,1.8546,1.9447,2.0288,2.1195,2.2059,2.2961,2.3845,2.4671,2.5611,2.6471,2.7341],"K-K.S.hShSK-S.hS--K.S-KS-S-.S.hS"],
  ["samples/ubrk-17.mp3","loop 17",170.0,2,0.0002,0.48,[0.0,0.0882,0.1712,0.2647,0.3483,0.4412,0.5254,0.6153,0.7053,0.7924,0.8795,0.9706,1.0536,1.1471,1.2307,1.3235,1.4106,1.5,1.5848,1.6765,1.7589,1.8529,1.936,2.0259,2.1159,2.203,2.293,2.3824,2.4671,2.5588,2.6413,2.7371],"K-h.S-hShSK-S-hhK-K-S-hShSK-S-hS"],
  ["samples/ubrk-18.mp3","loop 18",170.0,2,0.0001,0.47,[0.0,0.0882,0.1765,0.2647,0.3512,0.4412,0.5254,0.6153,0.7024,0.7924,0.8795,0.9706,1.0536,1.1471,1.2307,1.3235,1.4106,1.4977,1.5848,1.6765,1.7589,1.8529,1.9389,2.0288,2.1159,2.203,2.2901,2.3824,2.4671,2.5588,2.6442,2.7341],"K---S-hShSK-S-hShSK-S-hShSK-S-hh"],
  ["samples/ubrk-19.mp3","loop 19",176.0,4,0.0004,0.69,[0.0,0.0852,0.1654,0.2557,0.3396,0.4261,0.5114,0.5979,0.6879,0.7692,0.8504,0.9375,1.0188,1.108,1.19,1.2784,1.3636,1.4512,1.5325,1.6196,1.7009,1.7898,1.8721,1.9602,2.0434,2.1307,2.2117,2.3011,2.3829,2.4716,2.5542,2.642,2.7254,2.8125,2.8938,2.983,3.0679,3.1534,3.2363,3.3234,3.4075,3.4946,3.5759,3.6648,3.7471,3.8352,3.9184,4.0057,4.0896,4.1761,4.258,4.3466,4.4321,4.517,4.6005,4.6875,4.7717,4.858,4.9488,5.0284,5.1136,5.1989,5.2796,5.3693],"K-K-S--SKSK-K-S--SKSK-h.S-K-h.S-K-h.S-SSKSK-h.S-K-h-S-S.S-S---S-"]
];
function makeDrums(S,seed,o){   // o: the listener's changes: a part number for new patterns, a shift to another break; the tape's own kind of drums and break are passed in
  const q = mulberry32(seed ^ 0x2c1b3c6d ^ (o ? Math.imul(o.part,0x9e3779b1) : 0)), qp = a => a[(q()*a.length)|0], Z = () => new Array(16).fill(0);
  const clone = b => ({k:b.k.slice(), sn:b.sn.slice(), h:b.h.map(x => x && {...x}), tom:b.tom.slice(), rim:b.rim.slice(), clap:b.clap.slice(), ride:b.ride.slice()});
  const base = {k:S.kick.slice(), sn:S.snare.slice(), h:S.hat.map(x => x && {...x}), tom:Z(), rim:Z(), clap:Z(), ride:Z()};
  const free = (b,s) => !b.k[s] && !b.sn[s] && !b.rim[s];
  const vary = (b,n) => { b = clone(b);
    for(let i=0;i<n;i++){
      const kind = qp(['kick','kick','ghost','ghost','hat16','open','air','push']), s = qp([3,6,7,9,11,13,14,15]), beat = qp([2,6,10,14]);
      if(kind==='kick'){ if(free(b,s)) b.k[s] = .65; }
      else if(kind==='ghost'){ if(free(b,s)) b.sn[s] = .22; }
      else if(kind==='hat16'){ b.h[beat] = b.h[beat] || {vel:.5}; b.h[beat+1] = {vel:.3}; }
      else if(kind==='open'){ b.h[beat] = {vel:.7, open:true}; }
      else if(kind==='air'){ const at = qp([4,8,12]); for(let j=1;j<4;j++) b.h[at+j] = null; }                     // a beat with the hats left out
      else { const ks = []; b.k.forEach((v,j) => { if(v && j>1) ks.push(j); }); if(ks.length){ const j = qp(ks); if(free(b,j-1)){ b.k[j-1] = b.k[j]; b.k[j] = 0; } } }   // a kick pushed a sixteenth early
    }
    return b; };
  // light: the kick on one and at most once more, the backbeat as a rim click, hats on the beats or the offbeats only
  const lighten = (b,off) => { const o = clone(b), k2 = b.k.findIndex((v,i) => v && i>=6);
    o.k = Z(); o.k[0] = 1; if(k2>0 && q()<.7) o.k[k2] = .7;
    o.sn = Z(); o.clap = Z(); o.rim = Z(); o.ride = Z(); o.tom = Z();
    for(let s=0;s<16;s++) if(b.sn[s]>=.5 || b.rim[s] || b.clap[s]) o.rim[s] = .8;
    o.h = o.h.map((x,s) => s%4===(off ? 2 : 0) ? {vel:.45} : null);
    return o; };
  // busy: more kicks and ghost notes, and the hats filled in to sixteenths
  const busier = b => { const o = vary(b,4); if(o.h.some(Boolean)) o.h = o.h.map((x,s) => x || {vel:.2}); const g = qp([7,9,15]); if(free(o,g)) o.sn[g] = .25; return o; };
  const alt = clone(base); alt.k = Z(); for(const s of qp([[0,10],[0,6,10],[0,7,8],[0,3,10,13],[0,8,11],[0,5,10],[0,3,6,11]])) alt.k[s] = s ? .8 : 1;
  const back = qp(['rim','rim','clap','snare']), topK = qp(['ride','ride','sparse','sixteenth','same']);
  if(back==='rim'){ alt.rim = alt.sn.map(v => v>=.5 ? .9 : 0); alt.sn = alt.sn.map(v => v>=.5 ? 0 : v); }
  else if(back==='clap') alt.clap = alt.sn.map(v => v>=.5 ? .8 : 0);
  if(topK==='ride'){ alt.h = alt.h.map(() => null); for(const s of [0,4,8,12]) alt.ride[s] = .7; for(const s of qp([[6,14],[2,10],[6],[3,11],[2,6,10,14]])) alt.ride[s] = .45; }
  else if(topK==='sparse') alt.h = alt.h.map((x,s) => s%4===2 ? {vel:.7} : null);
  else if(topK==='sixteenth') alt.h = alt.h.map((x,s) => ({vel:[.7,.25,.45,.25][s%4]}));
  const fill = (b,kind) => { b = clone(b);
    const cut = from => { for(let s=from;s<16;s++){ b.k[s] = 0; b.sn[s] = 0; b.h[s] = null; b.rim[s] = 0; b.clap[s] = 0; b.ride[s] = 0; } };
    if(kind==='snare'){ cut(12); for(let s=12;s<16;s++) b.sn[s] = .35+.2*(s-12); }
    else if(kind==='toms'){ cut(10); [1,1,2,2,3,4].forEach((tm,i) => { b.tom[10+i] = tm; }); }
    else if(kind==='long'){ cut(8); b.k[8] = 1; b.sn[8] = .9; b.sn[10] = .6; b.sn[11] = .5; [1,2,3,4].forEach((tm,i) => { b.tom[12+i] = tm; }); }
    else if(kind==='stabs'){ cut(12); b.k[12] = 1; b.sn[12] = .9; b.k[14] = 1; b.sn[14] = 1; }
    else if(kind==='air'){ cut(12); b.sn[15] = .7; }                                                              // a beat of nothing, then a pickup
    else if(kind==='hats'){ cut(12); b.k[12] = .8; for(let s=12;s<16;s++) b.h[s] = {vel:.3+.14*(s-12), roll:true}; }   // a hat roll in thirty-seconds
    else if(kind==='kicks'){ cut(12); b.k[12] = .8; b.k[13] = .6; b.k[14] = .9; b.sn[15] = .8; }
    else { cut(8); for(const s of [8,11,14]){ b.k[s] = .9; b.sn[s] = .8; } b.tom[15] = 4; }                         // 'threes': hits in dotted eighths
    return b; };
  // breaks
  const bu = q(), brk = o ? o.brk : S.atmos ? 'jungle' : bu<.35 ? 'none' : bu<.55 ? 'busy' : bu<.75 ? 'all' : 'jungle', pair = qp(BREAKS);   // jungle: the whole tape at double time
  const fromStr = ([K,Sn,H]) => { const b = {k:Z(), sn:Z(), h:new Array(16).fill(null), tom:Z(), rim:Z(), clap:Z(), ride:Z()};
    for(let s=0;s<16;s++){ if(K[s]==='x') b.k[s] = s ? .85 : 1; if(Sn[s]==='x') b.sn[s] = 1; else if(Sn[s]==='g') b.sn[s] = .24; if(H[s]!=='.') b.h[s] = {vel:H[s]==='-' ? .3 : H[s]==='O' ? .7 : (s%2 ? .35 : .6), open:H[s]==='O'}; }
    return b; };
  const bA = fromStr(pair[0]), bB = fromStr(pair[1]);
  // a break at double time: both of its bars inside one bar of the song, each cut into eight slices that can be re-ordered; a roll may take the last slice
  const ORD = [[0,1,2,3,4,5,6,7],[0,1,2,3,2,3,6,7],[0,1,0,1,4,5,6,7],[0,0,2,3,4,4,6,7],[4,5,2,3,0,1,6,7],[0,1,2,2,4,5,2,3],[0,1,2,3,4,5,4,5]];
  const fast = (o1,o2,roll) => { const out = {fast:true, k:new Array(32).fill(0), sn:new Array(32).fill(0), h:new Array(32).fill(null), tom:Z(), rim:Z(), clap:Z(), ride:Z()};
    [[bA,o1,0],[bB,o2,16]].forEach(([b,o,at]) => o.forEach((src,i) => { for(let j=0;j<2;j++){ out.k[at+i*2+j] = b.k[src*2+j]; out.sn[at+i*2+j] = b.sn[src*2+j]; out.h[at+i*2+j] = b.h[src*2+j]; } }));
    if(roll) [.3,.42,.56,.72].forEach((v,i) => { out.k[28+i] = 0; out.sn[28+i] = v; });
    return out; };
  const o1 = qp(ORD.slice(1)), o2 = qp(ORD.slice(1)), o3 = qp(ORD.slice(1));
  const jungleA = [fast(ORD[0],ORD[0]),fast(ORD[0],o1),fast(o2,ORD[0]),fast(o1,o3,true)], jungleB = [fast(o3,ORD[0]),fast(o2,o1),fast(ORD[0],o2,true),fast(o3,o3)];
  const nA = brk==='jungle' ? jungleA : brk==='all' ? [bA,bB,vary(bA,1),vary(bB,2)] : [base,vary(base,1),vary(base,2),vary(base,3)];
  const nB = brk==='jungle' ? jungleB : brk==='all' ? [bB,bA,vary(bB,1),vary(bA,2)] : [alt,vary(alt,1),vary(alt,2),vary(alt,3)];
  const A = {1:brk==='jungle' ? [jungleA[0]] : [lighten(nA[0],false),lighten(nA[1],true)], 2:nA, 3:brk==='none' ? [busier(nA[0]),busier(nA[1]),busier(nA[2]),busier(nA[1])] : jungleA};
  const B = {1:brk==='jungle' ? [jungleB[1]] : [lighten(nB[0],true),lighten(nB[1],false)], 2:nB, 3:brk==='none' ? [busier(nB[0]),busier(nB[1]),busier(nB[2]),busier(nB[1])] : jungleB};
  const big = ['long','toms','snare','threes'], small = ['stabs','air','hats','kicks','snare'], kinds = [qp(big),qp(big),qp(small),qp(small)];
  // sampled breaks. Each tape has one of the recorded breaks in BRK, or one for A and another for B, cut on every sixteenth. A pattern is a row of slots, 16 to the bar when the break
  // runs at the tape's own speed and 32 when it runs at double time (two bars of the break to one of the song). A slot holds a slice, or nothing: a true rest.
  // The slices are re-sequenced the way a break is played by hand: eighths swapped and repeated, a slice rolled (re-struck two to six times, the pitch sometimes
  // climbing), a beat pitched away, a slice turned backwards into the next beat, the downbeat stuttered, and rests cut in
  const bi0 = (q()*BRK.length)|0, bi = o && o.bi!==undefined ? (o.bi+o.shift)%BRK.length : bi0;
  const smKit = (bi,qp) => { const KN = BRK[bi][7], nb = BRK[bi][3], snare = Math.max(0,KN.indexOf('S')), seq = b => Array.from({length:16}, (x,i) => ({s:(((b%nb)+nb)%nb)*16+i}));
  const thin = b => seq(b).map((e,i) => (KN[e.s]==='K' || KN[e.s]==='S') && i%2===0 ? {...e, span:2} : null);   // light: only the kicks and snares that fall on eighths
  const chopOps = {
    swap:a => { const o = qp(ORD.slice(1)); return a.map((x,i) => a[o[i>>1]*2+(i&1)]); },
    roll:a => { const at = qp([6,10,12,14]); a[at] = {s:snare, r:qp([3,4,4,6]), span:2, pr:qp([0,0,1,-1,2])}; a[at+1] = null; return a; },
    pitch:a => { const sh = qp([-5,-3,3,5,7]), at = qp([4,8,12]); return a.map((e,i) => e && i>=at && i<at+4 ? {...e, p:sh} : e); },
    rest:a => { const at = qp([2,6,10,13]); a[at] = null; a[at+1] = null; return a; },
    back:a => { const at = qp([6,14]); a[at] = {s:(a[at-2] || a[0]).s, rev:true, span:2}; a[at+1] = null; return a; },
    stut:a => { const at = qp([8,12]), src = a[0]; for(let i=0;i<4;i++) a[at+i] = src && {...src}; return a; }
  };
  const chop = (a,n) => { a = a.slice(); for(let i=0;i<n;i++) a = chopOps[qp(['swap','swap','roll','roll','pitch','rest','back','stut'])](a); return a; };
  const one = (b,n) => ({n:16, ev:chop(seq(b),n)}), two = (b,n1,n2) => ({n:32, ev:[...chop(seq(b),n1),...chop(seq(b+1),n2)]});
  const rollEnd = len => { const out = []; for(let i=0;i<len;i+=2){ out.push({s:snare, r:i<len/2 ? 2 : 4, span:2, pr:i<len/2 ? 0 : 1, v:.6+.4*i/len}); out.push(null); } return out; };   // a fill: the snare re-struck faster and faster, climbing
  const smSet = (o,jun) => jun
    ? {1:[{n:32, ev:[...thin(o),...thin(o+1)]},{n:32, ev:[...thin(o+2),...thin(o+3)]}], 2:[two(o,0,0),two(o+2,0,1),two(o,0,0),two(o+2,1,0)], 3:[two(o,1,1),two(o+2,1,2),two(o,2,1),two(o+2,2,2)]}
    : {1:brk==='all' ? [{n:16, ev:thin(o)},{n:16, ev:thin(o+1)}] : null, 2:brk==='all' ? [one(o,0),one(o+1,0),one(o+2,1),one(o+3,1)] : null, 3:[two(o,0,0),two(o,0,1),two(o+2,1,0),two(o+2,1,2)]};
  return {set:o => smSet(o,brk==='jungle'), fills:() => [{n:32, ev:[...seq(0),...seq(1).slice(0,8),...rollEnd(8)]},{n:32, ev:[...chop(seq(0),1),...rollEnd(16)]},{n:16, ev:[...seq(0).slice(0,12),...rollEnd(4)]},{n:16, ev:[...seq(1).slice(0,8),...rollEnd(8)]}]}; };
  const kitA = smKit(bi,qp), sm = brk==='none' ? null : {bi, A:kitA.set(0), B:kitA.set(1), fills:kitA.fills()};
  // A and B can be cut from different breaks: on half the tapes with a recorded break, B has another of them, with its own fills. A' and the bridges keep A's
  const xq = mulberry32(seed ^ 0x4cf5ad43), xp = a => a[(xq()*a.length)|0], twoBrk = xq()<.5, biB = (bi+1+((xq()*(BRK.length-1))|0))%BRK.length;
  if(sm && twoBrk){ const kitB = smKit(biB,xp); sm.biB = biB; sm.B = kitB.set(0); sm.fillsB = kitB.fills(); }
  const fA = brk==='jungle' ? [base,vary(base,1)] : nA, fB = brk==='jungle' ? [alt,vary(alt,1)] : nB;
  const out = {A, B, fillsA:kinds.map((k,i) => fill(fA[i%2+(fA.length>2 ? 1 : 0)],k)), fillsB:kinds.map((k,i) => fill(fB[i%2+(fB.length>2 ? 1 : 0)],k)), back, top:topK, kinds, brk, sm};
  // The sequence bridge has drums of its own, unlike either groove. Its chords change every half bar, and each of four written patterns marks that in its
  // own way: four on the floor with open hats off the beat and claps; a kick on each chord and toms running down after it; a snare march with an accent on
  // each chord; a ride with a rim click in three-three-two. On a tape with a recorded break the bridge also takes another of the nine breaks than A or B
  const xs = mulberry32(seed ^ 0x7b1d3a65), xsp = a => a[(xs()*a.length)|0], bar0 = () => ({k:Z(), sn:Z(), h:new Array(16).fill(null), tom:Z(), rim:Z(), clap:Z(), ride:Z()});
  const XP = {
    floor:['four on the floor, open hats off the beat, claps',lvl => { const b = bar0(); for(const s of [0,4,8,12]) b.k[s] = s ? .8 : 1; for(const s of [4,12]) b.clap[s] = .7; for(const s of (lvl===1 ? [6,14] : [2,6,10,14])) b.h[s] = {vel:.7, open:true}; if(lvl===3) for(const s of [1,3,5,7,9,11,13,15]) b.h[s] = {vel:.3}; return b; }],
    toms:['a kick on each chord and toms running down after it',lvl => { const b = bar0(); b.k[0] = 1; b.k[8] = .9; b.tom[4] = 1; b.tom[6] = 2; b.tom[12] = 2; b.tom[14] = 4; if(lvl>1){ b.tom[13] = 3; b.rim[2] = .5; b.rim[10] = .5; } if(lvl===3){ b.tom[5] = 1; b.tom[7] = 3; b.tom[15] = 4; for(const s of [0,4,8,12]) b.h[s] = {vel:.5}; } return b; }],
    march:['a snare march with an accent on each chord',lvl => { const b = bar0(); b.k[0] = 1; b.k[8] = .9; for(const [s,v] of [[0,.8],[6,.6],[8,.8],[14,.6]]) b.sn[s] = v; if(lvl>1) for(const s of [2,3,10,11]) b.sn[s] = .3; if(lvl===3) for(const s of [4,5,7,12,13,15]) b.sn[s] = .22; return b; }],
    ride:['a ride with a rim click in three-three-two',lvl => { const b = bar0(); b.k[0] = 1; if(lvl>1) b.k[8] = .8; for(let s=0;s<16;s+=(lvl===1 ? 4 : 2)) b.ride[s] = s%4 ? .45 : .7; for(const s of [3,6,11,14]) b.rim[s] = .6; if(lvl===3){ b.k[10] = .6; for(const s of [1,5,9,13]) b.ride[s] = .3; } return b; }]};
  const xk = xsp(Object.keys(XP).filter(k => !(k==='floor' && S.groove==='steady'))), xv = lvl => { const b = XP[xk][1](lvl); return [b, {...b, k:b.k.map((v,i) => i===10 && !v && lvl>1 ? .55 : v)}]; };   // a second bar with one more kick
  out.X = {1:[XP[xk][1](1)], 2:xv(2), 3:xv(3)}; out.xName = XP[xk][0];
  if(sm){ const biB = sm.biB===undefined ? bi : sm.biB, rest = BRK.map((x,i) => i).filter(i => i!==bi && i!==biB), biX = xsp(rest), kitX = smKit(biX,xsp); sm.biX = biX; sm.X = kitX.set(0); sm.fillsX = kitX.fills(); }
  return out;
}
function makeFx(seed){
  const f = mulberry32(seed ^ 0x1b873593), fp = a => a[(f()*a.length)|0];
  return {
    kind:fp(['harmonic','bell','fifths','hollow','cluster']),   // which partials ring over the song's root
    noise:fp(['white','pink','dark','dust']),                    // the noise mixed into them
    mix:.2+f()*.45,                                              // tone against noise
    am:fp([0,0,7,11,17,26]),                                     // flutter inside the sound, Hz
    oct:fp([0,0,1]),
    q:1.2+f()*5,                                                 // how resonant the sweeps are
    span:.7+f()*.6,                                              // how far they travel
    bend:fp([0,.5,1,1.5]),                                       // octaves the pitch glides during a sweep
    curve:.6+f()*1.6,                                            // how late a swell blooms
    stut:fp([8,10,12,14,16,20]), stutAcc:fp([1,2,3]),
    thump:f(), thumpLen:.22+f()*.28, thumpDrop:1.3+f()*.8
  };
}

/* ---------- state ---------- */
let seed = 0, song = null, bpm = 80;
const vals = {wobble:55, dust:40, tone:62, space:60, rev:60, vol:80};
const enabled = {pad:true, chord:true, lead:true, bell:true, bass:true, drum:true, fx:true, voice:true, smp:true};
const forced = {}, MUSIC = ['pad','chord','lead','bell','bass','drum'];
let ovr = {}, LV = {};   // ovr: the listener's own levels, by block and layer ('3:lead' -> 0 to 3); LV: the levels of the bar being scheduled   // layers the listener holds on, over the arrangement
let act = {pad:false, lead:false, bell:false, bass:false, drum:false, chord:false};
let cur = act;   // what actually plays this bar (bridge sections override the arrangement)
let ctx = null, E = null, G = null, playing = false, timer = null;
let step = 0, nextTime = 0, arrRng = null, fxRng = null, uiQ = [], pendingSec = null, pendingBar = null, startBar = 0, ending = false, endAt = 0, radio = false, radioAt = 0, fadeTc = .07;   // radio: a new tape fades in every three minutes   // pendingBar: a bar to seek to at the next bar line; startBar: where playback starts
let keyNow = null;   // the scale under the chord now sounding: the tape's own, moved along with any chord that has been shifted bodily
// a bass fifth: over a chord that names its own notes, the chord's note nearest a fifth above the bass; elsewhere bent to the scale where the scale has no perfect one
const fifthOf = (m,off,ch) => off!==7 ? off : ch && ch.own ? ([7,6,8,5,9].find(o => ch.own.includes((m+o)%12)) || 12) : !keyNow || keyNow.includes((m+7)%12) ? 7 : keyNow.includes((m+6)%12) ? 6 : keyNow.includes((m+8)%12) ? 8 : 7;
function leadMidi(S,ch,ev){ return ev.midi+(ch.sh || 0); }   // the pitch of a melody note over a chord: it moves with the chord's bodily shift
const sour = (ch,m) => ch.pad.some(p => (((m-p)%12)+12)%12===1);
let focusPick = 0, focus = 'all';   // which layer carries the busy part for these four bars; the others drop to a background role

/* the light machine, for phones: there the reverb, a convolution, was two thirds of the work of the audio thread, and the sound broke up. In its place a network of
   delays: eight damped combs behind four all-pass stages, mixed to the two sides with different signs. ?light and ?full in the address choose by hand */
const LIGHT = /[?&]light\b/.test(location.search || '') || (!/[?&]full\b/.test(location.search || '') && matchMedia('(pointer: coarse)').matches);
function combReverb(rt,cut,lvl){   // rt: seconds to fall by 60 dB; cut: where the damping of the highs begins
  const inp = ctx.createGain(), out = ctx.createGain(), mg = ctx.createChannelMerger(2), nodes = [inp,out,mg]; inp.channelCount = 1; inp.channelCountMode = 'explicit'; out.gain.value = lvl;
  let x = inp;
  for(const t of [.0126,.01,.0077,.0051]){ const sum = ctx.createGain(), d = ctx.createDelay(.05), fb = ctx.createGain(), dry = ctx.createGain(), y = ctx.createGain(); d.delayTime.value = t; fb.gain.value = .5; dry.gain.value = -.5;
    x.connect(sum); sum.connect(d); d.connect(fb); fb.connect(sum); sum.connect(dry); dry.connect(y); d.connect(y); x = y; nodes.push(sum,d,fb,dry,y); }
  [.0329,.035,.0376,.04,.0419,.044,.0459,.0477].forEach((t,i) => { const d = ctx.createDelay(.2), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createGain(), r = ctx.createGain(); d.delayTime.value = t; f.type = 'highshelf'; f.frequency.value = cut; f.gain.value = -2.5; g.gain.value = Math.pow(10,-3*t/rt);   // a shelf only ever takes away, so the loop cannot grow
    l.gain.value = i&1 ? -1 : 1; r.gain.value = i&2 ? -1 : 1; x.connect(d); d.connect(f); f.connect(g); g.connect(d); d.connect(l); d.connect(r); l.connect(mg,0,0); r.connect(mg,0,1); nodes.push(d,f,g,l,r); });
  mg.connect(out); return {in:inp, out, nodes};
}
/* ---------- the machine: mix bus → wobbling tape delay → saturation → tone → out ---------- */
function buildEngine(){
  const AC = window.AudioContext || window.webkitAudioContext;
  const phone = matchMedia('(pointer: coarse)').matches;   // on a phone a larger output buffer: fewer dropouts, and nothing here needs a quick response
  try { ctx = new AC({latencyHint: phone ? 'playback' : 'interactive'}); } catch(_){ ctx = new AC(); }
  const e = {};
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (type,f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };

  e.pre = gain(.5);
  e.tape = ctx.createDelay(.2); e.tape.delayTime.value = .03;
  e.trem = gain(1);
  e.sat = ctx.createWaveShaper();
  const curve = new Float32Array(2048), k = 1.7;
  for(let i=0;i<2048;i++){ const x = i/1023.5-1; curve[i] = Math.tanh(k*x)/Math.tanh(k); }
  e.sat.curve = curve; e.sat.oversample = '2x';
  e.tone = ctx.createBiquadFilter(); e.tone.type='lowpass'; e.tone.Q.value=.5;
  e.hp = ctx.createBiquadFilter(); e.hp.type='highpass'; e.hp.frequency.value=35;
  e.comp = ctx.createDynamicsCompressor(); e.comp.threshold.value=-16; e.comp.ratio.value=3; e.comp.attack.value=.012; e.comp.release.value=.3;
  e.master = gain(0);
  e.an = ctx.createAnalyser(); e.an.fftSize = 1024;
  e.pre.connect(e.tape); e.tape.connect(e.trem); e.trem.connect(e.sat); e.sat.connect(e.tone);
  e.tone.connect(e.hp); e.hp.connect(e.comp); e.comp.connect(e.master); e.master.connect(ctx.destination); e.master.connect(e.an);

  // wow, flutter and level drift
  e.wow1 = gain(0); e.wowO1 = osc('sine',.43); e.wowO1.connect(e.wow1); e.wow1.connect(e.tape.delayTime);
  e.wow2 = gain(0); e.wowO2 = osc('sine',.19); e.wowO2.connect(e.wow2); e.wow2.connect(e.tape.delayTime);
  e.flut = gain(0); osc('sine',6.7).connect(e.flut); e.flut.connect(e.tape.delayTime);
  e.drop = gain(0); osc('sine',.27).connect(e.drop); e.drop.connect(e.trem.gain);

  // reverb: decaying noise that darkens as it fades
  const len = LIGHT ? 1 : Math.floor(ctx.sampleRate*3.4), ir = ctx.createBuffer(2,len,ctx.sampleRate);
  for(let c=0;c<2;c++){ const d = ir.getChannelData(c); let lp = 0;
    for(let i=0;i<len;i++){ const t = i/len, a = .55-.47*t; lp += ((Math.random()*2-1)-lp)*a; d[i] = lp*Math.pow(1-t,2.4)*1.6; } }
  e.revIn = gain(1); e.revOut = gain(.5);
  if(LIGHT){ const cr = combReverb(4.5,9000,.1); e.revIn.connect(cr.in); cr.out.connect(e.revOut); }
  else { e.rev = ctx.createConvolver(); e.rev.buffer = ir; e.revIn.connect(e.rev); e.rev.connect(e.revOut); }
  e.revOut.connect(e.pre);

  // ping-pong echo with a dull feedback path
  e.dlyIn = gain(1); e.dL = ctx.createDelay(4); e.dR = ctx.createDelay(4);
  const fbF = ctx.createBiquadFilter(); fbF.type='lowpass'; fbF.frequency.value=2400;
  const fb1 = e.fb1 = gain(.6), fb2 = e.fb2 = gain(.62);
  const pL = ctx.createStereoPanner(); pL.pan.value=-.6; const pR = ctx.createStereoPanner(); pR.pan.value=.6;
  e.dlyOut = gain(.5);
  e.dlyIn.connect(e.dL); e.dL.connect(pL); pL.connect(e.dlyOut);
  e.dL.connect(fbF); fbF.connect(fb1); fb1.connect(e.dR); e.dR.connect(pR); pR.connect(e.dlyOut);
  e.dR.connect(fb2); fb2.connect(e.dL); e.dlyOut.connect(e.pre);

  // noise sources
  const nb = ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate), nd = nb.getChannelData(0);
  for(let i=0;i<nd.length;i++) nd[i] = Math.random()*2-1;
  e.noiseBuf = nb;
  e.noise = gain(0); e.noise.connect(e.tone);
  const hiss = ctx.createBufferSource(); hiss.buffer = nb; hiss.loop = true;
  const hHP = ctx.createBiquadFilter(); hHP.type='highpass'; hHP.frequency.value=1800;
  e.hiss = gain(0); hiss.connect(hHP); hHP.connect(e.hiss); e.hiss.connect(e.noise); hiss.start();
  const cb = ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate), cd = cb.getChannelData(0);
  for(let n=0;n<80;n++){ let p = (Math.random()*(cd.length-200))|0; const a = Math.pow(Math.random(),3), l = 12+((Math.random()*50)|0);
    for(let i=0;i<l;i++) cd[p+i] += (Math.random()*2-1)*a*(1-i/l); }
  const crk = ctx.createBufferSource(); crk.buffer = cb; crk.loop = true;
  const cBP = ctx.createBiquadFilter(); cBP.type='bandpass'; cBP.frequency.value=2600; cBP.Q.value=.4;
  e.crk = gain(0); crk.connect(cBP); cBP.connect(e.crk); e.crk.connect(e.noise); crk.start();
  e.hum = gain(0); osc('sine',50).connect(e.hum); const h2 = gain(.35); osc('sine',100).connect(h2); h2.connect(e.hum); e.hum.connect(e.noise);

  E = e; applyVals(0);
}

function applyVals(tc){
  if(!E) return;
  const now = ctx.currentTime, set = (p,v) => tc ? p.setTargetAtTime(v,now,tc) : p.setValueAtTime(v,now);
  const T = song || {wowAmt:1,wowRate:.43,tilt:1,echo:[3,4],echoFb:.6};
  const w = Math.min(1.6,vals.wobble/100*T.wowAmt), d = vals.dust/100, sp = vals.space/100;
  set(E.wowO1.frequency, T.wowRate); set(E.wowO2.frequency, T.wowRate*.44);
  set(E.fb1.gain, T.echoFb); set(E.fb2.gain, T.echoFb+.02);
  set(E.wow1.gain, .0024*w); set(E.wow2.gain, .0030*w); set(E.flut.gain, .00006*w); set(E.drop.gain, .07*w);
  set(E.hiss.gain, .035*d*d); set(E.crk.gain, .55*d); set(E.hum.gain, .004*d);
  set(E.tone.frequency, Math.min(18000,1200*Math.pow(10,vals.tone/100)*T.tilt));
  set(E.revOut.gain, .85*vals.rev/100); set(E.dlyOut.gain, .7*sp);   // the echo and the reverb each have a slider
  if(G && G.sfx && G.sfx.wet) set(G.sfx.wet.gain, .5*vals.rev/60);
  if(playing) set(E.master.gain, Math.pow(vals.vol/100,1.6));
  const s16 = 60/bpm/4; set(E.dL.delayTime, s16*T.echo[0]); set(E.dR.delayTime, s16*T.echo[1]);
}

/* per-song routing, so an old tape can fade out under a new one */
/* a tape's signature effect. One is picked for each tape and used as part of its A and B sections: on one layer in A, on another one or two in B, on all of those in A',
   and on the single note of an intro. Besides holding it on throughout, a section may throw it onto the last beat of each bar or let it rise through each four bars,
   and A and B set it differently: slow and deep in A, quicker and shallower in B. The bridges go without it. Its input is fed from the layers by one send each */
const SFXN = {flanger:'flanger', chorus:'chorus', phaser:'phaser', pingpong:'ping-pong echo', deepverb:'deep reverb'};
function buildSfx(g,S,gain){
  const kind = S.sfx.kind, F = {kind, send:{}, in:gain(1)}, osc = f => { const o = ctx.createOscillator(); o.frequency.value = f; o.start(); g.lfos.push(o); return o; };
  const pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; g.nodes.push(p); return p; }, delay = (max,t) => { const n = ctx.createDelay(max); n.delayTime.value = t; g.nodes.push(n); return n; };
  const tgt = (p,v,t) => p.setTargetAtTime(v,t,.08);
  if(kind==='flanger'){   // two short delays swept against each other, left and right, with feedback; mixed with the dry sound they comb it
    const dl = delay(.05,.004), dr = delay(.05,.004), fb = gain(.5), lfo = osc(.15), a = gain(.003), b = gain(-.003), out = gain(.8);
    F.in.connect(dl); F.in.connect(dr); dl.connect(fb); fb.connect(dl); lfo.connect(a); a.connect(dl.delayTime); lfo.connect(b); b.connect(dr.delayTime);
    const pl = pan(-.7), pr = pan(.7); dl.connect(pl); pl.connect(out); dr.connect(pr); pr.connect(out); out.connect(g.bus);
    F.set = (P,t) => { tgt(lfo.frequency,P.rate,t); tgt(a.gain,.0032*P.depth,t); tgt(b.gain,-.0032*P.depth,t); tgt(fb.gain,Math.min(.72,P.fb+.15),t); };
  } else if(kind==='chorus'){   // two longer delays, each wavering at its own rate, far left and far right
    const dl = delay(.08,.018), dr = delay(.08,.027), l1 = osc(.6), l2 = osc(.83), a = gain(.003), b = gain(.004), out = gain(.75);
    F.in.connect(dl); F.in.connect(dr); l1.connect(a); a.connect(dl.delayTime); l2.connect(b); b.connect(dr.delayTime);
    const pl = pan(-.85), pr = pan(.85); dl.connect(pl); pl.connect(out); dr.connect(pr); pr.connect(out); out.connect(g.bus);
    F.set = (P,t) => { tgt(l1.frequency,.35+P.rate,t); tgt(l2.frequency,.5+P.rate*1.3,t); tgt(a.gain,.0015+.004*P.depth,t); tgt(b.gain,.002+.005*P.depth,t); };
  } else if(kind==='phaser'){   // four all-pass filters in a row, swept together: against the dry sound they cut moving notches
    const lfo = osc(.2), m = gain(1500), out = gain(.9); let last = F.in;
    for(const f of [420,760,1300,2300]){ const ap = ctx.createBiquadFilter(); ap.type = 'allpass'; ap.frequency.value = f; ap.Q.value = .7; lfo.connect(m); m.connect(ap.detune); last.connect(ap); last = ap; g.nodes.push(ap); }
    last.connect(out); out.connect(g.bus);
    F.set = (P,t) => { tgt(lfo.frequency,P.rate,t); tgt(m.gain,900+1500*P.depth,t); };
  } else if(kind==='pingpong'){   // a clean echo thrown hard from side to side in time with the beat, over the drops as well
    const dl = delay(4,.3), dr = delay(4,.3), f1 = gain(.45), f2 = gain(.45), hp = ctx.createBiquadFilter(), out = gain(.55); hp.type = 'highpass'; hp.frequency.value = 350; g.nodes.push(hp);
    const pl = pan(-1), pr = pan(1); F.in.connect(hp); hp.connect(dl); dl.connect(pl); pl.connect(out); dl.connect(f1); f1.connect(dr); dr.connect(pr); pr.connect(out); dr.connect(f2); f2.connect(dl); out.connect(E.pre);
    F.set = (P,t) => { const s16 = 60/bpm/4; tgt(dl.delayTime,s16*P.time[0],t); tgt(dr.delayTime,s16*P.time[1],t); tgt(f1.gain,Math.min(.6,P.fb),t); tgt(f2.gain,Math.min(.6,P.fb),t); };
  } else {   // a much longer and darker room than the tape's own reverb
    if(!E.deepIR && !LIGHT){ const len = Math.floor(ctx.sampleRate*7), ir = ctx.createBuffer(2,len,ctx.sampleRate);
      for(let c=0;c<2;c++){ const d = ir.getChannelData(c); let lp = 0; for(let i=0;i<len;i++){ const x = i/len; lp += ((Math.random()*2-1)-lp)*(.4-.34*x); d[i] = lp*Math.pow(1-x,3)*2.2; } }
      E.deepIR = ir; }
    const hp = ctx.createBiquadFilter(), out = gain(.5*vals.rev/60); hp.type = 'highpass'; hp.frequency.value = 300; g.nodes.push(hp);
    F.in.connect(hp);
    if(LIGHT){ const cr = combReverb(9,6500,.07); hp.connect(cr.in); cr.out.connect(out); g.nodes.push(...cr.nodes); }
    else { const cv = ctx.createConvolver(); cv.buffer = E.deepIR; g.nodes.push(cv); hp.connect(cv); cv.connect(out); }
    out.connect(E.pre); F.wet = out;
    F.set = (P,t) => { tgt(hp.frequency,200+500*(1-P.depth),t); };
  }
  for(const [k] of LAYERS){ F.send[k] = gain(0); g.layers[k].connect(F.send[k]); F.send[k].connect(F.in); }
  return F;
}
/* set the effect for one bar: which layers feed it, how, and with which settings */
function applySfx(g,S,sec,t0,d,sb,only){
  const F = g.sfx; if(!F) return [];
  const P = inB(sec) ? S.sfx.B : S.sfx.A, on = only ? [only] : sec==='A' || sec==='O' ? S.sfx.A.on : inB(sec) ? S.sfx.B.on : sec==='A2' ? [...new Set([...S.sfx.A.on,...S.sfx.B.on])] : [];
  const mode = only ? 'hold' : P.mode, amt = mode==='swell' ? .25+.25*(sb%4) : 1;
  for(const k in F.send){ const p = F.send[k].gain;
    if(!on.includes(k)) p.setTargetAtTime(0,t0,.05);
    else if(mode==='throw'){ p.setTargetAtTime(0,t0,.02); p.setTargetAtTime(S.sfx.lim || 1,t0+12*d,.01); }   // only the last beat of the bar goes in
    else p.setTargetAtTime(amt*(S.sfx.lim || 1),t0,.06); }
  F.set(P,t0);
  return on;
}
function buildSongGraph(S){
  const g = {nodes:[], lfos:[], lastLead:0, lg:{}, fx:S.fx, ...material(S)};
  const gain = v => { const n = ctx.createGain(); n.gain.value = v; g.nodes.push(n); return n; };
  const send = (from,to,v) => { const s = gain(v); from.connect(s); s.connect(to); };
  g.layers = {};
  g.bus = gain(1);
  g.bf = ctx.createBiquadFilter(); g.bf.type='lowpass'; g.bf.frequency.value=20000; g.bf.Q.value=1.2;
  g.bh = ctx.createBiquadFilter(); g.bh.type='highpass'; g.bh.frequency.value=20;
  g.bus.connect(g.bh); g.bh.connect(g.bf); g.bf.connect(E.pre); g.nodes.push(g.bf,g.bh);
  g.fl = ctx.createDelay(.05); g.fl.delayTime.value = .008; g.flWet = gain(0); g.bf.connect(g.fl); g.fl.connect(g.flWet); g.flWet.connect(E.pre); g.nodes.push(g.fl); g.hold = 0;   // a swept delay beside the dry path: mixed in, it combs the music like a tape flanger
  g.leadPan = ctx.createStereoPanner(); const lpo = ctx.createOscillator(), lpg = gain(.45); lpo.frequency.value = .13; lpo.connect(lpg); lpg.connect(g.leadPan.pan); lpo.start(); g.lfos.push(lpo); g.nodes.push(g.leadPan);   // the lead drifts from side to side   // the music's dry path, gated by quick mutes
  g.meters = {};
  for(const [k] of LAYERS){ g.layers[k] = gain(enabled[k]?1:0); g.layers[k].connect(k==='fx'||k==='voice' ? E.pre : g.bus);
    const m = ctx.createAnalyser(); m.fftSize = 2048; g.layers[k].connect(m); g.meters[k] = m; g.nodes.push(m); }   // each layer's own output is metered, after its on/off switch
  g.leadPan.connect(g.layers.lead);
  g.padF = ctx.createBiquadFilter(); g.padF.type='lowpass'; g.padF.frequency.value=S.padCut; g.padF.Q.value=.8;
  const padF2 = ctx.createBiquadFilter(); padF2.type='lowpass'; padF2.frequency.value=S.padCut*1.6;
  const padL = ctx.createStereoPanner(), padR = ctx.createStereoPanner(), padD = ctx.createDelay(.05); padL.pan.value = -.75; padR.pan.value = .75; padD.delayTime.value = .013;   // pads spread wide: one side a few milliseconds late
  g.padF.connect(padF2); padF2.connect(padL); padL.connect(g.layers.pad); padF2.connect(padD); padD.connect(padR); padR.connect(g.layers.pad); g.nodes.push(g.padF,padF2,padL,padR,padD);
  const lfo = ctx.createOscillator(); lfo.frequency.value=.07; const lg = gain(S.padCut*.4); lfo.connect(lg); lg.connect(g.padF.frequency); lfo.start(); g.lfos.push(lfo);
  const dr = ctx.createOscillator(); dr.frequency.value=.11; g.drift = gain(5); dr.connect(g.drift); dr.start(); g.lfos.push(dr);
  const lm = ctx.createOscillator(); lm.frequency.value = S.lp.rate; g.leadMod = gain(S.lp.depth); lm.connect(g.leadMod); lm.start(); g.lfos.push(lm);                               // the lead's slow vibrato, in cents
  const lm2 = ctx.createOscillator(); lm2.type = 'triangle'; lm2.frequency.value = S.lp.rate2; g.leadMod2 = gain(S.lp.drift); lm2.connect(g.leadMod2); lm2.start(); g.lfos.push(lm2);   // and a slower one for its second oscillator alone
  g.acidIn = gain((S.alt==='wobble' ? S.wob.drive : S.acid.drive)/8);                                                                                                                         // acid line and wobble bass: distortion after their filters. The drive is set where a shut filter still comes through clean, then backed off a little
  const dist = ctx.createWaveShaper(), dcv = new Float32Array(4096), dhp = ctx.createBiquadFilter(), dtop = ctx.createBiquadFilter(), dout = gain(S.alt==='wobble' ? .2 : .14);
  for(let i=0;i<4096;i++) dcv[i] = Math.tanh(8*(i/2047.5-1));
  dist.curve = dcv; dist.oversample = '2x'; dhp.type = 'highpass'; dhp.frequency.value = 55; dtop.type = 'lowpass'; dtop.frequency.value = 6000;
  if(S.alt==='mid') buildMid(g,S,gain);
  g.acidIn.connect(dist); dist.connect(dhp); dhp.connect(dtop); if(S.alt==='wobble') wobFx(g,S,dtop,dout,gain); else dtop.connect(dout); dout.connect(g.layers.bell); g.nodes.push(dist,dhp,dtop);
  send(g.layers.pad,E.revIn,.5);
  send(g.layers.chord,E.revIn,.45); send(g.layers.chord,E.dlyIn,.2);
  send(g.layers.lead,E.dlyIn,.5); send(g.layers.lead,E.revIn,.35);
  send(g.layers.bell,E.dlyIn,S.alt==='bell' ? .65 : S.alt==='acid' ? .35 : .08); send(g.layers.bell,E.revIn,S.alt==='bell' ? .5 : .15);
  send(g.layers.fx,E.revIn,.6); send(g.layers.fx,E.dlyIn,.25);
  send(g.layers.voice,E.dlyIn,.4); send(g.layers.voice,E.revIn,.5);
  send(g.layers.smp,E.dlyIn,.3); send(g.layers.smp,E.revIn,.35);   // the sample instrument goes with the band, through its gate
  g.drumIn = gain(1.3);
  const ds = ctx.createWaveShaper(); ds.curve = E.sat.curve;
  const dlp = ctx.createBiquadFilter(); dlp.type='lowpass'; dlp.frequency.value=7500;
  g.drumIn.connect(ds); ds.connect(dlp); dlp.connect(g.layers.drum); g.nodes.push(ds,dlp);
  send(g.layers.drum,E.revIn,S.atmos ? .18 : .1);
  g.wash = gain(0); g.bus.connect(g.wash); g.wash.connect(E.revIn);   // on atmospheric tapes the whole band is sent into the reverb while the drums are out
  g.sfx = buildSfx(g,S,gain);
  return g;
}
function disposeGraph(g){
  if(!g) return;
  const now = ctx.currentTime;
  for(const k in g.layers){ g.layers[k].gain.cancelScheduledValues(now); g.layers[k].gain.setTargetAtTime(0,now,fadeTc); }   // quick as a rule; slow when the radio fades one tape under the next
  setTimeout(() => { g.lfos.forEach(o => { try{o.stop()}catch(_){} }); g.nodes.forEach(n => { try{n.disconnect()}catch(_){} }); }, 6000+fadeTc*5000);
}

/* ---------- voices ---------- */
function padNote(g,S,midi,t,dur,att,rel,amp=1){
  const f = mtof(midi), peak = S.padPeak*amp, hold = Math.max(dur,att);
  const env = ctx.createGain(); env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(peak,t+att);
  env.gain.setTargetAtTime(0,t+hold,rel/3);
  env.connect(g.padF);
  const end = t+hold+rel*2;
  for(const [type,det,lvl] of S.padOscs){
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det+(Math.random()-.5)*5;
    g.drift.connect(o.detune);
    if(lvl===1) o.connect(env); else { const m = ctx.createGain(); m.gain.value = lvl; o.connect(m); m.connect(env); }
    o.start(t); o.stop(end);
  }
}
/* the lead, sung: a choir holding "aah", recorded on eight notes, replayed at the speed that puts the nearest of them on each note of the tune.
   The whole tune is moved by octaves once, so that it sits where the voices sing; the lead's drift and slow vibrato bend the voices too */
const VOXLEAD = .4;   // set so that a sung note peaks a little above a synthesised one
function voxNote(g,S,midi,t,dur,vel){
  const set = kit.aah; if(!set || !set.length) return false;
  const m = midi+12*Math.round((70-S.ladder[S.ladder.length>>1])/12);
  let k = set[0]; for(const c of set) if(Math.abs(c.midi-m)<Math.abs(k.midi-m)) k = c;
  const s = ctx.createBufferSource(), e = ctx.createGain(), hold = Math.max(dur,.22), lv = vel*k.lvl*VOXLEAD;
  s.buffer = k.buf; s.playbackRate.value = Math.pow(2,(m-k.midi)/12)*tuneMul;
  if(s.detune){ g.drift.connect(s.detune); g.leadMod.connect(s.detune); }
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(lv,t+.035); e.gain.setTargetAtTime(0,t+hold,.09);
  s.connect(e); e.connect(g.leadPan); s.start(t,k.at); s.stop(t+hold+.8);
  g.lastLead = mtof(midi);
  return true;
}
function leadNote(g,S,midi,t,dur,vel){
  if(g.voxLead && voxNote(g,S,midi,t,dur,vel)) return;   // until the recordings have loaded, the synthesised lead plays
  const L = LEADK[S.leadKind], wave = L.wave || S.leadWave;
  if(L.oct && midi<76) midi += L.oct;
  const f = mtof(midi), lvl = vel*L.lvl*(wave==='sine'||wave==='triangle' ? .2 : .11), cut = S.leadCut*L.cut*(g.inB ? S.leadCutB : 1);   // in B the lead is a little darker, or brighter
  const flt = ctx.createBiquadFilter(); flt.type='lowpass'; flt.Q.value=L.q;
  flt.frequency.setValueAtTime(cut*1.9,t); flt.frequency.setTargetAtTime(cut,t,.2);
  const env = ctx.createGain(); env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(lvl,t+L.att);
  env.gain.setTargetAtTime(lvl*L.sus,t+L.att,L.dec);
  if(L.breath){ const n = ctx.createBufferSource(); n.buffer = E.noiseBuf; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value = Math.min(f*1.5,9000); bp.Q.value = 1.2;
    const ne = ctx.createGain(); ne.gain.setValueAtTime(0,t); ne.gain.linearRampToValueAtTime(L.breath,t+.05); ne.gain.setTargetAtTime(L.breath*.4,t+.05,.15); ne.gain.setTargetAtTime(0,t+dur,.08);
    n.connect(bp); bp.connect(ne); ne.connect(g.layers.lead); n.start(t,Math.random()*1.5); n.stop(t+dur+.8); }
  env.gain.setTargetAtTime(0,t+dur,.13);
  flt.connect(env); env.connect(g.leadPan);
  // vibrato: it arrives sooner on short notes, deepens through the note and quickens a little, and a slight tremolo goes with it
  const P = S.lp, vd = Math.min(38,L.vibD*P.vib), on = clamp(dur*.22,.04,.16), full = on+clamp(dur*.4,.07,.4), vr = L.vibR*P.vibR;
  const vib = ctx.createOscillator(), vg = ctx.createGain(), tg = ctx.createGain();
  vib.frequency.setValueAtTime(vr*(.94+Math.random()*.1),t); vib.frequency.linearRampToValueAtTime(vr*1.1,t+Math.max(dur,.3));
  vg.gain.setValueAtTime(vd*.15,t); vg.gain.setValueAtTime(vd*.15,t+on); vg.gain.linearRampToValueAtTime(vd*(dur<.3 ? .65 : 1),t+full);
  tg.gain.setValueAtTime(0,t); tg.gain.setValueAtTime(0,t+on); tg.gain.linearRampToValueAtTime(lvl*L.sus*.1,t+full); tg.gain.setTargetAtTime(0,t+dur,.05); vib.connect(tg); tg.connect(env.gain);
  vib.connect(vg); vib.start(t); vib.stop(t+dur+1.2);
  const dets = P.mode==='unison' ? [-P.spread,P.spread] : L.det ? [0,L.det] : [0];
  if(P.mode==='shadow') dets.push(P.shadow);                         // a quiet copy a fifth above, or an octave away
  dets.forEach((det,i) => {
    const o = ctx.createOscillator(); o.type = wave;
    if(P.mode==='scoop'){ o.detune.setValueAtTime(det+P.scoop,t); o.detune.setTargetAtTime(det,t+.02,.07); } else o.detune.value = det;   // each note bends into tune
    if(S.glide && g.lastLead){ o.frequency.setValueAtTime(g.lastLead,t); o.frequency.exponentialRampToValueAtTime(f,t+.07); }
    else o.frequency.setValueAtTime(f,t);
    vg.connect(o.detune); g.drift.connect(o.detune); g.leadMod.connect(o.detune);
    if(i) g.leadMod2.connect(o.detune);                               // the second oscillator wanders by itself, so the beating never settles
    if(P.mode==='shadow' && i===dets.length-1){ const m = ctx.createGain(); m.gain.value = .3; o.connect(m); m.connect(flt); } else o.connect(flt);
    o.start(t); o.stop(t+dur+1.2);
  });
  g.lastLead = f;
}
function bellNote(g,S,midi,t,vel){
  const f = mtof(midi+S.bellOct);
  const car = ctx.createOscillator(); car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f*S.bellRatio;
  const mg = ctx.createGain(); mg.gain.setValueAtTime(f*S.bellIndex,t); mg.gain.setTargetAtTime(0,t,S.bellDecay*.5);
  mod.connect(mg); mg.connect(car.frequency);
  const env = ctx.createGain(); env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(vel*.11,t+.004); env.gain.setTargetAtTime(0,t+.004,S.bellDecay);
  const side = ctx.createStereoPanner(); side.pan.value = (g.side = -(g.side || 1))*(.3+Math.random()*.4);   // bells alternate sides
  car.connect(env); env.connect(side); side.connect(g.layers.bell);
  const end = t+Math.max(2,S.bellDecay*8);
  car.start(t); mod.start(t); car.stop(end); mod.stop(end);
}
/* the 808 bass: the long kick of that drum machine played as a bass. A sine in the octave from 41 Hz, which starts a fifth high and falls to its note in about
   30 ms (the thud); it dies away by itself and is cut when the note ends or the next begins (one note at a time); saturated a little, so that it has overtones a
   small loudspeaker can show */
const LVL808 = .32;   // set by measurement: about the level of the sub bass
function bass808(g,f,t,dur,vel){
  if(!g.in808){ const sh = ctx.createWaveShaper(), c = new Float32Array(2048), lp = ctx.createBiquadFilter(), out = ctx.createGain(); for(let i=0;i<2048;i++) c[i] = Math.tanh(2.2*(i/1023.5-1));
    sh.curve = c; sh.oversample = '2x'; lp.type = 'lowpass'; lp.frequency.value = 600; out.gain.value = LVL808; g.in808 = ctx.createGain(); g.in808.gain.value = 2.2; g.in808.connect(sh); sh.connect(lp); lp.connect(out); out.connect(g.layers.bass); g.nodes.push(sh,lp,out,g.in808); }
  while(f>=82) f /= 2;
  const o = ctx.createOscillator(), e = ctx.createGain(), pk = vel*.9;
  o.frequency.setValueAtTime(f*1.5,t); o.frequency.setTargetAtTime(f,t,.012);
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(pk,t+.003); e.gain.setTargetAtTime(pk*.45,t+.003,.4); e.gain.setTargetAtTime(0,t+dur,.07);
  if(g.e808){ g.e808.gain.cancelScheduledValues(t); g.e808.gain.setTargetAtTime(0,t,.006); } g.e808 = e;
  o.connect(e); e.connect(g.in808); o.start(t); o.stop(t+dur+.7);
}
function bassNote(g,S,midi,t,dur,vel){
  if(S.bassSmp && kit[S.bassSmp] && kit[S.bassSmp].length){ if(g.midDbl) midNote(g,S,48+((midi%12)+12)%12,t,dur,vel>=.8,false,g.sNow,g.barNow); kitNote(g,S.bassSmp,midi,t,vel*.85,dur+.08,0,g.layers.bass); return; }   // synthesised until the samples have loaded
  if(g.midDbl) midNote(g,S,48+((midi%12)+12)%12,t,dur,vel>=.8,false,g.sNow,g.barNow);   // a doubled mid bass plays the bass line's own notes, in the octave from C3
  const f = mtof(midi), K = S.bassKind, pk = vel*(K==='pluck' ? .36 : K==='fuzz' ? .3 : .42);
  if(K==='808'){ bass808(g,f,t,dur,vel); return; }
  const env = ctx.createGain(); env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(pk,t+.014);
  if(K==='pluck') env.gain.setTargetAtTime(pk*.35,t+.014,.12);
  env.gain.setTargetAtTime(0,t+dur,.07);
  const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = K==='fuzz' ? 650 : 420;
  if(K==='pluck'){ lp.Q.value = 4; lp.frequency.setValueAtTime(1400,t); lp.frequency.setTargetAtTime(260,t,.08); }
  lp.connect(env); env.connect(g.layers.bass);
  for(const [type,lvl] of K==='pluck' ? [['sawtooth',.7],['sine',.8]] : K==='fuzz' ? [['square',.45],['sine',.9]] : [['sine',1],['triangle',.45]]){
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    const m = ctx.createGain(); m.gain.value = lvl; o.connect(m); m.connect(lp); o.start(t); o.stop(t+dur+.6);
  }
}
function noiseHit(g,t,type,freq,q,lvl,tc,pan=0){
  const src = ctx.createBufferSource(); src.buffer = E.noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const env = ctx.createGain(); env.gain.setValueAtTime(lvl,t); env.gain.setTargetAtTime(0,t+.004,tc);
  src.connect(f); f.connect(env);
  if(pan){ const p = ctx.createStereoPanner(); p.pan.value = pan; env.connect(p); p.connect(g.drumIn); } else env.connect(g.drumIn);
  src.start(t,Math.random()*1.5); src.stop(t+tc*8+.05);
}
/* the source sound of a tape's events: three seconds, looping, of a tone on the song's root blended with coloured noise */
let matKey = '', matVal = null;
function material(S){
  const F = S.fx, sr = ctx.sampleRate, key = S.seed+':'+sr;
  if(key===matKey) return matVal;
  const len = Math.floor(sr*3), N = 2048, r = mulberry32(S.seed ^ 0x68bc21eb), tone = new Float32Array(len), nz = new Float32Array(len+N);
  const f0 = Math.round(mtof(S.root+12*F.oct)*3)/3, md = S.mode, st = i => Math.pow(2,md[i]/12);
  const ratios = {harmonic:[1,2,3,4,5,6], bell:[1,2.76,5.4,8.93], fifths:[1,1.5,2,3,4.5], hollow:[1,3,5,7,9], cluster:[1,st(2),st(4),st(6),2]}[F.kind];
  let asum = 0;
  ratios.forEach((q,k) => {   // every partial fits the loop a whole number of times
    const w = 2*Math.PI*Math.round(f0*q*3)/3/sr, a = 1/Math.pow(k+1,.7), ph = r()*6.283, ww = 2*Math.PI*(1+((r()*3)|0))/3/sr, wp = r()*6.283, dep = k ? .45 : 0;
    const cw = Math.cos(w), sw = Math.sin(w), cm = Math.cos(ww), sm = Math.sin(ww);
    let s = Math.sin(ph), c = Math.cos(ph), ms = Math.sin(wp), mc = Math.cos(wp);   // two rotating phasors: the partial and its slow swell
    asum += a;
    for(let i=0;i<len;i++){ tone[i] += a*(1+dep*ms)*s; const s2 = s*cw+c*sw, m2 = ms*cm+mc*sm; c = c*cw-s*sw; s = s2; mc = mc*cm-ms*sm; ms = m2; }
  });
  const dust = F.noise==='dust', pole = {white:1, pink:.22, dark:.06, dust:.3}[F.noise], gn = {white:1, pink:2.2, dark:4.5, dust:1.2}[F.noise], floor = F.noise==='white' ? 0 : .25;
  let y = 0;
  for(let i=0;i<len+N;i++){ const x = r()*2-1, hit = dust ? (r()<.003 ? (x<0?-4:4) : 0) : x; y += (hit-y)*pole; nz[i] = y*gn+x*floor; }
  const buf = ctx.createBuffer(1,len,sr), d = buf.getChannelData(0), am = 2*Math.PI*F.am/sr;
  let peak = 0;
  for(let i=0;i<len;i++){
    const n = i<N ? nz[i]*(i/N)+nz[len+i]*(1-i/N) : nz[i];   // crossfade the noise over the loop point
    let v = F.mix*tone[i]/asum*1.6+(1-F.mix)*n*.6;
    if(F.am) v *= .7+.3*Math.sin(am*i);
    d[i] = v; if(Math.abs(v)>peak) peak = Math.abs(v);
  }
  const sc = .9/peak; let hf = 0, prev = 0;
  for(let i=0;i<len;i++){ d[i] *= sc; hf += (d[i]-prev)*(d[i]-prev); prev = d[i]; }
  const fund = F.mix/asum*1.6*sc*(F.am ? .7 : 1);
  matKey = key;
  return matVal = {mat:buf, f0, lvl:clamp(.65/Math.sqrt(hf/len),.9,3.4), thump:clamp(.28/fund,.6,3)};   // levels even out bright and dull material
}
/* transition swooshes: the tape's source sound, filtered and bent across a section boundary */
function swoosh(g,t,dur,kind,pan,vr=.5){
  const X = g.fx, src = ctx.createBufferSource(); src.buffer = g.mat; src.loop = true;
  const f = ctx.createBiquadFilter(), env = ctx.createGain(), p = ctx.createStereoPanner();
  const end = t+dur, F = f.frequency, A = env.gain, R = src.playbackRate, L = g.lvl;
  const oc = x => Math.pow(2,x*X.span), up = Math.pow(2,X.bend), mid = Math.pow(.5,X.curve), bq = 1.35*Math.sqrt(X.q/3);   // narrow bands pass less, so they get more
  f.detune.setValueAtTime((vr-.5)*1000,t);   // each swoosh sits a little higher or lower
  if(kind==='rise'){ f.type='bandpass'; f.Q.value=X.q; F.setValueAtTime(1450/oc(2.3),t); F.exponentialRampToValueAtTime(1450*oc(2.3),end);
    R.setValueAtTime(1/up,t); R.exponentialRampToValueAtTime(1,end);                    // the tone glides up to land on the root
    A.setValueAtTime(0,t); A.linearRampToValueAtTime(.16*L*bq*mid,t+dur/2); A.linearRampToValueAtTime(.16*L*bq,end); A.setTargetAtTime(0,end,.03); }
  else if(kind==='reverse'){ f.type='highpass'; f.Q.value=.7; F.setValueAtTime(2500/oc(1.2),t);
    A.setValueAtTime(.0005,t); A.exponentialRampToValueAtTime(.18*L*mid*mid,t+dur/2); A.exponentialRampToValueAtTime(.18*L,end); A.setTargetAtTime(0,end,.012); }
  else if(kind==='tape'){ f.type='lowpass'; f.Q.value=3+X.q*1.2; F.setValueAtTime(760/oc(2.1),t); F.exponentialRampToValueAtTime(760*oc(2.1),end);
    A.setValueAtTime(0,t); A.linearRampToValueAtTime(.07*L,end-.05); A.setTargetAtTime(0,end-.05,.04); }
  else if(kind==='stutter'){ f.type='bandpass'; f.Q.value=X.q; F.setValueAtTime(2200/oc(1.3),t); F.exponentialRampToValueAtTime(2200*oc(1.3),end);
    A.setValueAtTime(0,t); const N = X.stut;
    for(let i=0;i<N;i++){ const tt = t+dur*(1-Math.pow(1-i/N,X.stutAcc)); A.setValueAtTime((.05+.13*i/N)*L*bq,tt); A.setTargetAtTime(0,tt+.006,.018); } }
  else if(kind==='spin'){ f.type='lowpass'; f.Q.value=2+X.q; F.setValueAtTime(840*oc(2.6),t); F.exponentialRampToValueAtTime(840/oc(2.6),end);
    R.setValueAtTime(1,t); R.exponentialRampToValueAtTime(.12,end);
    A.setValueAtTime(.08*L,t); A.setTargetAtTime(0,end-dur*.3,dur*.15); }
  else { f.type='bandpass'; f.Q.value=.6+X.q*.4; F.setValueAtTime(1200*oc(2.4),t); F.exponentialRampToValueAtTime(1200/oc(2.4),end);
    R.setValueAtTime(1,t); R.exponentialRampToValueAtTime(1/up,end);
    A.setValueAtTime(.18*L*bq,t); A.setTargetAtTime(0,t+.02,dur/3.5); }
  p.pan.setValueAtTime(-pan,t); p.pan.linearRampToValueAtTime(pan,end);
  src.connect(f); f.connect(env); env.connect(p); p.connect(g.layers.fx);
  src.start(t,Math.random()*2.5); src.stop(end+.6);
}
/* a soft low thump on the first beat of a new section: the same source sound, slowed right down and falling */
function impact(g,t,vr){
  const X = g.fx, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), e = ctx.createGain(), R = src.playbackRate;
  src.buffer = g.mat; src.loop = true; lp.type = 'lowpass'; lp.Q.value = .7+X.q*.25;
  const r0 = (95+X.thump*60)*(.9+vr*.25)/g.f0;
  R.setValueAtTime(r0,t); R.exponentialRampToValueAtTime(r0/Math.pow(2,X.thumpDrop),t+X.thumpLen*1.5);
  lp.frequency.setValueAtTime(700,t); lp.frequency.exponentialRampToValueAtTime(90,t+X.thumpLen*1.2);
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(g.thump,t+.005); e.gain.setTargetAtTime(0,t+.03,X.thumpLen*.8);
  src.connect(lp); lp.connect(e); e.connect(g.layers.fx); src.start(t,Math.random()*2.5); src.stop(t+X.thumpLen*7+.4);
}
/* a slow sweep of the low-pass over the whole band: shut over the first half, open again over the second */
function filterSweep(g,t,dur){
  const F = g.bf.frequency, Q = g.bf.Q;
  F.cancelScheduledValues(t); F.setValueAtTime(16000,t); F.exponentialRampToValueAtTime(420,t+dur*.5); F.exponentialRampToValueAtTime(16000,t+dur*.98);
  Q.cancelScheduledValues(t); Q.setValueAtTime(1.2,t); Q.linearRampToValueAtTime(5,t+dur*.5); Q.linearRampToValueAtTime(1.2,t+dur*.98);
  g.hold = t+dur-.01;
}
/* a plane passing over: the music combed by a delay that sweeps down to almost nothing and back, under a band of flanged noise that crosses from one side to the other */
function flyover(g,t,dur){
  const D = g.fl.delayTime, W = g.flWet.gain, mid = t+dur*.55, end = t+dur, side = Math.random()<.5 ? -1 : 1;
  D.cancelScheduledValues(t); D.setValueAtTime(.009,t); D.exponentialRampToValueAtTime(.0004,mid); D.exponentialRampToValueAtTime(.009,end);
  W.cancelScheduledValues(t); W.setValueAtTime(0,t); W.linearRampToValueAtTime(.85,t+dur*.2); W.setValueAtTime(.85,t+dur*.8); W.linearRampToValueAtTime(0,end);
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), e = ctx.createGain(), dl = ctx.createDelay(.05), p = ctx.createStereoPanner();
  n.buffer = E.noiseBuf; n.loop = true; bp.type = 'bandpass'; bp.Q.value = .4;
  bp.frequency.setValueAtTime(900,t); bp.frequency.exponentialRampToValueAtTime(2200,mid); bp.frequency.exponentialRampToValueAtTime(700,end);
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(.07,mid); e.gain.linearRampToValueAtTime(0,end);
  dl.delayTime.setValueAtTime(.009,t); dl.delayTime.exponentialRampToValueAtTime(.0004,mid); dl.delayTime.exponentialRampToValueAtTime(.009,end);
  p.pan.setValueAtTime(-.95*side,t); p.pan.linearRampToValueAtTime(.95*side,end);
  n.connect(bp); bp.connect(e); e.connect(p); e.connect(dl); dl.connect(p); p.connect(g.layers.fx);
  n.start(t,Math.random()*1.5); n.stop(end+.1);
}
/* quick mutes: the dry music drops out before a downbeat while echoes and reverb ring on */
/* found sound: slices of recordings, slowed, filtered and echoed like everything else on the tape */
const BUILTIN = [['samples/sense.mp3','Sense and Sensibility',1],['samples/chivalry.mp3','The Age of Chivalry',1],['samples/ashiel.mp3','The Ashiel Mystery',1],['samples/humpback.mp3','Humpback whale'],['samples/robin.mp3','Robin'],
  ['samples/ocean.mp3','Ocean drum'],['samples/chimes.mp3','Wind chimes'],['samples/ocarina.mp3','Ocarina'],['samples/didgeridoo.mp3','Didgeridoo'],['samples/gong.mp3','Gong'],
  ['samples/fx-ballwhistle.mp3','Ball whistle'],['samples/fx-trainwhistle.mp3','Toy train whistle'],['samples/fx-flexatone.mp3','Flexatone'],['samples/fx-ratchet.mp3','Ratchet'],['samples/fx-vibraslap.mp3','Vibraslap'],['samples/fx-slapstick.mp3','Slapstick'],['samples/fx-anvil.mp3','Anvil'],['samples/fx-guiro.mp3','Guiro'],['samples/fx-claps.mp3','Handclaps'],['samples/fx-belltree.mp3','Bell tree'],['samples/fx-handbell.mp3','Nepalese hand bell'],['samples/fx-bowedcymbal.mp3','Bowed cymbal'],['samples/fx-cymbalswell.mp3','Cymbal swell'],['samples/fx-gongscrape.mp3','Gong scrape'],['samples/fx-didgbark.mp3','Didgeridoo bark'],['samples/fx-brakedrum.mp3','Bowed brake drum'],
  ['samples/x-triangle.mp3','Triangle roll'],['samples/x-crash.mp3','Cymbal crash'],['samples/x-tubularbell.mp3','Tubular bell'],['samples/x-handchime.mp3','Hand chime'],['samples/x-timproll.mp3','Timpani roll'],['samples/x-timpani.mp3','Timpani'],['samples/x-snare.mp3','Field snare'],['samples/x-conga.mp3','Conga'],['samples/x-darbuka.mp3','Darbuka'],['samples/x-bongoroll.mp3','Bongo roll'],['samples/x-harmonica.mp3','Harmonica'],['samples/x-dantranh.mp3','Dan tranh glissando'],['samples/x-dantranhfx.mp3','Dan tranh effect'],['samples/x-harp.mp3','Harp'],['samples/x-psaltery.mp3','Bowed psaltery'],['samples/x-sax.mp3','Tenor saxophone'],['samples/x-blower.mp3','Organ blower'],['samples/x-organ.mp3','Pipe organ'],['samples/x-strumstick.mp3','Strumstick'],['samples/x-mbira.mp3','Mbira'],['samples/x-tomroll.mp3','Tom roll'],['samples/x-hihat.mp3','Open hi-hat'],['samples/x-xylophone.mp3','Xylophone'],['samples/x-bassrecorder.mp3','Bass recorder'],['samples/fx-bassdrop1.mp3','Bass drop'],['samples/fx-bassdrop2.mp3','Bass slide'],['samples/fx-bassdrop3.mp3','Bass dive'],
  ['samples/uvox-01.mp3','Voice 1',1],['samples/uvox-02.mp3','Voice 2',1],['samples/uvox-03.mp3','Voice 3',1],['samples/uvox-04.mp3','Voice 4',1],['samples/uvox-05.mp3','Voice 5',1],['samples/uvox-06.mp3','Voice 6',1],['samples/uvox-07.mp3','Voice 7',1],['samples/uvox-08.mp3','Voice 8',1],['samples/uvox-09.mp3','Voice 9',1],['samples/uvox-10.mp3','Voice 10',1],
  ['samples/ufx-01.mp3','Effect 1'],['samples/ufx-02.mp3','Effect 2'],['samples/ufx-03.mp3','Effect 3'],['samples/ufx-04.mp3','Effect 4'],['samples/ufx-05.mp3','Effect 5'],['samples/ufx-06.mp3','Effect 6'],['samples/ufx-07.mp3','Effect 7'],['samples/ufx-08.mp3','Effect 8'],['samples/ufx-09.mp3','Effect 9'],['samples/ufx-10.mp3','Effect 10'],['samples/ufx-11.mp3','Effect 11'],['samples/ufx-12.mp3','Effect 12'],['samples/ufx-13.mp3','Effect 13'],['samples/ufx-14.mp3','Effect 14'],['samples/ufx-15.mp3','Effect 15'],['samples/ufx-16.mp3','Effect 16'],['samples/ufx-17.mp3','Effect 17'],['samples/ufx-18.mp3','Effect 18'],['samples/ufx-19.mp3','Effect 19'],['samples/ufx-20.mp3','Effect 20'],['samples/ufx-21.mp3','Effect 21'],['samples/ufx-22.mp3','Effect 22'],['samples/ufx-23.mp3','Effect 23'],['samples/ufx-24.mp3','Effect 24'],['samples/ufx-25.mp3','Effect 25'],['samples/ufx-26.mp3','Effect 26'],['samples/ufx-27.mp3','Effect 27'],['samples/ufx-28.mp3','Effect 28'],['samples/ufx-29.mp3','Effect 29'],['samples/ufx-30.mp3','Effect 30'],['samples/ufx-31.mp3','Effect 31'],['samples/ufx-32.mp3','Effect 32'],['samples/ufx-33.mp3','Effect 33'],['samples/ufx-34.mp3','Effect 34'],['samples/ufx-35.mp3','Effect 35'],['samples/ufx-36.mp3','Effect 36'],['samples/ufx-37.mp3','Effect 37'],['samples/ufx-38.mp3','Effect 38'],['samples/ufx-39.mp3','Effect 39'],['samples/ufx-40.mp3','Effect 40'],['samples/ufx-41.mp3','Effect 41'],['samples/ufx-42.mp3','Effect 42'],['samples/ufx-43.mp3','Effect 43'],['samples/ufx-44.mp3','Effect 44'],['samples/ufx-45.mp3','Effect 45'],['samples/ufx-46.mp3','Effect 46'],['samples/ufx-47.mp3','Effect 47'],['samples/ufx-48.mp3','Effect 48'],['samples/ufx-49.mp3','Effect 49'],['samples/ufx-50.mp3','Effect 50'],['samples/ufx-51.mp3','Effect 51'],['samples/ufx-52.mp3','Effect 52'],['samples/ufx-53.mp3','Effect 53'],['samples/ufx-54.mp3','Effect 54'],['samples/ufx-55.mp3','Effect 55'],['samples/ufx-56.mp3','Effect 56'],['samples/ufx-57.mp3','Effect 57'],['samples/ufx-58.mp3','Effect 58'],['samples/ufx-59.mp3','Effect 59'],['samples/ufx-60.mp3','Effect 60'],['samples/ufx-61.mp3','Effect 61'],['samples/ufx-62.mp3','Effect 62'],['samples/ufx-63.mp3','Effect 63'],['samples/ufx-64.mp3','Effect 64'],['samples/ufx-65.mp3','Effect 65'],['samples/ufx-66.mp3','Effect 66'],['samples/ufx-67.mp3','Effect 67'],['samples/ufx-68.mp3','Effect 68'],['samples/ufx-69.mp3','Effect 69'],['samples/ufx-70.mp3','Effect 70'],['samples/ufx-71.mp3','Effect 71'],
  ['samples/uvox-11.mp3','Voice 11',1],['samples/uvox-12.mp3','Voice 12',1],['samples/uvox-13.mp3','Voice 13',1],['samples/uvox-14.mp3','Voice 14',1],['samples/uvox-15.mp3','Voice 15',1],['samples/uvox-16.mp3','Voice 16',1],['samples/uvox-17.mp3','Voice 17',1],['samples/uvox-18.mp3','Voice 18',1],['samples/uvox-19.mp3','Voice 19',1],['samples/uvox-20.mp3','Voice 20',1],['samples/uvox-21.mp3','Voice 21',1],
  ['samples/ufx-72.mp3','Chord phrase 1'],['samples/ufx-73.mp3','Chord phrase 2'],['samples/ufx-74.mp3','Clink 1'],['samples/ufx-75.mp3','Clink 2'],['samples/ufx-76.mp3','Clink 3'],['samples/ufx-77.mp3','Clink 4'],['samples/ufx-78.mp3','Effect 72'],['samples/ufx-79.mp3','Effect 73'],['samples/ufx-80.mp3','Effect 74'],['samples/ufx-81.mp3','Effect 75'],['samples/ufx-82.mp3','Effect 76'],['samples/ufx-83.mp3','Effect 77'],['samples/ufx-84.mp3','Effect 78'],['samples/ufx-85.mp3','Effect 79'],['samples/ufx-86.mp3','Effect 80'],['samples/ufx-87.mp3','Feedback 1'],['samples/ufx-88.mp3','Feedback 2'],['samples/ufx-89.mp3','Keys 1'],['samples/ufx-90.mp3','Keys 2'],['samples/ufx-91.mp3','Keys 3'],['samples/ufx-92.mp3','Keys 4'],['samples/ufx-93.mp3','Keys 5'],['samples/ufx-94.mp3','Keys 6'],['samples/ufx-95.mp3','Keys 7'],['samples/ufx-96.mp3','Noise 1'],['samples/ufx-97.mp3','Noise 2'],['samples/ufx-98.mp3','Noise 3'],['samples/ufx-99.mp3','Ping 1'],['samples/ufx-100.mp3','Ping 2'],['samples/ufx-101.mp3','Ping 3'],['samples/ufx-102.mp3','Ping 4'],['samples/ufx-103.mp3','Ping 5'],['samples/ufx-104.mp3','Ping 6'],['samples/ufx-105.mp3','Ping 7'],['samples/ufx-106.mp3','Ping 8'],['samples/ufx-107.mp3','Ping 9'],['samples/ufx-108.mp3','Ping 10'],['samples/ufx-109.mp3','Ping 11'],['samples/ufx-110.mp3','Phrase 1'],['samples/ufx-111.mp3','Phrase 2'],['samples/ufx-112.mp3','Phrase 3'],['samples/ufx-113.mp3','Phrase 4'],['samples/ufx-114.mp3','Phrase 5'],['samples/ufx-115.mp3','Phrase 6'],['samples/ufx-116.mp3','Hiss 1'],['samples/ufx-117.mp3','Hiss 2'],['samples/ufx-118.mp3','Whistling noise 1'],['samples/ufx-119.mp3','Whistling noise 2'],['samples/ufx-120.mp3','Whistling noise 3'],
  ['samples/uatm-01.mp3','Atmosphere 1'],['samples/uatm-02.mp3','Atmosphere 2'],['samples/uatm-03.mp3','Atmosphere 3'],['samples/uatm-04.mp3','Atmosphere 4'],['samples/uatm-05.mp3','Atmosphere 5'],['samples/uatm-06.mp3','Atmosphere 6'],['samples/uatm-07.mp3','Atmosphere 7'],['samples/uatm-08.mp3','Atmosphere 8'],['samples/uatm-09.mp3','Atmosphere 9'],['samples/uatm-10.mp3','Atmosphere 10'],['samples/uatm-11.mp3','Atmosphere 11'],['samples/uatm-12.mp3','Atmosphere 12'],['samples/uatm-13.mp3','Atmosphere 13'],['samples/uatm-14.mp3','Atmosphere 14'],['samples/uatm-15.mp3','Atmosphere 15'],['samples/uatm-16.mp3','Atmosphere 16'],['samples/uatm-17.mp3','Atmosphere 17'],['samples/uatm-18.mp3','Atmosphere 18'],['samples/uatm-19.mp3','Atmosphere 19'],['samples/uatm-20.mp3','Atmosphere 20'],['samples/uatm-21.mp3','Atmosphere 21'],['samples/uatm-22.mp3','Atmosphere 22'],['samples/uatm-23.mp3','Atmosphere 23'],['samples/uatm-24.mp3','Atmosphere 24'],['samples/uatm-25.mp3','Atmosphere 25'],['samples/uatm-26.mp3','Atmosphere 26'],['samples/uatm-27.mp3','Atmosphere 27'],['samples/uatm-28.mp3','Atmosphere 28'],['samples/uatm-29.mp3','Atmosphere 29'],['samples/uatm-30.mp3','Atmosphere 30'],
  ['samples/ugtr-01.mp3','Guitar 1'],['samples/ugtr-02.mp3','Guitar 2'],['samples/ugtr-03.mp3','Guitar 3'],['samples/ugtr-04.mp3','Guitar 4'],['samples/ugtr-05.mp3','Guitar 5'],['samples/ugtr-06.mp3','Guitar 6'],['samples/ugtr-07.mp3','Guitar 7'],['samples/ugtr-08.mp3','Guitar 8'],['samples/ugtr-09.mp3','Guitar 9'],['samples/ugtr-10.mp3','Guitar 10'],['samples/ugtr-11.mp3','Guitar 11'],['samples/ugtr-12.mp3','Guitar 12'],['samples/ugtr-13.mp3','Guitar 13'],['samples/ugtr-14.mp3','Guitar 14'],['samples/ugtr-15.mp3','Guitar 15'],['samples/ugtr-16.mp3','Guitar 16'],['samples/ugtr-17.mp3','Guitar 17'],['samples/ugtr-18.mp3','Guitar 18'],['samples/ugtr-19.mp3','Guitar 19'],['samples/ugtr-20.mp3','Guitar 20'],['samples/ugtr-21.mp3','Guitar 21'],['samples/ugtr-22.mp3','Guitar 22']];   // from uvox-01 on, the owner's: voices (marked 1), effects, one-shots, atmospheres (the first 4.5 s of each) and guitar
const KIT = {   // sampled instruments: file and the pitch it was measured at (midi), 0 for percussion
  vibes:[['samples/vibes-lo.mp3',60],['samples/vibes-hi.mp3',84]], kalimba:[['samples/kalimba-lo.mp3',71.18],['samples/kalimba-hi.mp3',80.64]],
  bowed:[['samples/bowed-lo.mp3',64],['samples/bowed-hi.mp3',74]], glass:[['samples/glass-lo.mp3',75.22],['samples/glass-hi.mp3',82.56]],
  mbass:[['samples/marimba-lo.mp3',41],['samples/marimba-hi.mp3',48.02]], pbass:[['samples/piano-lo.mp3',33],['samples/piano-hi.mp3',45]],
  ub1:[['samples/ub-1.mp3',36.02]], ub2:[['samples/ub-2.mp3',36]], ub3:[['samples/ub-3.mp3',35.74]], ub4:[['samples/ub-4.mp3',36]], ub5:[['samples/ub-5.mp3',36]], ub6:[['samples/ub-6.mp3',35.96]], ub7:[['samples/ub-7.mp3',35.92]],   // the owner's bass notes
  aah:[['samples/aah-male-a3.mp3',56.87],['samples/aah-male-cs4.mp3',61.05],['samples/aah-male-f4.mp3',64.91],['samples/aah-female-g4.mp3',66.84],['samples/aah-female-b4.mp3',71.06],['samples/aah-female-ds5.mp3',75.06],['samples/aah-female-g5.mp3',78.87],['samples/aah-female-b5.mp3',82.95]],   // a choir holding "aah"
  low:[['samples/framedrum.mp3',0]], snap:[['samples/cajon.mp3',0]], shake:[['samples/shaker.mp3',0]], click:[['samples/claves.mp3',0]]};
const CHORDS = [   // recorded chords: file, root (pitch class), cents off concert pitch, its notes as semitones above the root, family
  ['samples/ch-strum-c.mp3',0,0,[0,4,7],'strum'],['samples/ch-strum-dm.mp3',2,0,[0,3,7],'strum'],['samples/ch-strum-em.mp3',4,0,[0,3,7],'strum'],['samples/ch-strum-f.mp3',5,0,[0,4,7],'strum'],
  ['samples/ch-strum-g.mp3',7,0,[0,4,7],'strum'],['samples/ch-strum-am.mp3',9,0,[0,3,7],'strum'],['samples/ch-strum-bdim.mp3',11,0,[0,3,6],'strum'],['samples/ch-d-1.mp3',2,-43,[0,4,7],'held'],
  ['samples/ch-d-2.mp3',2,-50,[0,4,7],'held'],['samples/ch-d7.mp3',2,-57,[0,4,7,10],'held'],['samples/ch-guitar-em9.mp3',4,15,[0,2,3,7,10],'held'],['samples/ch-guitar-e5.mp3',4,-5,[0,2,7],'held'],
  ['samples/ch-organ-c5.mp3',0,0,[0,7],'held'],['samples/uc-101.mp3',2,-24,[0,4,7,11],'u1'],['samples/uc-103.mp3',0,-26,[0,4,11],'u1'],['samples/uc-104.mp3',4,-12,[0,1,5,7,8],'u1'],
  ['samples/uc-105.mp3',5,-10,[0,7],'u1'],['samples/uc-106.mp3',9,-22,[0,4,7,11],'u1'],['samples/uc-108.mp3',0,-22,[0,4,11],'u1'],['samples/uc-201.mp3',4,8,[0,4,5,7,11],'u2'],
  ['samples/uc-203.mp3',11,10,[0,2,3,7,10],'u2'],['samples/uc-204.mp3',0,8,[0,7],'u2'],['samples/uc-205.mp3',11,10,[0,2,5,7],'u2'],['samples/uc-207.mp3',0,16,[0,4,6,11],'u2'],
  ['samples/uc-209.mp3',2,12,[0,2,7],'u2'],['samples/uc-301.mp3',1,10,[0,2,4,7,11],'u3'],['samples/uc-303.mp3',0,12,[0,2,3,5,7,10],'u3'],['samples/uc-304.mp3',0,8,[0,7],'u3'],
  ['samples/uc-305.mp3',1,4,[0,2,7,11],'u3'],['samples/uc-307.mp3',5,6,[0,2,4,7],'u3'],['samples/uc-309.mp3',6,8,[0,2,5,7,10],'u3'],['samples/uc-401.mp3',1,2,[0,2,3,7,10],'u4'],
  ['samples/uc-402.mp3',8,-4,[0,2,5,7],'u4'],['samples/uc-403.mp3',10,2,[0,3,7,8,10],'u4'],['samples/uc-404.mp3',3,-2,[0,7,10],'u4'],['samples/uc-405.mp3',9,4,[0,3,7],'u4'],
  ['samples/uc-407.mp3',8,-2,[0,2,5,7,10],'u4'],['samples/uc-408.mp3',8,2,[0,2,7],'u4'],['samples/uc-410.mp3',10,-2,[0,3,5,7,8,10],'u4'],
  ['samples/ch-stab-fm.mp3',5,0,[0,3,7],'held'],['samples/ch-stab-e.mp3',4,0,[0,4,7],'held'],['samples/ch-stab-cmaj7.mp3',0,0,[0,7,11],'held'],['samples/ch-stab-cm.mp3',0,0,[0,3,7],'held'],
  ['samples/ch-pad-cmaj7.mp3',0,0,[0,4,7,11],'held'],['samples/ch-pad-ebmaj7.mp3',3,0,[0,4,7,11],'held'],['samples/ch-pad-fmaj9.mp3',5,0,[0,2,7,11],'held'],['samples/ch-pad-g6.mp3',7,0,[0,4,7,9],'held'],
  ['samples/ch-pad-c6.mp3',0,5,[0,4,7,9],'held'],['samples/ch-pad-fsus2.mp3',5,-5,[0,2,7],'held'],['samples/ch-pad-fs69.mp3',6,0,[0,2,4,7,9],'held'],['samples/ch-guitar-g5.mp3',7,10,[0,7],'held'],
  ['samples/ch-guitar-g.mp3',7,0,[0,4,7],'held'],['samples/ch-guitar-e5b.mp3',4,5,[0,7],'held']];
let bank = [], ownBank = null, bankState = 'idle', kit = {}, kitOK = false, chordSet = [];
function slices(buf){   // the phrases of a recording: stretches of sound between pauses, none longer than 2.6 s
  const d = buf.getChannelData(0), sr = buf.sampleRate, hop = Math.floor(sr*.01), n = Math.floor(Math.min(d.length,sr*120)/hop), env = new Float32Array(n);
  let top = 0;
  for(let i=0;i<n;i++){ let s = 0; for(let j=i*hop,e=j+hop;j<e;j++) s += d[j]*d[j]; env[i] = Math.sqrt(s/hop); if(env[i]>top) top = env[i]; }
  const th = Math.max(.003,top*.1), raw = [], segs = [];
  let start = -1, quiet = 0;
  for(let i=0;i<=n;i++){
    if(i<n && env[i]>th){ if(start<0) start = i; quiet = 0; }
    else if(start>=0 && (++quiet>=14 || i===n)){ raw.push([start,i-quiet+1]); start = -1; quiet = 0; }   // a pause of 140 ms ends a phrase
  }
  if(raw.filter(([a,b]) => b-a>=25).length<3){ raw.length = 0; for(let a=0;a+60<n;a+=220) raw.push([a,Math.min(n,a+220)]); }   // unbroken sound: take it in two-second lengths
  for(const [a,b] of raw){
    if(b-a<25) continue;
    for(let x=a;x<b-20;x+=260){ const y = Math.min(b,x+260); let s = 0; for(let i=x;i<y;i++) s += env[i]*env[i]; segs.push({a:Math.max(0,x-2)*hop/sr, b:Math.min(n,y+5)*hop/sr, rms:Math.max(Math.sqrt(s/(y-x)),.002)}); }
  }
  if(!segs.length) segs.push({a:0, b:Math.min(buf.duration,2), rms:Math.max(top*.5,.01)});
  for(const sg of segs){ sg.midi = pitchOf(d,sr,sg.a,sg.b); [sg.dom,sg.peak] = dominant(d,sr,sg.a,sg.b); sg.tune = sg.midi || sg.dom; }   // every slice can be tuned: by its note, or failing that its strongest frequency
  return segs;
}
function shrink(buf){   // recordings are kept in mono at half the sample rate: there are a lot of them, and the tape dulls the top anyway
  if(buf.sampleRate<40000) return buf;
  const n = buf.length>>1, out = ctx.createBuffer(1,Math.max(1,n),buf.sampleRate/2), o = out.getChannelData(0), ch = buf.numberOfChannels;
  for(let c=0;c<ch;c++){ const d = buf.getChannelData(c); for(let i=1;i<n;i++) o[i] += (.25*d[2*i-1]+.5*d[2*i]+.25*d[2*i+1])/ch; }
  return out;
}
async function loadClip(name,data){ const buf = shrink(await ctx.decodeAudioData(data)); return {name, buf, segs:slices(buf)}; }
/* the strongest frequency in a stretch of sound, as a fractional midi number, and the share of the sound it accounts for */
const FN = 2048, fcos = new Float32Array(FN/2), fsin = new Float32Array(FN/2), fhann = new Float32Array(FN), frev = new Uint16Array(FN);
for(let i=0;i<FN/2;i++){ fcos[i] = Math.cos(2*Math.PI*i/FN); fsin[i] = Math.sin(2*Math.PI*i/FN); }
for(let i=0;i<FN;i++){ fhann[i] = .5-.5*Math.cos(2*Math.PI*i/FN); let r = 0; for(let b=0;b<11;b++) r |= ((i>>b)&1)<<(10-b); frev[i] = r; }
function fft(re,im){
  for(let i=0;i<FN;i++){ const j = frev[i]; if(j>i){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for(let size=2;size<=FN;size<<=1){ const half = size>>1, step = FN/size;
    for(let i=0;i<FN;i+=size) for(let k=0;k<half;k++){ const c = fcos[k*step], sn = fsin[k*step], a = i+k, b = a+half, tr = re[b]*c+im[b]*sn, ti = im[b]*c-re[b]*sn; re[b] = re[a]-tr; im[b] = im[a]-ti; re[a] += tr; im[a] += ti; } }
}
function dominant(d,sr,a,b){
  const dec = Math.max(1,Math.round(sr/12000)), fs = sr/dec, re = new Float32Array(FN), im = new Float32Array(FN), acc = new Float32Array(FN/2);
  const i0 = Math.floor(a*sr), span = Math.max(0,Math.floor((b-a)*sr)-FN*dec), frames = span ? Math.min(10,2+Math.floor(span/(FN*dec)*2)) : 1;
  for(let f=0;f<frames;f++){
    const at = i0+Math.floor(span*(frames>1 ? f/(frames-1) : 0));
    for(let i=0;i<FN;i++){ let v = 0; const q = at+i*dec; for(let k=0;k<dec;k++) v += d[q+k] || 0; re[i] = v/dec*fhann[i]; im[i] = 0; }
    fft(re,im); for(let i=0;i<FN/2;i++) acc[i] += re[i]*re[i]+im[i]*im[i];
  }
  const lo = Math.ceil(70/fs*FN), hi = Math.min(FN/2-2,Math.floor(5000/fs*FN)); let pk = lo, tot = 0;
  for(let i=lo;i<=hi;i++){ tot += acc[i]; if(acc[i]>acc[pk]) pk = i; }
  if(!(tot>1e-12)) return [0,0];
  const y0 = Math.log(acc[pk-1]+1e-30), y1 = Math.log(acc[pk]+1e-30), y2 = Math.log(acc[pk+1]+1e-30), den = y0-2*y1+y2;
  return [69+12*Math.log2((pk+clamp(den ? .5*(y0-y2)/den : 0,-.5,.5))*fs/FN/440), (acc[pk-1]+acc[pk]+acc[pk+1])/tot];
}
/* is this stretch of a recording one steady note? its pitch as a fractional midi number, or 0 */
function pitchOf(d,sr,a,b){
  const dec = Math.max(1,Math.round(sr/11025)), fs = sr/dec, W = 512, lo = Math.floor(fs/2000), hi = Math.floor(fs/55), x = new Float32Array(W+hi+1), nsdf = new Float32Array(hi+2), got = [];
  for(let f=0;f<7;f++){
    const at = Math.floor((a+(b-a)*(f+.5)/7)*sr); if(at+(W+hi+1)*dec>=d.length) break;
    for(let i=0;i<W+hi+1;i++){ let s = 0; for(let k=0;k<dec;k++) s += d[at+i*dec+k]; x[i] = s/dec; }
    let e0 = 0; for(let i=0;i<W;i++) e0 += x[i]*x[i];
    if(e0<1e-5) continue;
    for(let l=lo;l<=hi+1;l++){ let ac = 0, m = 0; for(let i=0;i<W;i++){ ac += x[i]*x[i+l]; m += x[i]*x[i]+x[i+l]*x[i+l]; } nsdf[l] = m ? 2*ac/m : 0; }   // normalised square difference
    let top = 0, bl = 0; for(let l=lo+1;l<=hi;l++) if(nsdf[l]>nsdf[l-1] && nsdf[l]>=nsdf[l+1] && nsdf[l]>top) top = nsdf[l];
    for(let l=lo+1;l<=hi;l++) if(nsdf[l]>nsdf[l-1] && nsdf[l]>=nsdf[l+1] && nsdf[l]>=top*.9){ bl = l; break; }                                          // the first strong peak is the period
    if(bl && top>.88){ const y0 = nsdf[bl-1], y1 = nsdf[bl], y2 = nsdf[bl+1], den = y0-2*y1+y2; got.push(69+12*Math.log2(fs/(bl+(den ? .5*(y0-y2)/den : 0))/440)); }
  }
  got.sort((p,q) => p-q);
  return got.length>=4 && got[got.length-1]-got[0]<.9 ? got[got.length>>1] : 0;
}
/* the semitones that move a pitch onto the nearest note of a set of pitch classes */
function inKey(m,pcs){ const r = Math.round(m); for(let k=0;k<7;k++) for(const sgn of [1,-1]) if(pcs.includes((((r+sgn*k)%12)+12)%12)) return r+sgn*k-m; return 0; }
function kitSample(buf,midi){   // a one-shot: where its sound starts, and a gain that evens out the set
  const d = buf.getChannelData(0); let pk = 0, at = 0;
  for(let i=0;i<d.length;i++){ const v = Math.abs(d[i]); if(v>pk) pk = v; }
  while(at<d.length && Math.abs(d[at])<pk*.03) at++;
  const t0 = at/buf.sampleRate;
  return {buf, midi, dom:midi ? 0 : dominant(d,buf.sampleRate,t0,Math.min(buf.duration,t0+.5))[0], at:Math.max(0,t0-.002), lvl:.85/(pk||1)};
}
async function loadBuiltin(){
  if(bankState!=='idle') return;
  bankState = 'loading'; paintBank();
  const grab = async url => { const r = await fetch(url); if(!r.ok) throw 0; return ctx.decodeAudioData(await r.arrayBuffer()); };
  const brkP = Promise.all(BRK.map(async ([url,name,bpm0,bars,a0,lvl,T,kinds]) => { try { const buf = await grab(url), d = buf.getChannelData(0); let pk = 0, at = 0;
    for(let i=0;i<d.length;i++){ const v = Math.abs(d[i]); if(v>pk) pk = v; } while(at<d.length && Math.abs(d[at])<pk*.03) at++;
    return {buf, off:at/buf.sampleRate-a0, name, bpm:bpm0, bars, lvl, T, kinds, S:sliceStarts(buf,T,at/buf.sampleRate-a0)}; } catch(_){ return null; } }));   // off: how far this browser's decoder has shifted the sound
  let line = Promise.resolve(); const turn = fn => (line = line.then(() => new Promise(r => setTimeout(r,0))).then(fn));   // one recording is analysed per task, so the scheduler's timer gets its turn in between
  const got = await Promise.all(BUILTIN.map(async ([url,name,vox]) => { try { const raw = await grab(url); return await turn(() => { const buf = shrink(raw); return {name, buf, segs:slices(buf), vox:!!vox}; }); } catch(_){ return null; } }));
  bank = got.filter(Boolean); bankState = 'ready'; paintBank(); drawPool();
  brk = await brkP;
  await Promise.all(Object.keys(KIT).map(async k => { const set = []; for(const [url,midi] of KIT[k]){ try { set.push(kitSample(await grab(url),midi)); } catch(_){ } } kit[k] = set; }));
  kitOK = Object.keys(KIT).every(k => kit[k].length);
  const cs = await Promise.all(CHORDS.map(async ([url,root,cents,pcs,fam]) => { try { const buf = await grab(url); return {...kitSample(buf,1), url, root, cents, pcs, fam, long:buf.duration>1}; } catch(_){ return null; } }));
  chordSet = cs.filter(Boolean);
}
/* one note or hit from the sampled instruments, repitched from the nearest recorded note */
function kitNote(g,name,midi,t,vel,dur,pan=0,out=g.layers.voice){
  const set = kit[name]; if(!set || !set.length) return;
  let k = set[0]; for(const c of set) if(Math.abs(c.midi-midi)<Math.abs(k.midi-midi)) k = c;
  const s = ctx.createBufferSource(), e = ctx.createGain(), p = ctx.createStereoPanner(), slow = name==='glass' || name==='bowed';
  s.buffer = k.buf; s.playbackRate.value = (k.midi ? Math.pow(2,(midi-k.midi)/12) : midi && k.dom ? near(midi,k.dom) : 1)*tuneMul;   // drums are tuned by their strongest frequency p.pan.value = pan;
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(vel*k.lvl,t+(slow ? .3 : .003));
  if(dur) e.gain.setTargetAtTime(0,t+dur,slow ? .35 : .12);
  s.connect(e); e.connect(p); p.connect(out); s.start(t,k.at); if(dur) s.stop(t+dur+2.5);
}
/* ---------- the pool ----------
   Sixteen slices of the recordings, eight that hold a steady note and eight that do not. Whatever the tape does with samples, it does with these: the samples
   in the gaps, A's and B's own, the collage. The tape code draws the pool; the listener can have another drawn, play any of the sixteen, have more of one,
   hear one alone, or make one the sample instrument */
let smpPool = [];
/* the recordings sorted: slices that can carry a note (a steady pitch, or failing that a clear strongest frequency), and the rest */
function pool(){   // the pool's slices sorted: those that can carry a note, and the rest
  const B = ownBank || bank; if(B.sorted) return B.sorted;
  const tonal = [], noisy = [], loose = [];
  for(const q of smpPool){ const sg = q.sg; if(sg.midi) tonal.push(q); else { noisy.push(q); if(sg.tune) loose.push(q); } }
  loose.sort((x,y) => y.sg.peak-x.sg.peak);
  return B.sorted = {tonal:tonal.concat(loose.slice(0,Math.max(4,loose.length>>1))), noisy:noisy.length ? noisy : tonal};
}
function chop(g,q,t,len,rate,vel,pan,off=0,out=g.layers.voice){   // a short cut of one slice
  const l = Math.min(len,(q.sg.b-q.sg.a-off)/rate); if(l<.03) return;
  const s = ctx.createBufferSource(), e = ctx.createGain(), p = ctx.createStereoPanner(), v = vel*clamp(.2/q.sg.rms,.5,9);
  s.buffer = q.clip.buf; s.playbackRate.value = rate*tuneMul; p.pan.value = pan;
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(v,t+.004); e.gain.setTargetAtTime(0,t+l*.75,l*.1+.004);
  s.connect(e); e.connect(p); p.connect(out); s.start(t,q.sg.a+off,l*rate*1.5+.05);
}
const tuned = (q,target,base=1) => q.sg.tune ? base*near(target,q.sg.tune+12*Math.log2(base)) : base;   // the rate that puts a slice's own frequency on a note
const near = (target,m) => { while(target-m>7) target -= 12; while(target-m<-7) target += 12; return Math.pow(2,(target-m)/12); };   // the rate that moves a slice to a note, by the shortest way
/* the Chords layer: recorded chords. For each chord of the tape, a recording is moved onto its root; the one that wins has every note inside the scale,
   belongs to the tape's favourite family and needs the least shifting */
function recordedChord(g,S,ch,t,len,bar,scale){
  if(!chordSet.length) return;
  const root = (((ch.root ?? ch.bass)%12)+12)%12;
  let c = null, sh = 0, cost = 1e9;
  const one = ch.par && S.chd.fix>=0 ? chordSet.find(x => x.url===CHORDS[S.chd.fix][0]) : null;   // a tape built on one recorded chord plays that recording on every root, whatever notes it lands on
  if(one){ c = one; sh = ((root-one.root+18)%12)-6; }
  else chordSet.forEach((x,i) => {
    const far = ((root-x.root+18)%12)-6; let out = 0;
    for(const q of x.pcs) if(!scale.includes((((x.root+far+q)%12)+12)%12)) out++;
    const k = out*6+Math.abs(far)*.5+(x.fam===S.chd.fam ? 0 : 2)-(x.pcs.length-2)*.5+((i+bar)%3)*.2;   // fuller chords are worth a little shifting
    if(k<cost){ cost = k; c = x; sh = far; }
  });
  if(!c) return;
  const s = ctx.createBufferSource(), e = ctx.createGain();
  s.buffer = c.buf; s.playbackRate.value = Math.pow(2,(sh-c.cents/100)/12)*tuneMul;
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime((c.long ? .26 : .3)*c.lvl,t+.004);
  if(c.long) e.gain.setTargetAtTime(0,t+len,.25);
  const cp = ctx.createStereoPanner(); cp.pan.value = ((bar*3+Math.round(t*4))%5-2)*.28;
  s.connect(e); e.connect(cp); cp.connect(g.layers.chord); s.start(t,c.at); if(c.long) s.stop(t+len+2);
}
/* a section played only on sampled instruments: the tape's own chords, tune, bass and beat */
function sampledBand(g,S,ch,s,bis,bar,t,d){
  const Q = S.samp, other = Q.mel==='kalimba' ? 'vibes' : 'kalimba', ai = Q.arp.indexOf(s), ev = S.motifs[S.form[bis>>1]][(bis%2)*16+s], h = S.bassPat[s], ht = S.hat[s];
  if(s===0) ch.pad.slice(0,3).forEach((m,i) => { while(m<60) m += 12; while(m>=80) m -= 12; kitNote(g,Q.pad,m,t+i*.03,.3,16*d*1.05,i-1); });   // a held chord, bowed again each bar
  if(ai>=0) kitNote(g,other,ch.bell[(ai+bar)%ch.bell.length],t,.4,0,.35);
  if(ev){ let m = leadMidi(S,ch,ev); while(m>88) m -= 12; kitNote(g,Q.mel,m,t,.75*ev.vel,0,-.25); }
  if(h) kitNote(g,Q.bass,ch.bass+fifthOf(ch.bass,h.off,ch),t,.8*h.vel,h.len*d*1.5);
  if(S.kick[s]) kitNote(g,'low',ch.bass,t,.9*S.kick[s],0);                       // the drum tuned to the chord's root
  if(S.snare[s]) kitNote(g,'snap',ch.pad[1] ?? ch.bass,t+.004,.7*S.snare[s],0);
  if(ht) kitNote(g,'shake',0,t,.3*ht.vel,0,.3);
  if(s===3 || s===10) kitNote(g,'click',ch.pad[ch.pad.length-1]+12,t,.25,0,-.5);
}
/* a chord built from the recordings: each of its notes goes to a different slice, retuned to it, and they enter a sixteenth apart.
   It uses the slices with the least definite pitch, which blur into a chord best */
function sampleChordSpread(g,S,ch,t,d,pick,len){
  const P = pool();
  if(!P.soft){ const all = P.noisy.filter(q => q.sg.tune).sort((a,b) => a.sg.peak-b.sg.peak); P.soft = all.slice(0,Math.max(3,Math.ceil(all.length*.6))); }
  if(P.soft.length<3) return false;
  const notes = ch.pad.slice(0,4);
  notes.forEach((m,i) => { const q = P.soft[Math.floor(((pick*(i+1)*7.31)%1)*P.soft.length)]; chop(g,q,t+i*d,len,tuned(q,m),.4,(i/(notes.length-1 || 1)-.5)*1.5); });
  return true;
}
/* a section cut only from the recordings: grains for a beat, each tuned to a note of the chord, and slices retuned to carry the bass and the tune */
function collage(g,S,ch,s,sb,bis,t,d){
  const P = pool(), C = S.col, pick = (list,x) => list[Math.min(list.length-1,(x*list.length)|0)];
  if(!P.noisy.length) return;
  const root = ch.bass+12, third = ch.pad[1] ?? root, top = ch.pad[ch.pad.length-1];
  if(C.rhythm.includes(s)){ const q = pick(P.noisy,C.a); chop(g,q,t,2.2*d,tuned(q,root),s ? .8 : 1,-.4,(sb%4)*.06); }
  if(s===4 || s===12){ const q = pick(P.noisy,C.b); chop(g,q,t,1.6*d,tuned(q,third,C.up),.8,.4); }
  if(s%2===0 && C.tick[(s>>1)%C.tick.length]){ const q = pick(P.noisy,C.c); chop(g,q,t,.6*d,tuned(q,top,2),.35,s%4 ? .7 : -.7,.05); }
  if(s===2 && sb%2===0){ const q = pick(P.noisy,(C.a+sb*.13)%1); chop(g,q,t,10*d,q.sg.tune ? Math.pow(2,inKey(q.sg.tune,keyNow || S.scale)/12) : 1,.6,0); }   // every other bar, a longer scrap
  if(!P.tonal.length) return;
  const T = pick(P.tonal,C.tone), M = pick(P.tonal,C.mel), ev = S.motifs[S.form[bis>>1]][(bis%2)*16+s];
  if(s===0){ chop(g,T,t,16*d*.98,tuned(T,root),.45,0); sampleChordSpread(g,S,ch,t,d,C.tone+sb*.37,12*d); }                        // the root, and the chord spread over other slices
  if(ev) chop(g,M,t,Math.max(ev.len*d,.25),tuned(M,leadMidi(S,ch,ev)),.7*ev.vel,.2);                                                         // the A melody
}
function paintBank(note){ const msg = note || (['idle','loading','ready'].includes(bankState) ? '' : 'the recordings could not be loaded: the tape plays without samples'); if(msg) logLine(msg); }
/* one slice, as its tape plays it: whole, backwards, or stuttered on the eighths before it is let go */
function samplePhrase(g,S,t,v,d,pan,stopAt){   // stopAt: the moment it is cut off, however much of it is left
  if(!smpPool.length) return t;
  let {clip, sg} = smpPool[Math.min(smpPool.length-1,(v.clip*smpPool.length)|0)];
  if(v.fix){ clip = v.fix.clip; sg = v.fix.sg; }   // a sample that comes back is the one that was heard
  else if(featNow && !v.free){ clip = featNow.clip; sg = featNow.sg; }   // while a sample is featured it takes the place of the tape's other choices
  const sp = S.speakers[v.who];
  const base = (sg.midi ? 1 : .4+.6*sp.pace)*(sp.whisper ? .5 : 1), key = sg.tune ? inKey(sg.tune+12*Math.log2(base),keyNow || S.scale) : 0, rate = base*Math.pow(2,key/12)*tuneMul, len = Math.min(sg.b-sg.a,3.4*rate), dur = len/rate, lvl = clamp(.1/sg.rms,.3,6);
  if(dur<.15) return t;
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), env = ctx.createGain(), p = ctx.createStereoPanner(), A = env.gain;
  const [hf,lf,lq] = sp.fx==='radio' ? [500,2600,2] : sp.fx==='room' ? [140,5000,.7] : [300,3400,.7];   // each speaker is a way of hearing: a radio, a room, a telephone
  hp.type='highpass'; hp.frequency.value=hf; lp.type='lowpass'; lp.frequency.value=lf; lp.Q.value=lq; p.pan.value = pan;
  hp.connect(lp); lp.connect(env); p.connect(g.layers.voice);
  if(stopAt){ const gate = ctx.createGain(); gate.gain.setTargetAtTime(0,stopAt-.012,.004); env.connect(gate); gate.connect(p); } else env.connect(p);
  const cut = (buf,when,off,l) => { const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(hp); s.start(when,off,l); };
  let end = t+dur;
  A.setValueAtTime(0,t);
  if(v.mode==='reverse'){
    if(!sg.rev){ const src = clip.buf.getChannelData(0), sr = clip.buf.sampleRate, i0 = Math.floor(sg.a*sr), n = Math.max(1,Math.min(src.length-i0,Math.floor((sg.b-sg.a)*sr)));
      sg.rev = ctx.createBuffer(1,n,sr); const o = sg.rev.getChannelData(0); for(let i=0;i<n;i++) o[i] = src[i0+n-1-i]; }
    cut(sg.rev,t,Math.max(0,sg.rev.duration-len),len);
    A.setValueAtTime(lvl*.1,t); A.exponentialRampToValueAtTime(lvl*1.6,end-.03); A.setTargetAtTime(0,end-.03,.012);
  } else if(v.mode==='chop'){
    const gr = Math.min(1.4*d,.2,dur*.5), iv = 2*d, t1 = t+3*iv;
    for(let i=0;i<3;i++){ cut(clip.buf,t+i*iv,sg.a,gr*rate); A.setTargetAtTime(lvl*(.55+.15*i),t+i*iv,.004); A.setTargetAtTime(0,t+i*iv+gr*.8,.012); }
    cut(clip.buf,t1,sg.a,len); A.setTargetAtTime(lvl,t1,.006); end = t1+dur; A.setTargetAtTime(0,end-.06,.02);
  } else { cut(clip.buf,t,sg.a,len); A.setTargetAtTime(lvl,t,.008); A.setTargetAtTime(0,end-.06,.02); }
  showSaid({clip, sg}, clip.name, Math.floor(sg.a/60)+':'+String(Math.floor(sg.a%60)).padStart(2,'0')+(v.mode==='reverse' ? ', backwards' : v.mode==='chop' ? ', stuttered' : '')+(sp.whisper ? ', half speed' : '')+(sg.tune ? ', on '+NOTE[((Math.round(sg.tune+12*Math.log2(base)+key)%12)+12)%12] : ''), t);
  return stopAt ? Math.min(end,stopAt) : end;
}
/* a sample the listener has asked for with the Different sample button. It belongs to the tape it was picked on: a new tape starts with only its own. While one is picked it comes back at every change point, whole, backwards or stuttered,
   and in the bars between it is cut into the song's own rhythm, tuned to the chord */
let featured = null, featNow = null;   // featured: the listener's pick; featNow: what is featured in the bar being scheduled, theirs or the tape's own
/* every tape has two samples of its own, picked by the tape code from the pool: one for A and A', another for B. Each is planned: it has its
   stretch of bars inside its section (S.smpPlan). In the last quarter of B into A it is A's sample that plays */
const sampleFit = sg => sg.rms>=.03 && sg.b-sg.a>=.3;
function tapeSamples(S){
  const B = ownBank || bank; if(!smpPool.length) return {A:null, B:null};
  if(B.defKey!==S.seed){ const at = (list,x) => list.length ? list[Math.min(list.length-1,(x*list.length)|0)] : null, qa = at(smpPool,S.featPick), rest = smpPool.filter(q => q.clip!==qa.clip);
    B.defKey = S.seed; B.defQ = {A:qa, B:at(rest.length ? rest : smpPool.filter(q => q!==qa),S.featPickB)}; }
  return B.defQ;
}
function plannedSample(S,sec,sb,mixA){
  const k = sec==='BA' ? (mixA>=3 ? 'A' : 'B') : sec==='B' ? 'B' : sec==='A' || sec==='A2' ? 'A' : ''; if(!k) return null;
  const w = S.smpPlan[k]; return (sec==='BA' && k==='A') || (sb>=w.from && sb<w.from+w.len) ? tapeSamples(S)[k] : null;
}
const sliceAt = sg => Math.floor(sg.a/60)+':'+String(Math.floor(sg.a%60)).padStart(2,'0');
function paintFeat(){ paintPads(); }
/* a sample alone, and big: at the next bar line the band stops for one or two bars and the slice plays whole, loud, in the middle, with extra reverb;
   if it is over well before the band comes back, it sounds once more an octave lower */
function sampleAlone(q){
  if(!playing || !G || ending) return;
  const d = 60/bpm/4, t1 = nextDownbeat(.12), len = (q.sg.b-q.sg.a)/tuneMul, bars = len>14*d ? 2 : 1, gap = bars*16*d, M = G.bus.gain, big = ctx.createGain(); big.gain.value = .45; G.nodes.push(big); G.layers.voice.connect(big); big.connect(E.revIn);
  M.cancelScheduledValues(t1-.02); M.setTargetAtTime(0,t1-.02,.006); M.setTargetAtTime(1,t1+gap-.004,.003); G.hold = t1+gap;
  big.gain.setTargetAtTime(0,t1+gap,.4);
  const k = padRate(q); chop(G,q,t1,gap,k,1,0);
  if(len<gap-8*d) chop(G,q,t1+gap/2,gap/2,k*.5,.8,0);
  setTimeout(() => { if(playing) logLine('the band stops for '+(bars===1 ? 'a bar' : 'two bars')+': '+q.clip.name+' alone'); },Math.max(0,(t1-ctx.currentTime)*1000));
}
/* the pool on the page: a row for each slice, with what can be done with it. A slice played by hand is always in tune and in key: it is moved to the
   nearest note of the scale now sounding, which also takes out how far off pitch the recording is */
function drawPool(fresh){
  const B = ownBank || bank, ton = [], aton = []; for(const clip of B) for(const sg of clip.segs) if(sampleFit(sg)) (sg.midi ? ton : aton).push({clip, sg});
  const rq = fresh ? Math.random : mulberry32(seed ^ 0xbb67ae85), kept = fresh ? smpPool.filter(q => (featured && featured.sg===q.sg) || (trackPick && trackPick.sg===q.sg)) : [];   // what the listener is using stays in a new pool
  const draw = (list,note) => { const out = kept.filter(q => !!q.sg.midi===note); list = list.filter(q => !out.some(o => o.sg===q.sg)); while(out.length<8 && list.length) out.push(list.splice((rq()*list.length)|0,1)[0]); return out; };
  smpPool = draw(ton,true).concat(draw(aton,false)); B.sorted = null; B.defKey = null;
  paintPads(); if(song) paintPlan(playing ? lastBar : 0);
}
const padRate = q => q.sg.tune ? Math.pow(2,inKey(q.sg.tune,keyNow || song.scale)/12) : 1;
const padName = q => q.clip.name+' at '+sliceAt(q.sg);
async function playPad(q){
  if(!playing) await play(); if(!playing || !G) return;
  const rate = padRate(q);
  chop(G,q,ctx.currentTime+.03,(q.sg.b-q.sg.a)/rate,rate,.9,0); logLine('sample played by hand: '+padName(q)+(q.sg.tune ? ', on '+NOTE[((Math.round(q.sg.tune+12*Math.log2(rate))%12)+12)%12] : ', as it is: no pitch found'));
}
function paintPads(){
  const box = $('smpTbl'), line = $('trkLine'); if(!box) return;
  if(line) line.textContent = trackPick ? 'Sample instrument: '+padName(trackPick)+'. It takes the tune from the lead in about half of the eight-bar phrases; its row in the plan shows which.' : '';
  if(!smpPool.length){ box.innerHTML = '<tbody><tr><td>'+(bankState==='ready' ? 'no recordings' : 'The recordings load when you press Play.')+'</td></tr></tbody>'; return; }
  const b = (i,act,text,on) => '<button type="button" class="btn small" data-pad="'+i+'" data-act="'+act+'"'+(on===undefined ? '' : ' aria-pressed="'+on+'"')+'>'+text+'</button>';
  box.innerHTML = '<tbody>'+smpPool.map((q,i) => '<tr><th scope="row">'+padName(q)+' <span class="muted">· '+(q.sg.midi ? NOTE[((Math.round(q.sg.midi)%12)+12)%12] : 'no steady note')+'</span></th><td>'+b(i,'play','► Play')+' '+b(i,'more','More of it',!!featured && featured.sg===q.sg)+' '+b(i,'alone','Alone')+' '+b(i,'track','As instrument',!!trackPick && trackPick.sg===q.sg)+'</td></tr>').join('')+'</tbody>';
}
$('smpTbl').addEventListener('click', ev => { const t = ev.target.closest && ev.target.closest('[data-pad]'); if(!t) return; const q = smpPool[+t.dataset.pad]; if(!q) return;
  ({play:() => playPad(q), more:() => setFeatured(q), alone:async () => { if(!playing) await play(); sampleAlone(q); }, track:() => setTrack(trackPick && trackPick.sg===q.sg ? null : q)})[t.dataset.act]();
  const again = $('smpTbl').querySelector('[data-pad="'+t.dataset.pad+'"][data-act="'+t.dataset.act+'"]'); if(again && again.focus) again.focus(); });
$('newPool').addEventListener('click', () => { if(bankState==='ready') drawPool(true); });
/* ---------- the sample instrument ----------
   The listener can make any slice of the pool an instrument: a tonal track that plays the tune. It and the lead never play together, and one of them always
   does where the plan has the lead in: the tape code gives each eight-bar phrase to one or the other, about half each. The slice is moved by whole octaves to
   where the tune lies, so the tune keeps its shape. Muted, or without a slice, the track leaves every phrase to the lead */
let trackPick = null;
function trackTurn(S,bar){   // is this bar in a phrase that the sample instrument plays?
  const a = sectionAt(bar,true); if(a.sec==='I' || a.sec==='O' || a.sec==='E' || a.sec==='X') return false;
  return mulberry32(((S.seed ^ 0x5be0cd19)+Math.imul((a.mb>>3)+1,0x9e3779b1))>>>0)()<.5;
}
function trackNote(g,S,q,midi,t,dur,vel){
  if(S.tuneMid===undefined){ let sum = 0, n = 0; for(const M of [S.motifs,S.motifsB]) for(const k in M) for(const ev of M[k] || []) if(ev && S.ladder[ev.idx]!==undefined){ sum += S.ladder[ev.idx]; n++; } Object.defineProperty(S,'tuneMid',{value:n ? sum/n : S.ladder[S.ladder.length>>1], enumerable:false}); }   // where the tune lies: the middle of its notes
  const sg = q.sg, own = sg.midi || sg.tune || 0, mid = S.tuneMid, oct = own ? 12*Math.round((mid-own)/12) : 0, rate = (own ? Math.pow(2,(midi-own-oct)/12) : 1)*tuneMul;
  const s = ctx.createBufferSource(), e = ctx.createGain(), len = Math.min(dur+.12,(sg.b-sg.a)/rate), v = vel*.8*clamp(.2/sg.rms,.5,9);   // (twice the level it first had, which the owner found too quiet)
  s.buffer = q.clip.buf; s.playbackRate.value = rate;
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(v,t+.006); e.gain.setTargetAtTime(0,t+Math.max(.03,len-.1),.035);
  s.connect(e); e.connect(g.layers.smp); s.start(t,sg.a,len*rate+.05);
}
function setTrack(q){ trackPick = q; paintPads(); if(song) paintPlan(playing ? lastBar : 0); }
function setFeatured(q){ featured = q && !(featured && featured.sg===q.sg) ? q : null; paintFeat(); }
function featHook(g,S,ch,s,sb,t,d){   // every other bar, on the tape's own collage rhythm: short cuts that walk through the sample
  const q = featNow, at = S.col.rhythm.indexOf(s); if(at<0 || sb%2===0) return;
  const len = q.sg.b-q.sg.a, off = len>.35 ? ((at+(sb>>1))*.13)%(len-.25) : 0;
  chop(g,q,t,1.7*d,q.sg.tune ? tuned(q,ch.bass+24) : 1,.42,at%2 ? .45 : -.45,off);
}
function showSaid(q,name,how,t){
  if(!enabled.voice) return;
  setTimeout(() => {
    if(!playing) return;
    logLine('sample: '+name+' at '+how);
  }, Math.max(0,(t-ctx.currentTime)*1000));
}
const ALT = {bell:'Bells', acid:'Acid line', wobble:'Wobble bass', mid:'Mid bass'};
/* a distorted mid-range bass, on some tapes in place of the acid line. Two sawtooth waves a little apart in pitch (their slow beating is the sound), on some tapes
   a square wave an octave below; one note at a time, each held until the next. Then a 24 dB low-pass filter that moves: a triangle LFO in time with the beat, and for
   each note a shape of its own (closing like a pluck, opening, opening and closing, or still), and in the last bar of four all of it rising or falling. Distortion
   comes after the filter, and the low end is cut away to leave the bass proper alone. On half of its tapes it is doubled: it plays the bass line's own notes over an
   808 bass, the two as one instrument, the 808 its bottom; while the bass rests, each of its own notes has an 808 note under it */
function buildMid(g,S,gain){
  const M = S.mid, f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = gain(M.depth*1200), drive = gain(M.drive), sat = ctx.createWaveShaper(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), out = gain(MIDLVL);
  const c = new Float32Array(2048); for(let i=0;i<2048;i++) c[i] = Math.tanh(1.6*(i/1023.5-1));
  sat.curve = c; sat.oversample = '2x';
  for(const f of [f1,f2]){ f.type = 'lowpass'; f.frequency.value = M.cut; lg.connect(f.detune); } f1.Q.value = M.q; f2.Q.value = .7;
  lfo.type = 'triangle'; lfo.frequency.value = 2; lfo.connect(lg); lfo.start(); g.lfos.push(lfo);
  // the low cut is a resonant high-pass that sits near each note's own pitch (set by midNote) and is swept up and down around it in time with the bars:
  // it takes the bottom away and puts a moving peak where the note is. (Q of a high-pass is in decibels)
  const sw = ctx.createOscillator(), sg = gain(700); sw.type = 'triangle'; sw.frequency.value = .5; sw.connect(sg); sg.connect(hp.detune); sw.start(); g.lfos.push(sw); g.midSw = sw; g.midHp = hp;
  hp.type = 'highpass'; hp.frequency.value = 160; hp.Q.value = 15; lp.type = 'lowpass'; lp.frequency.value = 7500;
  g.midIn = gain(1); g.midIn.connect(f1); f1.connect(f2); f2.connect(drive); drive.connect(sat); sat.connect(hp); hp.connect(lp); lp.connect(out); out.connect(g.layers.bell);
  g.midF = [f1,f2]; g.midLfo = lfo; g.nodes.push(f1,f2,sat,hp,lp);
}
const MIDLVL = .07;   // set by measurement after the resonant high-pass, then raised a little at the owner's wish
function midNote(g,S,midi,t,len,acc,slide,s,bar){
  if(!g.midIn) return;
  const M = S.mid, f = mtof(midi), e = ctx.createGain(), d = g.dNow || .1, pk = acc ? 1 : .8;
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(pk,t+.01); e.gain.setTargetAtTime(0,t+len,.05); e.connect(g.midIn);
  if(g.midE){ g.midE.gain.cancelScheduledValues(t); g.midE.gain.setTargetAtTime(0,t,.02); } g.midE = e;   // one note at a time
  for(const [type,mul,cents,lvl] of [['sawtooth',1,M.det,.3],['sawtooth',1,-M.det,.3],...(M.sq ? [['square',.5,3,.22]] : [])]){
    const o = ctx.createOscillator(), m = ctx.createGain(); o.type = type; o.detune.value = cents; m.gain.value = lvl;
    if(slide){ o.frequency.setValueAtTime(f*mul*.84,t); o.frequency.exponentialRampToValueAtTime(f*mul,t+.06); } else o.frequency.value = f*mul;
    o.connect(m); m.connect(e); o.start(t); o.stop(t+len+.4); }
  // the filter: the LFO keeps to the tempo as it is now; the note's shape; the bar's rise or fall
  g.midLfo.frequency.setValueAtTime(M.div/(4*d),t); g.midSw.frequency.setValueAtTime(1/(16*d*(M.div<2 ? 2 : 1)),t);   // the high-pass sweep: one turn in two bars, or in one
  g.midHp.frequency.setTargetAtTime(f*1.2,t,.01);   // between about 0.8 and 1.8 times the note's frequency with the sweep
  const k = bar%4===3 && M.barRamp ? Math.pow(2,(M.barRamp==='up' ? 1 : -1)*(s/8-1)) : 1, base = M.cut*k, lo = base*.55, hi = Math.min(base*4,6500), sh = M.shapes[(s>>1)%8];
  for(const F of g.midF){ const P = F.frequency; P.cancelScheduledValues(t);
    if(sh==='down'){ P.setValueAtTime(hi,t); P.exponentialRampToValueAtTime(base,t+Math.min(len*.9,.22)); }
    else if(sh==='up'){ P.setValueAtTime(lo,t); P.exponentialRampToValueAtTime(hi,t+len*.95); }
    else if(sh==='yoi'){ P.setValueAtTime(lo,t); P.exponentialRampToValueAtTime(hi,t+len*.4); P.exponentialRampToValueAtTime(lo,t+len); }
    else P.setValueAtTime(base,t); }
}
function midStep(g,S,ch,s,t,d,busy){
  const A = S.acid, M = S.mid, ro = g.junc ? g.junc.rot*4 : 0, at = i => A.steps[(i+ro)%16], plays = i => { const x = at(i); return x.on && (x.acc || x.slide || i%4===0); }, st = busy ? at(s) : {on:s===0, n:0, acc:true};
  if(g.midDbl) return;   // doubled, it follows the bass line (see bassNote)
  if(busy ? !plays(s) : s!==0) return;
  let len = 1; while(busy && len<8 && !plays(s+len)) len++; if(!busy) len = 8;   // held until its next note, two beats at most
  const midi = acidPitch(ch,st)+M.oct-12; midNote(g,S,midi,t,len*d,st.acc,st.slide,s,g.barNow || 0);
  if(M.dbl) bass808(g,mtof(midi),t,len*d,st.acc ? .9 : .75);   // doubled, and the bass is resting: its own 808 under each note
}

/* a 303-style line: one oscillator into a squelchy filter that snaps shut on every note, with accents and slides.
   The distortion comes after the filter and is kept moderate: with the filter shut the line stays clean, and opening it drives the line into the distortion */
function acidPitch(ch,st){ const lo = ch.bass+12; let m = [lo,lo,lo+12,ch.pad[1] ?? lo,ch.pad[2] ?? lo][st.n]; if(st.n!==2){ while(m>=lo+12) m -= 12; while(m<lo) m += 12; } return m; }
function acidStep(g,S,ch,s,t,d,busy){
  const A = S.acid, ro = g.junc ? g.junc.rot*4 : 0, st = busy ? A.steps[(s+ro)%16] : {on:s%4===0, n:0, acc:false, slide:false}; if(!st.on) return;   // in the background it only pulses the root on the beat
  const prev = busy ? A.steps[(s+ro+15)%16] : st, f = mtof(acidPitch(ch,st)), slid = prev.on && prev.slide, len = (st.slide ? 1.15 : .55)*d;
  const o = ctx.createOscillator(), flt = ctx.createBiquadFilter(), e = ctx.createGain(), top = Math.min(9000,A.cut*Math.pow(2,A.env*(st.acc ? 1.25 : .8)));
  o.type = A.wave;
  if(slid){ o.frequency.setValueAtTime(mtof(acidPitch(ch,prev)),t); o.frequency.exponentialRampToValueAtTime(f,t+.055); } else o.frequency.setValueAtTime(f,t);
  flt.type = 'lowpass'; flt.Q.value = A.q*(st.acc ? 1.25 : 1);
  flt.frequency.setValueAtTime(slid ? top*.6 : top,t); flt.frequency.setTargetAtTime(A.cut,t,A.decay*(st.acc ? .7 : 1));
  e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(st.acc ? 1 : .62,t+.004); e.gain.setTargetAtTime(0,t+len,.02);
  o.connect(flt); flt.connect(e); e.connect(g.acidIn); o.start(t); o.stop(t+len+.25);
}
/* wobble basses, six kinds. In all of them an LFO in time with the beat, at a rate that changes from beat to beat, moves the tone:
   classic  two saws and a sub through a resonant low-pass
   reese    widely detuned saws beating, a gentle low-pass and a notch moving against it
   vowel    two formant filters sliding between vowels
   growl    FM, with the LFO on the modulation depth
   folded   a sine pushed through a wavefolder, with the LFO on how far it folds
   nasal    a square through a narrow band-pass
   The distortion comes after the filters and is kept moderate, so that it is the sweep that pushes the sound in and out of it */
const WOBK = {classic:'classic', reese:'reese', vowel:'vowel', growl:'growling', fold:'folded', nasal:'nasal'};
const FOLD = new Float32Array(2048).map((_,i) => Math.sin((i/1023.5-1)*Math.PI*2.5));
/* after the wobble bass's distortion. Below 160 Hz it goes on as it is, so that the bottom stays steady and in the middle. Above, first a character, one a tape:
   body    two fixed resonances, like a small box it is played through
   phaser  four all-pass filters moved slowly, mixed with the sound itself: notches that travel
   comb    a very short delay fed back into itself, its length moving a little: a metallic ring
   then a chorus: three copies delayed by 11 to 23 ms, each delay moving at its own slow rate, spread from left to right */
function wobFx(g,S,inp,out,gain){
  const C = S.wob.fx, bq = (type,f,q,db) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if(db) b.gain.value = db; g.nodes.push(b); return b; };
  const lfo = (hz,amt,param) => { const o = ctx.createOscillator(), m = gain(amt); o.type = 'sine'; o.frequency.value = hz; o.connect(m); m.connect(param); o.start(); g.lfos.push(o); };
  const lo = bq('lowpass',160,.7), hi = bq('highpass',160,.7), bus = gain(1); inp.connect(lo); lo.connect(out); inp.connect(hi);
  if(C.char==='body'){ const a = bq('peaking',C.f1,3,9), b = bq('peaking',C.f2,3.5,9), m = gain(.8); hi.connect(a); a.connect(b); b.connect(m); m.connect(bus); }
  else if(C.char==='phaser'){ let n = hi; for(const f of [420,820,1500,2600]){ const a = bq('allpass',f,.8); lfo(C.rate,1100,a.detune); n.connect(a); n = a; } const d = gain(.78), w = gain(.78); hi.connect(d); d.connect(bus); n.connect(w); w.connect(bus); }
  else { const dl = ctx.createDelay(.05), fb = gain(.55), tone = bq('lowpass',3200,.7), d = gain(.7), w = gain(.55); dl.delayTime.value = C.ct; lfo(C.rate,C.ct*.2,dl.delayTime);
    hi.connect(dl); dl.connect(tone); tone.connect(fb); fb.connect(dl); hi.connect(d); d.connect(bus); dl.connect(w); w.connect(bus); g.nodes.push(dl); }
  const dry = gain(.65); bus.connect(dry); dry.connect(out);
  [[.011,.31,-.8],[.017,.47,.8],[.023,.73,0]].forEach(([dt,hz,pan]) => { const dl = ctx.createDelay(.05), w = gain(.4), p = ctx.createStereoPanner(); dl.delayTime.value = dt; lfo(hz,C.wide,dl.delayTime); p.pan.value = pan;
    bus.connect(dl); dl.connect(w); w.connect(p); p.connect(out); g.nodes.push(dl,p); });
}
function wobStep(g,S,ch,s,bar,t,d,busy){
  const W = S.wob, K = W.kind;
  for(const [at,len,ni] of busy ? W.hits : [[0,16,0]]) if(at===s){   // in the background: one long note a bar, wobbling slowly
    let note = ni===1 ? (ch.pad[1] ?? ch.bass) : ch.bass+12+(ni===2 ? 12 : 0); while(note<ch.bass+12) note += 12; while(ni!==2 && note>=ch.bass+24) note -= 12;
    const f = mtof(note), dur = len*d, end = t+dur+.2, e = ctx.createGain(), lfo = ctx.createOscillator(), sign = W.shape==='down' ? -1 : 1;
    lfo.type = W.shape==='sine' || W.shape==='triangle' ? W.shape : 'sawtooth';   // a rising saw opens slowly and snaps shut; falling, it plucks
    for(let b=0;b*4<len;b++) lfo.frequency.setValueAtTime((busy ? W.rates[(bar*4+(s>>2)+b+(g.junc ? g.junc.rot*5 : 0))%16] : .5)/(4*d),t+b*4*d);
    const mod = (param,amt) => { const m = ctx.createGain(); m.gain.value = amt*sign; lfo.connect(m); m.connect(param); };
    const osc = (type,det,lvl,to) => { const o = ctx.createOscillator(), m = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; m.gain.value = lvl; o.connect(m); m.connect(to); o.start(t); o.stop(end);
      if(W.fx.scoop && busy){ o.detune.setValueAtTime(det-W.fx.scoop*100,t); o.detune.linearRampToValueAtTime(det,t+.07); }   // on some tapes each note is scooped up from a semitone or more below
      return o; };
    const bq = (type,freq,q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; return b; };
    const pre = ctx.createGain(), mid = W.cut*Math.pow(2,W.depth/2);   // the oscillators' mix, on its way to the filters
    let lvl = 1;
    if(K==='reese'){
      osc('sawtooth',-W.wide,.33,pre); osc('sawtooth',W.wide,.33,pre); osc('sawtooth',-1196,.26,pre);
      const lp = bq('lowpass',mid*.8,1.2), nt = bq('notch',mid*1.7,2.5); mod(lp.detune,W.depth*450); mod(nt.detune,-W.depth*500);
      pre.connect(lp); lp.connect(nt); nt.connect(e); lvl = 1.15;
    } else if(K==='vowel'){
      osc('sawtooth',-6,.42,pre); osc('sawtooth',6,.3,pre); osc('square',-1200,.2,pre);
      const [a,am,b,bm] = W.tri ? [475,790,990,260] : [367,-470,1407,775], f1 = bq('bandpass',a,5), f2 = bq('bandpass',b,7), up = ctx.createGain();   // oo to ah, or oh to ee
      mod(f1.detune,am); mod(f2.detune,bm); pre.connect(f1); pre.connect(f2); f1.connect(up); f2.connect(up); up.gain.value = 2.6; up.connect(e);
      osc('sine',0,.5,e); lvl = .82;
    } else if(K==='growl'){
      const car = osc('sine',0,.8,pre), mo = ctx.createOscillator(), mg = ctx.createGain();
      mo.frequency.value = f*W.ratio; mg.gain.value = f*W.idx*.5; mod(mg.gain,f*W.idx*.45); mo.connect(mg); mg.connect(car.frequency); mo.start(t); mo.stop(end);
      osc('sine',-1200,.3,pre);
      const lp = bq('lowpass',3200,.7); pre.connect(lp); lp.connect(e); lvl = .6;
    } else if(K==='fold'){
      const fg = ctx.createGain(), fo = ctx.createWaveShaper(), lp = bq('lowpass',4200,.7); fg.gain.value = .5; mod(fg.gain,.4); fo.curve = FOLD; fo.oversample = '2x';
      osc('sine',0,1,fg); fg.connect(fo); fo.connect(lp); lp.connect(e); osc('sine',-1200,.45,e); lvl = .47;
    } else if(K==='nasal'){
      osc('square',0,.5,pre); osc('sawtooth',1200,.24,pre);
      const bp = bq('bandpass',mid*1.5,W.q+3), up = ctx.createGain(); mod(bp.detune,W.depth*650); pre.connect(bp); bp.connect(up); up.gain.value = 2.4; up.connect(e);
      osc('sine',0,.55,e); lvl = .85;
    } else {
      osc('sawtooth',-9,.35,pre); osc('sawtooth',9,.35,pre); osc('square',-1200,.22,pre);
      const lp = bq('lowpass',mid,W.q); mod(lp.detune,W.depth*600); pre.connect(lp); lp.connect(e);
    }
    e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(lvl,t+.012); e.gain.setTargetAtTime(0,t+Math.max(.03,dur-.03),.02);
    e.connect(g.acidIn); lfo.start(t); lfo.stop(end);
  }
}
function tom(g,S,t,i){
  const f = S.kickTune*[0,3.4,2.7,2.1,1.6][i], o = ctx.createOscillator(), env = ctx.createGain();
  o.frequency.setValueAtTime(f*1.5,t); o.frequency.exponentialRampToValueAtTime(f,t+.06);
  env.gain.setValueAtTime(.6,t); env.gain.setTargetAtTime(0,t+.03,.09);
  o.connect(env); env.connect(g.drumIn); o.start(t); o.stop(t+.8);
}
/* one slot of a sampled break: a slice of the recording, played at the speed that fits the slot, cut off at the slot's end so that rests stay rests.
   A slice may be re-struck several times within its span (a roll), pitched, or played backwards; each new slice cuts off the one before */
let brk = [];
/* where each slice really starts. The table's times lie on the break's own sixteenths, but a drummer's hit is often a little after its sixteenth (up to 50 ms in these
   recordings), or has begun just before it. A slice put on a straight grid then sounds late, or the slice before it ends with the start of this hit. Level here is the
   loudest sample of each half millisecond, and "loud" three tenths of the loudest in the first part of the slice. If it is quiet at the table's time, the start moves
   forward to where it first gets loud. If it is loud there already, the start moves back, by 20 ms at most, to where that hit rose out of quiet; in a sound that only
   rings on, with no quiet before it, the table's time stays */
function sliceStarts(buf,T,off){
  const x = buf.getChannelData(0), sr = buf.sampleRate, w = Math.max(1,Math.round(sr/2000)), out = [];
  const lv = j => { let m = 0; for(let e = Math.min(x.length,j+w), i = Math.max(0,j);i<e;i++){ const v = Math.abs(x[i]); if(v>m) m = v; } return m; };
  for(let i=0;i<T.length;i++){
    const a = T[i]+off, nx = i+1<T.length ? T[i+1]+off : buf.duration, ja = Math.round(a*sr), span = Math.round(Math.min(.06,(nx-a)*.4)*sr);
    let pk = 0; for(let j=ja;j<ja+span;j+=w) pk = Math.max(pk,lv(j));
    let j = ja;
    if(Math.max(lv(ja),lv(ja+w),lv(ja+2*w),lv(ja+3*w))<pk*.3){ while(j<ja+span && lv(j)<pk*.3) j += w; while(j>ja && lv(j-w)>=pk*.1) j -= w; }   // quiet here: forward to the hit, then back to its foot
    else { let k = ja, lim = ja-Math.round(.02*sr); while(k>lim && lv(k-w)>=pk*.1) k -= w; if(k>lim) j = k; }                               // loud here: back to its foot, if it has one
    out.push(Math.max(0,j/sr)); }
  // then the owner's rule: a slice that still ends on a spike (the last 8 ms over twice as loud as the 12 ms before them, and no small thing in the slice) is wrongly
  // cut. The spike belongs to the next slice, whose start moves back to the spike's foot, by 25 ms at most
  const pkIn = (p,q) => { let m = 0; for(let j=Math.max(0,Math.round(p*sr)), e = Math.min(x.length,Math.round(q*sr));j<e;j++){ const v = Math.abs(x[j]); if(v>m) m = v; } return m; };
  for(let i=0;i+1<out.length;i++){
    const e = out[i+1]-.003, last = pkIn(e-.008,e); if(!(last>pkIn(out[i],e)*.4 && last>pkIn(e-.02,e-.008)*2)) continue;
    let j = Math.round((e-.008)*sr); while(j<e*sr && lv(j)<last*.5) j += w; const lim = Math.max(Math.round(out[i]*sr)+w,j-Math.round(.025*sr)); while(j>lim && lv(j-w)>=last*.2) j -= w;
    out[i+1] = j/sr; }
  return out;
}
function brkHit(g,B,ev,t,slot,rate,held){
  const n = ev.r || 1, span = slot*(ev.span || 1), sub = span/n, i0 = ev.s%B.T.length, a = B.S[i0], own = Math.max(.02,(i0+1<B.T.length ? B.S[i0+1]-.003 : B.buf.duration)-a), lead = ev.rev ? 0 : .002;   // (a slice ends just before the next hit; it starts 2 ms early, under the fade-in, so that the hit itself is whole and on time)
  if((ev.rev || held) && !B.rev){ const src = B.buf, r = ctx.createBuffer(1,src.length,src.sampleRate), d = src.getChannelData(0), o = r.getChannelData(0); for(let i=0;i<d.length;i++) o[i] = d[d.length-1-i]; B.rev = r; }
  for(let k=0;k<n;k++){
    const s = ctx.createBufferSource(), e = ctx.createGain(), tt = t+k*sub, pr = clamp(rate*Math.pow(2,((ev.p || 0)+(ev.pr || 0)*k)/12),.4,3.2), len = Math.min(sub*pr,own*(ev.span || 1)), v = (ev.v || 1)*B.lvl*BRKLVL*(n>1 ? .75+.25*k/(n-1) : 1);
    s.buffer = ev.rev ? B.rev : B.buf; s.playbackRate.value = pr;
    // a break held at its slowest speed on a slower tape: the slice ends before its slot does, and a row of such holes sounds like a machine that cannot keep up.
    // The hole is filled with the end of the slice played backwards and dying away (what a slicer's "stretch" does)
    const end = tt+len/pr, hole = held && !ev.rev ? Math.min(tt+sub-end,len/pr*.8) : 0, fill = hole>.006;
    e.gain.setValueAtTime(0,tt-lead); e.gain.linearRampToValueAtTime(v,tt-lead+.002);
    if(fill){ e.gain.setValueAtTime(v,end-.004); e.gain.linearRampToValueAtTime(v*.7,end); e.gain.setTargetAtTime(v*.12,end,hole*.45); e.gain.setValueAtTime(v*.12+v*.58*Math.exp(-(hole-.004)/(hole*.45)),end+hole-.004); e.gain.linearRampToValueAtTime(0,end+hole);
      const b = ctx.createBufferSource(); b.buffer = B.rev; b.playbackRate.value = pr; b.connect(e); b.start(end,Math.max(0,B.buf.duration-a-len),hole*pr+.02); }
    else { e.gain.setValueAtTime(v,tt+Math.max(.004,len/pr-.004)); e.gain.linearRampToValueAtTime(0,tt+len/pr); }
    if(g.brkE){ g.brkE.gain.cancelScheduledValues(tt); g.brkE.gain.setTargetAtTime(0,tt,.002); }
    g.brkE = e;
    s.connect(e); e.connect(g.drumIn); s.start(tt-lead,Math.max(0,ev.rev ? B.buf.duration-a-len : a-lead*pr),len+.02+lead*pr);
  }
}
const BRKLVL = .75;   // set so that a sampled break sits about level with the synthesised drums
const NONE16 = new Array(16).fill(0);
function rim(g,S,t,vel){   // a rim click: a short high knock
  const o = ctx.createOscillator(), env = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1750,t); o.frequency.exponentialRampToValueAtTime(1500,t+.02);
  env.gain.setValueAtTime(vel*.3,t); env.gain.setTargetAtTime(0,t+.004,.012); o.connect(env); env.connect(g.drumIn); o.start(t); o.stop(t+.2);
  noiseHit(g,t,'bandpass',3300,2.5,vel*.2,.008);
}
function clap(g,S,t,vel){ for(const dt of [0,.011,.023]) noiseHit(g,t+dt,'bandpass',1500,1.2,vel*.26,.01); noiseHit(g,t+.032,'bandpass',1350,.9,vel*.36,.065); }   // three quick bursts and a tail
function ride(g,S,t,vel){ noiseHit(g,t,'highpass',7800,.5,vel*.07,.1,.3); noiseHit(g,t,'bandpass',5300,9,vel*.1,.16,.3); }   // a ride cymbal: a ping over a wash
function kick(g,S,t,vel){
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(S.kickTune*3.2,t); o.frequency.exponentialRampToValueAtTime(S.kickTune,t+.09);
  const env = ctx.createGain(); env.gain.setValueAtTime(vel*.85,t); env.gain.setTargetAtTime(0,t+.04,.1);
  o.connect(env); env.connect(g.drumIn); o.start(t); o.stop(t+.7);
}
function snare(g,S,t,vel){
  noiseHit(g,t,'bandpass',S.snareTone,.8,vel*.55,.06);
  const o = ctx.createOscillator(); o.type='triangle'; o.frequency.setValueAtTime(215,t); o.frequency.exponentialRampToValueAtTime(150,t+.08);
  const env = ctx.createGain(); env.gain.setValueAtTime(vel*.28,t); env.gain.setTargetAtTime(0,t+.01,.04);
  o.connect(env); env.connect(g.drumIn); o.start(t); o.stop(t+.4);
}

/* ---------- arrangement and scheduling ---------- */
/* the arrangement: which layers play, decided four bars at a time. It is worked out ahead from the tape's code, so the page can show it before it is heard */
let arrPlan = [], pa = null;
function planBlock(i){
  while(arrPlan.length<=i){
    const sec = arrPlan.length, r = arrRng, keys = ['pad','chord','lead','bell','bass'];   // these come and go; the drums are decided below
    const [lo,hi] = {sparse:[2,3],balanced:[2,4],dense:[3,5]}[song.temper], top = Math.min(hi,keys.length);
    const count = () => keys.filter(k => pa[k]).length;
    const flip = on => { const c = keys.filter(k => pa[k]!==on && (on || k!=='pad' || r()<.3)); if(c.length) pa[c[(r()*c.length)|0]] = on; };
    if(sec===0){ pa = {pad:true,lead:false,bell:r()<.5,bass:false,drum:false,chord:false}; if(!pa.bell && r()<.4) pa.lead = true; }
    else {
      let target = clamp(count()+[-1,0,0,1,1][(r()*5)|0],lo,top);
      if(sec===1) target = clamp(3,lo,top); if(sec===2) target = clamp(4,lo,top);
      const breakdown = sec>3 && sec%7===6;
      if(breakdown){ pa.drum = false; pa.bass = false; target = 2; }
      let guard = 0;
      while(count()<target && guard++<9){ if(breakdown){ const c = ['pad','lead','bell'].filter(k => !pa[k]); if(!c.length) break; pa[c[(r()*c.length)|0]] = true; } else flip(true); }
      while(count()>target && guard++<18) flip(false);
      if(!breakdown && r()<.3){ flip(false); flip(true); }
    }
    if(!pa.pad && !pa.bell && !pa.lead) pa.pad = true;
    // the drums belong to the song proper: they sit out the four-bar intro, the breakdowns and now and then four bars for effect, and otherwise play.
    // How busy they are follows how much else is going on: 1 light, 2 normal, 3 busy
    const pick = r(), rr = r(), rl = r(), bd = sec>3 && sec%7===6, prev = arrPlan[sec-1], rest = sec>2 && rr<.07 && !(prev && !prev.act.drum), others = count();
    pa.drum = sec>0 && !bd && !rest;
    const dl = !pa.drum ? 0 : sec===1 ? (rl<.5 ? 1 : 2) : others<=2 ? (rl<.55 ? 1 : 2) : others>=4 ? (rl<.55 ? 3 : 2) : (rl<.2 ? 1 : rl<.7 ? 2 : 3);
    arrPlan.push({act:{...pa}, pick, dl, breakdown:bd, rest});
  }
  return arrPlan[i];
}
const SHORTX = ['drift','counter'];   // the bridges that last four bars whatever the length of a section
const inB = sec => sec==='B' || sec==='BA';   // B into A is B's chords and tune
/* which section a bar belongs to. hopeful: before the recordings have loaded, assume they will */
function sectionAt(bar,hopeful){
  const S = song; if(bar<S.intro) return {si:-1, sec:'I', X:'', sb:bar, mb:0};
  const mb = bar-S.intro;
  if(mb>=S.endBars+S.outro) return {si:-2, sec:'E', X:'', sb:0, mb};                                   // after the end
  if(mb>=S.endBars) return {si:S.endBars/S.secBars, sec:'O', X:'', sb:mb-S.endBars, mb};               // the outro: A's material once more
  const si = Math.floor(mb/S.secBars), sec = si===S.baAt ? 'BA' : S.macro[si%S.macro.length], X0 = sec==='X' ? S.bridges[Math.floor(si/S.macro.length)%S.bridges.length] : '';
  const missing = hopeful && bankState!=='ready' ? false : (X0==='sampler' && !kitOK) || (X0==='collage' && !(ownBank || bank).length), X = missing ? S.bridge : X0, sb = mb%S.secBars;
  if(SHORTX.includes(X)){ const pre = S.secBars-4, prev = si-1===S.baAt ? 'BA' : S.macro[(si-1+S.macro.length)%S.macro.length];   // drift and counterpoint are four bars long, the last four of their place; until then the section before goes on
    return sb<pre ? {si, sec:prev==='X' ? 'A' : prev, X:'', sb, mb, end:sb===pre-1, ext:true} : {si, sec, X, sb:sb-pre, mb, end:sb===S.secBars-1}; }
  return {si, sec, X, sb, mb};
}
/* what plays in a bar: the plan, as a bridge overrides it and as the listener's holds add to it; and which one layer carries the busy part */
function stateAt(bar,hopeful){
  const S = song, {sec, X} = sectionAt(bar,hopeful), isX = sec==='X', P = planBlock(bar>>2);
  if(sec==='I') return S.introKind==='sample' ? {sec, X, cur:{}, focus:'rest', breakdown:false, dl:0, rest:false, lv:{}} : {sec, X, cur:{[S.introVoice]:true}, focus:'rest', breakdown:false, dl:0, rest:false, lv:{[S.introVoice]:2}};
  if(sec==='O' && S.outroKind==='break'){ const on = sectionAt(bar).sb<S.outro-2 && enabled.drum; return {sec, X, cur:on ? {drum:true} : {}, focus:'rest', breakdown:false, dl:on ? 3 : 0, rest:false, lv:on ? {drum:3} : {}}; }   // the break alone, then the last hit
  if(sec==='E') return {sec, X, cur:{}, focus:'rest', breakdown:false, dl:0, rest:false, lv:{}};
  const c = isX ? Object.assign({...P.act}, BRIDGE[X].act) : {...P.act};
  if(S.beatless) c.drum = false;
  for(const k of MUSIC) if(forced[k]) c[k] = true;
  if(S.harm==='fixed' && !isX) c.chord = true;   // a tape built on one recorded chord keeps it sounding
  // of the layers that could be busy, one is: a held layer if the listener holds one, else the plan's pick, and now and then none
  const busy = ['lead','bell','chord','pad'].filter(k => c[k] && (k!=='pad' || ['pulse','stab'].includes(inB(sec) ? S.padRhythmB : S.padRhythm))), held = busy.filter(k => forced[k]), pool3 = busy.concat(busy,'rest');
  const f = X==='counter' || X==='drive' || X==='pedal' ? 'all' : X==='fifths' ? 'lead' : held.length ? held[bar%held.length] : busy.length ? pool3[Math.min(pool3.length-1,(P.pick*pool3.length)|0)] : 'rest';
  // levels. Drums: a light, a normal or a busy pattern. Bass: downbeats only, its line, or its line with octave notes between. The others: their background
  // part quietly, their background part, or their full part (the busy part)
  const lv = {}, B = bar>>2; let own = false;
  for(const k of MUSIC) lv[k] = !c[k] ? 0 : k==='drum' ? (X==='halftime' ? 2 : P.dl || 2) : k==='bass' ? (f==='rest' ? 1 : 2) : (f===k || f==='all') ? 3 : 2;
  for(const k of MUSIC){ const o = ovr[B+':'+k]; if(o!==undefined){ lv[k] = o; c[k] = o>0; own = true; } }
  const top = ['pad','chord','lead','bell'].filter(k => lv[k]===3);
  return {sec, X, cur:c, focus:own ? (top.length ? top.join('+') : 'rest') : f, breakdown:P.breakdown && !isX, dl:lv.drum, rest:P.rest && !isX, lv};
}

/* the chord a bar starts on, whatever section it is in */
function chordAtBar(bar){
  const S = song, {sec, X, sb} = sectionAt(bar), XD = S.X[X], isX = sec==='X', isB = inB(sec);
  const chs = XD ? XD.chords : isX ? S.chordsX : isB ? S.chordsB : S.chords, cb = XD ? XD.cb : isX ? S.chordBarsX : isB ? S.chordBarsB : S.chordBars;
  return XD && XD.grid ? XD.chords[XD.grid[(sb*2)%XD.grid.length]] : chs[Math.floor(sb/cb)%chs.length];
}
/* an announcement: a layer that the next bar brings in is heard already in the second half of this one, leading into its entry.
   Drums play a short fill, the bass walks up to its note, the lead plays two notes into its tune, bells run up the coming chord (an acid line starts a beat early),
   pads swell in and the recorded chord is struck as an upbeat */
function announce(g,S,who,bar,t0,d,x){
  const nc = chordAtBar(bar+1), sh = nc.sh || 0, at = k => t0+k*d;
  for(const k of who){
    if(k==='drum'){
      const v = Math.floor(x*30)%3;
      if(v===0) for(let i=0;i<4;i++) snare(g,S,at(12+i),.35+.2*i);
      else if(v===1) [1,1,2,2,3,4].forEach((tm,i) => tom(g,S,at(10+i),tm));
      else { kick(g,S,at(12),.9); snare(g,S,at(12)+.004,.8); kick(g,S,at(14),1); snare(g,S,at(14)+.004,.9); }
    }
    else if(k==='bass'){ bassNote(g,S,nc.bass+12,at(10),1.5*d,.6); bassNote(g,S,nc.bass+fifthOf(nc.bass,7,nc),at(12),1.5*d,.65); bassNote(g,S,nc.bass+12,at(14),1.5*d,.7); }
    else if(k==='lead'){
      const e0 = (inB(sectionAt(bar+1).sec) ? S.motifsB : S.motifs).A.find(Boolean), L = S.ladder, i0 = e0 ? e0.idx : 3, dir = i0>=2 ? -1 : 1;   // two notes that step into the tune's first
      leadNote(g,S,L[clamp(i0+2*dir,0,L.length-1)]+sh,at(12),1.7*d,.6); leadNote(g,S,L[clamp(i0+dir,0,L.length-1)]+sh,at(14),1.7*d,.7);
    }
    else if(k==='bell'){ if(S.alt==='acid' || S.alt==='mid'){ for(let s=12;s<16;s++) (S.alt==='mid' ? midStep : acidStep)(g,S,nc,s,at(s),d,true); } else nc.bell.slice(0,3).forEach((m,i) => bellNote(g,S,m,at(10+i*2),.45+.12*i)); }
    else if(k==='pad') nc.pad.forEach((m,i) => padNote(g,S,m,at(8)+i*.02,8*d*.95,8*d*.9,.25,.8));
    else if(k==='chord') recordedChord(g,S,nc,at(14),2*d,bar,nc.own || nc.key || (sh ? S.scale.map(q => (((q+sh)%12)+12)%12) : S.scale));
  }
}
/* an intro: one note, held for four bars. It is the note the tune will start on, on the pads or on the lead.
   In its last bar the layers that open A announce themselves under a riser, and A lands with a thump */
/* the ways a tape begins, besides straight in: one held note; A's sample alone, and once more an octave down; the first chord struck once a bar with its own
   echoes; and, with no intro bars at all, a drum fill before bar 1 (leadIn). Each of the first three is also what a tape that ends as it began ends on */
function introNote(g,S,t0,dur){
  const e0 = S.motifs.A.find(Boolean), m0 = (e0 ? e0.midi : S.ladder[3])+(S.chords[0].sh || 0);
  if(S.introVoice==='pad'){ let m = m0; while(m>72) m -= 12; padNote(g,S,m,t0,dur*.97,dur*.45,1.2,2); padNote(g,S,m-12,t0,dur*.97,dur*.6,1.2,1.2); }   // the note and its lower octave, swelling
  else leadNote(g,S,m0,t0+.02,dur*.96,.75);
}
function introSample(g,S,t0,low){ const q = tapeSamples(S).A; if(!q) return false; const k = padRate(q)*(low ? .5 : 1); chop(g,q,t0,(q.sg.b-q.sg.a)/k,k,low ? .8 : 1,0); return true; }
function introStab(g,S,t0,d,vel){ const c = S.chords[0]; [0,3,6,9].forEach((o,i) => c.pad.forEach((m,j) => padNote(g,S,m,t0+o*d+j*.012,d*1.2,.006,.35,1.3*vel*Math.pow(.5,i)))); }   // the chord, and three echoes of it a dotted eighth apart
function leadIn(g,S,t0,d){   // a bar before bar 1: a snare roll that grows into toms; on a tape without drums, a riser
  if(S.beatless || !enabled.drum){ swoosh(g,t0,16*d,'rise',0,.5); return 'a riser leads in'; }
  for(let i=0;i<6;i++) snare(g,S,t0+i*2*d,.22+.07*i); [1,1,2,3].forEach((tm,i) => tom(g,S,t0+(12+i)*d,tm));
  return 'a drum fill leads in';
}
function introStep(g,S,s,bar,t0,d){
  if(s) return;
  const I = S.intro, note = [], bd = 16*d, kind = S.introKind==='sample' && !tapeSamples(S).A ? 'note' : S.introKind;   // until the recordings have loaded, a held note stands in for the sample
  cur = kind==='sample' ? {voice:true} : {[S.introVoice]:true}; focus = 'rest'; LV = {}; keyNow = S.scale;
  applySfx(g,S,'A',t0,d,bar,S.introVoice);   // what sounds in the intro goes through the tape's effect
  if(kind==='note' && bar===0){ introNote(g,S,t0,I*bd); note.push('one note, held for '+I+' bars, through the '+SFXN[S.sfx.kind]); }
  if(kind==='sample'){ if(bar===0 && introSample(g,S,t0,false)) note.push('the tape opens with its sample alone: '+tapeSamples(S).A.clip.name); if(bar===2 && introSample(g,S,t0,true)) note.push('the sample again, an octave down'); }
  if(kind==='stabs'){ introStab(g,S,t0,d,1); if(bar===0) note.push('the first chord, struck once a bar, with its echoes');
    if(bar>=I/2 && !S.beatless){ for(let i=0;i<8;i++) ride(g,S,t0+i*2*d,i%2 ? .35 : .55); cur.drum = true; if(bar===I/2) note.push('a light cymbal under it'); } }
  if(bar===I-1){
    const nx = stateAt(I), enter = MUSIC.filter(k => nx.cur[k] && (!cur[k] || k==='drum') && !(k==='bell' && S.alt==='wobble')).sort((a,b) => (b==='drum')-(a==='drum')).slice(0,2);
    swoosh(g,t0,bd,'rise',0,.5); cur.fx = true;
    if(enter.length){ announce(g,S,enter,bar,t0,d,.5); note.push('a riser, and heard early before coming in: '+enter.map(k => LNAME(k).toLowerCase()).join(' and ')); } else note.push('riser');
    (g.junc || (g.junc = {land:null, rot:0})).land = {thump:true};
  }
  uiQ.push({t:t0, bar, sec:'I', x:'', f:'rest', act:{...cur}, sb:bar, chs:S.chords, ci:-1, key:S.scale, ev:note, quiet:false, dl:0, rest:false});
}
function scheduleStep(n,t0){
  const S = song, g = G, d = 60/bpm/4;
  const s = n%16, bar = Math.floor(n/16), SA = sectionAt(bar), mb = SA.mb, bis = SA.sec==='O' && S.outroKind==='loop' ? 6+(SA.sb&1) : mb%8,   // (an ending that goes round repeats the phrase's last two bars)
    si = SA.si, sec = SA.sec, isB = inB(sec), isX = sec==='X', X = SA.X, XD = S.X[X], sb = SA.sb;
  const OK = sec==='O' ? S.outroKind : '', loopO = OK==='loop';   // how the tape ends
  // B into A: B all through, and in its second, third and last quarter A's drums, then A's bass rhythm, then A's chord rhythm, bell pace and sample take over
  const mixA = sec==='BA' ? Math.floor(sb*4/S.secBars) : 0, drB = isB && mixA<1, bsB = isB && mixA<2, pdB = isB && mixA<3;
  if(sec==='I'){ introStep(g,S,s,bar,t0,d); return; }
  if(sec==='E') return;
  let spread = false;
  const chs = XD ? XD.chords : isX ? S.chordsX : isB ? S.chordsB : S.chords, cb = XD ? XD.cb : isX ? S.chordBarsX : isB ? S.chordBarsB : S.chordBars;
  const ch = loopO ? (sb===S.outro-1 ? S.chords[0] : S.chords[S.chords.length-1]) : XD && XD.grid ? XD.chords[XD.grid[(sb*2+(s>>3))%XD.grid.length]] : chs[Math.floor(sb/cb)%chs.length];   // going round, the harmony stays on A's last chord, and then falls to its first   // a sequence bridge sets its chords on a grid of half bars
  const sh = ch.sh || 0;   // this chord's bodily shift: the tune and the samples' key go with it
  keyNow = ch.key || (sh ? S.scale.map(q => (((q+sh)%12)+12)%12) : S.scale);
  if(s===0){
    const st = stateAt(bar), note = [];   // note: what the log will say about this bar
    featNow = featured || plannedSample(S,sec,sb,mixA);
    if((featNow && featNow.sg)!==g.featWas){ note.push(featNow ? (featured ? 'featured sample: ' : 'the sample of '+(inB(sec) && mixA<3 ? 'B' : 'A')+': ')+featNow.clip.name : 'the sample rests'); g.featWas = featNow && featNow.sg; }
    if(sec==='BA' && sb%(S.secBars/4)===0) note.push(['B into A: B once more, and A\'s parts come in one after another','A\'s drums come in','A\'s bass rhythm comes in','A\'s chord rhythm, bell pace and sample come in'][mixA]);
    cur = st.cur; focus = st.focus; LV = st.lv; g.inB = isB;
    if(!ending) for(const k of MUSIC){ const v = enabled[k] ? (LV[k]===1 && k!=='drum' && k!=='bass' ? .6 : 1) : 0; if(g.lg[k]!==v){ g.layers[k].gain.setTargetAtTime(v,t0,.03); g.lg[k] = v; } }   // a layer playing lightly is also quieter
    // what is thrown in at a bar (the sample in a gap and how it is played, the fill, the swell, where it sits) is drawn from the place, not from a running stream:
    // the same bar of the same section does the same thing each time it comes round, and when the tape is played from there again. Muting or unmuting a layer deals afresh
    let place = 0; for(const c of sec+':'+X) place = (Math.imul(place,31)+c.charCodeAt(0))|0;
    const mutes = LAYERS.reduce((a,[k],i) => a|(enabled[k] ? 0 : 1<<i),0);
    const rad = X==='radio', r = mulberry32(((seed ^ 0x51ed27a3)+Math.imul(place*64+sb+1,0x9e3779b1)+Math.imul(mutes,0x85ebca6b))>>>0), pan = (r()<.5?-1:1)*(.4+r()*.5), bd = 16*d;
    // junctions. Changes come together, so that each masks the others. The bar before a change is prepared in one of four ways: the band drops out with a sample or a
    // swell in the gap, a drum fill under a riser, a filter closing under a reverse swell, or a stutter with the band gated. The downbeat then lands with a thump or a
    // falling swoosh as layers, section and patterns change. Where the plan changes nothing by itself, the patterns (drums, bells, acid, wobble) move on instead.
    cur.fx = false; cur.voice = false;
    const J = g.junc || (g.junc = {land:null, rot:0}), secEnd = SA.end!==undefined ? SA.end : sb===S.secBars-1, own = t0>=g.hold;
    let fillKind = -1, closing = '';
    if(J.stay && bar>J.stay.bar && bar<=J.stay.until && !rad && !ending && !/^[IOE]/.test(sec) && enabled.voice){ samplePhrase(g,S,t0+J.stay.from*d,J.stay.a,d,J.stay.pan,t0+bd); cur.voice = true; note.push('the sample from the gap again'); }
    if(J.land && bar>0){
      const L = J.land; J.land = null; cur.fx = true;
      if(L.thump || sb===0){ impact(g,t0,r()); note.push('thump'); }
      if(L.fall){ swoosh(g,t0,bd*.6,'fall',-pan,r()); note.push('falling swoosh'); }
      if(L.rot){ J.rot++; note.push('the patterns move on'); }
      if(L.spread) spread = true;
      if(L.long && own && !rad){ if(L.long==='sweep'){ filterSweep(g,t0,4*bd); note.push('filter sweep over four bars'); } else { flyover(g,t0,2*bd); note.push('plane fly-over'); } }
    }
    if(bar%4===3 && !(sec==='O' && (sb===S.outro-1 || loopO))){   // (nor is anything thrown into an ending that goes round)   // the outro's last bar is left alone: the cut-off is its event
      const r1 = r(), r2 = r(), r3 = r(), r4 = r(), r5 = r(), nx = stateAt(bar+1), change = secEnd || MUSIC.some(k => !!nx.cur[k]!==!!cur[k]);
      const wantVoice = !rad && (forced.voice || (bar%8===7 && r1<.75) || (featNow && r1<.85));   // a featured sample returns at nearly every change point
      let rec = wantVoice ? 'drop' : !change && r1>=.5 && !forced.fx ? 'none' : ['fill','fill','close','stutter','drop','close','fill'][(r2*7)|0];
      if(rec==='fill' && !cur.drum) rec = 'close';
      // sometimes the layers about to come in announce themselves in this bar, before the section that brings them in has started
      const r6 = r(), enter = rad || sectionAt(bar+1).X==='counter' ? [] : MUSIC.filter(k => nx.cur[k] && !cur[k] && !(k==='bell' && S.alt==='wobble'));
      const ann = enter.length && r6<.6 && !(rec==='drop' && wantVoice) ? enter.slice(0,2) : [];
      if(ann.length && (rec==='drop' || rec==='stutter')) rec = 'close';   // the band is not gated under an entry
      if(ann.length){ announce(g,S,ann,bar,t0,d,r6); note.push('heard a bar early, before coming in: '+ann.map(k => LNAME(k).toLowerCase()).join(' and ')); }
      if(rec==='drop'){
        const from = r3<.5 ? 8 : 12, M = g.bus.gain;
        M.setTargetAtTime(0,t0+from*d,.005); M.setTargetAtTime(1,t0+bd-.004,.003);
        if(wantVoice || r4<.3){
          const a = S.voice[(r4*S.voice.length)|0], vp = (r5-.5)*1.2, said = samplePhrase(g,S,t0+from*d,a,d,vp,t0+bd), o = S.voice.filter(x => x.who!==a.who);
          if(o.length && r3>.65) samplePhrase(g,S,Math.max(t0+bd+2*d,said+.15),{...o[(r5*o.length)|0], free:true},d,-vp);   // a second slice answers once the first has finished
          J.stay = {a:{...a, fix:featNow ? {clip:featNow.clip, sg:featNow.sg} : smpPool.length ? smpPool[Math.min(smpPool.length-1,(a.clip*smpPool.length)|0)] : null}, from, pan:vp, bar, until:bar+3};   // and it stays: it comes back at the same place in each of the next three bars
          cur.voice = true; note.push('the band drops to the bar line, a sample in the gap');   // the sample in the gap is cut off where the band comes back
        } else { swoosh(g,t0+from*d,(16-from)*d,'reverse',pan,r5); cur.fx = true; note.push('the band drops to the bar line under a reverse swell'); }
        J.land = {thump:true, rot:true};
      } else if(rec==='fill'){
        fillKind = secEnd ? (si%2) : 2+((r4*2)|0);
        swoosh(g,t0,(r3<.6 ? 1 : .5)*bd,r5<.7 ? 'rise' : 'tape',pan,r5); cur.fx = true; note.push('drum fill under a '+(r5<.7 ? 'riser' : 'tape sweep'));
        J.land = {thump:secEnd || r3>=.5, fall:r3<.5, rot:!change};
      } else if(rec==='close'){
        closing = own ? (r3<.55 ? 'high' : 'low') : '';
        swoosh(g,t0+(r4<.5 ? 0 : 8*d),(r4<.5 ? 1 : .5)*bd,'reverse',pan,r5); cur.fx = true;
        if(cur.drum && r5<.6) fillKind = secEnd ? (si%2) : 2+((r4*2)|0);
        note.push((closing ? closing+'-pass filter closes under a reverse swell' : 'reverse swell')+(fillKind>=0 ? ', with a drum fill' : ''));
        J.land = {thump:true, spread:r4<.45, rot:!change};
      } else if(rec==='stutter'){
        const M = g.bus.gain, from = r3<.5 ? 12 : 8, stp = from===12 ? 1 : 2;
        swoosh(g,t0+(16-from>4 ? 0 : 8*d),(16-from>4 ? 1 : .5)*bd,r4<.6 ? 'stutter' : 'spin',pan,r5); cur.fx = true;
        for(let k=from;k<16;k+=stp) M.setTargetAtTime(((k-from)/stp)%2 ? 0 : 1,t0+k*d,.004);
        M.setTargetAtTime(1,t0+bd-.004,.003);
        note.push((r4<.6 ? 'stutter' : 'spin-down')+' with the band gated');
        J.land = {thump:secEnd, fall:!secEnd, rot:true};
      }
      if(J.land && r1>.8-(secEnd ? .1 : 0)) J.land.long = r2<.6 ? 'sweep' : 'fly';   // now and then a long sweep or a fly-over starts on the landing
    }
    if(own){   // the filters stand open, unless this bar closes one
      if(closing==='high'){ g.bh.frequency.setValueAtTime(rad?500:20,t0); g.bh.frequency.exponentialRampToValueAtTime(1600,t0+bd*.98); } else g.bh.frequency.setTargetAtTime(rad?500:20,t0,.03);
      if(closing==='low'){ g.bf.frequency.setValueAtTime(rad?1600:16000,t0); g.bf.frequency.exponentialRampToValueAtTime(320,t0+bd*.98); } else g.bf.frequency.setTargetAtTime(rad?1600:20000,t0,.03);
    }
    if(rad && bar%2===1 && r()<.8){ const a = S.voice[(r()*S.voice.length)|0]; samplePhrase(g,S,t0+2*d,a,d,(r()-.5)*1.2); cur.voice = true; }   // in the radio bridge the found sound talks over the band throughout
    // the drums' bar: a variant of the section's groove, moved on by every pattern change, or a fill
    const DR = S.drums, isF = X==='fifths', dset = (isF ? DR.X : drB ? DR.B : DR.A)[st.dl || 2];   // the sequence bridge has drums of its own
    const dix = [0,1,0,2][sb%4]+J.rot+(sec==='A2' ? 1 : 0);
    g.dbar = fillKind>=0 ? (drB ? DR.fillsB : DR.fillsA)[fillKind] : dset[dix%dset.length];
    const ownB = drB && DR.sm && DR.sm.biB!==undefined; g.sbi = DR.sm ? (isF ? DR.sm.biX : ownB ? DR.sm.biB : DR.sm.bi) : -1;
    const sset = DR.sm && brk[g.sbi] && X!=='halftime' ? DR.sm[isF ? 'X' : drB ? 'B' : 'A'][st.dl || 2] : null;   // the sampled break, once it has loaded; until then, and where a tape keeps to its synthesised drums, the bar above
    g.sbar = sset ? (fillKind>=0 ? (isF ? DR.sm.fillsX : ownB ? DR.sm.fillsB : DR.sm.fills)[fillKind%2+(sset[0].n===16 ? 2 : 0)] : sset[dix%sset.length]) : null;
    if(sb===0 && isF && cur.drum) note.push('drums of the bridge: '+(sset ? 'the "'+BRK[g.sbi][1]+'" break' : DR.xName));
    if(sb===0 && sset && cur.drum && DR.sm.biB!==undefined && (isB || sec==='A' || sec==='A2')) note.push('drums: the "'+BRK[g.sbi][1]+'" break');
    g.voxLead = S.lv.mode==='always' || (S.lv.mode==='a2' && sec==='A2') || (S.lv.mode==='b' && isB);
    if(g.voxLead && sb===0) note.push('the lead is sung by a choir on "aah"');
    const fxOn = applySfx(g,S,sec,t0,d,sb);
    if(S.atmos) g.wash.gain.setTargetAtTime(cur.drum ? 0 : .22,t0,cur.drum ? .08 : .5);
    if(sb===0 && fxOn.length) note.push(SFXN[S.sfx.kind]+' on '+fxOn.map(k => LNAME(k).toLowerCase()).join(' and ')+({throw:', thrown onto the last beat of each bar', swell:', rising through each four bars'}[(isB ? S.sfx.B : S.sfx.A).mode] || ''));
    if(XD && XD.sampled) cur.voice = true;
    uiQ.push({t:t0, bar, sec, x:X, f:focus, act:{...cur}, sb, chs, ci:XD && XD.grid ? XD.grid[(sb*2)%XD.grid.length] : Math.floor(sb/cb)%chs.length, key:keyNow, ev:note, quiet:st.breakdown, dl:st.dl, rest:st.rest});
  }
  const t = t0+(s%2 ? S.swing*d : 0), lit = k => LV[k]>=3;
  g.midDbl = !!(cur.bell && cur.bass && S.alt==='mid' && S.mid.dbl && g.midIn); g.sNow = s; g.barNow = bar; g.dNow = d;
  if(OK && outroStep(g,S,OK,s,sb,t0,d)) return;   // an ending that has taken the bar over
  if(cur.pad){
    const pv = sec==='A2' ? ch.pad.slice(1).concat(ch.pad[0]+12) : ch.pad, R = pdB ? S.padRhythmB : S.padRhythm;
    if(XD && XD.grid){ const L = s%8===0 ? XD.start[(sb*2+(s>>3))%XD.start.length] : 0; if(L) pv.forEach((m,i) => padNote(g,S,m,t+i*.03,L*8*d,Math.min(S.padAttack,L*8*d*.4),S.padRelease)); }   // each chord of a sequence, for as long as it lasts
    else if(X==='counter'){ const ev = XD.v.pad[sb*16+s]; if(ev) padNote(g,S,ev.midi,t,ev.len*d,.02,.5,1.7*ev.vel); }   // in the fugato the pads are one voice among four
    else if(X==='drive'){ if(XD.padHits.includes(s)) pv.forEach((m,i) => padNote(g,S,m,t+i*.012,d*1.2,.006,.35,1.3)); }   // stabs on the pedal's accents
    else if(R==='held' || X==='drift' || (R!=='swell' && !lit('pad'))){ if(s===0 && sb%cb===0) pv.forEach((m,i) => padNote(g,S,m,t+i*.035,cb*16*d,S.padAttack,S.padRelease)); }
    else if(R==='swell'){ if(s===0) pv.forEach((m,i) => padNote(g,S,m,t+i*.02,16*d*.92,16*d*.85,.25)); }   // reverse-tape swell each bar
    else { const PP = pdB && S.padPulseB || S.padPulse, st = R==='stab'; for(const o of [0,.5]) if(PP.includes(s+o)) pv.forEach((m,i) => padNote(g,S,m,t+o*d+i*.012,st ? d*1.2 : d*3,st ? .006 : .03,st ? .35 : .6,st ? 1.3 : 1)); }   // (a half step: a sixteenth of the break on a jungle tape)
  }
  if(spread && enabled.voice && !(XD && XD.sampled) && sampleChordSpread(g,S,ch,t0,d,(bar*.137)%1,Math.min(2.6,12*d))){ const u = uiQ[uiQ.length-1]; u.act.voice = true; u.ev.push('the chord, spread over samples'); }   // sometimes the chord arrives as a spread of samples
  if(cur.chord){ const R = S.chd.rhythm; for(const o of [0,.5]){ const hit = R.indexOf(s+o); if(hit>=0 && (lit('chord') || (hit===0 && sb%cb===0))) recordedChord(g,S,ch,t+o*d,Math.min(5,((R[(hit+1)%R.length]-s-o+16)%16 || 16)*d*.95),bar,ch.own || keyNow); } }   // recorded chords, each held until the next
  if(cur.bass && X==='solo'){ for(const h of XD.bass[(sb%4)*16+s]) bassNote(g,S,h.midi,t,h.len*d,h.vel); }   // overlapping entries of the motive
  else if(cur.bass && X==='counter'){ const ev = XD.v.bass[sb*16+s]; if(ev) bassNote(g,S,ev.midi,t,ev.len*d,ev.vel); }
  else if(cur.bass){ if(LV.bass===3 && s%4===2 && !(XD ? XD.bassPat : isX ? S.bassPatX : bsB ? S.bassPatB : S.bassPat)[s]){ const b0 = X==='pedal' || X==='drive' ? S.pedal : ch.bass; bassNote(g,S,b0+12,t,1.5*d,.5); }   // busy: octave notes between the notes of its line
    const h = LV.bass===1 && s ? null : (XD ? XD.bassPat : isX ? S.bassPatX : bsB ? S.bassPatB : S.bassPat)[s]; if(h && !(h.half && !(XD && XD.start && XD.start[(sb*2+1)%XD.start.length]))){ const b0 = X==='pedal' || X==='drive' ? S.pedal : ch.bass; bassNote(g,S,b0+fifthOf(b0,h.off,b0===ch.bass ? ch : null),t+(h.late || 0)*d,h.len*d,h.vel); } }
  if(cur.drum && X==='solo'){
    const q = XD.order[(sb>>3)%2][sb%8]*16+s, j = () => (Math.random()-.5)*.006, h = XD.h[q];
    if(XD.k[q]) kick(g,S,t+j(),XD.k[q]);
    if(XD.sn[q]) snare(g,S,t+j()+.004,XD.sn[q]);
    if(XD.tom[q]) tom(g,S,t+j(),XD.tom[q]);
    if(h) noiseHit(g,t+j(),'highpass',S.hatCut,.7,h.vel*(.12+Math.random()*.05),h.open ? .07 : .014,s%4<2 ? -.4 : .4);
  }
  else if(cur.drum && g.sbar && brk[g.sbi]){
    const B = brk[g.sbi], n = g.sbar.n/16, slot = d/n, want = 15/B.bpm/slot, rate = clamp(want,n===1 ? .75 : .9,2.4);   // a slowed break is not slowed below three quarters of its speed: its slices then end early, and brkHit fills the holes
    for(let u=0;u<n;u++){ const ev = g.sbar.ev[s*n+u]; if(ev) brkHit(g,B,ev,n===1 ? t : t0+u*slot,slot,rate,want<rate); }
  }
  else if(cur.drum){
    const j = () => (Math.random()-.5)*.008, ht = X==='halftime', b = g.dbar, fast = b.fast && !ht, K = ht ? S.kickH : fast ? NONE16 : b.k, Sn = ht ? S.snareH : fast ? NONE16 : b.sn, hv = () => .9+Math.random()*.2;
    if(fast) for(let u=0;u<2;u++){ const i = s*2+u, tt = t0+u*d/2, hh = b.h[i];   // a break at double time: two slots to a step, played straight
      if(b.k[i]) kick(g,S,tt+j(),b.k[i]*hv()); if(b.sn[i]) snare(g,S,tt+j()+.003,b.sn[i]*hv()); if(hh) noiseHit(g,tt+j(),'highpass',S.hatCut,.7,hh.vel*(.1+Math.random()*.04),hh.open ? .06 : .012,i%4<2 ? -.4 : .4); }
    if(K[s]) kick(g,S,t+j(),K[s]*hv());
    if(Sn[s]) snare(g,S,t+j()+.004,Sn[s]*hv());
    if(!ht || s>=12){ if(b.tom[s]) tom(g,S,t+j(),b.tom[s]); }   // a fill's toms close a half-time bar too
    if(!ht){ if(b.rim[s]) rim(g,S,t+j(),b.rim[s]); if(b.clap[s]) clap(g,S,t+j(),b.clap[s]); if(b.ride[s]) ride(g,S,t+j(),b.ride[s]*hv()); }
    const h = ht ? (s%4===2 ? {vel:.6} : null) : fast ? null : b.h[s]; if(h){ noiseHit(g,t+j(),'highpass',S.hatCut,.7,h.vel*(.12+Math.random()*.05),h.open?.07:.014,s%4<2 ? -.4 : .4); if(h.roll) noiseHit(g,t+d/2,'highpass',S.hatCut,.7,h.vel*.1,.012,s%4<2 ? .4 : -.4); }   // hats tick from side to side
  }
  if(cur.bell && X==='counter'){ const ev = XD.v.bell[sb*16+s]; if(ev) bellNote(g,S,ev.midi-S.bellOct,t,ev.vel); }   // the bells' own entry, on every tape
  else if(cur.bell && S.alt==='mid') midStep(g,S,ch,s,t,d,lit('bell'));               // or a distorted mid-range bass
  else if(cur.bell && S.alt==='acid') acidStep(g,S,ch,s,t,d,lit('bell'));                  // on tapes without bells, the same layer carries an acid line
  else if(cur.bell && S.alt==='wobble') wobStep(g,S,ch,s,bar,t,d,lit('bell'));        // or a wobble bass
  else if(cur.bell && X==='drive'){ const ev = XD.bell[(sb>>2)%4][(sb%4)*16+s]; if(ev) bellNote(g,S,ev.midi,t,ev.vel); }
  else if(cur.bell && X==='pedal'){ if(n%2===0) bellNote(g,S,ch.bell[(n>>1)%ch.bell.length],t,.45+Math.random()*.25); }   // running arpeggio
  else if(cur.bell && n%((X==='drift' || !lit('bell')) ? (pdB ? S.bellEveryB : S.bellEvery)*2 : (pdB ? S.bellEveryB : S.bellEvery))===0){
    const be = (pdB ? S.bellEveryB : S.bellEvery)*(X==='drift' ? 2 : 1), rot = g.junc ? g.junc.rot : 0, idx = S.bellSeq[(Math.floor(n/be)+rot*2)%S.bellSeq.length];
    if(idx!==null) bellNote(g,S,ch.bell[(idx+Math.floor(bar/8)+rot)%ch.bell.length],t,.6+Math.random()*.4);   // voicing rotates each phrase
  }
  if(cur.lead && X==='counter'){ const ev = XD.v.lead[sb*16+s]; if(ev) leadNote(g,S,ev.midi,t,ev.len*d,ev.vel); }
  else if(cur.lead && X==='drive'){ const ev = XD.lead[(sb>>2)%4][(sb%4)*16+s]; if(ev) leadNote(g,S,ev.midi,t,ev.len*d,ev.vel); }
  else if(cur.lead && X==='fifths'){ const ev = XD.lead[(sb*16+s)%XD.lead.length]; if(ev) leadNote(g,S,ev.midi,t,ev.len*d,ev.vel); }   // the sequence
  else if(cur.lead){
    const TQ = enabled.smp && !isX && trackPick && trackTurn(S,bar) ? trackPick : null, tuneNote = TQ ? (m,tt,dd,vv) => trackNote(g,S,TQ,m,tt,dd,vv) : (m,tt,dd,vv) => leadNote(g,S,m,tt,dd,vv);   // the sample instrument's phrase, or the lead's
    if(s===0 && (TQ && TQ.sg)!==g.trkWas){ const u = uiQ[uiQ.length-1]; if(u) u.ev.push(TQ ? 'the sample instrument takes the tune from the lead: '+TQ.clip.name : 'the lead has the tune again'); g.trkWas = TQ && TQ.sg; }
    const ph = Math.floor(mb/8), ht = X==='halftime', useB = isB || X==='pedal';
    const fi = ht ? bis>>2 : bis>>1, pos = ht ? ((bis%4)*16+s)>>1 : (bis%2)*16+s;   // half-time stretches the melody
    const ev0 = (ht && s%2) ? null : (useB ? S.motifsB : S.motifs)[(useB ? S.formB : S.form)[fi]][pos];
    let ev = ev0 ? {...ev0, midi:leadMidi(S,ch,ev0), len:ev0.len*(ht?2:1)} : null;
    if(ev && ev.len>=2.6 && sour(ch,ev.midi)){ const L = S.ladder, to = [ev.idx-1,ev.idx+1].find(i => i>=0 && i<L.length && !sour(ch,L[i]+sh)); if(to!==undefined) ev = {...ev, midi:L[to]+sh, idx:to}; }   // a held note a semitone above a note of the chord moves to its neighbour; passing notes may grate
    if(ev){
      const lift = (ph%4===3 && ev.midi+12<=91) ? 12 : 0;          // every fourth phrase answers an octave up
      const thin = (ph%2===1 && ((s*7+bar)%5===0)) || (!lit('lead') && !(ev.len>=3.5 && pos%8===0));   // odd phrases drop a few notes; out of focus, only the long notes on the beat remain
      if(!thin){
         const v = ev.vel*(lift?.8:1);
         if(sec==='A2' && ev.len>=3.5 && ev.idx<S.ladder.length-1){   // A′ ornaments long notes with an upper grace note
           tuneNote(S.ladder[ev.idx+1]+sh+lift,t,d*.5,v*.7);
           tuneNote(ev.midi+lift,t+d*.5,ev.len*d-d*.5,v);
         } else tuneNote(ev.midi+lift,t,ev.len*d,v);
       }
    }
  }
  if(featNow && !isX && enabled.voice){ featHook(g,S,ch,s,sb,t,d); if(s===0 && sb%2===1){ const u = uiQ[uiQ.length-1]; u.act.voice = true; if(sb%4===1) u.ev.push('the sample is cut into the rhythm'); } }
  if(X==='sampler') sampledBand(g,S,ch,s,bis,bar,t,d);
  else if(X==='collage') collage(g,S,ch,s,sb,bis,t,d);
}
const RADIO = 180;
function nextTape(){ fadeTc = 1.5; newTape(); fadeTc = .07; logLine('Radio: a new tape fades in over the last one.'); }   // the old tape's notes and echoes fade over a few seconds while the new one starts
let lastTick = 0, slack = 0;
const perf = {late:0, stall:0, steps:0};   // what the scheduler has seen; shown with ?diag in the address
function tick(){
  if(!playing) return;
  if(radio && !ending && ctx.currentTime>=radioAt){ nextTape(); return; }
  const nowMs = Date.now(), gap = lastTick ? (nowMs-lastTick)/1000 : 0; lastTick = nowMs;
  if(gap>.12){ slack = Math.min(1.2,Math.max(slack,gap*1.5)); if(gap*1000>perf.stall) perf.stall = Math.round(gap*1000); } else slack = Math.max(0,slack-.002);   // after a stall of the page, schedule further ahead for a while
  const ahead = document.hidden ? 1.8 : .3+slack;
  while(nextTime < ctx.currentTime+ahead){
    if(pendingBar!==null && step%16===0){ step = pendingBar*16; pendingBar = null; pendingSec = null; }
    if(pendingSong && step%16===0){ const S = pendingSong, snd = pendingSounds; pendingSong = null; pendingSounds = false; if(snd) disposeGraph(G); adopt(S); if(snd){ G = buildSongGraph(song); applyVals(.05); } }   // a changed part takes over on the bar line
   // a change of instrument: the tape's sounds are built again, on the bar line
    if(pendingSec!==null && step%16===0){ const k = secTag(pendingSec); step = (song.intro+pendingSec*song.secBars+(k[0]==='X' && SHORTX.includes(k.slice(2)) ? song.secBars-4 : 0))*16; pendingSec = null; }   // a jump to a four-bar bridge lands on the bridge itself
    if(ending) break;
    if(step>=(song.intro+song.endBars+song.outro-1)*16+song.cut){ endSong(nextTime); break; }
    perf.steps++; if(nextTime<ctx.currentTime) perf.late++;
    scheduleStep(step,nextTime); nextTime += 60/bpm/4; step++; }
  if(ending && ctx.currentTime>endAt+(radio ? 4 : 7)){ if(radio) nextTape(); else { stop(); $('bar').textContent = 'The tape has ended. Press Play to hear it again, or take a new one.'; } }
}
/* the ways a tape ends. cut: A once more, stopped at a random sixteenth (endSong). loop: the last two bars of the phrase go round on A's last chord, then the
   first chord lands and is held. fade: A, quieter bar by bar. break: the drums alone for two bars, then one last hit under the first chord. echo: A, and the last
   bar is thrown into the echo, the band cut on its third beat. bookend: A for two bars, then what the tape began with. Returns true when the band is not to play */
function outroStep(g,S,kind,s,sb,t0,d){
  const last = sb===S.outro-1, bd = 16*d, say = text => { const u = uiQ[uiQ.length-1]; if(u) u.ev.push(text); }, c = S.chords[0];
  const chord = (len,amp) => { c.pad.forEach((m,j) => padNote(g,S,m,t0+j*.012,len,.02,.8,amp)); bassNote(g,S,c.bass,t0,len*.8,.9); };
  if(kind==='loop'){
    if(s===0 && sb===0) say('the ending: the last two bars go round on one chord');
    if(!last) return false;
    if(s===0){ chord(14*d,1.4); const e0 = S.motifs.A.find(Boolean); if(e0) leadNote(g,S,e0.midi+(c.sh || 0),t0,10*d,.8); if(!S.beatless) kick(g,S,t0,1); say('and lands on the first chord, held'); }
    return true; }
  if(kind==='fade'){
    if(s===0){ const f = Math.pow(1-(sb+1)/S.outro,1.6); for(const k in g.layers){ g.layers[k].gain.setTargetAtTime((enabled[k] ? (LV[k]===1 && k!=='drum' && k!=='bass' ? .6 : 1) : 0)*f,t0,bd*.4); g.lg[k] = -1; } if(sb===0) say('the ending: the tape fades away over '+S.outro+' bars'); }
    return false; }
  if(kind==='break'){
    if(s===0 && sb===0) say('the ending: the drums alone');
    if(sb<S.outro-2) return false;
    if(s===0 && sb===S.outro-2){ if(enabled.drum){ kick(g,S,t0,1); snare(g,S,t0,.9); ride(g,S,t0,1.4); } chord(26*d,1.3); say('one last hit, under the first chord'); }
    return true; }
  if(kind==='echo'){
    if(last && s===0){ const th = ctx.createGain(), now = [E.fb1.gain.value,E.fb2.gain.value]; th.gain.value = .8; g.bus.connect(th); th.connect(E.dlyIn); g.nodes.push(th);
      E.fb1.gain.setTargetAtTime(.8,t0,.05); E.fb2.gain.setTargetAtTime(.8,t0,.05); E.fb1.gain.setTargetAtTime(now[0],t0+9,.4); E.fb2.gain.setTargetAtTime(now[1],t0+9,.4);   // the echo is opened wide for the throw, and set back afterwards
      say('the ending: the bar is thrown into the echo, and the band stops on its third beat'); }
    return false; }
  if(kind==='bookend'){
    if(sb<S.outro-2) return false;
    if(s===0 && sb===S.outro-2){ const ik = S.introKind==='sample' && !tapeSamples(S).A ? 'note' : S.introKind, keep = ik==='sample' ? '' : S.introVoice;
      for(const k of MUSIC.concat('smp')) if(k!==keep){ g.layers[k].gain.setTargetAtTime(0,t0,.1); g.lg[k] = -1; }
      if(ik==='note') introNote(g,S,t0,2*bd); else if(ik==='sample') introSample(g,S,t0,false); else introStab(g,S,t0,d,1);
      say('the ending: the tape ends as it began, with '+({note:'its held note', sample:'its sample alone', stabs:'the first chord struck'})[ik]); }
    return true; }
  return false;
}
/* the end: every layer gets its note-off at the same instant, wherever in the bar that falls. Each then goes through its own release, as its notes would:
   the pads take longest, lead and bass let go quickly, and what was struck (drums, bells) is simply left to die away. The echo and the reverb ring on */
function endSong(t){
  ending = true; endAt = t;
  const REL = {pad:Math.max(.3,song.padRelease/2.5), chord:.3, lead:.16, bell:song.alt==='bell' ? 0 : .08, bass:.1, drum:0, fx:.35, voice:.22, smp:.16};   // release time constants, in seconds; 0: left alone
  for(const k in G.layers) if(REL[k]){ const p = G.layers[k].gain; p.cancelScheduledValues(t); p.setTargetAtTime(0,t,REL[k]); }
  uiQ.push({t, bar:Math.floor(step/16), sec:'O', x:'', f:'rest', act:{}, sb:song.outro-1, chs:song.chords, ci:-1, key:song.scale, ev:[song.outroKind==='cut' ? 'note off on sixteenth '+(song.cut+1)+' of the bar: every instrument goes into its release and rings out' : 'the end: what is sounding rings out'], quiet:false, dl:0, rest:false, end:true});
}

/* ---------- transport ---------- */
function restartSong(){
  keyNow = null;
  disposeGraph(G);
  G = buildSongGraph(song);
  fxRng = mulberry32(seed ^ 0x51ed27a3);
  act = {pad:false,lead:false,bell:false,bass:false,drum:false,chord:false};
  step = startBar*16; startBar = 0; pendingBar = null; pendingSong = null; pendingSounds = false; ending = false; uiQ = []; nextTime = ctx.currentTime+.25; radioAt = ctx.currentTime+RADIO;
  if(song.introKind==='pickup' && step===0){ const d = 60/bpm/4; logLine(leadIn(G,song,nextTime,d)+' to bar 1.'); nextTime += 16*d; }
}
/* ---------- cues: jump sections, fire events ---------- */
const secTag = a => { const M = song.macro, k = a===song.baAt ? 'BA' : M[a%M.length]; return k==='X' ? 'X:'+song.bridges[Math.floor(a/M.length)%song.bridges.length] : k; };
const bridgeName = k => (song && song.X[k] && song.X[k].name) || BRIDGE[k].name;   // a sequence bridge is named after its kind
const SEC_LABEL = k => k==='BA' ? 'B into A' : k==='A2' ? "A'" : k[0]==='X' ? 'Bridge · '+bridgeName(k.slice(2)) : k;
let secEls = {};
function renderCues(){
  const row = $('secBtns'); row.innerHTML = ''; secEls = {}; pendingSec = null;
  const span = song.endBars/song.secBars, tags = [];
  for(let a=0;a<span;a++){ const k = secTag(a); if(!tags.includes(k)) tags.push(k); }
  for(const k of tags){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = SEC_LABEL(k); b.setAttribute('aria-pressed','false');
    b.addEventListener('click', () => jumpTo(k));
    row.appendChild(b); secEls[k] = b;
  }
}
function markSection(tag){ for(const k in secEls){ secEls[k].setAttribute('aria-pressed', String(playing && k===tag)); secEls[k].classList.toggle('pending', pendingSec!==null && secTag(pendingSec)===k); } }
async function jumpTo(k){
  if(!playing) await play(); if(!playing) return;
  const span = song.endBars/song.secBars, curA = Math.min(span-1,Math.floor(Math.max(0,Math.floor(step/16)-song.intro)/song.secBars));
  let i = curA; for(let n=1;n<=span;n++){ const j = (curA+n)%span; if(secTag(j)===k){ i = j; break; } }
  pendingSec = i; markSection(secTag(curA));
}
/* seek: playback moves to a bar at the next bar line; if it is stopped, it starts from that bar */
async function seekBar(bar){
  pendingSec = null;
  bar = Math.min(bar,song.intro+song.endBars+song.outro-1);
  if(!playing){ startBar = bar; await play(); return; }
  if(ending) return;
  pendingBar = bar; markSection(secTag(Math.min(song.endBars/song.secBars-1,Math.floor(Math.max(0,lastBar-song.intro)/song.secBars)))); paintPlan(lastBar);
}
function nextDownbeat(min){
  const d = 60/bpm/4; let t = nextTime + ((16-step%16)%16)*d;
  while(t-ctx.currentTime < min) t += 16*d;
  return t;
}
const FX = [
  ['Riser', () => sweepTo('rise',4)],
  ['Reverse', () => sweepTo('reverse',2)],
  ['Tape sweep', () => sweepTo('tape',4)],
  ['Stutter', () => sweepTo('stutter',4)],
  ['Spin-down', () => sweepTo('spin',4)],
  ['Fall', () => { const d = 60/bpm/4; swoosh(G,ctx.currentTime+.02,16*d*.6,'fall',(Math.random()-.5)*1.4,Math.random()); }],
  ['Thump', () => impact(G,ctx.currentTime+.02,Math.random())],
  ['Drop to bar', () => { const d = 60/bpm/4, now = ctx.currentTime, t1 = nextDownbeat(2*d), M = G.bus.gain;
    M.cancelScheduledValues(now); M.setTargetAtTime(0,now,.005); M.setTargetAtTime(1,t1-.004,.003); }],
  ['Filter sweep', () => filterSweep(G,ctx.currentTime+.02,32*60/bpm/4)],
  ['Fly-over', () => flyover(G,ctx.currentTime+.02,32*60/bpm/4)],
  ['Chord of samples', () => { const d = 60/bpm/4, chs = song.chords, ch = chs[Math.floor(Math.floor(step/16)/song.chordBars)%chs.length]; sampleChordSpread(G,song,ch,ctx.currentTime+.05,d,Math.random(),Math.min(2.6,12*d)); }],
  ['Sample', () => samplePhrase(G,song,ctx.currentTime+.05,song.voice[(Math.random()*song.voice.length)|0],60/bpm/4,(Math.random()-.5)*1.2)]
];
function sweepTo(kind,beats){
  const d = 60/bpm/4, t0 = ctx.currentTime+.02, t1 = nextDownbeat(beats*d);
  swoosh(G,t0,t1-t0,kind,(Math.random()<.5?-1:1)*(.4+Math.random()*.5),Math.random());
}
for(const [label,fn] of FX){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label;
  b.addEventListener('click', async () => { if(!playing) await play(); if(playing && G) fn(); });
  $('fxBtns').appendChild(b);
}
/* ---------- playing on with the screen off ----------
   A hidden page's timers are slowed, so the scheduler is also driven from a worker, whose timer is not. And a phone lets a page go on sounding with the screen
   off only if it is playing media: a silent looping audio element says so, and the media session gives the lock screen its play and stop */
let clock = null, hush = null;
function startClock(){ if(clock) return; try { clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'],{type:'text/javascript'}))); clock.onmessage = tick; clock.onerror = () => { clock = null; }; } catch(_){ clock = null; } }
function stopClock(){ if(clock){ try { clock.terminate(); } catch(_){} clock = null; } }
function keepAlive(on){
  try {
    if(!hush){ const n = 8000*10, b = new Uint8Array(44+n), v = new DataView(b.buffer), str = (o,t) => { for(let i=0;i<t.length;i++) b[o+i] = t.charCodeAt(i); };   // ten seconds of silence as a WAV file
      str(0,'RIFF'); v.setUint32(4,36+n,true); str(8,'WAVEfmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,8000,true); v.setUint32(28,8000,true); v.setUint16(32,1,true); v.setUint16(34,8,true); str(36,'data'); v.setUint32(40,n,true); b.fill(128,44);
      hush = new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'}))); hush.loop = true; }
    if(on){ if(navigator.audioSession) navigator.audioSession.type = 'playback'; const p = hush.play(); if(p && p.catch) p.catch(() => {}); } else hush.pause();
    const ms = navigator.mediaSession; if(!ms) return;
    if(on && window.MediaMetadata) ms.metadata = new MediaMetadata({title:'Jungle Jungle Generator'});
    ms.playbackState = on ? 'playing' : 'paused';
    if(!ms.wired){ ms.wired = true; for(const [a,fn] of [['play',() => play()],['pause',() => stop()],['stop',() => stop()]]) try { ms.setActionHandler(a,fn); } catch(_){} }
  } catch(_){}
}
document.addEventListener && document.addEventListener('visibilitychange', () => { if(playing) tick(); });   // going hidden: schedule the longer stretch at once, before the timers slow down
async function play(){
  if(playing) return;
  try{
    if(!ctx) buildEngine();
    keepAlive(true);
    await ctx.resume();
  }catch(err){ $('bar').textContent = 'audio is blocked in this browser'; return; }
  playing = true; loadBuiltin();
  restartSong(); applyVals(0);
  const now = ctx.currentTime;
  E.master.gain.cancelScheduledValues(now); E.master.gain.setTargetAtTime(Math.pow(vals.vol/100,1.6),now,.05);
  E.noise.gain.setTargetAtTime(1,now,.1);
  lastTick = 0; slack = 0; timer = setInterval(tick,40); startClock(); tick();
  $('play').setAttribute('aria-pressed','true'); $('playLabel').textContent = '■ Stop'; $('log').innerHTML = ''; prevF = '';
}
function stop(){
  if(!playing) return;
  playing = false; clearInterval(timer); stopClock(); keepAlive(false);
  disposeGraph(G); G = null; uiQ = [];
  const now = ctx.currentTime;
  E.noise.gain.setTargetAtTime(0,now,.4);
  E.master.gain.setTargetAtTime(0,now+2.5,.5);         // let the echoes ring out
  act = {pad:false,lead:false,bell:false,bass:false,drum:false,chord:false};
  $('play').setAttribute('aria-pressed','false'); $('playLabel').textContent = '► Play';
  $('bar').textContent = 'stopped'; $('focus').textContent = 'none'; vuBars.forEach(b => { b.style.width = '0'; }); for(const k in mLvl) mLvl[k] = 0; shown = {}; pendingSec = null; markSection(null); showIdle();
}

function codeOf(n){ return n.toString(36).toUpperCase(); }
function loadTape(n, keepTempo, keepMods){
  if(!keepMods){ mods = MOD0(); ovr = {}; }
  pendingSong = null; pendingSounds = false;
  seed = n>>>0; song = makeSong(seed,mods); arrRng = mulberry32(seed ^ 0x9e3779b9); arrPlan = []; pa = null; tuneMul = Math.pow(2,song.tune/1200); showTraits();
  if(!keepTempo) bpm = song.bpm;
  $('title').textContent = song.title;
  featured = null; trackPick = null; if(bankState==='ready') drawPool(); else paintPads();   // a featured sample belongs to the tape it was picked on
  $('tapeNo').textContent = 'Tape '+codeOf(seed);
  $('code').value = codeOf(seed);
  $('tempo').value = bpm; showVals(); showMeta(); renderCues();
  $('log').innerHTML = ''; shown = {}; showIdle();
  nameAlt(); paintFix();
  const h = '#tape-'+codeOf(seed).toLowerCase();
  if(location.hash !== h){ try{ history.replaceState(null,'',h); }catch(_){ location.hash = h; } }
  if(playing){ restartSong(); applyVals(.2); }
}
let downtempo = false;   // New tape and the radio take jungle tapes (atmospheric jungle among them); with the box ticked, the downtempo tapes as well
function newTape(){   // four-character codes
  let n = 0;
  for(let i=0;i<400;i++){ n = 46656+Math.floor(Math.random()*1632960); if(downtempo || makeSong(n).jungle) break; }
  loadTape(n);
}
function showTraits(){
  const S = song, st = n => ({2:'8th',3:'dotted 8th',4:'quarter',6:'dotted quarter',8:'half'})[n];
  const fxWhere = P => P.on.map(k => LNAME(k).toLowerCase()).join(' and ')+({throw:', thrown onto the last beat of each bar', swell:', rising through each four bars'}[P.mode] || ', throughout');
  const brkName = S.drums.sm ? BRK[S.drums.sm.bi][1]+(S.drums.sm.biB!==undefined ? '" break in A and A\', and in B the "'+BRK[S.drums.sm.biB][1] : '') : '';
  const TUNE = {sentence:'eight bars: the two-bar idea, the idea again on another step, fragments of its first notes, a held ending', period:'eight bars in two halves: the idea, a new bar and a held note left open; then the idea developed another way, the new bar again and a held note that closes', arch:'eight bars: the idea, its cell climbing to a held high note, the cell upside down and falling, fragments and a close', six:'six bars and two of rest: the idea, its cell moved and answered, a new bar and a held close', four:'four bars, played twice: the idea, an answer and a held close'};
  const round = (chs,cb) => chs.length===1 ? chordLabel(chs[0])+', one chord throughout' : chs.map(chordLabel).join(' – ')+bars(cb)+' (the round is '+(chs.length*cb)+' bars)';
  const bars = n => ', '+(n===1 ? 'a bar' : n+' bars')+' each', DEV = {tail:'the same bar with a new ending', sequence:'the same bar a step or two away', invert:'the same bar upside down', answer:'an answer in the same rhythm', augment:'its opening at half speed', echo:'only its first two notes'};
  const tape = (S.wowAmt<.8 ? 'steady' : S.wowAmt<1.2 ? 'worn' : 'warped')+(S.tilt<.85 ? ', dark' : S.tilt>1.15 ? ', bright' : '');
  const rows = [...(S.atmos ? [['Style','atmospheric jungle: a sampled break at double time under long pads on one recorded chord, a sine sub-bass in long notes, glass bells and a choir, a little more reverb on the break, and a light wash of reverb over the band whenever the drums drop out']] : S.jungle ? [['Style','jungle: a sampled break at double time, the band at half time']] : []),['Harmony',{modal:'chords from the scale', plane:'parallel chords along the scale', slip:'side-slips into distant keys', fixed:S.rich ? 'one recorded major-seventh, ninth or eleventh chord, moved along the scale' : 'one recorded chord, moved along the scale'}[S.harm]],['Melody',{five:'five notes of the scale', whole:'the whole scale', complement:'the notes the chord leaves out'}[S.mel]+(S.leapy ? ', wide leaps' : '')],["Chords in A and A'",round(S.chords,S.chordBars)],['Chords in B',round(S.chordsB,S.chordBarsB)],['Tune in A',TUNE[S.phr.kind]+'. The idea is a one-bar cell, then '+DEV[S.motifs.A.dev]],...(S.jb ? [['Jungle rhythms','the band plays straight, on the break\'s grid. Bass in A: '+S.jb.bass+'; in B: '+S.jb.bassB+'. Pads, where they are played short: '+S.jb.pad+' in A, '+S.jb.padB+' in B. Recorded chords: '+S.jb.chd+'. The tune\'s cell is in three-three-two']] : []),['B against A',[S.bCon.tune==='long' ? 'a tune of longer notes' : 'a tune in a run of shorter notes','lying '+S.bCon.reg,'chords that change every '+(S.chordBarsB===1 ? 'bar' : S.chordBarsB+' bars')+(S.chords.length>1 ? ' (in A every '+(S.chordBars===1 ? 'bar' : S.chordBars+' bars')+')' : ' (A stays on one)'),...(S.padRhythmB!==S.padRhythm ? ['pads '+S.padRhythmB+' (in A '+S.padRhythm+')'] : []),...(S.jb ? [] : ['a bass line that '+S.bCon.bass+' where A\'s '+(S.bCon.bass==='holds' ? 'moves' : 'holds')]),...(S.alt==='bell' ? ['bells every '+S.bellEveryB+' steps (in A every '+S.bellEvery+')'] : []),'a '+(S.leadCutB<1 ? 'darker' : 'brighter')+' lead',...(S.drums.sm && S.drums.sm.biB!==undefined ? ['another break'] : [])].join('; ')],['Tune in B',TUNE[S.phrB.kind]+'. Its idea is a one-bar cell, then '+DEV[S.motifsB.A.dev]],['Intro',S.intro ? 'one note held for four bars on the '+(S.introVoice==='pad' ? 'pads' : 'lead')+', the note the tune starts on; then A' : 'none: A starts at once, without drums for its first four bars'],['Signature effect',SFXN[S.sfx.kind]+': in A on the '+fxWhere(S.sfx.A)+'; in B on the '+fxWhere(S.sfx.B)+"; in A' on all of those; not in the bridges"],['Featured sample','one recording that is not a voice, picked by the tape code. In the first quarter of the song and again in the last it comes back at the change points and is cut into the rhythm; the middle half goes without it'],['Sections',S.secBars+' bars each'],['Length',(S.intro+S.endBars+S.outro)+' bars, about '+Math.round((S.intro+S.endBars+S.outro)*4/S.bpm)+' minutes at its own tempo. It ends in a four-bar outro: on sixteenth '+(S.cut+1)+' of its last bar every instrument gets its note-off and is left to release and ring out'],...(S.bridges.includes('fifths') ? [['Sequence bridge',S.X.fifths.desc+'. Its drums are its own: '+(S.drums.sm ? 'the recorded "'+BRK[S.drums.sm.biX][1]+'" break'+(S.drums.brk==='busy' ? ' when the drums are busy, otherwise '+S.drums.xName : ' (until it has loaded: '+S.drums.xName+')') : S.drums.xName)]] : []),...(S.bridges.includes('counter') ? [['Counterpoint bridge',S.X.counter.desc]] : []),['Tuning',(S.tune>0?'+':S.tune<0?'-':'')+Math.abs(S.tune)+' cents'],['Pads',S.padKind],['Pad rhythm',S.padRhythm+(S.padRhythmB!==S.padRhythm ? '; in B '+S.padRhythmB : '')],['Lead',S.leadKind+({always:'; sung by a choir on "aah" throughout', b:'; sung by a choir on "aah" in B', a2:"; sung by a choir on \"aah\" in A'"}[S.lv.mode] || '')],['Drums',({busy:'at their busiest the recorded "'+brkName+'" break at double time, cut on every sixteenth and re-sequenced: slices swapped, rolled, pitched, reversed and rested; ', all:'the recorded "'+brkName+'" break throughout: slowed to the tape\'s tempo, and at its busiest at double time, cut up and re-sequenced; ', jungle:'jungle: the recorded "'+brkName+'" break at double time for the whole tape, cut on every sixteenth and re-sequenced: slices swapped, rolled, pitched, reversed and rested; '}[S.drums.brk] || '')+'three levels, light, normal and busy'+(S.drums.brk==='all' || S.drums.brk==='jungle' ? '' : '; B has its own kick line'+(S.drums.back==='snare' ? '' : ', a '+(S.drums.back==='rim' ? 'rim click' : 'clap')+' for a backbeat')+({ride:' and a ride', sparse:' and thinned-out hats', sixteenth:' and sixteenth hats'}[S.drums.top] || ''))+'; fills: '+[...new Set(S.drums.kinds)].map(k => ({long:'a long run', toms:'a tom run', snare:'a snare run', threes:'dotted hits', stabs:'stabs', air:'a beat of air', hats:'a hat roll', kicks:'a kick run'})[k]).join(', ')],['Lead pitch',{vibrato:'deep vibrato',unison:'vibrato, drifting unison',scoop:'vibrato, notes bend into tune',shadow:'vibrato, shadowed a fifth or octave away'}[S.lp.mode]],[S.alt==='bell' ? 'Bells' : 'Third voice',S.alt==='bell' ? S.bellKind : S.alt==='acid' ? 'acid line, no bells' : S.alt==='mid' ? 'distorted mid-range bass, no bells' : WOBK[S.wob.kind]+' wobble bass, no bells'],['Bass',S.bassSmp ? (S.bassSmp==='mbass' ? 'sampled marimba' : S.bassSmp==='pbass' ? 'sampled piano' : 'sampled bass '+S.bassSmp.slice(2)) : S.bassKind],['Groove',S.groove],['Echo',S.echo[0]===S.echo[1] ? st(S.echo[0]) : st(S.echo[0])+' / '+st(S.echo[1])],['Tape',tape],['Arrangement',S.temper],['Bridges',S.bridges.map(k => bridgeName(k)).join(', ')],['Events',S.fx.kind+' tone, '+S.fx.noise+' noise'+(S.fx.am ? ', fluttering' : '')]];
  $('traits').innerHTML = rows.map(([a,b]) => '<dt>'+a+'</dt><dd>'+b+'</dd>').join('');
  // which instrument has which effect: the fixed ones first, then where the tape's signature effect sits on it
  const how = P => ({throw:' (only the last beat of each bar)', swell:' (rising over each four bars)'}[P.mode] || ''), sig = k => { const w = []; if(S.sfx.A.on.includes(k)) w.push('A'+how(S.sfx.A)); if(S.sfx.B.on.includes(k)) w.push('B'+how(S.sfx.B)); return w.length ? '; the tape\'s '+SFXN[S.sfx.kind]+' in '+w.join(' and in ')+", and in A'" : ''; };
  const third = S.alt==='mid' ? 'two detuned sawtooth waves through a low-pass filter that moves in time with the beat and with each note, distortion after it, and a resonant high-pass swept around the note'+(S.mid.dbl ? '; doubled with the bass, which is its bottom' : '')+'; a little tape echo and a little reverb' : S.alt==='bell' ? 'alternate from side to side; a lot of tape echo and a lot of reverb' : S.alt==='acid' ? 'distortion after its filter; some tape echo, a little reverb' : 'distortion after its filter; a little tape echo and a little reverb';
  const fx = [['Pads','spread wide, one side a few milliseconds late; a slow filter sweep; a lot of reverb'+sig('pad')],['Chords','each one placed somewhere new between left and right; some reverb, a little tape echo'+sig('chord')],
    ['Lead','drifts slowly from side to side; a lot of tape echo, some reverb; '+{vibrato:'deep vibrato',unison:'vibrato and two voices drifting apart',scoop:'vibrato, and each note bends into tune',shadow:'vibrato, and a quiet copy a fifth or an octave away'}[S.lp.mode]+sig('lead')],
    [ALT[S.alt],third+sig('bell')],['Bass','dry, in the middle'+sig('bass')],['Drums','tape saturation and a low-pass at 7.5 kHz; a little reverb; hats tick from side to side'+sig('drum')],
    ['Swooshes','a lot of reverb, a little tape echo; they carry on through the drops'],['Samples','some tape echo, a lot of reverb; each voice heard as through a phone, a radio or a room; they carry on through the drops'+sig('voice')],
    ['Whole band','the tape itself: wobble, saturation, a tone control and a compressor. At transitions a high-pass or a low-pass closes over a bar, the band is gated or dropped to the bar line, and now and then a flanger sweeps everything like a plane going over']];
  $('fxmap').innerHTML = fx.map(([a,b]) => '<dt>'+a+'</dt><dd>'+b+'</dd>').join('');
}
const bpmText = () => song && song.jungle ? (bpm*2)+' bpm, the band at half time' : bpm+' bpm';
function showMeta(){ $('meta').textContent = song.mode.map(x => NOTE[(song.root+x)%12]).join(' ')+' · '+bpmText(); }
function showVals(){
  $('o-tempo').textContent = (song && song.jungle ? bpm*2 : bpm)+' bpm';
  for(const k in vals){ $(k).value = vals[k]; $('o-'+k).textContent = vals[k]+'%'; }
}

/* ---------- controls ---------- */
let shown = {};
function setLayer(k,on){   // a layer plays, or is kept out
  enabled[k] = on; forced[k] = false;
  if(G){ const p = G.layers[k].gain; p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(on ? 1 : 0,ctx.currentTime,.05); G.lg[k] = on ? 1 : 0; }
  if(song) paintPlan(playing ? lastBar : 0);
}
$('play').addEventListener('click', () => playing ? stop() : play());
$('newTape').addEventListener('click', newTape);
function paintRadio(){ $('radio').setAttribute('aria-pressed', String(radio)); $('radio').textContent = radio ? 'Radio: on' : 'Radio: off'; if(!radio) $('radioLeft').textContent = ''; }
$('downtempo').addEventListener('change', () => { downtempo = !!$('downtempo').checked; if(song && !downtempo && !song.jungle) newTape(); });   // unticked, it moves on from a downtempo tape
$('radio').addEventListener('click', () => { radio = !radio; if(radio && ctx) radioAt = ctx.currentTime+RADIO; paintRadio(); });
$('code').addEventListener('keydown', ev => {
  if(ev.key!=='Enter') return;
  const n = parseInt(ev.target.value.replace(/[^0-9a-z]/gi,''),36);
  if(Number.isFinite(n)) loadTape(n); else ev.target.value = codeOf(seed);
  ev.target.blur();
});
$('tempo').addEventListener('input', ev => { bpm = +ev.target.value; showVals(); showMeta(); applyVals(.3); });
for(const k in vals) $(k).addEventListener('input', ev => { vals[k] = +ev.target.value; showVals(); applyVals(.05); });
document.addEventListener('keydown', ev => {
  if(ev.target.closest('input,button,textarea') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if(ev.code==='Space'){ ev.preventDefault(); playing ? stop() : play(); }
  if(ev.key==='n' || ev.key==='N') newTape();
  if(ev.key>='1' && ev.key<='9') document.querySelectorAll('#fxBtns button')[+ev.key-1]?.click();
});
window.addEventListener('hashchange', () => {
  const m = /^#tape-([0-9a-z]+)$/i.exec(location.hash);
  if(m){ const n = parseInt(m[1],36)>>>0; if(n!==seed) loadTape(n); }
});

/* ---------- what is happening: position, chords, the plan for the coming bars, and a log ---------- */
let lastBar = 0, prevF = '', prevDl = 0;
const LNAME = k => k==='bell' ? ALT[song.alt] : LAYERS.find(l => l[0]===k)[1];
const FNAME = f => f==='all' ? 'shared between the layers' : f==='rest' ? 'none, a quiet stretch' : f.split('+').map(k => LNAME(k).toLowerCase()).join(' and ');
const chordLabel = c => c.name || NOTE[((c.bass%12)+12)%12]+(c.sh ? ' ('+(c.sh>0 ? '+' : '−')+Math.abs(c.sh)+')' : '');   // a named chord by its name; any other by its bass note and how far the chord has been moved bodily
const progLine = (chs,ci) => chs.map((c,i) => i===ci ? '<strong>'+chordLabel(c)+'</strong>' : chordLabel(c)).join(' – ');
/* the plan of the whole tape: a column for every four bars, a row for every layer. A square shows how the layer plays there: · not at all, ▪ lightly, ■ normally,
   ◆ busily. Clicking a square moves it on to the next of the four, for those four bars; clicking a bar number or a section goes there; clicking a layer's name
   mutes it, and clicking it twice quickly leaves it playing alone */
const LVSYM = ['·','▪','■','◆'], LVNAME = ['not playing','light','normal','busy'];
let planHtml = '', planCol = -1, rowLast = {k:'', t:0, solo:''}, solo = '';
function paintPlan(bar){
  const S = song, nowB = playing ? bar>>2 : -1, cols = Math.ceil((S.intro+S.endBars+S.outro)/4), at = i => ' data-col="'+i+'" data-bar="'+i*4+'"', pend = i => pendingBar===i*4 ? ' pend' : '';
  let h = '<thead><tr><th scope="col">From bar</th>';
  for(let i=0;i<cols;i++) h += '<th scope="col"'+at(i)+' class="'+pend(i).trim()+'"><button type="button" class="seek" aria-label="Go to bar '+(i*4+1)+'">'+(i*4+1)+'</button></th>';
  h += '</tr></thead><tbody><tr><th scope="row">Section</th>';
  for(let i=0;i<cols;){ const a = sectionAt(i*4,true); let n = 1; while(i+n<cols && sectionAt((i+n)*4,true).si===a.si && sectionAt((i+n)*4,true).sec===a.sec) n++; const nm = a.sec==='X' ? bridgeName(a.X) : a.sec==='BA' ? 'B into A' : a.sec==='A2' ? "A'" : a.sec==='I' ? 'intro' : a.sec==='O' ? 'outro' : a.sec==='E' ? 'end' : a.sec; h += '<td class="sec" data-bar="'+i*4+'" colspan="'+n+'" title="'+nm+'">'+nm+'</td>'; i += n; }
  h += '</tr>';
  const sts = Array.from({length:cols}, (x,i) => stateAt(i*4,true));
  for(const k of MUSIC){
    h += '<tr'+(enabled[k] ? '' : ' class="out"')+'><th scope="row"><button type="button" class="rowbtn" data-row="'+k+'" aria-pressed="'+!enabled[k]+'" title="Click to mute, twice quickly to hear it alone">'+LNAME(k)+'</button></th>';
    for(let i=0;i<cols;i++){ const st = sts[i], lv = st.lv[k] || 0, fixed = st.sec==='I' || st.sec==='E';
      h += '<td data-col="'+i+'" class="'+(lv===3 ? 'busy' : lv ? 'on' : 'off')+(ovr[i+':'+k]!==undefined ? ' own' : '')+pend(i)+'">'+(fixed ? LVSYM[lv] : '<button type="button" class="cell" data-cell="'+i+':'+k+'" aria-label="'+LNAME(k)+', bars '+(i*4+1)+' to '+(i*4+4)+': '+LVNAME[lv]+'">'+LVSYM[lv]+'</button>')+'</td>'; }
    h += '</tr>';
  }
  { const k = 'smp'; h += '<tr'+(enabled[k] ? '' : ' class="out"')+'><th scope="row"><button type="button" class="rowbtn" data-row="'+k+'" aria-pressed="'+!enabled[k]+'" title="Click to mute, twice quickly to hear it alone">'+LNAME(k)+'</button></th>';   // the sample instrument: where it has the tune, the lead is silent whatever its own row says
    for(let i=0;i<cols;i++){ const st = sts[i], lv = trackPick && enabled.smp && st.sec!=='X' && st.sec!=='I' && st.sec!=='E' && (st.lv.lead || 0) && trackTurn(S,i*4) ? st.lv.lead : 0; h += '<td data-col="'+i+'" class="'+(lv===3 ? 'busy' : lv ? 'on' : 'off')+pend(i)+'">'+LVSYM[lv]+'</td>'; }
    h += '</tr>'; }
  for(const k of ['fx','voice']) h += '<tr'+(enabled[k] ? '' : ' class="out"')+'><th scope="row"><button type="button" class="rowbtn" data-row="'+k+'" aria-pressed="'+!enabled[k]+'" title="Click to mute, twice quickly to hear it alone">'+LNAME(k)+'</button></th><td class="na" colspan="'+cols+'">decided bar by bar: see the log</td></tr>';
  h += '</tbody>';
  if(h!==planHtml){ $('plan').innerHTML = h; planHtml = h; planCol = -2; }
  if(nowB!==planCol){   // the column now playing: marked, and kept in view
    const box = $('plan'); if(box.querySelectorAll){ box.querySelectorAll('.now').forEach(e => e.classList.remove('now')); box.querySelectorAll('[data-col="'+nowB+'"]').forEach(e => e.classList.add('now'));
      const w = box.parentNode, c = box.querySelector('thead th[data-col="'+nowB+'"]'), first = box.querySelector('thead th');
      if(w && c && first){ const left = c.offsetLeft-first.offsetWidth; if(left<w.scrollLeft || c.offsetLeft+c.offsetWidth>w.scrollLeft+w.clientWidth) w.scrollLeft = Math.max(0,left-c.offsetWidth); } }
    planCol = nowB; }
  $('planReset').hidden = !Object.keys(ovr).length;
}
function rowClick(k){
  const now = Date.now();
  if(rowLast.k===k && now-rowLast.t<400){   // the second click of two: the first is undone, and the layer plays alone, or the others come back
    const was = rowLast.solo; rowLast = {k:'', t:0, solo:''};
    if(was===k){ solo = ''; for(const [x] of LAYERS) setLayer(x,true); } else { solo = k; for(const [x] of LAYERS) setLayer(x,x===k); }
  } else { rowLast = {k, t:now, solo}; solo = ''; setLayer(k,!enabled[k]); }
}
$('plan').addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-cell],[data-row],[data-bar]'); if(!t) return;
  if(t.dataset.cell){ const [b,k] = t.dataset.cell.split(':'), lv = stateAt(b*4,true).lv[k] || 0; ovr[b+':'+k] = (lv+1)%4; paintPlan(playing ? lastBar : 0); const again = $('plan').querySelector('[data-cell="'+t.dataset.cell+'"]'); if(again && again.focus) again.focus(); }
  else if(t.dataset.row) rowClick(t.dataset.row);
  else seekBar(+t.dataset.bar);
});
$('planReset').addEventListener('click', () => { ovr = {}; paintPlan(playing ? lastBar : 0); });
function paintForm(bar){   // the whole song, section by section
  const S = song, n = S.endBars/S.secBars, mb = bar-S.intro, at = !playing || mb<0 ? -1 : mb>=S.endBars ? n : Math.floor(mb/S.secBars), b = (on,t) => on ? '<strong>'+t+'</strong>' : t;
  let h = S.intro ? b(playing && mb<0,'Intro')+' ('+S.intro+' bars: '+({note:'one held note', sample:'the sample alone', stabs:'the first chord struck once a bar'})[S.introKind]+') → ' : S.introKind==='pickup' ? 'a drum fill → ' : '';
  for(let a=0;a<n;a++){ const k = secTag(a), short = k[0]==='X' && SHORTX.includes(k.slice(2)); h += (a ? ' → ' : '')+b(a===at,short ? SEC_LABEL(secTag(a-1))+' goes on, then '+SEC_LABEL(k)+' (4 bars)' : SEC_LABEL(k)); }
  $('form').innerHTML = h+' → '+b(at===n,'Outro')+' ('+S.outro+' bars: '+({cut:'note-off in mid-bar', loop:'two bars go round, then the first chord', fade:'fades away', break:'the drums alone, then a last hit', echo:'thrown into the echo', bookend:'ends as it began'})[S.outroKind]+'). Sections are '+S.secBars+' bars each; '+(S.intro+S.endBars+S.outro)+' bars in all.';
}
function logLine(text){ const box = $('log'), li = document.createElement('li'); li.textContent = text; if(box.prepend) box.prepend(li); while(box.children.length>14) box.lastChild.remove(); }
function showIdle(){ lastBar = 0; prevF = ''; prevDl = 0; $('nowChord').innerHTML = progLine(song.chords,-1)+' <span class="muted">in A; '+progLine(song.chordsB,-1)+' in B</span>'; paintPlan(0); paintForm(0); }
function onBar(e){   // one bar is now being heard: say so, and log what changed
  const S = song, parts = [], secName = e.sec==='BA' ? 'B into A' : e.sec==='A2' ? "A'" : e.sec==='X' ? 'bridge, '+bridgeName(e.x) : e.sec==='I' ? 'intro' : e.sec==='O' ? 'outro' : e.sec, low = k => LNAME(k).toLowerCase();
  if(e.sb===0 && !e.end) parts.push(secName+' begins');
  const inn = MUSIC.filter(k => e.act[k] && !shown[k]).map(low), out = MUSIC.filter(k => !e.act[k] && shown[k]).map(low);
  if(inn.length) parts.push('in: '+inn.join(', '));
  if(out.length) parts.push('out: '+out.join(', '));
  if(e.quiet && e.bar%4===0) parts.push('a breakdown: bass and drums rest');
  if(e.rest && e.bar%4===0 && !e.act.drum) parts.push('the drums sit out four bars');
  if(e.dl && prevDl && e.dl!==prevDl) parts.push('drums '+(e.dl===3 ? 'get busy' : e.dl===1 ? 'go light' : 'settle to their normal pattern'));
  if(e.dl) prevDl = e.dl;
  if(e.f!==prevF){ parts.push('busy part: '+FNAME(e.f)); prevF = e.f; }
  parts.push(...e.ev);
  if(parts.length) logLine('Bar '+(e.bar+1)+': '+parts.join('; ')+'.');
  shown = e.act; lastBar = e.bar;
  $('bar').textContent = e.end ? 'Bar '+(e.bar+1)+' · the end: ringing out' : 'Bar '+(e.bar+1)+' · '+secName+', bar '+(e.sb+1)+' of '+(e.sec==='I' ? S.intro : e.sec==='O' ? S.outro : S.secBars);
  $('focus').textContent = FNAME(e.f);
  $('nowChord').innerHTML = progLine(e.chs,e.ci)+' <span class="muted">· scale under it: '+e.key.map(q => NOTE[q]).join(' ')+'</span>';
  markSection(e.sec==='X' ? 'X:'+e.x : e.sec); paintPlan(e.bar); paintForm(e.bar);
}
/* ---------- level display: a row of green lamps, one column per band ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('vu').innerHTML = LAYERS.map(([k,n]) => '<div class="m"><span class="mn" id="mn-'+k+'">'+n+'</span><span class="mt"><i id="mv-'+k+'"></i></span></div>').join('');
const vuBars = LAYERS.map(([k]) => $('mv-'+k)), mBuf = new Float32Array(2048), mLvl = {};
let lastDraw = 0;
function drawVu(){   // the level each layer is really putting out: its peak over the last 40 ms, from -54 dB to full scale, falling back slowly
  if(!G || !G.meters) return;
  LAYERS.forEach(([k],i) => {
    G.meters[k].getFloatTimeDomainData(mBuf); let pk = 0; for(let j=0;j<mBuf.length;j++){ const a = Math.abs(mBuf[j]); if(a>pk) pk = a; }
    if(MUSIC.includes(k)) pk *= Math.max(0,G.bus.gain.value);   // the band's layers pass through one gate, which the drops and stutters close
    const v = pk>0 ? clamp((20*Math.log10(pk)+54)/54,0,1) : 0;
    mLvl[k] = Math.max(v,(mLvl[k] || 0)-.07); vuBars[i].style.width = Math.round(mLvl[k]*100)+'%';
  });
}
function frame(now){
  requestAnimationFrame(frame);
  // UI events queued by the scheduler, shown when they are actually heard
  if(playing && uiQ.length){ const ct = ctx.currentTime-(ctx.outputLatency || 0); while(uiQ.length && uiQ[0].t <= ct) onBar(uiQ.shift()); }
  if(now-lastDraw < (still ? 400 : 66)) return;
  if(radio){ const left = playing && !ending ? Math.max(0,Math.ceil(radioAt-ctx.currentTime)) : -1, txt = left<0 ? '' : 'next tape in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'); if($('radioLeft').textContent!==txt) $('radioLeft').textContent = txt; }
  lastDraw = now;
  if(playing && E) drawVu();
}

/* ---------- change one part of the tape in hand ----------
   Each layer has two buttons: one writes what it plays again (a new melody, rhythm, pattern, line), one gives it another sound (instrument, recordings, kit or
   break). The tape is written again with that one thing changed and takes over on the next bar line; a new sound has the tape's sound chain built again there.
   Changes last until another tape is loaded */
const MOD0 = () => ({tune:0, lead:0, padP:0, padK:0, chdP:0, chdK:0, altP:0, alt:0, bassP:0, bassK:0, drumP:0, drumK:0});
let mods = MOD0(), pendingSong = null, pendingSounds = false;
const tapeNow = () => pendingSong || song;
const leadName = S => S.lv.mode==='always' ? 'choir' : S.leadKind, altName = S => S.alt==='bell' ? S.bellKind+' bells' : S.alt==='wobble' ? S.wob.kind+' wobble bass' : S.alt==='acid' ? 'acid line' : 'distorted mid bass';
const sameChord = S => S.chd.fix>=0 ? CHORDS.map((c,i) => i).filter(i => CHORDS[i][3].join()===CHORDS[S.chd.fix][3].join()) : [];
const PARTS = [   // layer, the mod that rewrites its part, that button's words, the mod that changes its sound, that button's words, what it is now
  ['lead','tune','New melody','lead','New instrument',S => leadName(S)],
  ['pad','padP','New rhythm','padK','New instrument',S => S.padKind+', '+S.padRhythm+(S.padRhythmB!==S.padRhythm ? ' (in B '+S.padRhythmB+')' : '')],
  ['chord','chdP','New rhythm','chdK','Other recordings',S => S.chd.fix>=0 ? 'one recording, '+CHORDS[S.chd.fix][0].replace(/^samples\/|\.mp3$/g,'') : 'recordings of the "'+S.chd.fam+'" set first'],
  ['bell','altP','New pattern','alt','New instrument',S => altName(S)],
  ['bass','bassP','New line','bassK','New instrument',S => S.bassSmp ? 'sampled, '+S.bassSmp : S.bassKind],
  ['drum','drumP','New patterns','drumK','Other kit or break',S => S.drums.sm ? 'the "'+BRK[S.drums.sm.bi][1]+'" break'+(S.drums.brk==='busy' ? ' when busy, else a synthesised kit' : '') : 'synthesised kit']];
const stepsOf = P => P.map((h,i) => h && !(h.off===12 && h.len===1.5) ? i+(h.late || 0) : -1).filter(i => i>=0).join(' ');   // (without the octave notes an "octave" bass adds between)
const HOW = {   // for each part: the rule that wrote it, with what the rule drew on this tape
  lead:S => { const A = S.motifs.A.base, B = S.motifsB.A.base, DEVN = {tail:'new ending', sequence:'moved a step or two', invert:'upside down', answer:'answered in the same rhythm', augment:'opening at half speed', echo:'first two notes only'};
    return 'Notes: '+({five:'five of the scale\'s seven notes', whole:'all seven notes of the scale', complement:'the scale notes the chord leaves out'})[S.mel]+(S.leapy ? ', with octave leaps' : '')+'. A one-bar cell is drawn (notes on steps '+A.rh.join(' ')+' of 16; moves along the note ladder '+A.mv.join(' ')+'), then developed into bar two ('+DEVN[S.motifs.A.dev]+'). The phrase rule "'+S.phr.kind+'" grows eight bars from it'+(S.jb ? '; on a jungle tape the cell takes a three-three-two rhythm' : '')+'. B: cell on steps '+B.rh.join(' ')+', chosen against A ('+(S.bCon.tune==='long' ? 'longer notes' : 'a run')+', '+S.bCon.reg+'), phrase rule "'+S.phrB.kind+'". Held endings are moved onto a chord note. Sound: '+leadName(S)+'.'+(mods.tune ? ' Melody number '+(mods.tune+1)+'.' : ''); },
  pad:S => 'Chords: harmony rule "'+({modal:'chords built on steps of the scale', plane:'one chord shape moved in parallel along the scale', slip:'scale chords, one slipped sideways into another key', fixed:'one recorded chord moved along the scale'})[S.harm]+'"; A has '+S.chords.length+' chord'+(S.chords.length>1 ? 's, '+S.chordBars+' bar'+(S.chordBars>1 ? 's' : '')+' each' : '')+', B '+S.chordsB.length+', '+S.chordBarsB+' bar'+(S.chordBarsB>1 ? 's' : '')+' each. Playing: "'+S.padRhythm+'" in A, "'+S.padRhythmB+'" in B'+(['pulse','stab'].includes(S.padRhythm) || ['pulse','stab'].includes(S.padRhythmB) ? '; strokes on steps '+S.padPulse.join(' ')+(S.padPulseB ? ' (B: '+S.padPulseB.join(' ')+')' : '') : '')+(S.jb ? '; stroke rhythms from the jungle list ('+S.jb.pad+' / '+S.jb.padB+')' : '')+'. Short strokes are played only where the plan marks the pads busy; otherwise they hold. Sound: "'+S.padKind+'" oscillators through a slow filter.',
  chord:S => (S.chd.fix>=0 ? 'One recording, re-pitched to every chord root' : 'For each chord the recording is picked that fits its notes with the least re-pitching, the "'+S.chd.fam+'" set first')+'. It strikes on steps '+S.chd.rhythm.join(' ')+(S.jb ? ' ('+S.jb.chd+')' : '')+', each strike held until the next'+(S.chd.strum ? ', strummed '+(S.chd.up ? 'upwards' : 'downwards') : '')+'. Where the plan does not mark the chords busy, only the strike on a chord change is played.',
  bell:S => S.alt==='bell' ? 'A cycle of '+S.bellSeq.length+' slots, each a note of the current chord or a rest ('+S.bellSeq.map(v => v===null ? '–' : v+1).join(' ')+'), one slot every '+S.bellEvery+' steps in A and every '+S.bellEveryB+' in B, so it drifts against the bar; half as often when not busy. Sound: two-operator FM, "'+S.bellKind+'".'
    : S.alt==='wobble' ? 'Notes on steps '+S.wob.hits.map(h => h[0]).join(' ')+' of the bar, on the chord\'s bass note; the filter is swept by an LFO whose rate changes each bar from a drawn list ('+S.wob.rates.slice(0,8).join(' ')+' … per beat). Sound: "'+S.wob.kind+'" wobble, distortion after the filter.'
    : 'Sixteen steps, each drawn on or off (9 in 10 on the beats, 6 in 10 between), with a chord note, 1 in 4 accented, about 1 in 5 sliding: on steps '+S.acid.steps.map((x,i) => x.on ? i : -1).filter(i => i>=0).join(' ')+'. '+(S.alt==='acid' ? 'Sound: a '+S.acid.wave+' wave through a resonant filter that each note opens, distortion after it.' : (S.mid.dbl ? 'Doubled: while the bass plays, the mid bass plays the bass line\'s notes above it; alone, ' : 'The mid bass plays ')+'the accented, sliding and on-the-beat steps, each held until the next. Sound: two sawtooth waves '+Math.round(S.mid.det)+' cents either side of the note'+(S.mid.sq ? ' and a square wave an octave below' : '')+'; a low-pass filter at '+Math.round(S.mid.cut)+' Hz moved by an LFO ('+({.5:'one turn in two beats',1:'one turn a beat',2:'two turns a beat',3:'three turns a beat'})[S.mid.div]+') and by a shape for each note ('+S.mid.shapes.map(x => ({down:'closing',up:'opening',yoi:'opening and closing',flat:'still'})[x]).join(', ')+')'+(S.mid.barRamp ? ', '+(S.mid.barRamp==='up' ? 'rising' : 'falling')+' through every fourth bar' : '')+'; distortion after the filter, then a resonant high-pass near the note itself, swept up and down over '+(S.mid.div<2 ? 'two bars' : 'a bar')+'.'),
  bass:S => (S.jb ? 'Jungle line. A: '+S.jb.bass+' (steps '+stepsOf(S.bassPat)+'); B: '+S.jb.bassB+' (steps '+stepsOf(S.bassPatB)+'). Half steps are sixteenths of the break.' : S.atmos ? 'Long sub notes on the chord root: A on steps '+stepsOf(S.bassPat)+', B on '+stepsOf(S.bassPatB)+'.' : 'Written line: the chord root on the downbeat, then hits drawn from a list of off-beat places (A on steps '+stepsOf(S.bassPat)+'), some an octave or a fifth up. B is made against A: it '+S.bCon.bass+' (steps '+stepsOf(S.bassPatB)+').'+(S.bassKind==='octave' ? ' Octave notes are added on steps 2 6 10 14 where the line is silent.' : ''))+' Lightly, it plays downbeats only. Sound: '+(S.bassSmp ? 'sample "'+S.bassSmp+'", re-pitched' : '"'+S.bassKind+'" synthesised')+'.',
  drum:S => { const D = S.drums, k = S.kick.map((v,i) => v ? i : -1).filter(i => i>=0).join(' '), sn = S.snare.map((v,i) => v ? i : -1).filter(i => i>=0).join(' ');
    return ({none:'Synthesised kit. ', busy:'Synthesised kit; at the busy level the recorded break instead. ', all:'A recorded break at the tape\'s tempo, at double time when busy. ', jungle:'A recorded break at double time throughout. '})[D.brk]+(D.brk!=='jungle' && D.brk!=='all' ? 'A kick line (steps '+k+') and backbeat (steps '+sn+') are drawn; four variants of the bar are made by adding ghost notes, hats and pushed kicks; light removes hits, busy adds them. B gets its own kick line. ' : '')+(D.sm ? 'Break: "'+BRK[D.sm.bi][1]+'"'+(D.sm.biB!==undefined ? ' in A, "'+BRK[D.sm.biB][1]+'" in B' : '')+', cut on every sixteenth; a bar is its slices in order with a few drawn operations: eighths swapped, a slice rolled, a beat re-pitched, a rest, a slice reversed, the downbeat stuttered. ' : '')+'Fills at the end of four bars. Sequence bridge: '+(D.sm ? 'the "'+BRK[D.sm.biX][1]+'" break or ' : '')+D.xName+'.'; }
};
function paintFix(){
  const S = tapeNow(); if(!S) return;
  let h = '<thead><tr><th scope="col">Part</th><th scope="col">What it plays</th><th scope="col">Its sound</th><th scope="col">Now</th><th scope="col">How it was made</th></tr></thead><tbody>';
  for(const [k,mp,tp,ms,ts,now] of PARTS){ const dead = ms==='chdK' && S.chd.fix>=0 && sameChord(S).length<2;
    h += '<tr><th scope="row">'+LNAME(k)+'</th><td><button type="button" class="btn small" data-mod="'+mp+'">'+tp+(mods[mp] ? ' ('+mods[mp]+')' : '')+'</button></td><td><button type="button" class="btn small" data-mod="'+ms+'" data-snd="1"'+(dead ? ' disabled title="This tape is built on this one recording"' : '')+'>'+ts+(mods[ms] ? ' ('+mods[ms]+')' : '')+'</button></td><td>'+now(S)+'</td><td class="how">'+HOW[k](S)+'</td></tr>'; }
  $('parts').innerHTML = h+'</tbody>';
  const any = Object.values(mods).some(Boolean);
  $('fixLine').textContent = pendingSong ? 'The change comes in on the next bar line. ' : any ? 'The numbers count your changes to each part. ' : 'This is the tape as its code wrote it. ';
  $('fixBack').hidden = !any;
}
function nameAlt(){ $('mn-bell').textContent = ALT[song.alt]; }
function adopt(S){ song = S; showTraits(); showMeta(); nameAlt(); paintFix(); paintPlan(playing ? lastBar : 0); }
function remake(sounds){
  const S = makeSong(seed,mods);
  if(playing){ pendingSong = S; pendingSounds = pendingSounds || !!sounds; paintFix(); } else adopt(S);
}
$('parts').addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-mod]'); if(!b || b.disabled) return; const k = b.dataset.mod; mods[k]++; remake(!!b.dataset.snd); const again = $('parts').querySelector('[data-mod="'+k+'"]'); if(again && again.focus) again.focus(); });
$('fixBack').addEventListener('click', () => { mods = MOD0(); remake(true); });
try { localStorage.removeItem('daylight-reels-feedback'); } catch(_){}   // a list an earlier version of the page kept

/* ---------- boot ---------- */
function boot(data){
  if(data && data.vals) Object.assign(vals,data.vals);
  if(data && data.enabled) Object.assign(enabled,data.enabled);
  if(data && data.forced) Object.assign(forced,data.forced);
  if(data && data.radio) radio = true;
  if(data && data.downtempo) downtempo = true;
  $('downtempo').checked = downtempo; paintRadio();
  const m = /^#tape-([0-9a-z]+)$/i.exec(location.hash);
  if(data && data.mods) for(const k in mods) mods[k] = data.mods[k]|0;
  if(data && data.ovr && typeof data.ovr==='object') for(const k in data.ovr) if(/^\d+:[a-z]+$/.test(k)) ovr[k] = data.ovr[k]&3;
  if(data && data.seed){ if(data.bpm) bpm = data.bpm; loadTape(data.seed, !!data.bpm, true); }
  else if(m) loadTape(parseInt(m[1],36));
  else newTape();
  requestAnimationFrame(frame);
  if(/[?&]diag\b/.test(location.search || '')){   // ?diag in the address: a line of numbers about how playback is going on this device
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#000;color:#fff;font:12px monospace;padding:4px 6px';
    document.body.appendChild(d);
    let fr = 0, n = 0; const cnt = () => { fr++; requestAnimationFrame(cnt); }; cnt();
    setInterval(() => { if(!ctx) return; const ps = ctx.playbackStats, fps = fr; fr = 0;
      d.textContent = (LIGHT ? 'light' : 'full')+' · t '+ctx.currentTime.toFixed(1)+' '+ctx.state+(playing ? ' playing' : ' stopped')+' · bank '+bankState+' · fps '+fps+(document.hidden ? ' hidden' : '')+' · hush '+(hush ? (hush.paused ? 'paused' : 'on') : 'none')+' · '+'steps '+perf.steps+' late '+perf.late+' · longest stall '+perf.stall+' ms · ahead '+Math.round((.3+slack)*1000)+' ms · '+ctx.sampleRate+' Hz · buffer '+Math.round((ctx.baseLatency || 0)*1000)+' ms, out '+Math.round((ctx.outputLatency || 0)*1000)+' ms · clock '+(clock ? 'worker' : 'page')+(ps ? ' · underruns '+ps.underrunEvents+' ('+Math.round(ps.underrunDuration*1000)+' ms)' : '');
      if(window.diagSend && n++%5===0) diagSend(d.textContent); },1000);
  }
}
window.claude?.hot?.snapshot?.(() => ({seed, bpm, vals:{...vals}, enabled:{...enabled}, forced:{...forced}, radio, downtempo, mods:{...mods}, ovr:{...ovr}}));
if(window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
