"""The chord model shared by every corpus: root, quality and bass."""

from dataclasses import dataclass

@dataclass
class Chord:
    """One labelled chord. Pitches are pitch classes, 0 to 11."""

    start: float
    end: float
    measure: str
    tonic: int
    minor: bool
    root: int
    quality: str
    bass: int
    label: str
    key: str
    pedal: bool = False
    bass_heard: bool = False

@dataclass
class Note:
    """One sounding score note, timed in quarter notes."""

    start: float
    end: float
    pitch: int

@dataclass
class Piece:
    """A score, its chords and the recording they should align to."""

    id: str
    composer: str
    work: str
    title: str
    chords: list[Chord | None]
    notes: list[Note]

# Spelled from the major scale, so minor keys use flat III, VI and VII.
DEGREES = [
    "I", "♭II", "II", "♭III", "III", "IV",
    "♯IV", "V", "♭VI", "VI", "♭VII", "VII",
]
DEGREE_NOTES = [
    "C", "D♭", "D", "E♭", "E", "F",
    "F♯", "G", "A♭", "A", "B♭", "B",
]
TARGETS = {
    2: "ii", 3: "♭III", 4: "iii", 5: "IV",
    7: "V", 8: "♭VI", 9: "vi", 10: "♭VII",
}

# Each quality lists the semitones above the root, in stacked order.
QUALITIES = {
    "M": (0, 4, 7),
    "m": (0, 3, 7),
    "o": (0, 3, 6),
    "+": (0, 4, 8),
    "Mm7": (0, 4, 7, 10),
    "MM7": (0, 4, 7, 11),
    "mm7": (0, 3, 7, 10),
    "mM7": (0, 3, 7, 11),
    "o7": (0, 3, 6, 9),
    "%7": (0, 3, 6, 10),
    "+7": (0, 4, 8, 10),
    "+M7": (0, 4, 8, 11),
    "sus4": (0, 5, 7),
    "7sus4": (0, 5, 7, 10),
    "sus2": (0, 2, 7),
}
SYMBOLS = {
    "M": "", "m": "m", "o": "dim", "+": "aug",
    "Mm7": "7", "MM7": "maj7", "mm7": "m7", "mM7": "m(maj7)",
    "o7": "dim7", "%7": "m7♭5", "+7": "aug7", "+M7": "aug(maj7)",
    "sus4": "sus4", "7sus4": "7sus4", "sus2": "sus2",
}
MARKS = {
    "o": "°", "o7": "°", "%7": "ø", "+": "+", "+7": "+", "+M7": "+",
}
SIXTHS = ("It", "Ger", "Fr")
TRIAD_FIGURES = ["", "6", "64"]
SEVENTH_FIGURES = ["7", "65", "43", "42"]

def node_id(chord: Chord, tonic: int) -> str:
    """Names a chord by function, so the same move matches in any key."""
    root = (chord.root - tonic) % 12
    bass = (chord.bass - tonic) % 12

    return f"{root}:{chord.quality}:{bass}"

def describe(node: str) -> dict:
    """Builds the display names for a node id."""
    root_text, quality, bass_text = node.split(":")
    root = int(root_text)
    bass = int(bass_text)

    if quality in SIXTHS:
        return describe_sixth(root, quality, bass)

    numeral, target = name_function(root, quality)
    figure, position = name_figure(root, quality, bass)
    symbol = DEGREE_NOTES[root] + SYMBOLS[quality]

    if bass != root:
        symbol += "/" + DEGREE_NOTES[bass]

    return {
        "numeral": numeral,
        "figure": figure,
        "target": target,
        "symbol": symbol,
        "position": position,
    }

def describe_sixth(root: int, quality: str, bass: int) -> dict:
    """Names an augmented sixth by type; its root is the raised note."""
    target = (root + 1) % 12
    is_usual_bass = bass == (root + 2) % 12
    target_text = "" if target == 7 else TARGETS.get(target, "I")
    symbol = f"{quality}6/{DEGREE_NOTES[bass]}"

    if target_text:
        symbol += f" to {DEGREE_NOTES[target]}"

    return {
        "numeral": quality,
        "figure": "6" if is_usual_bass else f"6/{DEGREES[bass]}",
        "target": target_text,
        "symbol": symbol,
        "position": 0 if is_usual_bass else 1,
    }

def name_function(root: int, quality: str) -> tuple[str, str]:
    """Returns the numeral, plus its target when it is applied."""
    up_fourth = TARGETS.get((root + 5) % 12, "")
    up_semitone = TARGETS.get((root + 1) % 12, "")
    is_dominant = quality == "Mm7" and root != 7
    is_major_on_minor_degree = quality == "M" and root in (2, 4, 9, 11)

    if up_fourth and (is_dominant or is_major_on_minor_degree):
        return "V", up_fourth

    is_leading = quality in ("o", "o7", "%7") and root not in (2, 11)

    if up_semitone and is_leading:
        return "vii" + MARKS[quality], up_semitone

    numeral = DEGREES[root]

    if QUALITIES[quality][1] == 3:
        numeral = numeral.lower()

    return numeral + MARKS.get(quality, ""), ""

def name_figure(root: int, quality: str, bass: int) -> tuple[str, int]:
    """Returns the figured bass and inversion number."""
    intervals = QUALITIES[quality]
    above_root = (bass - root) % 12

    if above_root not in intervals:
        return "/" + DEGREES[bass], len(intervals)

    position = intervals.index(above_root)

    if "sus" in quality:
        return quality, position

    if len(intervals) == 3:
        return TRIAD_FIGURES[position], position

    figure = SEVENTH_FIGURES[position]

    if quality in ("MM7", "mM7", "+M7"):
        figure = "maj" + figure

    return figure, position

def mark_heard_basses(piece: Piece) -> None:
    """Flags chords whose labelled bass is the lowest sounding note.

    Broken chords may reach the bass after the label starts, so the
    lowest note of the whole span counts as well as the first one.
    """
    margin = 0.01

    for chord in piece.chords:
        if chord is None: continue

        during = [
            note
            for note in piece.notes
            if note.start < chord.end - margin
            and note.end > chord.start + margin
        ]
        at_start = [
            note.pitch
            for note in during
            if note.start <= chord.start + margin
        ]

        if not during: continue

        lowest = {min(note.pitch for note in during) % 12}

        if at_start:
            lowest.add(min(at_start) % 12)

        chord.bass_heard = chord.bass in lowest
