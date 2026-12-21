click = lambda sel: art.evaluate("(s) => document.querySelector(s).click()", sel)
load = lambda code: (art.evaluate("(c) => { const i = document.getElementById('code'); i.value = c; i.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true})); }", code), page.wait_for_timeout(900))
txt = lambda sel: art.evaluate("(s) => document.querySelector(s).textContent", sel)
ev = lambda js, *a: art.evaluate(js, *a)
click("#play"); page.wait_for_timeout(7000)
load("1000"); page.wait_for_timeout(2500)
out = []
out.append("plan: "+ev("() => { const t = document.getElementById('plan'); return t.querySelectorAll('thead th').length-1+' columns for '+(song.intro+song.endBars+song.outro)+' bars | rows '+[...t.querySelectorAll('tbody tr th')].map(e => e.textContent).join(', ')+' | wide '+t.scrollWidth+' in '+t.parentNode.clientWidth+' | first B at bar '+(song.intro+song.macro.indexOf('B')*song.secBars+1)+' | macro '+song.macro.join(' ')+' x'+song.secBars; }"))
# cycle a cell four times: block 3, lead
seq = []
for i in range(5):
    seq.append(ev("() => { const b = document.querySelector('[data-cell=\"3:lead\"]'); const was = b.textContent; b.click(); return was; }"))
out.append("lead, bars 13-16, clicked five times: "+" ".join(seq)+" -> "+ev("() => document.querySelector('[data-cell=\"3:lead\"]').textContent+' | outlined '+document.querySelector('[data-cell=\"3:lead\"]').parentNode.classList.contains('own')+' | reset shown '+!document.getElementById('planReset').hidden"))
ev("() => { ovr = {}; ovr['3:drum'] = 0; ovr['3:lead'] = 1; ovr['3:bass'] = 3; ovr['3:pad'] = 3; seekBar(12); }"); page.wait_for_timeout(5200)
out.append("playing bar "+ev("() => (lastBar+1)+': levels '+JSON.stringify(LV)+' | drums sounding '+!!cur.drum+' | lead gain '+G.layers.lead.gain.value.toFixed(2)+' pad gain '+G.layers.pad.gain.value.toFixed(2)+' | busy part: '+document.getElementById('focus').textContent+' | now column '+(document.querySelector('#plan thead th.now')||{}).textContent"))
click("#planReset"); out.append("after reset: own squares "+str(ev("() => document.querySelectorAll('#plan td.own').length"))+" ovr "+ev("() => JSON.stringify(ovr)"))
# mute and solo from the first column
ev("() => document.querySelector('[data-row=\"bass\"]').click()"); page.wait_for_timeout(700)
out.append("one click on Bass: enabled "+ev("() => JSON.stringify(enabled)+' gain '+G.layers.bass.gain.value.toFixed(2)"))
ev("() => document.querySelector('[data-row=\"bass\"]').click()"); page.wait_for_timeout(700)
ev("() => { document.querySelector('[data-row=\"lead\"]').click(); document.querySelector('[data-row=\"lead\"]').click(); }"); page.wait_for_timeout(600)
out.append("two quick clicks on Lead: on = "+ev("() => Object.keys(enabled).filter(k => enabled[k]).join(',')+' | struck rows '+document.querySelectorAll('#plan tr.out').length"))
ev("() => { document.querySelector('[data-row=\"lead\"]').click(); document.querySelector('[data-row=\"lead\"]').click(); }"); page.wait_for_timeout(600)
out.append("twice again: on = "+ev("() => Object.keys(enabled).filter(k => enabled[k]).length+' of 8'"))
# seek from header, new melody
ev("() => document.querySelector('#plan thead th[data-bar=\"24\"] button').click()"); page.wait_for_timeout(4500)
out.append("after clicking bar 25: "+txt("#bar"))
was = ev("() => JSON.stringify(song.motifs.A.base.rh)"); click("#fx-tune"); page.wait_for_timeout(300)
out.append("new melody: cell "+was+" -> "+ev("() => JSON.stringify(song.motifs.A.base.rh)+' | '+document.getElementById('fixLine').textContent+' | playing '+playing"))
# the sequence bridge's drums
b = ev("() => { for(let b=song.intro;b<song.intro+song.endBars;b+=4){ const a = sectionAt(b); if(a.sec==='X' && a.X==='fifths'){ for(let i=0;i<2;i++) ovr[((b>>2)+i)+':drum'] = 2; seekBar(b); return b; } } return -1; }")
page.wait_for_timeout(6500)
out.append("sequence bridge at bar "+str(b+1)+": "+ev("() => sectionAt(Math.floor(step/16)).X+' | bar played '+(G.sbar ? 'sampled' : JSON.stringify({k:G.dbar.k.map(v => v ? 1 : 0).join(''), sn:G.dbar.sn.map(v => v ? 1 : 0).join(''), tom:G.dbar.tom.join(''), ride:G.dbar.ride.map(v => v ? 1 : 0).join(''), clap:G.dbar.clap.map(v => v ? 1 : 0).join('')}))+' | A groove k '+song.drums.A[2][0].k.map(v => v ? 1 : 0).join('')+' | '+song.drums.xName"))
out.append("log: "+ev("() => [...document.querySelectorAll('#log li')].map(e => e.textContent).filter(x => /drums of the bridge/.test(x)).slice(0,1).join('')"))
result["plain tape 1000"] = out
el = art.query_selector("#h-now"); el.scroll_into_view_if_needed(); page.wait_for_timeout(500); page.screenshot(path="/home/claude/tools/shot-plan.png")
# jungle tape: another break in the bridge, and the sample line
load("184V"); page.wait_for_timeout(1500); o2 = []
b = ev("() => { for(let b=song.intro;b<song.intro+song.endBars;b+=4){ const a = sectionAt(b); if(a.sec==='X' && a.X==='fifths'){ for(let i=0;i<2;i++) ovr[((b>>2)+i)+':drum'] = 2; seekBar(b); return b; } } return -1; }")
page.wait_for_timeout(7000)
o2.append("bridge: "+ev("() => sectionAt(Math.floor(step/16)).X+' break \"'+BRK[G.sbi][1]+'\" (A: \"'+BRK[song.drums.sm.bi][1]+'\", B: \"'+BRK[song.drums.sm.biB===undefined ? song.drums.sm.bi : song.drums.sm.biB][1]+'\") slots '+(G.sbar ? G.sbar.n : 'none')"))
ev("() => seekBar(song.intro)"); page.wait_for_timeout(16000)
o2.append("sample line: "+txt("#smpLine"))
ev("() => { const b = [...document.querySelectorAll('#smpLine button')].find(x => /alone/.test(x.textContent)); if(b) b.click(); }"); page.wait_for_timeout(3600)
o2.append("alone: bus gate "+ev("() => G.bus.gain.value.toFixed(2)+' | log: '+[...document.querySelectorAll('#log li')].map(e => e.textContent).filter(x => /alone/.test(x)).slice(0,1).join('')"))
ev("() => { const b = [...document.querySelectorAll('#smpLine button')].find(x => /More/.test(x.textContent)); if(b) b.click(); }"); page.wait_for_timeout(500)
o2.append("more: "+txt("#smpLine")+" | featured "+str(ev("() => !!featured")))
page.wait_for_timeout(6000); o2.append("bus gate back: "+ev("() => G.bus.gain.value.toFixed(2)"))
result["jungle tape 184V"] = o2
