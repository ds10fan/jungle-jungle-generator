import sys, subprocess, numpy as np, glob, os
N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def load(f, sr=22050):
    raw = subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32), sr
def analyse(f):
    x, sr = load(f)
    if len(x) < 2048: return None
    n = 8192 if len(x) >= 8192 else 1<<int(np.log2(len(x)))
    hop = n//4; frames = [x[i:i+n] for i in range(0, max(1,len(x)-n+1), hop)] or [x[:n]]
    S = np.zeros(n//2+1)
    for fr in frames:
        fr = np.pad(fr, (0, n-len(fr))); S += np.abs(np.fft.rfft(fr*np.hanning(n)))**2
    freqs = np.fft.rfftfreq(n, 1/sr); m = (freqs>=65)&(freqs<=2100)
    midi = 69+12*np.log2(freqs[m]/440); P = S[m]
    # tuning: offset in cents that maximises peakiness
    best=(0,-1)
    for c in range(-50,50,5):
        w = np.cos(np.pi*((midi-c/100)-np.round(midi-c/100)))**8
        e = (P*w).sum()
        if e>best[1]: best=(c,e)
    c = best[0]; pcs = np.zeros(12)
    for k in range(12):
        d = ((midi-c/100-k+6)%12)-6
        pcs[k] = (np.sqrt(P)*np.exp(-0.5*(d/0.25)**2)).sum()
    pcs /= pcs.max()
    # bass note: strongest low peak
    lowm = (freqs>=65)&(freqs<=330); bass = 69+12*np.log2(freqs[lowm][np.argmax(S[lowm])]/440)
    fits=[]
    for r in range(12):
        for q,iv in (('maj',[0,4,7]),('min',[0,3,7]),('5',[0,7]),('maj7',[0,4,7,11]),('m7',[0,3,7,10]),('7',[0,4,7,10])):
            inside = sum(pcs[(r+i)%12] for i in iv)/len(iv); outside = (pcs.sum()-sum(pcs[(r+i)%12] for i in iv))/(12-len(iv))
            fits.append((inside-outside - (0.03 if len(iv)==4 else 0), N[r]+q))
    fits.sort(reverse=True)
    strong = [N[k] for k in np.argsort(-pcs) if pcs[k]>0.35]
    return dict(dur=len(x)/sr, cents=c, strong=strong, fit=fits[:3], bass=bass, tones=int((pcs>0.35).sum()))
for f in sorted(glob.glob(sys.argv[1] if len(sys.argv)>1 else '*')):
    a = analyse(f)
    if not a: print(os.path.basename(f), 'too short'); continue
    print(f"{os.path.basename(f):24s} {a['dur']:5.2f}s tune {a['cents']:+3d}c tones {a['tones']} [{' '.join(a['strong'])}] bass {N[int(round(a['bass']))%12]}{int(round(a['bass']))//12-1}  best {a['fit'][0][1]} {a['fit'][0][0]:.2f} | {a['fit'][1][1]} {a['fit'][1][0]:.2f}")
