"""Times one piece's chords against its recording."""

import json
import sys
from bisect import bisect_left
from dataclasses import dataclass
from pathlib import Path

import librosa
import mido
import numpy as np
import pandas as pd
from synctoolbox.dtw.mrmsdtw import sync_via_mrmsdtw
from synctoolbox.feature.chroma import pitch_to_chroma, quantize_chroma
from synctoolbox.feature.csv_tools import (
    df_to_pitch_features,
    df_to_pitch_onset_features,
)
from synctoolbox.feature.dlnco import pitch_onset_features_to_DLNCO
from synctoolbox.feature.pitch import audio_to_pitch_features
from synctoolbox.feature.pitch_onset import audio_to_pitch_onset_features

from catalogue import (
    RAW,
    Entry,
    audio_path,
    list_scores,
)
from harmony import Note, Piece, mark_heard_basses
from read_bach import HALFWAY, read_prelude
from read_corelli import read_corelli
from read_dcml import CORPORA, Score
from store import save

SAMPLE_RATE = 22050
FEATURE_RATE = 50
STEP_WEIGHTS = np.array([1.5, 1.5, 2.0])

# Routes through the repeats are compared at this many frames a second.
ROUTE_RATE = 5

# A performed note this close to its predicted time is a match.
SNAP_WINDOW = 0.35

# Chord boundaries in one recording are at least this far apart.
SHORTEST_STEP = 0.03

@dataclass
class Features:
    chroma: np.ndarray
    onsets: np.ndarray

@dataclass
class Alignment:
    """Matching score and recording times, plus how well they fit."""

    score_times: np.ndarray
    audio_times: np.ndarray
    cost: float

    def to_audio(self, quarter: float) -> float:
        time = np.interp(quarter, self.score_times, self.audio_times)

        return float(time)

def read_audio_features(audio: np.ndarray) -> Features:
    pitches = audio_to_pitch_features(audio, Fs=SAMPLE_RATE)
    chroma = quantize_chroma(pitch_to_chroma(pitches))
    peaks = audio_to_pitch_onset_features(audio, Fs=SAMPLE_RATE)
    onsets = pitch_onset_features_to_DLNCO(peaks, chroma.shape[1])

    return Features(chroma, onsets)

def read_score_features(
    notes: list[Note],
    seconds_per_quarter: float,
) -> Features:
    table = pd.DataFrame(
        {
            "start": [n.start * seconds_per_quarter for n in notes],
            "duration": [
                (n.end - n.start) * seconds_per_quarter for n in notes
            ],
            "pitch": [n.pitch for n in notes],
            "velocity": 0.7,
            "instrument": "piano",
        }
    )
    table["end"] = table["start"] + table["duration"]
    pitches = df_to_pitch_features(table, feature_rate=FEATURE_RATE)
    chroma = quantize_chroma(pitch_to_chroma(pitches))
    peaks = df_to_pitch_onset_features(table)
    onsets = pitch_onset_features_to_DLNCO(peaks, chroma.shape[1])

    return Features(chroma, onsets)

def align(notes: list[Note], audio: Features, length: float) -> Alignment:
    """Warps the score onto the recording."""
    quarters = max(note.end for note in notes)
    seconds_per_quarter = length / quarters
    score = read_score_features(notes, seconds_per_quarter)
    path = sync_via_mrmsdtw(
        f_chroma1=audio.chroma,
        f_onset1=audio.onsets,
        f_chroma2=score.chroma,
        f_onset2=score.onsets,
        input_feature_rate=FEATURE_RATE,
        step_weights=STEP_WEIGHTS,
        threshold_rec=10**6,
    )
    audio_frames = path[0].astype(int)
    score_frames = path[1].astype(int)
    heard = librosa.util.normalize(audio.chroma[:, audio_frames], norm=2)
    written = librosa.util.normalize(score.chroma[:, score_frames], norm=2)
    similarity = np.sum(heard * written, axis=0)

    # Keep the first recording frame reached by each score frame.
    unique_frames, first = np.unique(score_frames, return_index=True)
    frame_quarters = 1 / FEATURE_RATE / seconds_per_quarter

    return Alignment(
        score_times=unique_frames * frame_quarters,
        audio_times=audio_frames[first] / FEATURE_RATE,
        cost=1 - float(np.mean(similarity)),
    )

def measure_fit(notes: list[Note], heard: np.ndarray) -> float:
    """Scores how well one route through the repeats fits, 0 is best.

    Every path has the same total weight, so routes can be compared.
    """
    frames = heard.shape[1]
    scale = frames / max(note.end for note in notes)
    written = np.full((12, frames), 1e-3)

    for note in notes:
        first = min(int(note.start * scale), frames - 1)
        last = max(int(note.end * scale), first + 1)
        written[note.pitch % 12, first:last] += 1

    total = librosa.sequence.dtw(
        librosa.util.normalize(written, norm=2, axis=0),
        heard,
        metric="cosine",
        weights_mul=np.array([2.0, 1.0, 1.0]),
        backtrack=False,
    )

    return float(total[-1, -1]) / (2 * frames)

def choose_route(entry: Entry, audio: Features) -> tuple[Piece, dict]:
    """Finds which written repeats the pianist took."""
    score = Score(CORPORA / entry.folder, entry.name)
    step = FEATURE_RATE // ROUTE_RATE
    frames = audio.chroma.shape[1] // step
    blocks = audio.chroma[:, :frames * step].reshape(12, frames, step)
    heard = librosa.util.normalize(
        blocks.mean(axis=2) + 1e-3, norm=2, axis=0
    )
    options = []

    for route in score.list_routes():
        chords, notes = score.play(route)
        options.append((measure_fit(notes, heard), route, chords, notes))

    options.sort(key=lambda option: option[0])
    _, route, chords, notes = options[0]
    piece = Piece(
        id=entry.id,
        composer=entry.composer,
        work=entry.work,
        title=entry.title,
        chords=chords,
        notes=notes,
    )
    report = {
        "routes": len(options),
        "bars": len(route),
        "fits": [round(option[0], 3) for option in options[:3]],
    }

    return piece, report

def snap_to_performance(
    predicted: float,
    pitches: set[int],
    performed: list[tuple[float, int]],
) -> float | None:
    """Finds when the pianist played these notes, near a prediction."""
    first = bisect_left(performed, (predicted - SNAP_WINDOW, 0))
    times = []

    for time, pitch in performed[first:]:
        if time > predicted + SNAP_WINDOW: break
        if pitch in pitches: times.append(time)

    if not times: return None

    return min(times, key=lambda time: abs(time - predicted))

def read_performance(path: Path) -> list[tuple[float, int]]:
    time = 0.0
    notes = []

    for message in mido.MidiFile(path):
        time += message.time

        if message.type == "note_on" and message.velocity > 0:
            notes.append((time, message.note))

    return sorted(notes)

def measure_onset_rise(audio: np.ndarray, piece: Piece, times: dict) -> dict:
    """Checks that notes really begin at the aligned chord times.

    Compares the loudness jump of each chord's own notes at the aligned
    time with the jump a third of a second to either side.
    """
    hop = 256
    spectrum = np.abs(
        librosa.cqt(
            audio,
            sr=SAMPLE_RATE,
            hop_length=hop,
            fmin=librosa.midi_to_hz(21),
            n_bins=88,
        )
    )
    levels = librosa.amplitude_to_db(spectrum, ref=np.max)

    def rise(time: float, pitches: list[int]) -> float:
        frame = int(time * SAMPLE_RATE / hop)
        before = levels[pitches, max(0, frame - 8):max(1, frame - 2)]
        after = levels[pitches, frame + 2:frame + 10]

        if before.size == 0 or after.size == 0: return 0.0

        return float(after.mean() - before.mean())

    aligned = []
    shifted = []

    for quarter, time in times.items():
        pitches = [
            note.pitch - 21
            for note in piece.notes
            if abs(note.start - quarter) < 0.01
        ]

        if not pitches: continue

        aligned.append(rise(time, pitches))
        shifted.append(rise(time - 0.33, pitches))
        shifted.append(rise(time + 0.33, pitches))

    return {
        "rise_db": round(float(np.median(aligned)), 1),
        "shifted_db": round(float(np.median(shifted)), 1),
    }

def time_chords(
    piece: Piece,
    alignment: Alignment,
    performed: list[tuple[float, int]],
) -> tuple[dict[float, float], list[float]]:
    """Times every chord boundary, keeping them in score order."""
    known = [chord for chord in piece.chords if chord]
    quarters = {chord.start for chord in known}
    quarters |= {chord.end for chord in known}
    times = {}
    corrections = []
    latest = -SHORTEST_STEP

    for quarter in sorted(quarters):
        predicted = alignment.to_audio(quarter)
        pitches = {
            note.pitch
            for note in piece.notes
            if abs(note.start - quarter) < 0.01
        }
        played = snap_to_performance(predicted, pitches, performed)

        # A repeated note can match too early, so check the order.
        if played is not None and played >= latest + SHORTEST_STEP:
            corrections.append(played - predicted)
            time = played
        else:
            time = max(predicted, latest + SHORTEST_STEP)

        times[quarter] = time
        latest = time

    return times, corrections

def process(piece_id: str) -> None:
    composer, _, name = piece_id.partition("-")
    sections = []
    performed = []
    details = {}
    audio, _ = librosa.load(audio_path(piece_id), sr=SAMPLE_RATE)
    length = len(audio) / SAMPLE_RATE
    features = read_audio_features(audio)

    if composer == "rachmaninoff":
        corelli, sections = read_corelli()
        candidates = [corelli]
        path = RAW / "rachmaninoff" / "audio.midi"
        performed = read_performance(path)
    elif composer == "bach":
        number = int(name)
        candidates = [read_prelude(number)]

        # The pianist may or may not take the written repeats.
        if number in HALFWAY:
            candidates.append(read_prelude(number, unfold=True))
    else:
        entry = list_scores()[piece_id]
        chosen, details = choose_route(entry, features)
        candidates = [chosen]

        if entry.performance:
            folder = RAW / "performances" / entry.performance
            performed = [
                (time - entry.first, pitch)
                for time, pitch in read_performance(folder / "audio.midi")
                if entry.first <= time < entry.last
            ]

    results = [
        (align(piece.notes, features, length), piece)
        for piece in candidates
    ]
    alignment, piece = min(results, key=lambda result: result[0].cost)
    mark_heard_basses(piece)
    times, corrections = time_chords(piece, alignment, performed)
    report = {
        "id": piece.id,
        "costs": [round(result[0].cost, 3) for result in results],
        **details,
        **measure_onset_rise(audio, piece, times),
    }

    if corrections:
        sizes = np.abs(corrections)
        report["snapped"] = f"{len(sizes)} of {len(times)}"
        report["median_error"] = round(float(np.median(sizes)), 3)
        report["p90_error"] = round(float(np.quantile(sizes, 0.9)), 3)

    save(piece, times, sections, length, report)
    print(json.dumps(report))

if __name__ == "__main__":
    process(sys.argv[1])
