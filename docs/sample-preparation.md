# Analysing and sorting samples for Jungle Jungle Generator (everything except drum breaks)

This is a guide to getting a new non-drum sample into the page: which of four bins it belongs in, what has to be measured for that bin, how I measured it for the samples already there, and what the page then works out by itself. Drum breaks are covered in `drum-break-analysis.md`.

None of the measurements below were checked by ear. Where a method is weak, the last section says so.

## The four bins

Sort a sample by answering these in order.

| Question | Bin | What must be supplied by hand |
|---|---|---|
| Is it one chord, struck or held? | **Recorded chords** | root, tuning offset, the chord's notes, a set name |
| Is it one note of an instrument, meant to be played at other pitches? | **Instrument notes** | the pitch it sounds at |
| Is it a voice, speaking or singing words? | **Recordings**, marked as voice | a display name, the voice mark |
| Anything else: noises, effects, field recordings, phrases, percussion hits | **Recordings** | a display name |

The page does a lot with the last two bins on its own, so they need the least preparation. The first two need exact numbers, because the page re-pitches them to fit the harmony.

## Bin 1: recordings (found sound, effects, voices)

### What to supply

A file, a name to show in the log, and a mark if it is a voice. Nothing else.

### What the page measures when it loads the file

1. **Mono, half sample rate.** Stereo is mixed down and the rate is halved.
2. **Slices.** The level is measured every 10 ms. Sound above a threshold (10% of the file's loudest 10 ms, and at least 0.003) is a phrase; a pause of 140 ms ends it.
   - Phrases shorter than 250 ms are dropped.
   - Phrases longer than 2.6 s are cut into 2.6 s pieces.
   - If a file gives fewer than three phrases (unbroken sound), it is cut into 2.2 s lengths instead.
   - Only the first two minutes of a file are looked at.
3. **Level of each slice** (RMS). At playback a slice is scaled towards a common level, within limits, so quiet and loud files sit together.
4. **Is the slice one steady note?** At seven points along the slice the page looks for a repeating period between 55 and 2000 Hz (normalised square difference, a form of autocorrelation; the first peak within 90% of the best one, and it must be very clear, above 0.88). If at least four of the seven points give a pitch and they agree within 0.9 of a semitone, the slice has a note: the middle value.
5. **Its strongest frequency otherwise.** An averaged spectrum (up to ten frames) between 70 and 5000 Hz; the strongest peak, refined between bins, and how much of the energy sits in that peak.

### How the page sorts the slices

- **Tonal:** every slice with a steady note, plus the better half of the rest ranked by how much energy sits in their strongest peak (at least four of them).
- **Noisy:** every slice without a steady note.

### What each sort is used for

- Tonal slices carry notes: the tune and chord notes in the sample-only bridges, and the chord spread over samples. A slice is re-pitched to the wanted note by the shortest way, never more than seven semitones.
- Noisy slices play rhythm in those bridges, re-pitched by their strongest frequency towards the chord's root or third.
- Any slice can be a tape's phrases: whole, backwards or stuttered, nudged into the scale if it has a pitch.
- The tape's own featured sample is a non-voice slice at least 0.3 s long with a level of at least 0.03.
- Voices make up about a third of a tape's sample picks and are never the featured sample.

### How to prepare a file for this bin

- Leave real pauses (150 ms or more) between the events you want as separate slices; run them together if you want one slice.
- Keep each event between 0.3 and 2.6 s if it should stay whole.
- A long drone or texture is fine: it is taken in 2.2 s lengths.
- Put the best material in the first two minutes.
- Level does not need matching by hand, but a file that is nearly silent next to one loud click will lose its quiet parts to the 10% threshold. Trim such clicks.
- Mark a file as a voice only if words matter in it. A wordless "aah" belongs in bin 2.

## Bin 2: instrument notes

### What to supply

A file with one note, and the pitch it sounds at as a MIDI number with decimals (60 is middle C; 35.74 is a B1 that is 26 cents sharp, or equally a C2 26 cents flat). Percussion gets 0 and is tuned by its strongest frequency at playback.

One note is enough; two a couple of octaves apart are better, because the page then picks the nearer one and re-pitches less.

### How I measured the pitch

For the bass notes you sent:

1. Cut the file into 250 ms windows.
2. In each window take the autocorrelation and look for a period between 27 and 400 Hz. The peak must reach 0.5, and the first peak within 92% of the best is taken, so that an octave below is not chosen by mistake. The peak position is refined between samples.
3. Read off note and cents per window. A file that gives the same note in every sounding window is one steady note, and that value goes in the table.
4. Count jumps in level to see whether the file has one attack or several.

Your seven bass notes all came out as C2, between 26 cents flat and 2 cents sharp (35.74 to 36.02).

For the choir "aah" notes (eight, from A3 to B5) the files were also cut to start where the voice is already at full strength, since a slow swell at the start of every melody note makes the lead late.

### How to prepare a file for this bin

- One note, no slide, no vibrato wide enough to blur the pitch.
- Start at the attack. For slow-speaking sounds meant for melodies, cut into the swell.
- A second or more of sustain: the page lets go of the note itself.
- Bass notes near C2, melody notes between about C4 and C6, so that re-pitching stays within an octave.

## Bin 3: recorded chords

### What to supply

For each file: the root (as a pitch class, C = 0), how many cents the recording is off concert pitch, the chord's notes as semitones above the root (a major seventh chord is 0, 4, 7, 11), and the name of the set it belongs to.

### How I measured them

1. **Spectrum.** One long spectrum of the file between 65 and 2100 Hz (8192-sample windows, added up over the file).
2. **Tuning offset.** For offsets from −50 to +45 cents in steps of 5, score how closely the energy sits on semitone centres; the best offset is the recording's tuning.
3. **Pitch-class strengths.** With that offset removed, add up the spectrum around each of the twelve pitch classes (a bell curve a quarter of a semitone wide). Classes above 35% of the strongest count as sounding.
4. **Bass note.** The strongest peak between 65 and 330 Hz.
5. **Chord name.** Simple templates (major, minor, fifth, major seventh, minor seventh, dominant seventh) are scored on every root: energy inside the chord minus energy outside. For richer chords, which the templates do not cover, the root and notes were written from the sounding classes and the bass note.
6. **Chords that change.** A second pass did step 3 on successive stretches of the file, to see whether it holds one chord.

Twenty-six of the chord recordings you sent are in the table, in four sets (u1 to u4) by their file numbers. I left the others out at the time and no longer have a note of the reason for each one.

### How the page uses the numbers

- For each chord of a tape it picks the recording that costs least: notes that fall outside the scale cost most, then the distance it has to be re-pitched (at most six semitones either way), then not being in the tape's preferred set; fuller chords get a small bonus.
- The tuning offset is taken out when the recording is re-pitched.
- A tape built on one recorded chord needs a major seventh, a ninth or an eleventh. It plays that one file on every root.
- "Other recordings" on such a tape can only step to another file with exactly the same notes; about four in ten of those tapes have none.

### How to prepare a file for this bin

- One chord per file, held or strummed once.
- Record several files of the same chord type if you want variety on tapes built on one chord: files with identical note sets are interchangeable.
- Keep sets consistent in sound (one instrument, one room), since a tape prefers one set.
- Tuning does not have to be exact, but it must be the same for the whole file.

## Checklist for a new sample

1. Decide the bin from the table at the top.
2. Mono or stereo, any sample rate; trim silence at the start.
3. Bin 1: name it, mark voices. Done.
4. Bin 2: measure the pitch (method above), write it with two decimals.
5. Bin 3: measure tuning offset, sounding pitch classes and bass note; write root, offset and intervals; choose a set.
6. Encode as MP3. The page finds where the sound starts in the decoded file, so decoder padding does not matter.

## Limits

- **Nothing was checked by ear.** A wrong root or a wrong octave in a pitch would go unnoticed by these methods.
- **Octave errors.** Autocorrelation can land an octave low on sounds with strong even harmonics; the "first strong peak" rule reduces this but does not exclude it.
- **Strongest frequency is not pitch.** For bells, gongs and noises it picks one partial. Tuning by it puts that partial on a chord note, which is often right and sometimes not.
- **Chord reading is coarse.** It sees pitch classes, not octaves, and a loud overtone can show up as an extra note. The 35% threshold is a judgement.
- **The steady-note test is strict.** Vibrato or a slide wider than 0.9 of a semitone makes a slice count as noisy.
- **Slicing depends on pauses.** Events closer than 140 ms stay in one slice; reverberant recordings may never fall below the threshold and are then cut by length.
