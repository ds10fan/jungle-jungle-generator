click = lambda sel: art.evaluate("(s) => document.querySelector(s).click()", sel)
load = lambda code: (art.evaluate("(c) => { const i = document.getElementById('code'); i.value = c; i.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true})); }", code), page.wait_for_timeout(900))
ev = lambda js, *a: art.evaluate(js, *a)
click("#play"); page.wait_for_timeout(7000)
for code in ["1000", "184V"]:
    load(code); page.wait_for_timeout(2500); out = []
    out.append("rows: "+ev("() => [...document.querySelectorAll('#parts tbody tr')].map(r => r.children[0].textContent+' ['+r.children[1].textContent+' | '+r.children[2].textContent+'] '+r.children[3].textContent).join(' ;; ')"))
    ev("() => { window.__G = G; }")
    for k in ["tune","lead","padP","padK","chdP","chdK","altP","alt","bassP","bassK","drumP","drumK"]:
        ev("(k) => { const b = document.querySelector('#parts [data-mod=\"'+k+'\"]'); if(b && !b.disabled) b.click(); }", k)
        page.wait_for_timeout(3600)
    page.wait_for_timeout(3000)
    out.append("after one press each: "+ev("() => JSON.stringify(mods)+' | pending '+!!pendingSong+' | sounds rebuilt '+(G!==window.__G)+' | playing '+playing+' | bar '+(lastBar+1)"))
    out.append("now: "+ev("() => [...document.querySelectorAll('#parts tbody tr')].map(r => r.children[0].textContent+': '+r.children[3].textContent).join(' ;; ')"))
    out.append("how (bass): "+ev("() => document.querySelectorAll('#parts tbody tr')[4].children[4].textContent"))
    out.append("how (lead): "+ev("() => document.querySelectorAll('#parts tbody tr')[0].children[4].textContent"))
    page.wait_for_timeout(6000)
    click("#fixBack"); page.wait_for_timeout(4000)
    out.append("back: "+ev("() => JSON.stringify(mods)+' | '+document.getElementById('fixLine').textContent+' | back hidden '+document.getElementById('fixBack').hidden"))
    result[code] = out
# the tenth break
t = ev("() => { for(let i=0;i<4000;i++){ const seed = 46656+i*811, S = makeSong(seed); if(S.jungle && !S.atmos && S.drums.sm.bi===9 && !S.intro) return codeOf(seed); } return ''; }")
load(t); ev("() => { ovr['1:drum'] = 2; ovr['2:drum'] = 2; seekBar(song.intro+4); }"); page.wait_for_timeout(6500)
result["tenth break"] = [t+": "+ev("() => 'break \"'+BRK[G.sbi][1]+'\" loaded '+!!brk[9]+' offset ms '+(brk[9] ? (brk[9].off*1000).toFixed(1) : '-')+' slots '+(G.sbar ? G.sbar.n : 'none')+' | '+document.querySelectorAll('#parts tbody tr')[5].children[3].textContent")]
el = art.query_selector("#parts"); el.scroll_into_view_if_needed(); page.wait_for_timeout(400); page.screenshot(path="/home/claude/tools/shot-parts.png")
