# Data, score and recording licences

None of this material is covered by Conav's MIT licence. Each item keeps
the licence of its source, including inside combined files such as
`web/public/graph.json`, where the `piece` of each entry names its
source.

Most of it is for non-commercial use only. Conav and its installers may
not be sold or used commercially without permission from the rights
holders.

## Licences

- CC BY-SA 4.0: <https://creativecommons.org/licenses/by-sa/4.0/>
- CC BY-SA 3.0: <https://creativecommons.org/licenses/by-sa/3.0/>
- CC BY-NC 4.0: <https://creativecommons.org/licenses/by-nc/4.0/>
- CC BY-NC-SA 4.0:
  <https://creativecommons.org/licenses/by-nc-sa/4.0/>
- CC BY-NC-SA 3.0:
  <https://creativecommons.org/licenses/by-nc-sa/3.0/>
- CC BY-NC-SA 3.0 US:
  <https://creativecommons.org/licenses/by-nc-sa/3.0/us/>
- Public Domain Mark:
  <https://creativecommons.org/publicdomain/mark/1.0/>

## Analyses and scores

Found in `data/aligned`, `web/public/graph.json`, `web/public/paths` and
`web/public/scores`.

| Music | Source and authors | Licence |
|---|---|---|
| Bach analyses | [When in Rome](https://github.com/MarkGotham/When-in-Rome), Mark Gotham and colleagues | CC BY-SA 4.0 |
| Bach scores | Distributed with When in Rome | Not stated in the files |
| Beethoven | [Piano Sonatas](https://github.com/DCMLab/beethoven_piano_sonatas) | CC BY-NC-SA 4.0 |
| Chopin | [Mazurkas](https://github.com/DCMLab/chopin_mazurkas) | CC BY-NC-SA 4.0 |
| Liszt | [Années de pèlerinage](https://github.com/DCMLab/liszt_pelerinage) | CC BY-NC-SA 4.0 |
| Grieg | [Lyric Pieces](https://github.com/DCMLab/grieg_lyric_pieces) | CC BY-NC-SA 4.0 |
| Debussy | [Suite bergamasque](https://github.com/DCMLab/debussy_suite_bergamasque) | CC BY-NC-SA 4.0 |
| Medtner | [Tales](https://github.com/DCMLab/medtner_tales) | CC BY-NC-SA 4.0 |
| Rachmaninoff | [Corelli Variations](https://github.com/DCMLab/rachmaninoff_piano) | CC BY-NC-SA 4.0 |
| Pop chords and MIDI | [RWC annotations](https://github.com/rwc-music/rwc-annotations) | CC BY-NC 4.0 |

The DCML corpora are by Johannes Hentschel, Yannis Rammos, Markus
Neuwirth and Martin Rohrmeier.

## Recordings

Found in installers and in the `audio-v1` release.

| Music | Recording | Licence |
|---|---|---|
| Bach | [Well-Tempered Clavier, Book 1](https://archive.org/details/bach-well-tempered-clavier-book-1), Kimiko Ishizaka | Public Domain Mark |
| Beethoven Nos. 1 to 3 | [Maurizio Zaccaria for OnClassical](https://archive.org/details/jamendo-178105) | CC BY-NC-SA 3.0 |
| Beethoven No. 5 | [Daniel Veesey](https://archive.org/details/Beethovens_Sonata_No_5_in_C_Minor-2787) | Public domain |
| Beethoven No. 6 | [Daniel Veesey](https://archive.org/details/Beethovens_Sonata_No_6_in_F_Major-2789) | CC BY-NC-SA 3.0 US |
| Beethoven Nos. 19 and 20 | [OnClassical](https://archive.org/details/jamendo-174987) | CC BY-NC-SA 3.0 |
| Other Beethoven, Medtner, Rachmaninoff | [MAESTRO v3](https://magenta.tensorflow.org/datasets/maestro), Google LLC | CC BY-NC-SA 4.0 |
| Chopin | [Alessandro Deljavan for OnClassical](https://archive.org/details/jamendo-175047) | CC BY-NC-SA 3.0 |
| Grieg | [Alessandro Deljavan for OnClassical](https://archive.org/details/jamendo-175216) | CC BY-NC-SA 3.0 |
| Debussy | [Jacopo Salvatori for OnClassical](https://archive.org/details/jamendo-175252) | CC BY-NC-SA 3.0 |
| Liszt | [Roberto Poli, OnClassical](https://archive.org/details/AOC24R) | CC BY-SA 3.0 |
| Pop | [RWC Music Database](https://zenodo.org/records/17177919), Masataka Goto, Stefan Balke and Meinard Müller | CC BY-NC 4.0 |

MAESTRO is described in Hawthorne et al., "Enabling Factorized Piano
Music Modeling and Generation with the MAESTRO Dataset", ICLR 2019.

## Changes made

- Recordings were cut to length and re-encoded.
- Scores were converted to compressed MusicXML. Printed chord symbols,
  titles, credits and page layout were removed, and bars renumbered.
- Chords were timed against the recordings, renamed in Conav's notation
  and merged where repeated. Some passages were dropped.
- Keys for the pop songs were worked out by software.

Changed versions of ShareAlike material are offered under the same
licence as their source.
