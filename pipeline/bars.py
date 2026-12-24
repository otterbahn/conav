"""Finds which written bar each chord is played in."""

from bisect import bisect_right
from dataclasses import dataclass, replace
from functools import cache

from music21 import converter, stream

from catalogue import list_scores
from read_bach import FOLDER as BACH, HALFWAY
from read_corelli import FOLDER as CORELLI
from read_dcml import CORPORA, Score, quarters, read_table

# Chord times are sums of fractions, so they can miss by a hair.
MARGIN = 0.001

@dataclass
class Bar:
    """One bar as it is played. Bars count from 1 in the score file."""

    start: float
    score: str
    number: int

@dataclass
class Place:
    """Where a chord starts, and how the bars around it are played."""

    position: int
    bar: Bar
    follows_on: bool
    leads_on: bool
    lasts: bool

def list_bars(piece: dict) -> list[Bar]:
    """Lists every bar in the order it is played, repeats included."""
    composer = piece["composer"]

    if composer == "Pop": return []
    if composer == "Bach": return list_bach_bars(piece)
    if composer == "Rachmaninoff": return list_corelli_bars()

    entry = list_scores()[piece["id"]]
    score = Score(CORPORA / entry.folder, entry.name)
    route = find_route(score, piece)
    bars = []
    offset = 0.0

    for number in route:
        bars.append(Bar(offset, piece["id"], number))
        offset += score.measures[number].length

    return bars

def find_route(score: Score, piece: dict) -> list[int]:
    """Recovers the repeats that align.py chose, from its chords."""
    placed = [
        (chord["start"], chord["label"]) if chord else None
        for chord in piece["chords"]
    ]

    for route in score.list_routes():
        chords, _ = score.play(route)
        found = [
            (chord.start, chord.label) if chord else None
            for chord in chords
        ]

        if found == placed: return route

    raise ValueError(f"{piece['id']} was aligned to a different score")

def list_bach_bars(piece: dict) -> list[Bar]:
    number = int(piece["id"].split("-")[1])
    score = converter.parse(BACH / f"{number:02d}" / "score.mxl")
    part = score.parts[0]
    bars = [
        Bar(float(measure.offset), piece["id"], position)
        for position, measure in enumerate(
            part.getElementsByClass(stream.Measure), start=1
        )
    ]
    length = float(part.highestTime)
    last = max(chord["start"] for chord in piece["chords"] if chord)

    if last < length: return bars

    # The pianist played both halves twice.
    halfway = HALFWAY[number]
    first_half = [bar for bar in bars if bar.start < halfway]
    second_half = [bar for bar in bars if bar.start >= halfway]
    passes = [
        (first_half, 0.0), (first_half, halfway),
        (second_half, halfway), (second_half, length),
    ]

    return [
        replace(bar, start=bar.start + shift)
        for half, shift in passes
        for bar in half
    ]

@cache
def list_corelli_bars() -> list[Bar]:
    """Each variation has a score of its own."""
    metadata = read_table(CORELLI / "metadata.tsv")
    metadata.sort(key=lambda row: row["piece"])
    bars = []
    offset = 0.0

    for row in metadata:
        name = row["piece"]

        for measure in read_table(CORELLI / f"measures/{name}.measures.tsv"):
            start = offset + quarters(measure["quarterbeats"])
            bars.append(Bar(start, corelli_id(name), int(measure["mc"])))

        offset += float(row["length_qb"])

    return bars

def corelli_id(name: str) -> str:
    return f"rachmaninoff-{name.replace('_', '-')}"

def find_place(bars: list[Bar], start: float, end: float) -> Place:
    starts = [bar.start for bar in bars]
    position = bisect_right(starts, start + MARGIN) - 1
    final = bisect_right(starts, end - MARGIN) - 1

    return Place(
        position=position,
        bar=bars[position],
        follows_on=is_next(bars, position - 1),
        leads_on=is_next(bars, position),
        lasts=final > position,
    )

def is_next(bars: list[Bar], position: int) -> bool:
    """Whether the next bar played is also the next one written."""
    if not 0 <= position < len(bars) - 1: return False

    bar = bars[position]
    after = bars[position + 1]

    return bar.score == after.score and bar.number + 1 == after.number

def frame_change(before: Place, after: Place) -> tuple[int, int]:
    """Picks the bars that show one change, three at most."""
    first = last = after.bar.number

    if after.follows_on and before.position < after.position: first -= 1
    if after.leads_on and after.lasts: last += 1

    return first, last
