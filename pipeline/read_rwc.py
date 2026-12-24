"""Reads the hand-made pop chord labels of the RWC Music Database.

RWC gives chords in seconds but no keys. A key is worked out from the
chords, and a song is used only when that key agrees with the one its
transcribers wrote in the MIDI file. Chords outside the agreed key's
stretches are left out.
"""

import csv
import re
from bisect import bisect_left
from collections import Counter

import mido

from catalogue import RAW
from harmony import Chord, Note, Piece
from store import save

FOLDER = RAW / "rwc"
LETTERS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
INTERVALS = {
    "1": 0, "2": 2, "3": 4, "4": 5, "5": 7, "6": 9, "7": 11, "9": 2,
}
LABEL = re.compile(r"([A-G][b#]*)(?::([^/]*))?(?:/([b#]*)(\d))?$")

# Sixths and added notes are filed under the plain chord, and ninths
# under the seventh. Anything not listed counts as unknown.
SHORTHANDS = {
    "": "M", "maj": "M", "maj6": "M", "maj(2)": "M", "maj(9)": "M",
    "maj(#11)": "M",
    "min": "m", "min6": "m", "min(2)": "m", "min(9)": "m",
    "dim": "o", "aug": "+",
    "7": "Mm7", "9": "Mm7", "7(9)": "Mm7", "7(b9)": "Mm7",
    "7(#9)": "Mm7", "7(13)": "Mm7", "7(b13)": "Mm7", "7(b2)": "Mm7",
    "maj6(b7)": "Mm7",
    "maj7": "MM7", "maj9": "MM7", "maj7(9)": "MM7",
    "min7": "mm7", "min9": "mm7", "min7(9)": "mm7", "min7(4)": "mm7",
    "min(7)": "mM7", "minmaj7": "mM7",
    "dim7": "o7", "hdim7": "%7", "aug(b7)": "+7",
    "sus4": "sus4", "sus2": "sus2",
    "sus4(b7)": "7sus4", "sus4(b7,9)": "7sus4",
}

# How well each triad, counted from the tonic, suits a key.
MAJOR_FIT = {
    (0, "M"): 1.6, (5, "M"): 1.0, (7, "M"): 1.1, (9, "m"): 0.9,
    (2, "m"): 0.9, (4, "m"): 0.8, (11, "o"): 0.4,
}
MINOR_FIT = {
    (0, "m"): 1.6, (5, "m"): 1.0, (7, "m"): 0.7, (7, "M"): 1.2,
    (8, "M"): 1.0, (3, "M"): 0.9, (10, "M"): 1.0, (2, "o"): 0.5,
}
POOR_FIT = -1.0
KEY_CHANGE_PENALTY = 14.0
LONGEST_VOTE = 4.0

# The bass player may anticipate the label slightly.
BASS_MARGIN = 0.1

# Seconds of audio kept after the last chord.
LAST_RING = 2.0

Key = tuple[int, bool]
KEYS = [(tonic, minor) for tonic in range(12) for minor in (False, True)]

def read_pitch(name: str) -> int:
    shift = name.count("#") - name.count("b")

    return (LETTERS[name[0]] + shift) % 12

def read_chord(row: dict) -> Chord | None:
    """Reads one label; its key is filled in later."""
    match = LABEL.match(row["chord"])

    if match is None or match[2] not in SHORTHANDS and match[2]: return None

    root = read_pitch(match[1])
    bass = root

    if match[4]:
        shift = match[3].count("#") - match[3].count("b")
        bass = (root + INTERVALS[match[4]] + shift) % 12

    return Chord(
        start=float(row["t_start"]),
        end=float(row["t_end"]),
        measure=clock(float(row["t_start"])),
        tonic=0,
        minor=False,
        root=root,
        quality=SHORTHANDS[match[2] or ""],
        bass=bass,
        label=row["chord"],
        key="",
    )

def clock(seconds: float) -> str:
    return f"{int(seconds // 60)}:{int(seconds % 60):02d}"

def read_chords(number: int) -> list[Chord | None]:
    path = FOLDER / "chords" / f"RWC_P{number:03d}.csv"

    with path.open(newline="") as file:
        rows = csv.DictReader(file, delimiter=";")
        return [read_chord(row) for row in rows]

def find_keys(chords: list[Chord]) -> list[Key]:
    """Finds the likeliest key at each chord, rarely changing key."""
    scores = [0.0] * len(KEYS)
    steps = []

    for chord in chords:
        best = max(range(len(KEYS)), key=lambda i: scores[i])
        weight = min(chord.end - chord.start, LONGEST_VOTE)
        came_from = []
        updated = []

        for i, key in enumerate(KEYS):
            moved = scores[best] - KEY_CHANGE_PENALTY
            source = best if moved > scores[i] else i
            score = max(moved, scores[i])
            came_from.append(source)
            updated.append(score + weight * rate_chord(chord, key))

        scores = updated
        steps.append(came_from)

    current = max(range(len(KEYS)), key=lambda i: scores[i])
    keys = []

    for came_from in reversed(steps):
        keys.append(KEYS[current])
        current = came_from[current]

    return keys[::-1]

def rate_chord(chord: Chord, key: Key) -> float:
    tonic, is_minor = key
    triads = {"m": "m", "mm7": "m", "mM7": "m", "o": "o", "o7": "o",
              "%7": "o"}
    triad = triads.get(chord.quality, "M")
    fit = MINOR_FIT if is_minor else MAJOR_FIT

    return fit.get(((chord.root - tonic) % 12, triad), POOR_FIT)

def agree_on_key(number: int) -> tuple[Key, str, list] | None:
    """Returns the key both sources give, and the key at each chord."""
    chords = [chord for chord in read_chords(number) if chord]
    keys = find_keys(chords)
    time_in_key = Counter()

    for chord, key in zip(chords, keys):
        time_in_key[key] += chord.end - chord.start

    main_key = time_in_key.most_common(1)[0][0]

    for name in read_signatures(number):
        written = (read_pitch(name.rstrip("m")), name.endswith("m"))

        if written == main_key: return main_key, name, keys

    return None

def midi_path(number: int):
    return FOLDER / "midi" / f"RWC_P{number:03d}.mid"

def read_signatures(number: int) -> list[str]:
    return [
        message.key
        for track in mido.MidiFile(midi_path(number)).tracks
        for message in track
        if message.type == "key_signature"
    ]

def list_songs() -> list[int]:
    """Lists the songs whose key both sources agree on."""
    return [n for n in range(1, 101) if agree_on_key(n)]

def song_id(number: int) -> str:
    return f"pop-{number:03d}"

def read_bass_line(number: int) -> list[Note]:
    """Reads the bass part of the MIDI file made to match the song."""
    file = mido.MidiFile(midi_path(number))
    parts = [t for t in file.tracks if "BASS" in t.name.upper()]
    tempo_track = mido.MidiTrack(
        message
        for message in to_absolute(file)
        if message.type == "set_tempo"
    )
    part = mido.merge_tracks(parts or file.tracks)
    tempos = [(message.time, message.tempo) for message in tempo_track]
    ticks = 0
    playing = {}
    notes = []

    for message in part:
        ticks += message.time

        if message.type not in ("note_on", "note_off"): continue
        if not parts and message.channel == 9: continue

        time = to_seconds(ticks, tempos, file.ticks_per_beat)

        if message.type == "note_on" and message.velocity > 0:
            playing[message.note] = time
        elif message.note in playing:
            start = playing.pop(message.note)
            notes.append(Note(start, time, message.note))

    return sorted(notes, key=lambda note: note.start)

def to_absolute(file: mido.MidiFile) -> list:
    messages = []
    ticks = 0

    for message in mido.merge_tracks(file.tracks):
        ticks += message.time
        messages.append(message.copy(time=ticks))

    return messages

def to_seconds(ticks: int, tempos: list, ticks_per_beat: int) -> float:
    seconds = 0.0
    last_tick = 0
    last_tempo = 500000

    for tick, tempo in tempos:
        if tick >= ticks: break

        passed = tick - last_tick
        seconds += mido.tick2second(passed, ticks_per_beat, last_tempo)
        last_tick = tick
        last_tempo = tempo

    passed = ticks - last_tick

    return seconds + mido.tick2second(passed, ticks_per_beat, last_tempo)

def read_song(number: int) -> Piece:
    agreed = agree_on_key(number)
    (tonic, is_minor), name, keys = agreed
    letter = name[0]
    accidental = name[1:].rstrip("m")
    accidental = accidental.replace("b", "♭").replace("#", "♯")
    mode = "minor" if is_minor else "major"
    remaining = iter(keys)
    chords = []

    for chord in read_chords(number):
        is_in_key = chord and next(remaining) == (tonic, is_minor)

        if not is_in_key:
            chords.append(None)
            continue

        chord.tonic = tonic
        chord.minor = is_minor
        chord.key = f"{letter}{accidental} {mode}"
        chords.append(chord)

    with (FOLDER / "metadata.csv").open(newline="") as file:
        rows = csv.DictReader(file, delimiter=";")
        details = next(r for r in rows if r["RWCID"] == f"RWC_P{number:03d}")

    return Piece(
        id=song_id(number),
        composer="Pop",
        work="RWC Popular Music Database",
        title=f"{details['Title']} ({details['Artist']})",
        chords=chords,
        notes=read_bass_line(number),
    )

def mark_played_basses(piece: Piece) -> None:
    """Checks the labelled bass against the bass player's own notes."""
    starts = [note.start for note in piece.notes]

    for chord in piece.chords:
        if chord is None: continue

        first = bisect_left(starts, chord.start - BASS_MARGIN)
        last = bisect_left(starts, chord.end - BASS_MARGIN)
        played = [note.pitch for note in piece.notes[first:last]]

        if not played: continue

        choices = {played[0] % 12, min(played) % 12}
        chord.bass_heard = chord.bass in choices

def main() -> None:
    songs = list_songs()

    for number in songs:
        piece = read_song(number)
        mark_played_basses(piece)
        known = [chord for chord in piece.chords if chord]
        times = {chord.start: chord.start for chord in known}
        times |= {chord.end: chord.end for chord in known}
        heard = sum(chord.bass_heard for chord in known)
        report = {"known": len(known), "bass_heard": heard}
        save(piece, times, [], known[-1].end + LAST_RING, report)

    print(len(songs), "songs")

if __name__ == "__main__":
    main()
