import numpy as np, json, os, subprocess
SR = 44100
SPEC = {  # name: (start s or None = found, bpm, bars)
 'amen_brother':(None,137.75,4), 'cold_sweat':(0,112.5,1), 'hot_pants':(0,114.3,2), 'its_a_new_day':(None,94.6,1), 'new_orleans':(0,116.4,2),
 'sesame_street':(0,122.2,1), 'soul_pride':(0,145.3,4), 'sweet_pea':(0,122.7,1), 'tighten_up':(0,134.75,2)}
def onsets(x):
    pad = np.concatenate([np.zeros(2048, dtype=np.float32), x]); N, H = 1024, 128; w = np.hanning(N)
    F = np.array([np.abs(np.fft.rfft(pad[i:i+N]*w)) for i in range(0, len(pad)-N, H)]); M = np.log1p(40*F)
    flux = np.concatenate([[0], np.maximum(0, M[1:]-M[:-1]).sum(axis=1)]); thr = np.convolve(flux, np.ones(32)/32, mode='same')*1.5 + flux.max()*.05
    pk = [i for i in range(1, len(flux)-1) if flux[i] > thr[i] and flux[i] >= flux[i-1] and flux[i] > flux[i+1]]; out = []
    for i in pk:
        if not out or (i-out[-1])*H/SR > .045: out.append(i)
    return np.maximum(np.array(out)*H/SR - (2048-N/2)/SR, 0)
def kind(x, t, T):
    a = int(t*SR); seg = x[a:a+2048]
    if len(seg) < 2048: seg = np.concatenate([seg, np.zeros(2048-len(seg))])
    S = np.abs(np.fft.rfft(seg*np.hanning(2048)))**2; f = np.fft.rfftfreq(2048, 1/SR); lo, mid, hi = S[f<140].sum(), S[(f>=180)&(f<2500)].sum(), S[f>=5000].sum(); tot = lo+mid+hi+1e-12
    return 'K' if lo/tot > .45 else 'S' if mid/tot > .45 else 'h'
table = []
for n, (st, bpm, bars) in SPEC.items():
    x = np.fromfile(f'/home/claude/tools/brk/{n}.f32', dtype=np.float32); on = onsets(x); T = 60/bpm/4
    if st is None: st = on[1] if n=='amen_brother' else on[0]   # the Amen file opens with a hit half a bar before the break proper
    a = max(0, st-.004); b = min(len(x)/SR, st+bars*16*T+.03); y = x[int(a*SR):int(b*SR)].copy(); fo = int(.006*SR); y[-fo:] *= np.linspace(1,0,fo)
    rms = float(np.sqrt((y**2).mean())); lvl = min(.17/rms, .97/np.abs(y).max()); pk = np.abs(y).max()
    a0 = int(np.argmax(np.abs(y) >= pk*.03))/SR
    ts, ks = [], ''; med = None
    energies = []
    for i in range(bars*16):
        g = st+i*T; near = on[np.argmin(np.abs(on-g))]; hit = abs(near-g) < min(.04, T*.4); t = near if hit else g
        if ts and t-a <= ts[-1]+.01: t = max(t, ts[-1]+a+.02)
        seg = x[int(t*SR):int((t+T)*SR)]; e = float(np.sqrt((seg**2).mean())) if len(seg) else 0; energies.append(e)
        ts.append(round(t-a, 4)); ks += kind(x, t, T) if hit else '-'
    med = np.median(energies); ks = ''.join('.' if (k=='-' and energies[i] < med*.3) else k for i, k in enumerate(ks))
    y.astype(np.float32).tofile(f'/home/claude/tools/brk/cut-{n}.raw')
    short = n.split('_')[0] if n not in ('its_a_new_day','new_orleans','sesame_street','soul_pride','sweet_pea','tighten_up','cold_sweat','hot_pants') else n.replace('_','')
    fn = 'brk-'+n.replace('_','-')+'.mp3'
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ar','44100','-ac','1','-i',f'/home/claude/tools/brk/cut-{n}.raw','-c:a','libmp3lame','-q:a','4',f'/home/claude/daylight/samples/{fn}'], stdin=subprocess.DEVNULL, check=True)
    table.append(['samples/'+fn, n.replace('_',' '), bpm, bars, round(a0,4), round(float(lvl),2), ts, ks])
    print(f"{n:15s} start {st:.3f}s {bpm} bpm {bars} bar(s) cut {len(y)/SR:.2f}s lvl {lvl:.2f} first-sound {a0*1000:.1f}ms  {os.path.getsize('/home/claude/daylight/samples/'+fn)//1024} KB")
    for bi in range(bars): print('     ', ks[bi*16:bi*16+16])
js = 'const BRK = [   // sampled breaks: file, name, tempo, bars, where the sound starts in the file, level, the start of each sixteenth (s), and what is on it (K kick, S snare, h hat, - ringing on, . quiet)\n' + ',\n'.join('  '+json.dumps(r, separators=(',',':')) for r in table) + '\n];\n'
open('/home/claude/tools/snip/brkdata.js','w').write(js); print(len(js), 'chars of table')
