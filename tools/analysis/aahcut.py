import numpy as np, glob, os
SR = 44100
for f in sorted(glob.glob('/home/claude/tools/aahwork/*.f32')):
    n = os.path.basename(f)[:-4]; x = np.fromfile(f, dtype=np.float32)
    env = np.sqrt(np.convolve(x*x, np.ones(2205)/2205, mode='same'))
    a = int(np.argmax(env > env.max()*.7)); y = x[a:a+int(2.4*SR)].copy()
    fi, fo = int(.025*SR), int(.3*SR); y[:fi] *= np.linspace(0,1,fi); y[-fo:] *= np.linspace(1,0,fo)
    y *= .16/np.sqrt((y[fi:-fo]**2).mean()); pk = np.abs(y).max()
    if pk > .93: y *= .93/pk
    y.astype(np.float32).tofile('/home/claude/tools/aahwork/cut-'+n+'.raw')
    w = y[int(.3*SR):int(.3*SR)+8192]; w = w-w.mean(); ac = np.correlate(w,w,'full')[len(w)-1:]; lo, hi = int(SR/1200), int(SR/70); k = lo+np.argmax(ac[lo:hi]); p, q, r = ac[k-1], ac[k], ac[k+1]; k2 = k+(p-r)/(2*(p-2*q+r))
    print(n, 'starts at %.2fs' % (a/SR), 'peak %.2f' % np.abs(y).max(), 'rms %.3f' % np.sqrt((y**2).mean()), 'midi %.2f' % (69+12*np.log2(SR/k2/440)))
