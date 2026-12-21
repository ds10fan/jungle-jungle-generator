import numpy as np, json, os, subprocess
SR = 44100
src = open('/home/claude/tools/brkmake.py').read()
exec(src[src.index('def onsets'):src.index('table = []')])
n, st, bpm, bars, fn, name = 'amen2', 0, 137.91, 4, 'brk-amen-brother-no-bass-note.mp3', 'amen brother, no bass note'
x = np.fromfile('/home/claude/tools/brk2/amen2.f32', dtype=np.float32); on = onsets(x); T = 60/bpm/4
a = max(0, st-.004); b = min(len(x)/SR, st+bars*16*T+.03); y = x[int(a*SR):int(b*SR)].copy(); fo = int(.006*SR); y[-fo:] *= np.linspace(1,0,fo)
rms = float(np.sqrt((y**2).mean())); lvl = min(.17/rms, .97/np.abs(y).max()); pk = np.abs(y).max(); a0 = int(np.argmax(np.abs(y) >= pk*.03))/SR
ts, ks, energies = [], '', []
for i in range(bars*16):
    g = st+i*T; near = on[np.argmin(np.abs(on-g))]; hit = abs(near-g) < min(.04, T*.4); t = near if hit else g
    if ts and t-a <= ts[-1]+.01: t = max(t, ts[-1]+a+.02)
    seg = x[int(t*SR):int((t+T)*SR)]; e = float(np.sqrt((seg**2).mean())) if len(seg) else 0; energies.append(e)
    ts.append(round(t-a, 4)); ks += kind(x, t, T) if hit else '-'
med = np.median(energies); ks = ''.join('.' if (k=='-' and energies[i] < med*.3) else k for i, k in enumerate(ks))
y.astype(np.float32).tofile('/home/claude/tools/brk2/cut-amen2.raw')
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ar','44100','-ac','1','-i','/home/claude/tools/brk2/cut-amen2.raw','-c:a','libmp3lame','-q:a','4','/home/claude/daylight/samples/'+fn], stdin=subprocess.DEVNULL, check=True)
row = ['samples/'+fn, name, bpm, bars, round(a0,4), round(float(lvl),2), ts, ks]
open('/home/claude/tools/brk2/row.json','w').write(json.dumps(row, separators=(',',':')))
print(f"cut {len(y)/SR:.2f}s lvl {lvl:.2f} first sound {a0*1000:.1f} ms, {os.path.getsize('/home/claude/daylight/samples/'+fn)//1024} KB")
for bi in range(bars): print('   ', ks[bi*16:bi*16+16])
