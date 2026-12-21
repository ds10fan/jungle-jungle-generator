# jungle-jungle-generator

A generative jungle and tape-music player for the browser (the page itself is titled Daylight Reels). New tapes are jungle unless "include downtempo" is ticked. Every four-character tape code is a different piece, and the same code always plays the same piece.

## Run

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/ and press Play. The page must be served over HTTP because it fetches its samples.

## Files

| Path | What |
|---|---|
| `index.html` | the whole page: markup, styles and script |
| `samples/` | 213 MP3 files: recordings, instrument notes, recorded chords, nine drum breaks |
| `docs/drum-break-analysis.md` | how the drum breaks were analysed |
| `docs/sample-preparation.md` | how to sort and measure other samples |
| `tools/` | checks (`sh tools/check.sh`), the analysis scripts, and browser test scripts from the original session |
| `CLAUDE.md` | notes for working on the project with Claude Code |

## Check

```sh
sh tools/check.sh
```

Needs `python3` and `node`. One check also needs `npm install` in `tools/`.
