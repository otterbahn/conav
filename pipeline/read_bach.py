"""Reads the When in Rome analyses of the Bach preludes."""

import re
from collections import Counter
from dataclasses import replace
from pathlib import Path

from music21 import converter, roman, stream

from harmony import QUALITIES, SIXTHS, Chord, Note, Piece

FOLDER = Path(__file__).parent.parent / "data" / "raw" / "bach"

# Quarter note where the second half of a repeated prelude begins.
HALFWAY = {24: 68.0}
KEYS = [
    "C major", "C minor", "C♯ major", "C♯ minor", "D major", "D minor",
    "E♭ major", "E♭ minor", "E major", "E minor", "F major", "F minor",
    "F♯ major", "F♯ minor", "G major", "G minor", "A♭ major", "G♯ minor",
    "A major", "A minor", "B♭ major", "B♭ minor", "B major", "B minor",
]

def read_prelude(number: int, unfold: bool = False) -> Piece:
    folder = FOLDER / f"{number:02d}"
    score = converter.parse(folder / "score.mxl")
    analysis = converter.parse(
        folder / "analysis.txt",
        format="romantext",
    )
    pedals = read_pedals((folder / "analysis.txt").read_text())
    chords = [
        read_chord(numeral, pedals)
        for numeral in analysis.recurse().getElementsByClass(
            roman.RomanNumeral
        )
    ]
    notes = read_notes(score)

    if unfold:
        chords, notes = unfold_repeats(chords, notes, HALFWAY[number])

    return Piece(
        id=f"bach-{number:02d}",
        composer="Bach",
        work="The Well-Tempered Clavier, Book I",
        title=f"Prelude No. {number} in {KEYS[number - 1]}",
        chords=chords,
        notes=notes,
    )

def read_pedals(text: str) -> list[tuple[int, int]]:
    spans = re.findall(r"^Pedal: \S+ m(\d+).*? m(\d+)", text, re.M)

    return [(int(first), int(last)) for first, last in spans]

def read_chord(
    numeral: roman.RomanNumeral,
    pedals: list[tuple[int, int]],
) -> Chord | None:
    """Returns None for figures that do not form a known chord."""
    root_offset = numeral.getOffsetInHierarchy(numeral.activeSite)
    measure = numeral.getContextByClass(stream.Measure)
    start = float(measure.offset + root_offset)

    # An omitted note does not change which chord was meant.
    figure = re.sub(r"\[no\d+\]", "", numeral.figure)
    whole = roman.RomanNumeral(
        figure,
        numeral.key,
        sixthMinor=numeral.sixthMinor,
        seventhMinor=numeral.seventhMinor,
    )
    root = whole.root().pitchClass
    tonic = numeral.key.tonic.pitchClass
    quality = find_quality(whole, root)

    if quality is None: return None

    # Augmented sixths are stored on their raised fourth degree.
    if quality in SIXTHS:
        root = tonic + 6

    return Chord(
        start=start,
        end=start + float(numeral.quarterLength),
        measure=str(measure.number),
        tonic=tonic,
        minor=numeral.key.mode == "minor",
        root=root % 12,
        quality=quality,
        bass=whole.bass().pitchClass,
        label=numeral.figure,
        key=name_key(numeral.key),
        pedal=any(a <= measure.number <= b for a, b in pedals),
    )

def name_key(key) -> str:
    tonic = key.tonic.name.replace("-", "♭").replace("#", "♯")

    return f"{tonic} {key.mode}"

def find_quality(numeral: roman.RomanNumeral, root: int) -> str | None:
    for sixth in SIXTHS:
        if numeral.figure.startswith(sixth): return sixth

    above_root = {(pitch.pitchClass - root) % 12 for pitch in numeral.pitches}

    # A ninth colours a seventh chord without making a new node.
    if len(above_root) == 5:
        above_root -= {1, 2}

    for quality, intervals in QUALITIES.items():
        if above_root == set(intervals): return quality

    return None

def read_notes(score: stream.Score) -> list[Note]:
    notes = []

    for element in score.flatten().notes:
        if element.quarterLength == 0: continue

        start = float(element.offset)
        end = start + float(element.quarterLength)
        notes += [Note(start, end, p.midi) for p in element.pitches]

    return sorted(notes, key=lambda note: (note.start, note.pitch))

def unfold_repeats(
    chords: list[Chord | None],
    notes: list[Note],
    halfway: float,
) -> tuple[list[Chord | None], list[Note]]:
    """Plays both halves of a two-part piece twice."""
    last = max(note.end for note in notes)
    halves = [(0.0, halfway), (halfway, last)]
    shifts = [0.0, halfway, halfway, last]
    passes = [halves[0], halves[0], halves[1], halves[1]]

    def copy_pass(events: list, copies: list) -> None:
        for (first, end), shift in zip(passes, shifts):
            for event in events:
                if event is None: continue
                if not first <= event.start < end: continue

                copies.append(
                    replace(
                        event,
                        start=event.start + shift,
                        end=event.end + shift,
                    )
                )

    unfolded_chords = []
    unfolded_notes = []
    copy_pass(chords, unfolded_chords)
    copy_pass(notes, unfolded_notes)

    return unfolded_chords, unfolded_notes

if __name__ == "__main__":
    unknown = Counter()

    for number in range(1, 25):
        analysis = converter.parse(
            FOLDER / f"{number:02d}" / "analysis.txt",
            format="romantext",
        )

        for numeral in analysis.recurse().getElementsByClass("RomanNumeral"):
            if read_chord(numeral, []) is None:
                unknown[numeral.figure] += 1

    print(sum(unknown.values()), unknown)
