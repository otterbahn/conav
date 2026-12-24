"""Reads any annotated score in the DCML corpus format."""

import csv
from collections import Counter, defaultdict
from dataclasses import dataclass
from fractions import Fraction
from itertools import product
from pathlib import Path

from harmony import QUALITIES, SIXTHS, Chord, Note

CORPORA = Path(__file__).parent.parent / "data" / "raw" / "dcml"
LETTERS = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}
STEPS = {
    "I": 0, "II": 1, "III": 2, "IV": 3, "V": 4, "VI": 5, "VII": 6,
}
MAJOR_DEGREES = {
    "I": 0, "II": 2, "III": 4, "IV": 5, "V": 7, "VI": 9, "VII": 11,
}
MINOR_DEGREES = {
    "I": 0, "II": 2, "III": 3, "IV": 5, "V": 7, "VI": 8, "VII": 10,
}

# Beyond this many choices, only the all-or-nothing routes are tried.
MOST_CHOICES = 7

# A route longer than this is a loop with no way out.
MOST_BARS = 2000

# Beethoven movements whose repeats are missing or wrong in the corpus.
# These follow the usual form of each movement, and the recordings fit
# them better. Keys are measure counts.
CORRECTIONS = {
    "beethoven_piano_sonatas/01-3": {77: {"play_until": "fine"}},
    "beethoven_piano_sonatas/02-3": {
        46: {"markers": "fine"},
        72: {
            "next": "56, -1",
            "jump_bwd": "start",
            "play_until": "fine",
        },
    },
    "beethoven_piano_sonatas/03-3": {
        67: {"markers": "fine"},
        75: {"next": "68"},
        109: {
            "jump_bwd": "start",
            "play_until": "fine",
            "coda": "110",
        },
    },
    "beethoven_piano_sonatas/06-3": {152: {"next": "34, -1"}},
    "beethoven_piano_sonatas/07-3": {
        56: {"markers": "fine"},
        89: {"jump_bwd": "start", "play_until": "fine"},
    },
    "beethoven_piano_sonatas/32-2": {
        38: {"next": "29"},
        67: {"next": "59"},
    },
}

@dataclass
class Measure:
    number: int
    length: float
    following: list[int]
    marker: str
    jump_to: str
    play_until: str
    coda: int = 0

class Score:
    """One annotated score, before its repeats are written out."""

    def __init__(self, folder: Path, name: str):
        def rows(kind: str) -> list[dict]:
            return read_table(folder / kind / f"{name}.{kind}.tsv")

        self.measures = {}
        self.chords = group_by_measure(rows("harmonies"))
        self.notes = group_by_measure(rows("notes"))

        corrections = CORRECTIONS.get(f"{folder.name}/{name}", {})

        for row in rows("measures"):
            number = int(row["mc"])
            row |= corrections.get(number, {})
            targets = row["next"].replace(" ", "").split(",")
            self.measures[number] = Measure(
                number=number,
                length=4 * quarters(row["act_dur"]),
                following=[int(target) for target in targets if target],
                marker=row.get("markers") or "",
                jump_to=row.get("jump_bwd") or "",
                play_until=row.get("play_until") or "",
                coda=int(row.get("coda", 0)),
            )

        for number, measure in self.measures.items():
            # The corpus ends at a Fine, but the first pass goes on.
            if number + 1 in self.measures:
                measure.following = [
                    number + 1 if target == -1 else target
                    for target in measure.following
                ]

            # Jumps are followed separately from ordinary repeats.
            if measure.jump_to:
                start = self.find_marker(measure.jump_to)
                measure.following = [
                    target
                    for target in measure.following
                    if target != start
                ]

                # A repeat ending here also needs a way onward.
                is_repeat = any(
                    0 < target <= number for target in measure.following
                )

                if is_repeat and len(measure.following) == 1:
                    measure.following.append(number + 1)

    def list_routes(self) -> list[list[int]]:
        """Lists the ways a pianist might play the written repeats."""
        choices = {}

        for number, measure in self.measures.items():
            if len(measure.following) > 1: choices[number] = [1, 0]
            if not measure.jump_to: continue

            # Without a Fine, the pianist decides when to stop.
            has_end = self.has_marker(measure.play_until)
            choices[number] = [1, 0] if has_end else [1, 0, 2, 3, 4]

        if len(choices) > MOST_CHOICES:
            decisions = [
                dict.fromkeys(choices, 1),
                dict.fromkeys(choices, 0),
            ]
        else:
            decisions = [
                dict(zip(choices, counts))
                for counts in product(*choices.values())
            ]

        routes = []

        for repeats in decisions:
            route = self.follow(repeats)

            if route not in routes: routes.append(route)

        return routes

    def follow(self, repeats: dict[int, int]) -> list[int]:
        """Walks the score, going back the given number of times."""
        visits = Counter()
        jumps = Counter()
        route = []
        current = min(self.measures)
        stop_at = ""
        coda = 0

        while current in self.measures and len(route) < MOST_BARS:
            measure = self.measures[current]
            route.append(current)
            visits[current] += 1

            if stop_at and stop_at in measure.marker:
                current = coda
                continue

            options = measure.following
            wanted = repeats.get(current, 0)

            # Repeats are not taken again after a jump back.
            if len(options) > 1 and wanted and not stop_at:
                index = min(visits[current], len(options)) - 1

                if index < len(options) - 1:
                    current = options[index]
                    continue

            if measure.jump_to and jumps[current] < wanted:
                jumps[current] += 1
                stop_at = measure.play_until or "end"
                coda = measure.coda
                current = self.find_marker(measure.jump_to)
                continue

            # The music ends here once it has jumped back.
            if measure.jump_to and stop_at: break

            current = options[-1] if options else current + 1

            # The Fine can stand in an earlier ending than the last.
            for option in options:
                ending = self.measures.get(option)

                if stop_at and ending and stop_at in ending.marker:
                    current = option

        return route

    def has_marker(self, name: str) -> bool:
        return any(
            name and name in measure.marker
            for measure in self.measures.values()
        )

    def find_marker(self, name: str) -> int:
        for number, measure in self.measures.items():
            if name in measure.marker.split("&"): return number

        return min(self.measures)

    def play(self, route: list[int]) -> tuple[list, list[Note]]:
        """Writes out the chords and notes along one route."""
        chords = []
        notes = []
        tied = {}
        offset = 0.0
        previous = None

        for number in route:
            rows = self.chords[number]
            is_jump = previous is not None and number != previous + 1

            # After a jump, the written label may not match the sound.
            if is_jump and not starts_measure(rows):
                chords.append((offset, None))

            for row in rows:
                start = offset + 4 * quarters(row["mc_onset"])
                chords.append((start, row))

            for row in self.notes[number]:
                start = offset + 4 * quarters(row["mc_onset"])
                length = float(row["duration_qb"])

                if length == 0: continue

                pitch = int(row["midi"])
                is_held = row["tied"] in ("0", "-1")
                held = tied.get(pitch)

                # A tied note keeps sounding; it is not struck again.
                if is_held and held and abs(held.end - start) < 0.01:
                    held.end = start + length
                    continue

                note = Note(start, start + length, pitch)
                notes.append(note)
                tied[pitch] = note

            offset += self.measures[number].length
            previous = number

        chords.sort(key=lambda pair: pair[0])
        starts = [start for start, _ in chords] + [offset]
        read = [
            read_chord(row, start, end) if row else None
            for (start, row), end in zip(chords, starts[1:])
            if end > start
        ]
        notes.sort(key=lambda note: (note.start, note.pitch))

        return read, notes

def starts_measure(rows: list[dict]) -> bool:
    return any(quarters(row["mc_onset"]) == 0 for row in rows)

def group_by_measure(rows: list[dict]) -> dict[int, list[dict]]:
    groups = defaultdict(list)

    for row in rows: groups[int(row["mc"])].append(row)

    return groups

def read_table(path: Path) -> list[dict]:
    with path.open(newline="") as file:
        return list(csv.DictReader(file, delimiter="\t"))

def quarters(text: str) -> float:
    return float(Fraction(text))

def read_chord(row: dict, start: float, end: float) -> Chord | None:
    """Returns None for labels that do not name a known chord."""
    quality = row["chord_type"]

    if quality not in QUALITIES and quality not in SIXTHS: return None

    home = read_key(row["globalkey"])
    is_minor_home = row["globalkey_is_minor"] == "1"
    tonic = (home + read_degree(row["localkey"], is_minor_home)) % 12
    root = (tonic + 7 * int(row["root"])) % 12

    # DCML roots a French sixth on II; the shared model uses sharp IV.
    if quality == "Fr":
        root = (root + 4) % 12

    return Chord(
        start=start,
        end=end,
        measure=row["mn"],
        tonic=tonic,
        minor=row["localkey_is_minor"] == "1",
        root=root,
        quality=quality,
        bass=(tonic + 7 * int(row["bass_note"])) % 12,
        label=row["label"],
        key=name_key(row),
        pedal=bool(row["pedal"]),
    )

def name_key(row: dict) -> str:
    """Spells the local key by counting letters up from the home key."""
    home = row["globalkey"]
    is_minor_home = row["globalkey_is_minor"] == "1"
    pitch = read_key(home)
    letters = "cdefgab"
    index = letters.index(home[0].lower())
    is_minor = is_minor_home

    for part in reversed(row["localkey"].split("/")):
        pitch += read_degree(part, is_minor)
        index += STEPS[part.lstrip("#b").upper()]
        is_minor = part.lstrip("#b").islower()

    letter = letters[index % 7]
    shift = (pitch - LETTERS[letter] + 6) % 12 - 6
    accidental = "♯" * shift if shift > 0 else "♭" * -shift
    mode = "minor" if row["localkey_is_minor"] == "1" else "major"

    return f"{letter.upper()}{accidental} {mode}"

def read_key(name: str) -> int:
    return LETTERS[name[0].lower()] + count_accidentals(name[1:])

def read_degree(numeral: str, is_minor: bool) -> int:
    """Measures a local key above home; V/V climbs in two steps."""
    total = 0

    for part in reversed(numeral.split("/")):
        degrees = MINOR_DEGREES if is_minor else MAJOR_DEGREES
        bare = part.lstrip("#b")
        accidentals = part[:len(part) - len(bare)]
        total += degrees[bare.upper()] + count_accidentals(accidentals)
        is_minor = bare.islower()

    return total

def count_accidentals(text: str) -> int:
    return text.count("#") - text.count("b")
