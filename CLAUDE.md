# jungle-jungle-generator

A generative tape-music player: one self-contained `index.html` (markup, styles, script) plus `samples/*.mp3`. A four-character tape code seeds a whole piece; the same code always plays the same piece. It runs on the Web Audio API with no build step and no dependencies.

It was built in a long chat session as a claude.ai artifact (slug `19415b60-64e2-4962-a912-0ff4cdda4aa2`, private to its owner). This folder is that artifact's files plus the tools and notes from the session.

## Working with the owner

- Answer briefly and to the point. The owner uses Debian Linux.
- **Nobody on the assistant side can hear the page.** Never say something sounds good or was checked by ear. Measure instead (levels, timing, note counts) and say what was measured.
- The owner listens and reports; requests are often short and several arrive at once. Do what was asked, say what you could not do.
- Things the owner asked for and then had removed. Do not bring them back unasked: classical harmony (Neapolitan, augmented sixths), the DOS and Windows 3.11 looks, the bright major generator, sleigh bells, "moved by tritones and thirds", "chord of fourths", the vocal synthesiser, the Recordings section and own-sound upload, the Layers card with Hold, the feedback list, the spectrum display, the first Amen recording (it had a bass note at the start), the nasal wobble bass, the drum solo bridge on jungle tapes.

## Run it

Samples are fetched, so serve the folder over HTTP:

```sh
python3 -m http.server 8000    # then open http://localhost:8000/
```

Audio starts only after a click on Play (browser rule).

## Check it

```sh
sh tools/check.sh              # needs python3 and node
cd tools && npm install        # once, only for junccheck.js (a real offline audio graph)
```

`tools/extract.py` writes the page's script to `tools/page.js`; every check loads that file in a Node `vm` with a mock DOM. `tools/baseline.js` is the script as it was at export: checks compare against it to prove that a change touched only what it meant to. After a change you accept, refresh it with `python3 tools/extract.py --baseline`.

| Check | What it proves |
|---|---|
| `harness.js page.js 60 4` | 60 tapes schedule from start to end on a mock audio graph without errors; jumps and cues work |
| `harmcheck.js page.js` | scales, chord shapes and tune ladders are valid; shares of each style |
| `tunecheck.js` | every tune has at least four different bars; held endings land on chord notes; A' has A's chords; B never repeats A's |
| `formcheck.js` | B never before 16 bars of A; levels in the plan are consistent; a listener's level change takes effect |
| `partcheck.js` | each of the twelve "change a part" options changes its own part, nothing else, and differs on a second press |
| `junccheck.js` | events (drops, fills, sweeps) never come alone; needs `node-web-audio-api` |

Add `?diag` to the address for a line of playback numbers on the device itself: steps scheduled late, the longest stall of the page, the lookahead, the output buffer, and underruns where the browser reports them (`ctx.playbackStats`).

Browser tests in the session used a private viewer emulator (`tools/browser/look.py` with `act*.py` scripts). They will not run elsewhere, but they show what was asserted. Here, drive a real browser against the local server (Playwright works; click `#play` first, then wait several seconds for the recordings to load). Page globals such as `song`, `G`, `E`, `LV`, `ovr`, `mods`, `stateAt`, `seekBar` are reachable from the console.

## The one rule that matters most

**A feature draws its random numbers from its own stream**: `mulberry32(seed ^ CONSTANT)`, never from the main stream `r` unless it replaces a draw one for one. That is why adding a feature does not change existing tapes. Where an old draw is no longer needed, the call is kept and its result thrown away (look for comments like "where the tune once drew its numbers"). `withRng(stream, fn)` runs a generator on another stream and then returns to the tape's own.

When a change is meant to leave tapes alone, prove it: compare `makeSong(seed)` before and after over a few hundred seeds (the checks do this against `baseline.js`).

## Map of the script in `index.html`

| Section | What is there |
|---|---|
| helpers | `mulberry32`, `mtof`, `clamp`, `$`, `OPT` (switches for the atmospheric style, the mid bass, and the acid line and the flute and whistle leads, all three off) |
| composition | `makeSong(seed, M)`: scale, harmony style, chords A/B, tune phrases, bass, drums, bridges, effects. `M` holds the listener's part changes. Also `addBridges`, `makeDrums`, `makeFx`, the `BRK` break table and `BREAKS` written patterns |
| state | `vals` (sliders), `enabled`, `ovr` (the listener's levels by block and layer), `LV` |
| the machine | `buildEngine` (shared chain `E`: tape delay, saturation, tone, compressor, reverb, echo), `buildSfx`, `buildSongGraph` (per-tape graph `G`), `disposeGraph` |
| voices | every sound: `padNote`, `leadNote`, `voxNote`, `bellNote`, `bassNote`, `kick`, `snare`, `brkHit`, `acidStep`, `wobStep`, `midStep`; sample loading (`BUILTIN`, `KIT`, `CHORDS`, `slices`, `pitchOf`, `dominant`, `pool`), `recordedChord`, sample bridges, the featured sample |
| arrangement and scheduling | `planBlock` (the plan, four bars at a time), `sectionAt`, `stateAt` (plan + bridge + listener's levels), `chordAtBar`, `announce`, `introStep`, `scheduleStep` (16 steps a bar; the junction system that bundles events), `endSong`, `tick` |
| transport, cues | play, stop, `seekBar`, radio, the fire-an-event buttons |
| controls, what is happening | sliders, the clickable plan of the whole tape (`paintPlan`), mute and solo, log, traits (`showTraits`) |
| change one part | `PARTS`, `HOW` (the "how it was made" texts), `remake`, `adopt` |
| boot | restore from `window.claude.hot` (artifact runtime; absent locally, which is fine) |

## Concepts

- **Form.** `S.macro` is the section order (A, B, X = bridge, A2 = A'), `S.secBars` 8 or 16. A' has A's chords and tune with ornaments. B has its own chords and a tune set against A's (`tuneB`, `S.bCon`). The tape code picks how a tape begins (`S.introKind`: `none`, `pickup` a drum fill before bar 1 with no intro bars, `note` one held note, `sample` A's sample alone, `stabs` the first chord struck once a bar; 0, 4 or 8 bars; atmospheric tapes keep `note`) and how it ends (`S.outroKind`: `cut` at a random sixteenth, `loop` two bars going round then the first chord, `fade`, `break` the drums alone then a last hit, `echo` the last bar thrown into the echo, `bookend` ends as it began; 4 or 8 bars). `introStep` and `outroStep` play them.
- **B into A** (`S.baAt`, section code `BA`): on about half the tapes whose form has B, bridge, A, one bridge gives its place once to B with A's parts coming in by quarters: A's drums, then bass rhythm, then chord rhythm, bell pace and sample. `S.macro` is unchanged; `sectionAt` and `secTag` substitute the section.
- **The pool** (`smpPool`, `drawPool`): sixteen slices, eight with a steady note (`sg.midi`) and eight without, drawn by the tape code or again by the listener. Every use of samples draws from it: `samplePhrase`, `pool()` (collage), `tapeSamples(S)` (one sample for A and A', another for B; `S.smpPlan` is the stretch of bars where each plays). The listener's featured sample overrides those. `playPad` moves a slice to the nearest note of the scale now sounding.
- **Sample instrument** (`trackPick`, layer `smp`): a pool slice the listener makes an instrument. `trackTurn` gives each eight-bar phrase to it or to the lead (about half each, by tape code); `trackNote` plays the tune with the slice, moved by whole octaves. It exists only when the listener makes it.
- **Light machine** (`LIGHT`): on touch devices, or with `?light` (`?full` for the opposite), `combReverb` (a delay network) replaces both convolution reverbs. The convolution was about two thirds of the audio thread's work and caused underruns on a phone.
- **Bridges.** The sequence bridge (`S.X.fifths`) moves the tape's own chord in parallel (by fifths of the scale, bodily by a fixed step, or up the scale); it has no borrowed key and no dominants. Drift and counterpoint (`SHORTX`) last four bars, the last four of their section's place; `sectionAt` gives the bars before them to the section before (`ext`).
- **Mid bass and 808.** The mid bass (`S.alt==='mid'`, `buildMid`, `midNote`) is two detuned saws through a moving 24 dB low-pass (tempo-synced LFO, a shape per note, a rise or fall in every fourth bar), distortion after it. `S.bassKind==='808'` (`bass808`) is a sine with a falling start, one note at a time. On half the mid-bass tapes (`S.mid.dbl`) the mid bass plays the bass line's notes over the 808 (`g.midDbl` in `bassNote`); while the bass rests it puts an 808 under its own notes.
- **Wobble bass** (`wobStep`, `wobFx`): after its distortion, above 160 Hz, one character a tape (`S.wob.fx.char`: `body`, `phaser`, `comb`) and always a three-voice chorus; on some tapes notes are scooped up into pitch.
- **Harmony styles** `S.harm`: `modal`, `plane` (parallel chords), `slip` (one chord slipped into another key), `fixed` (one recorded chord moved along the scale). Scales are seven random notes with constraints (`makeScale`).
- **Tunes.** A one-bar cell (`motif`), developed into two bars, then a phrase of four to eight bars (`phrase`: sentence, period, arch, six, four).
- **Levels.** Each layer in each four-bar block plays at 0 none, 1 light, 2 normal, 3 busy. The plan gives the full part (3) to one melodic layer at a time; the listener can override any square (`ovr`).
- **Events** are bundled at junctions (bar 3 of 4 prepares, the downbeat lands) so that one change masks another.
- **Drums.** `S.drums.brk`: `none` (synthesised), `busy` (break at the busy level), `all`, `jungle` (break at double time; the band's bar is two bars of the break, band tempo 70 to 88 shown doubled). `sm` holds the chopped patterns; A, B and the sequence bridge can each use a different break.
- **Jungle tapes** play straight (no swing) and `jungleBand` writes bass, chord strokes and the tune cell against the break. **Atmospheric jungle** (`S.atmos`, one tape in ten) is a preset on top.
- **Part changes** (`mods`): for each of lead, pads, chords, third voice, bass, drums, one counter rewrites what it plays and one changes its sound. They apply on the next bar line; a new sound rebuilds `G`.

## Samples

`docs/sample-preparation.md` says how to sort and measure a new non-drum sample (recordings, instrument notes, recorded chords). `docs/drum-break-analysis.md` says how the nine breaks were cut and labelled. The scripts used are in `tools/analysis/`; their paths point at the original workspace and need adjusting.

To add a break: analyse it (`brkadd.py` is the single-file version), put the MP3 in `samples/`, add its row to `BRK`. Adding a row changes which break every tape draws, because picks are `random * BRK.length`. Replacing a row does not.

Sources and licences of the built-in recordings are listed in the page's About section.

## Publishing back to the artifact

The artifact is `index.html` plus its own files under `samples/`. Publishing replaces `index.html` (and any sample added or removed) through the artifact tooling, always against the artifact's current version. Keep `<meta name="claude:search">` in step with what the page does. Say "updated the artifact", not "published".

## Open points

- The light reverb was matched to the convolution by level and decay time only.
- Playing on with the screen off (silent audio element, media session, worker clock) is not confirmed on a phone.

- B in another key on some tapes was offered as a stronger contrast and not done.
- Two chords inside one bar is not supported outside the sequence bridge (the chord grid is whole bars).
- "tighten up" has no kick labels, so nothing can lock to its kicks.
- The atmospheric-jungle style was built from a written guide; the video the owner linked could not be read.
- The mid bass and the 808 were built from written recipes and set by level and spectrum measurements only.
