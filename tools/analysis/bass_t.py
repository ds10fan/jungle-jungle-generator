import sys, subprocess, numpy as np, glob, os
N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def load(f, sr=22050):
    return np.frombuffer(subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout, dtype=np.float32), sr
def f0(seg, sr):
    seg = seg - seg.mean(); n = len(seg)
    if np.sqrt((seg**2).mean()) < 0.003: return None
    w = seg*np.hanning(n); ac = np.fft.irfft(np.abs(np.fft.rfft(w, 2*n))**2)[:n]; ac /= ac[0]+1e-12
    lo, hi = int(sr/400), int(sr/27); seg_ac = ac[lo:hi]; top = seg_ac.max()
    if top < 0.5: return None
    # first peak within 90% of the best
    for i in range(1, len(seg_ac)-1):
        if seg_ac[i] > seg_ac[i-1] and seg_ac[i] >= seg_ac[i+1] and seg_ac[i] >= top*0.92:
            a,b,c = seg_ac[i-1], seg_ac[i], seg_ac[i+1]; off = .5*(a-c)/(a-2*b+c) if (a-2*b+c) else 0
            return 69+12*np.log2(sr/(lo+i+off)/440)
    return None
for f in sorted(glob.glob(sys.argv[1])):
    x, sr = load(f); win = int(sr*0.25); rows=[]
    for a in range(0, len(x)-win//2, win):
        m = f0(x[a:a+win], sr); rows.append('-' if m is None else f"{N[int(round(m))%12]}{int(round(m))//12-1}{(m-round(m))*100:+.0f}")
    e = np.array([np.sqrt((x[i:i+512]**2).mean()) for i in range(0,len(x)-512,512)]); on = int(((e[1:]>e[:-1]*2.0)&(e[1:]>0.03)).sum())
    print(f"{os.path.basename(f):12s} {len(x)/sr:4.1f}s peak {np.abs(x).max():.2f} onsets {on} | "+' '.join(rows))
