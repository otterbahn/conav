"""Saves one timed piece for build.py to combine."""

import json
from dataclasses import asdict
from pathlib import Path

from harmony import Piece

ALIGNED = Path(__file__).parent.parent / "data" / "aligned"

def save(
    piece: Piece,
    times: dict[float, float],
    sections: list[tuple[float, str]],
    length: float,
    report: dict,
) -> None:
    chords = []

    for chord in piece.chords:
        if chord is None:
            chords.append(None)
            continue

        section = [name for start, name in sections if start <= chord.start]
        chords.append(
            {
                **asdict(chord),
                "audio_start": round(times[chord.start], 3),
                "audio_end": round(times[chord.end], 3),
                "section": section[-1] if section else "",
            }
        )

    result = {
        "id": piece.id,
        "composer": piece.composer,
        "work": piece.work,
        "title": piece.title,
        "duration": round(length, 2),
        "report": report,
        "chords": chords,
    }
    ALIGNED.mkdir(parents=True, exist_ok=True)
    target = ALIGNED / f"{piece.id}.json"
    target.write_text(json.dumps(result, ensure_ascii=False, indent=1))
