import sys, subprocess, numpy as np, glob, os
N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def load(f, sr=22050):
    return np.frombuffer(subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout, dtype=np.float32), sr
def chroma(seg, sr, cents):
    n = 16384; seg = np.pad(seg[:n], (0, max(0,n-len(seg)))); S = np.abs(np.fft.rfft(seg*np.hanning(n)))**2
    fr = np.fft.rfftfreq(n,1/sr); m = (fr>=60)&(fr<=2100); midi = 69+12*np.log2(fr[m]/440)-cents/100; P = np.sqrt(S[m]); pcs = np.zeros(12)
    for k in range(12):
        d = ((midi-k+6)%12)-6; pcs[k] = (P*np.exp(-0.5*(d/0.22)**2)).sum()
    return pcs
def tuning(x, sr):
    n = 32768; seg = np.pad(x[:n], (0, max(0,n-len(x)))); S = np.abs(np.fft.rfft(seg*np.hanning(n)))**2
    fr = np.fft.rfftfreq(n,1/sr); m = (fr>=60)&(fr<=2100); midi = 69+12*np.log2(fr[m]/440); best=(0,-1)
    for c in range(-50,50,2):
        e = (S[m]*np.cos(np.pi*((midi-c/100)-np.round(midi-c/100)))**16).sum()
        if e>best[1]: best=(c,e)
    return best[0]
for f in sorted(glob.glob(sys.argv[1])):
    x, sr = load(f); c = tuning(x, sr); hop = int(sr*float(sys.argv[2]) if len(sys.argv)>2 else sr*0.9); rows=[]; env=[]
    for a in range(0, max(1,len(x)-hop//2), hop):
        seg = x[a:a+hop]; rms = float(np.sqrt((seg**2).mean())) if len(seg) else 0; env.append(rms)
        if rms < 0.004: rows.append('-'); continue
        p = chroma(seg, sr, c); p /= p.max(); rows.append(''.join(N[k].lower() if p[k]<.6 else N[k] for k in np.argsort(-p) if p[k]>0.38))
    # onsets: frames where short-time energy jumps
    e = np.array([np.sqrt((x[i:i+512]**2).mean()) for i in range(0,len(x)-512,512)]); on = int(((e[1:]>e[:-1]*2.2)&(e[1:]>0.02)).sum())
    print(f"{os.path.basename(f):16s} {len(x)/sr:5.1f}s {c:+3d}c peak {np.abs(x).max():.2f} onsets {on:2d} | "+' | '.join(rows))
