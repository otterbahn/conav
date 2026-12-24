"""Joins Rachmaninoff's Corelli Variations into one piece."""

from pathlib import Path

from harmony import Note, Piece
from read_dcml import quarters, read_chord, read_table

FOLDER = (
    Path(__file__).parent.parent / "data" / "raw" / "rachmaninoff"
)

def read_corelli() -> tuple[Piece, list[tuple[float, str]]]:
    """Joins the sections, and lists where each one starts."""
    chords = []
    notes = []
    sections = []
    offset = 0.0
    metadata = read_table(FOLDER / "metadata.tsv")
    metadata.sort(key=lambda row: row["piece"])

    for row in metadata:
        name = row["piece"]
        sections.append((offset, name_section(name)))

        for chord in read_table(FOLDER / f"harmonies/{name}.harmonies.tsv"):
            start = offset + quarters(chord["quarterbeats"])
            end = start + float(chord["duration_qb"])
            chords.append(read_chord(chord, start, end))

        for note in read_table(FOLDER / f"notes/{name}.notes.tsv"):
            length = float(note["duration_qb"])

            if length == 0: continue

            start = offset + quarters(note["quarterbeats"])
            pitch = int(note["midi"])
            notes.append(Note(start, start + length, pitch))

        offset += float(row["length_qb"])

    notes.sort(key=lambda note: (note.start, note.pitch))
    piece = Piece(
        id="rachmaninoff-op42",
        composer="Rachmaninoff",
        work="Variations on a Theme of Corelli, Op. 42",
        title="Variations on a Theme of Corelli",
        chords=chords,
        notes=notes,
    )

    return piece, sections

def name_section(piece: str) -> str:
    names = {
        "op42_01a": "Theme",
        "op42_01b": "Variation 1",
        "op42_13a": "Variation 13",
        "op42_13b": "Intermezzo",
        "op42_20": "Variation 20 and coda",
    }

    if piece in names: return names[piece]

    return f"Variation {int(piece[-2:])}"

if __name__ == "__main__":
    piece, sections = read_corelli()
    known = [chord for chord in piece.chords if chord]
    print(len(piece.chords), "labels", len(known), "known")
    print(sections)
