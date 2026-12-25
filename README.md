<h1>
    <picture>
        <source
            media="(prefers-color-scheme: dark)"
            srcset="web/src/logo/conav-logo-dark.svg"
        >
        <img src="web/src/logo/conav-logo.svg" alt="Conav" height="64">
    </picture>
</h1>

Conav is a tool for watching the harmony of a piece change in real time,
with your eyes, built atop the hard work of many researchers who spent
time _hand-marking_ harmonic changes; i.e., **_none_** of the chords shown in
Conav were machine or AI generated. In other experiments, I have found
systematic (rules-based) or ML methods of determining chord harmonies
woefully inaccurate.

Conav is not built to intake any new data. It is simply built to explore
a handful of existing datasets for use as a curiosity, teaching instrument,
or source of inspiration.

<img src="screenshot.png" style="text-align: center;"/>

## Features

Chords can be shown in one of five systems. In C, A♭maj7
over G and F over G are written:

| System | A♭maj7 over G | F over G |
|---|---|---|
| M-Notation | ♭VIΔ:7 | IV:5̂ |
| M-Notation, scale degrees | ♭VIΔ:5̂ | IV:5̂ |
| M-Notation, altered tones | ♭VIΔ:7 | IV:2 |
| Classical figures | ♭VI with maj4 over 2 | IV/V |
| Letters | A♭maj7/G | F/G |

Letters can be written in any key. In E♭, the same two chords are
C♭maj7/B♭ and A♭/B♭. The piano then starts on the home note. Recordings
and scores keep their own keys. "Follow a piece" can also write letters
in the piece's own key, which moves along when the music changes key.

Chords can also be named by their own root instead of the chord they
lead to, so V⁷/vi:3 becomes III⁷:3 and vii°⁷/ii becomes ♯i°⁷.

"Group as sevenths" shows simple chords as their richer sevenths, so ii
joins ii⁷. It changes only the display, never the data.

The chord system, its key, naming by root, motion look, theme, grouping
and bass filter are saved in the browser under one name,
`conav-settings`. Each motion look is a WebGL shader in `web/src/looks`.

Every chord label comes from a published, _hand-checked_ dataset. None is
guessed by software.

| Section | Music |
|---|---|
| Bach | 24 preludes, Well-Tempered Clavier, Book I |
| Beethoven | 61 movements from 21 piano sonatas |
| Chopin | 55 mazurkas |
| Liszt | Années de pèlerinage: Italie, 7 pieces |
| Grieg | 66 Lyric Pieces |
| Debussy | Suite bergamasque |
| Medtner | 3 Tales, Op. 34 |
| Rachmaninoff | Variations on a Theme of Corelli |
| Pop | 51 songs from the RWC Music Database |

## Development

    make setup
    make fetch
    make align
    make scores
    make build
    make dev

`fetch` downloads about 6 GB (mostly uncompressed audio) and keeps
about 1.5 GB after processing. The `align` step takes ~20 minutes.
`scores` needs [MuseScore 4](https://musescore.org) in the Applications folder
(which for the moment does lock development to macOS). MuseScore is used to
convert the research sample `.mscx` scores to MusicXML, which is then
rendered in Conav itself.

## Build from Source

The chord data and scores are in git, so only the recordings need
downloading. This works on any Linux distribution, without the pipeline
above.

1. Install [Node](https://nodejs.org), [Rust](https://rustup.rs) and the
   [Tauri system libraries](https://tauri.app/start/prerequisites/). On
   Linux, also install GStreamer's "good" and "libav" plugins.
2. Download `conav-audio.tar` from the
   [recordings release](https://github.com/otterbahn/conav/releases/tag/audio-v1)
   into the repository folder.
3. Build and run:

        tar -xf conav-audio.tar -C web/public
        cd web
        npm ci
        npx tauri build --no-bundle
        ./src-tauri/target/release/conav

## Licence

Conav's own code and logo are [MIT licensed](LICENSE). The chord data,
scores and recordings are not: see
[their licences](DATA-LICENSES.md). Most are for non-commercial use only.
Third-party software and fonts are listed in
[third-party.txt](web/public/licences/third-party.txt). After changing a
dependency, run `make notices`.

## Pipeline

```mermaid
flowchart TD
    sources[(Public datasets<br>and recordings)] -->|fetch.py| raw[(data/raw)]

    subgraph align [make align]
        classical[Bach and Corelli readers<br>read_dcml.py]
        timing[align.py<br>times each chord]
        pop[read_rwc.py<br>already timed]
        classical --> timing
    end

    raw --> classical
    raw -->|recordings| timing
    raw --> pop
    timing --> aligned[(data/aligned)]
    pop --> aligned

    aligned --> build[build.py<br>with bars.py]
    raw -->|bar positions<br>and recordings| build
    raw -->|.mscx and .mxl scores,<br>none for pop| scores[scores.py<br>with MuseScore]

    subgraph public [web/public]
        data[graph.json<br>paths/<br>audio/]
        sheets[scores/]
    end

    build --> data
    scores --> sheets
    data --> app[React app]
    sheets -->|drawn by Verovio| app
```

1. `catalogue.py` pairs each labelled score with its recording.
2. `read_bach.py`, `read_corelli.py`, `read_dcml.py` and `read_rwc.py`
   turn each corpus into the chord model in `harmony.py`: root, quality
   and bass, relative to the key.
3. `align.py` times each chord against its recording. It tries every way
   of playing the written repeats and keeps the best fit. Where a
   MAESTRO recording is used, times are then snapped to the pianist's recorded key
   presses. Pop labels already come with times.
4. `scores.py` converts each score to MusicXML and removes its printed
   chord symbols, since the app names chords itself.
5. `build.py` lists every change and writes `web/public/graph.json`. It
   also writes every chord of each piece, in order, to `web/public/paths`
   for "Follow a piece". `bars.py` finds the written bars that show each
   change, through any repeats the pianist took.
6. The React app in `web` filters the changes and plays them.
   A web worker draws the matching bars with
   [Verovio](https://www.verovio.org).

To add another [DCML corpus](https://github.com/DCMLab), list it in
`catalogue.py`. For other sources, write a reader that returns a `Piece`.

## Design Choices

- When the key changes between two chords, both are named in the first
  key.
- Chord names count from the major scale, so minor keys use ♭III, ♭VI
  and ♭VII.
- Ninths are filed under their seventh chord.
- A label that is not a known chord breaks the chain, so it never joins
  the chords around it.
- RWC gives pop chords but no keys. `read_rwc.py` works out each song's
  key from its chords, and keeps only songs where the transcribed MIDI
  file names the same key. Passages in another key are left out.
- Pop sixths and added notes are filed under the plain triad. Power
  chords have no third, so they count as unknown.
- A few published passages miss a key change, so their labels name the
  wrong chords. `build.py` drops passages where the labelled basses keep
  contradicting the score. It also drops bars the pianist left out.
- `heard` records whether the labelled bass is the lowest note in the
  score. It is often false over pedal points.

## Sources and Licensing

| Source | Used for | Licence |
|---|---|---|
| [JuliaMono](https://juliamono.netlify.app/) | Typeface, cut down by `pipeline/make_fonts.py` | SIL OFL 1.1 |
| [Verovio](https://www.verovio.org) | Drawing the scores | LGPL 3.0 |
| [When in Rome](https://github.com/MarkGotham/When-in-Rome) | Bach analyses and scores | CC BY-SA 4.0 for its new analyses; check the scores |
| [Kimiko Ishizaka](https://archive.org/details/bach-well-tempered-clavier-book-1) | Bach recordings | Public domain |
| [DCML](https://github.com/DCMLab) | All other classical analyses and scores | CC BY-NC-SA 4.0 |
| [Alessandro Deljavan, Chopin](https://archive.org/details/jamendo-175047) and [Grieg](https://archive.org/details/jamendo-175216) | Recordings | CC BY-NC-SA 3.0 |
| [Jacopo Salvatori](https://archive.org/details/jamendo-175252) | Debussy recording | CC BY-NC-SA 3.0 |
| [Roberto Poli](https://archive.org/details/AOC24R) | Liszt recording | CC BY-SA 3.0 |
| [Maurizio Zaccaria](https://archive.org/details/jamendo-178105) | Beethoven Nos. 1 to 3 | CC BY-NC-SA 3.0 |
| [OnClassical](https://archive.org/details/jamendo-174987) | Beethoven Nos. 19 and 20 | CC BY-NC-SA 3.0 |
| Daniel Veesey, Beethoven [No. 5](https://archive.org/details/Beethovens_Sonata_No_5_in_C_Minor-2787) and [No. 6](https://archive.org/details/Beethovens_Sonata_No_6_in_F_Major-2789) | Recordings | No. 5 public domain; No. 6 CC BY-NC-SA 3.0 US |
| [MAESTRO v3](https://magenta.tensorflow.org/datasets/maestro) | Medtner, Rachmaninoff and other Beethoven recordings | CC BY-NC-SA 4.0 |
| [RWC Music Database](https://github.com/rwc-music/rwc-annotations) | Pop labels, scores and recordings | CC BY-NC 4.0 |
