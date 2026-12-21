import numpy as np, glob, os
SR = 44100
def analyse(x):
    pad = np.concatenate([np.zeros(2048, dtype=np.float32), x])
    N, H = 1024, 128; w = np.hanning(N); F = np.array([np.abs(np.fft.rfft(pad[i:i+N]*w)) for i in range(0, len(pad)-N, H)])
    M = np.log1p(40*F); flux = np.concatenate([[0], np.maximum(0, M[1:]-M[:-1]).sum(axis=1)])
    thr = np.convolve(flux, np.ones(32)/32, mode='same')*1.5 + flux.max()*.05
    pk = [i for i in range(1, len(flux)-1) if flux[i] > thr[i] and flux[i] >= flux[i-1] and flux[i] > flux[i+1]]
    out = []
    for i in pk:
        if not out or (i-out[-1])*H/SR > .045: out.append(i)
    t = np.array(out)*H/SR - (2048-N/2)/SR
    return np.maximum(t, 0)
def kind(x, t):
    a = int(t*SR); seg = x[a:a+2048]
    if len(seg) < 2048: seg = np.concatenate([seg, np.zeros(2048-len(seg))])
    S = np.abs(np.fft.rfft(seg*np.hanning(2048)))**2; f = np.fft.rfftfreq(2048, 1/SR)
    lo, mid, hi = S[f<140].sum(), S[(f>=180)&(f<2500)].sum(), S[f>=5000].sum(); tot = lo+mid+hi+1e-12
    return 'K' if lo/tot > .45 else 'S' if mid/tot > .45 and S.sum() > 0 else 'h'
for f in sorted(glob.glob('/home/claude/tools/brk/*.f32')):
    n = os.path.basename(f)[:-4]; x = np.fromfile(f, dtype=np.float32); dur = len(x)/SR; on = analyse(x)
    best = None
    for bpm in np.arange(84, 150.01, .05):
        T = 60/bpm/4; ph = (on-on[0])/T; err = np.abs(ph-np.round(ph)); sc = np.mean(err < .12) - .5*np.mean(err)
        if best is None or sc > best[0] + 1e-9: best = (sc, bpm, T)
    sc, bpm, T = best
    print(f"{n:15s} dur {dur:.3f}s first onset {on[0]:.3f}s | {bpm:.2f} bpm score {sc:.2f} | length {dur/(16*T):.2f} bars; whole-bar tempos for this length: 1 bar {240/dur:.1f}, 2 bars {480/dur:.1f}, 3 {720/dur:.1f}, 4 {960/dur:.1f}")
    print('    ', ' '.join('%.1f%s' % ((t-on[0])/T, kind(x,t)) for t in on))
