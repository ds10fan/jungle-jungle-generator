# How the nine drum breaks were analysed

This describes what I did with the nine break recordings you uploaded for Jungle Jungle Generator, the method for each step, and what came out. Nothing here was judged by ear: every result is a measurement, and the limits of that are listed at the end.

## What went in

Nine WAV files, all mono, 16-bit, 44.1 kHz, between 2.0 and 7.0 seconds long: amen brother, cold sweat, hot pants, its a new day, new orleans, sesame street, soul pride, sweet pea, tighten up. They were not cut into hits. The Amen is the second file you sent, the one without the bass note at the start; the first one is no longer used.

## What the page needed from each one

To chop a break and re-sequence it, the page needs five things per break:

1. its tempo and how many bars it holds;
2. where the break proper starts in the file;
3. the start time of each of its sixteenths, as the drummer played them;
4. what is on each sixteenth: kick, snare, hat, or nothing new;
5. a playback level that makes all nine equally loud.

## Method

### 1. Finding the hits (onset detection by spectral flux)

Each file was converted to raw 32-bit float samples and scanned with a short-time Fourier transform:

- window of 1024 samples (23 ms), Hann-shaped, moved on by 128 samples (2.9 ms) at a time;
- magnitudes compressed as log(1 + 40·|X|), so quiet hits are not swamped by loud ones;
- for each frame, the rise against the frame before, summed over all frequencies and counting rises only ("spectral flux");
- a hit is a local peak of that curve above a moving threshold: 1.5 times the average of the surrounding 32 frames, plus 5% of the file's largest value;
- hits closer than 45 ms to the previous one are dropped.

Two details mattered. The file is padded with silence at the front, otherwise a hit on the very first sample has nothing to rise from and is missed. And the reported time is moved back by half a window, so it marks the start of the hit, not the middle of the window that saw it.

### 2. Tempo and length (grid fit, then file length)

For every tempo from 84 to 150 bpm in steps of 0.05, I laid a grid of sixteenths from the first hit and scored it: the share of hits lying within 0.12 of a sixteenth of a grid line, minus half the average distance. The best-scoring tempo is the "grid" tempo below.

A cut loop gives a second, better measure: if the file is exactly a whole number of bars, its tempo is 240 × bars ÷ duration. Where the file length came out within a few hundredths of a whole number of bars, I used that tempo, because it has no detection error in it. Where the file has extra material around the loop, I kept the grid tempo.

| Break | Grid tempo (score) | File length at that tempo | Tempo used | Bars used |
|---|---|---|---|---|
| amen brother | 137.55 (0.74) | 3.99 bars | 137.91, from the length | 4 |
| cold sweat | 111.70 (0.87) | 0.99 | 112.5, from the length | 1 |
| hot pants | 113.70 (0.74) | 1.99 | 114.3, from the length | 2 |
| its a new day | 94.60 (0.78) | 1.04 | 94.6, from the grid | 1 |
| new orleans | 115.00 (0.60) | 1.98 | 116.4, from the length | 2 |
| sesame street | 120.40 (0.85) | 0.98 | 122.2, from the length | 1 |
| soul pride | 144.45 (0.39) | 3.98 | 145.3, from the length | 4 |
| sweet pea | 122.55 (0.97) | 1.00 | 122.7, from the length | 1 |
| tighten up | 134.75 (0.99) | 2.87 | 134.75, from the grid | 2 |

A low score (soul pride, new orleans) means loose playing against a strict grid, not a wrong tempo: the file length confirmed both.

### 3. Where the break starts

Eight files start on the downbeat at time zero. **its a new day** has 55 ms of silence first; the break is taken from the first hit.

The first Amen file opened with a single hit half a bar before the break proper. The file now in use starts on the downbeat and is exactly four bars long.

### 4. Cutting on every sixteenth, keeping the drummer's timing

For each sixteenth of the grid I looked for the nearest detected hit. If one lay within 40 ms (or 0.4 of a sixteenth, whichever is smaller), the slice starts at the hit, not at the grid line. Otherwise it starts at the grid line. So a slice begins where the drummer actually played, and the swing of the original survives re-sequencing. Slice lengths therefore vary: in the Amen from 81 to 137 ms around a nominal 109 ms.

### 5. Naming what is on each sixteenth (three-band energy)

For each slice that starts on a detected hit, I took 46 ms (2048 samples) from its start, and compared the energy in three bands:

- below 140 Hz;
- 180 Hz to 2.5 kHz;
- above 5 kHz.

More than 45% of the three-band total in the low band is labelled a kick (K). Otherwise more than 45% in the middle band is a snare (S). Anything else is a hat (h).

A sixteenth with no detected hit is marked "-" (the sound before rings on), or "." if its level is under 30% of the break's median sixteenth (quiet).

### 6. Level, trimming and encoding

Each break was cut from 4 ms before its start to 30 ms past its last bar, with a 6 ms fade-out. Its level factor is the smaller of 0.17 ÷ RMS and 0.97 ÷ peak, so all nine play equally loud without clipping. The cuts were encoded as MP3 (LAME, quality 4), 21 to 74 KB each.

MP3 decoders may add a little silence at the front. The table stores where the sound starts in the cut (first sample above 3% of the peak), the page measures the same thing on the decoded audio, and shifts every slice by the difference. In the test browser the shift was about 0 ms.

## What came out

One row per break in the page's table: file, name, tempo, bars, start offset, level, the start time of every sixteenth, and one letter per sixteenth. The letters, a bar per line:

```
amen brother    137.91 bpm   K-K-S-h-h-K-S-h-
                             K-K-S-h-h-K-S-h-
                             K-K-S-h-h-S-h-S-
                             h-K-S-h-hSK---S-
cold sweat      112.5  bpm   K-h-S-hSK-K-S-hS
hot pants       114.3  bpm   K-hhS-hShSKhShKK
                             KKhhShhSKKShKSKS
its a new day    94.6  bpm   K.S.S.h.h.KKS-hK
new orleans     116.4  bpm   K-h-S---h-K-S--S
                             K-K-S-----K--SKh
sesame street   122.2  bpm   K-hSS-h.S-S-h-h-
soul pride      145.3  bpm   K---S---K-K-h-S-
                             S-K-S-K-KKS-KS--
                             K---S-KSSKK---S-
                             ----S-K-K-S-K---
sweet pea       122.7  bpm   K-K.S-KSKSK-S-S.
tighten up      134.75 bpm   S---S-------S-S-
                             S-S-S---S---S-S-
```

## How the page uses it

- **Playing a slice.** A slice is played from its stored start time for the length of its slot. Its speed is the tape's tempo over the break's own tempo, so a break is stretched to the tape by repitching, as on a sampler.
- **Re-sequencing.** Patterns are rows of slots, 16 or 32 to the bar. Slices are swapped by eighths, repeated, rolled, pitched, reversed and rested.
- **The snare.** Rolls and fills re-strike the first slice labelled S.
- **The light drum level.** It keeps only the slices labelled K or S that fall on eighths.
- **The band.** On jungle tapes the bass can play a note on each slice labelled K, cut short at an S. Chord stabs can go into the slots right after a K or S, or onto the S slots.

## Limits

- **Not checked by ear.** I cannot listen. The labels are energy measurements, and I have not compared them with what a drummer would write down.
- **The labels are crude.** A slice gets one letter. A kick and a hat played together is a K; a snare with a lot of low end can be a K, and a kick with little can be an S.
- **"tighten up" has no kick labels at all.** Every hit there came out as S, so its low band never reached 45%. I have not established why. On that break the kick-locked bass and the stabs after kicks have nothing to lock to, and the page falls back to its written rhythms.
- **Quiet notes are missed.** Ghost notes under the threshold show as "-". Nearly all of the Amen's odd sixteenths are "-", which suggests some were missed.
- **Fast doubles merge.** Two hits closer than 45 ms count as one.
- **One tempo per break.** Drift inside a break is not modelled; starting slices on the detected hits absorbs it.
- **Tempos from the grid are less exact** than those from the file length. This applies to its a new day and tighten up.
