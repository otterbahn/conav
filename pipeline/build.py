"""Combines the aligned pieces into the files the web app loads."""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from itertools import groupby
from pathlib import Path
from statistics import median

import numpy as np

from bars import Bar, find_place, frame_change, list_bars
from catalogue import COMPOSERS, audio_path, list_scores
from harmony import Chord, describe, node_id
from store import ALIGNED

PUBLIC = Path(__file__).parent.parent / "web" / "public"
JOBS = 6

# Where a performance leaves out or adds bars, the score is squeezed or
# stretched to fit. The pace is measured over this many quarter notes.
PACE_WINDOW = 8.0

# No pianist plays quarter notes this fast, in seconds.
SHORTEST_QUARTER = 0.13

# A stretch this much slower than the music around it is suspect.
SLOWEST = 4.5
AROUND = 40.0

# Some published labels miss a key change, which names a whole passage in
# the wrong key. There, few labelled basses match the score. Each chord is
# judged with its neighbours in the same key.
KEY_WINDOW = 15
FEWEST_IN_WINDOW = 10
LOWEST_AGREEMENT = 0.35
CHORD_FIELDS = Chord.__dataclass_fields__

def read_changes(
    piece: dict,
    bars: list[Bar],
    nodes: dict,
) -> list[dict]:
    """Lists each move from one chord to a different one."""
    changes = []
    seen = set()
    previous = None

    for current in merge_repeated(piece["chords"]):
        # An unreadable label must not join the chords around it.
        if previous is None or current is None:
            previous = current
            continue

        before = to_chord(previous)
        after = to_chord(current)

        # Both chords are named in the key the move starts from.
        source = node_id(before, before.tonic)
        target = node_id(after, before.tonic)
        identity = (
            before.measure,
            before.label,
            after.measure,
            after.label,
        )
        is_backward = after.start < before.start

        # A repeated section is heard twice but written once.
        if source != target and identity not in seen and not is_backward:
            seen.add(identity)
            nodes[source] = describe(source)
            nodes[target] = describe(target)
            changes.append(
                {
                    "from": source,
                    "to": target,
                    "piece": piece["id"],
                    "start": previous["audio_start"],
                    "change": current["audio_start"],
                    "end": current["audio_end"],
                    "measure": after.measure,
                    "section": current["section"],
                    "key": before.key,
                    "minor": before.minor,
                    "modulates": after.tonic != before.tonic,
                    "pedal": before.pedal or after.pedal,
                    "heard": before.bass_heard and after.bass_heard,
                    **locate_change(bars, before, after),
                }
            )

        previous = current

    return changes

def locate_change(bars: list[Bar], before: Chord, after: Chord) -> dict:
    """Names the score and the bars that show one change."""
    if not bars: return {}

    left = find_place(bars, before.start, before.end)
    entered = find_place(bars, after.start, after.end)

    return {
        "score": entered.bar.score,
        "bars": frame_change(left, entered),
    }

def time_bars(piece: dict, bars: list[Bar]) -> list[dict]:
    """Times each bar as it is played, from the chords around it."""
    known = [chord for chord in piece["chords"] if chord]
    times = {chord["start"]: chord["audio_start"] for chord in known}
    times |= {chord["end"]: chord["audio_end"] for chord in known}
    quarters = sorted(times)
    seconds = [times[quarter] for quarter in quarters]

    return [
        {
            "start": round(float(np.interp(bar.start, quarters, seconds)), 3),
            "score": bar.score,
            "bar": bar.number,
        }
        for bar in bars
    ]

def drop_misplaced(
    chords: list[dict | None],
    is_verified: bool = False,
) -> list[dict | None]:
    """Removes chords where the recording departs from the score.

    A slow passage is trusted when the pianist's own key presses confirm
    the timing, since sonatas mix very different tempos.
    """
    known = [chord for chord in chords if chord]
    paces = [measure_pace(chord, known) for chord in known]
    misplaced = set()

    for chord, pace in zip(known, paces):
        around = [
            other_pace
            for other, other_pace in zip(known, paces)
            if abs(other["start"] - chord["start"]) <= AROUND
        ]
        is_stretched = pace > SLOWEST * median(around)

        if pace < SHORTEST_QUARTER or is_stretched and not is_verified:
            misplaced.add(id(chord))

    return [
        chord if chord and id(chord) not in misplaced else None
        for chord in chords
    ]

def drop_mislabelled(chords: list[dict | None]) -> list[dict | None]:
    """Removes passages whose basses keep contradicting the score."""
    doubtful = set()
    known = [chord for chord in chords if chord]

    for _, group in groupby(known, key=lambda chord: chord["key"]):
        # A pedal point hides the bass, so it says nothing here.
        run = [chord for chord in group if not chord["pedal"]]

        for i in range(len(run)):
            start = max(0, min(i - KEY_WINDOW // 2, len(run) - KEY_WINDOW))
            nearby = run[start:start + KEY_WINDOW]

            if len(nearby) < FEWEST_IN_WINDOW: continue

            agreeing = sum(chord["bass_heard"] for chord in nearby)

            if agreeing / len(nearby) < LOWEST_AGREEMENT:
                doubtful.add(id(run[i]))

    return [
        chord if chord and id(chord) not in doubtful else None
        for chord in chords
    ]

def measure_pace(chord: dict, known: list[dict]) -> float:
    """Returns the seconds per quarter note around one chord."""
    half = PACE_WINDOW / 2
    first = last = chord

    for other in known:
        is_near = abs(other["start"] - chord["start"]) <= half

        if not is_near: continue
        if other["start"] < first["start"]: first = other
        if other["end"] > last["end"]: last = other

    seconds = last["audio_end"] - first["audio_start"]

    return seconds / (last["end"] - first["start"])

def read_path(piece: dict, nodes: dict) -> list[dict]:
    """Lists every chord in the order it is played, repeats included.

    Each chord is named in its own key. Unknown chords leave a gap in
    the times.
    """
    path = []

    for row in merge_repeated(piece["chords"]):
        if row is None: continue

        chord = to_chord(row)
        node = node_id(chord, chord.tonic)
        nodes[node] = describe(node)
        path.append(
            {
                "node": node,
                "start": row["audio_start"],
                "end": row["audio_end"],
                "measure": row["measure"],
                "section": row["section"],
                "key": row["key"],
            }
        )

    return path

def merge_repeated(chords: list[dict | None]) -> list[dict | None]:
    """Joins neighbouring labels that name the same sounding chord."""
    merged = []

    for chord in chords:
        last = merged[-1] if merged else None

        if chord and last and is_same_chord(chord, last):
            merged[-1] = {
                **chord,
                "audio_start": last["audio_start"],
                "start": last["start"],
                "measure": last["measure"],
                "section": last["section"],
                "bass_heard": last["bass_heard"] and chord["bass_heard"],
            }
            continue

        merged.append(chord)

    return merged

def is_same_chord(first: dict, second: dict) -> bool:
    fields = ("root", "quality", "bass")

    return all(first[field] == second[field] for field in fields)

def to_chord(row: dict) -> Chord:
    return Chord(**{name: row[name] for name in CHORD_FIELDS})

def encode_audio(piece: dict) -> None:
    """Makes a seekable copy; browsers seek poorly in VBR MP3s."""
    piece_id = piece["id"]
    target = PUBLIC / "audio" / f"{piece_id}.m4a"
    target.parent.mkdir(parents=True, exist_ok=True)

    if not target.exists():
        subprocess.run(
            [
                "ffmpeg", "-v", "error",
                "-i", audio_path(piece_id),
                # The Liszt files have a stray jingle after the end.
                "-t", str(piece["duration"]),
                "-vn", "-map_metadata", "-1",
                "-c:a", "aac", "-b:a", "128k",
                "-movflags", "+faststart",
                target,
            ],
            check=True,
        )

def read_pieces() -> list[dict]:
    """Reads the timed pieces, in the app's order of composers."""
    pieces = [
        json.loads(path.read_text())
        for path in sorted(ALIGNED.glob("*.json"))
    ]

    return sorted(
        pieces, key=lambda piece: COMPOSERS.index(piece["composer"])
    )

def main() -> None:
    (PUBLIC / "paths").mkdir(exist_ok=True)
    nodes = {}
    pieces = []
    changes = []
    timed = read_pieces()

    # Renaming a piece does not need its chords timed again.
    titles = {entry.id: entry.title for entry in list_scores().values()}

    for piece in timed:
        labels = piece["chords"]
        bars = list_bars(piece)
        timed_bars = time_bars(piece, bars)
        placed = labels

        # Pop labels were timed on the recording itself.
        if piece["composer"] != "Pop":
            is_verified = "snapped" in piece["report"]
            placed = drop_misplaced(labels, is_verified)

        piece["chords"] = drop_mislabelled(placed)
        misplaced = placed.count(None) - labels.count(None)
        mislabelled = piece["chords"].count(None) - placed.count(None)

        if misplaced or mislabelled:
            print(
                piece["id"], "dropped",
                misplaced, "misplaced and",
                mislabelled, "mislabelled chords",
            )

        changes += read_changes(piece, bars, nodes)
        path = {
            "duration": piece["duration"],
            "chords": read_path(piece, nodes),
            "bars": timed_bars,
        }
        target = PUBLIC / "paths" / f"{piece['id']}.json"
        target.write_text(json.dumps(path, ensure_ascii=False))
        pieces.append(
            {
                "id": piece["id"],
                "composer": piece["composer"],
                "work": piece["work"],
                "title": titles.get(piece["id"], piece["title"]),
                "audio": f"audio/{piece['id']}.m4a",
            }
        )

    with ThreadPoolExecutor(JOBS) as pool:
        list(pool.map(encode_audio, timed))

    graph = {"nodes": nodes, "pieces": pieces, "changes": changes}
    target = PUBLIC / "graph.json"
    target.write_text(json.dumps(graph, ensure_ascii=False))
    print(
        len(pieces), "pieces,",
        len(nodes), "chords,",
        len(changes), "changes",
    )

if __name__ == "__main__":
    main()
