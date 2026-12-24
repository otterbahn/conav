"""Downloads the scores, chord labels and recordings conav uses."""

import csv
import json
import re
import subprocess
import tempfile
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from remotezip import RemoteZip

from catalogue import (
    CORPORA,
    PERFORMANCES,
    RAW,
    audio_path,
    list_scores,
)
from read_rwc import FOLDER as RWC, list_songs, song_id

GITHUB = "https://raw.githubusercontent.com"

WTC_ITEM = "bach-well-tempered-clavier-book-1"
WTC_PATH = (
    "MarkGotham/When-in-Rome/master/Corpus/Keyboard_Other/"
    "Bach,_Johann_Sebastian/The_Well-Tempered_Clavier_I"
)

CORELLI_PATH = "DCMLab/rachmaninoff_piano/main"
MAESTRO_ZIP = (
    "https://storage.googleapis.com/magentadata/datasets/"
    "maestro/v3.0.0/maestro-v3.0.0.zip"
)
RWC_PATH = "rwc-music/rwc-annotations/HEAD"
RWC_ZIP = (
    "https://zenodo.org/api/records/17177919/files/"
    "RWC-CGJPR.zip/content"
)
DOWNLOADS = 4
CORELLI_TRACK = (
    "2006/MIDI-Unprocessed_09_R1_2006_01-04_ORIG_MID--"
    "AUDIO_09_R1_2006_03_Track03_wav"
)

def download(url: str, target: Path) -> None:
    if target.exists(): return

    target.parent.mkdir(parents=True, exist_ok=True)
    partial = target.with_name(target.name + ".part")

    with urllib.request.urlopen(url, timeout=120) as response:
        partial.write_bytes(response.read())

    partial.rename(target)
    print("fetched", target.relative_to(RAW))

def fetch_bach() -> None:
    metadata_url = f"https://archive.org/metadata/{WTC_ITEM}"

    with urllib.request.urlopen(metadata_url, timeout=60) as response:
        files = json.load(response)["files"]

    names = [file["name"] for file in files]

    for number in range(1, 25):
        folder = f"{number:02d}"
        base = f"{GITHUB}/{urllib.parse.quote(WTC_PATH)}/{folder}"

        for name in ("analysis.txt", "score.mxl"):
            download(f"{base}/{name}", RAW / "bach" / folder / name)

        marker = f"Prelude No. {number} in"
        audio = next(
            name
            for name in names
            if marker in name and name.endswith(".mp3")
        )
        url = (
            f"https://archive.org/download/{WTC_ITEM}/"
            f"{urllib.parse.quote(audio)}"
        )
        download(url, RAW / "bach" / folder / "audio.mp3")

def fetch_corelli() -> None:
    target = RAW / "rachmaninoff"
    base = f"{GITHUB}/{CORELLI_PATH}"
    download(f"{base}/metadata.tsv", target / "metadata.tsv")

    for name in read_names(target / "metadata.tsv"):
        fetch_tables(base, target, name)
        fetch_score(base, target, name)

    fetch_performance(CORELLI_TRACK, target)

def read_names(metadata: Path) -> list[str]:
    with metadata.open(newline="") as file:
        rows = list(csv.DictReader(file, delimiter="\t"))

    return [row["piece"] for row in rows]

def fetch_tables(base: str, target: Path, piece: str) -> None:
    for kind in ("harmonies", "notes", "measures"):
        name = f"{piece}.{kind}.tsv"
        url = f"{base}/{kind}/{urllib.parse.quote(name)}"
        download(url, target / kind / name)

def fetch_score(base: str, target: Path, piece: str) -> None:
    name = f"{piece}.mscx"
    url = f"{base}/MS3/{urllib.parse.quote(name)}"
    download(url, target / "scores" / name)

def fetch_performance(track: str, target: Path) -> None:
    """Pulls one performance out of the 108 GB MAESTRO archive."""
    if (target / "audio.mp3").exists(): return

    target.mkdir(parents=True, exist_ok=True)

    # Range requests avoid downloading the rest.
    with RemoteZip(MAESTRO_ZIP) as archive:
        member = f"maestro-v3.0.0/{track}"
        midi = archive.read(f"{member}.midi")
        (target / "audio.midi").write_bytes(midi)
        sound = archive.read(f"{member}.wav")

    encode(sound, target / "audio.mp3")

def encode(sound: bytes, target: Path) -> None:
    """Saves WAV data as an MP3."""
    target.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.NamedTemporaryFile(suffix=".wav") as file:
        file.write(sound)
        file.flush()
        run_ffmpeg("-i", file.name, "-b:a", "160k", target)

    print("fetched", target.relative_to(RAW))

def run_ffmpeg(*arguments) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", *arguments], check=True)

def fetch_labelled_scores() -> None:
    for corpus in CORPORA:
        target = RAW / "dcml" / corpus.folder
        base = f"{GITHUB}/DCMLab/{corpus.folder}/main"
        download(f"{base}/metadata.tsv", target / "metadata.tsv")

    items = {}
    jobs = []

    for entry in list_scores().values():
        target = RAW / "dcml" / entry.folder
        base = f"{GITHUB}/DCMLab/{entry.folder}/main"
        fetch_tables(base, target, entry.name)
        fetch_score(base, target, entry.name)

        if not entry.item: continue
        if entry.item not in items: items[entry.item] = list_tracks(entry.item)

        name = items[entry.item][entry.track - 1]
        url = (
            f"https://archive.org/download/{entry.item}/"
            f"{urllib.parse.quote(name)}"
        )
        jobs.append((url, audio_path(entry.id)))

    with ThreadPoolExecutor(DOWNLOADS) as pool:
        list(pool.map(lambda job: download(*job), jobs))

def list_tracks(item: str) -> list[str]:
    """Lists an album's full-quality tracks in playing order."""
    url = f"https://archive.org/metadata/{item}"

    with urllib.request.urlopen(url, timeout=60) as response:
        files = json.load(response)["files"]

    names = [
        file["name"]
        for file in files
        if file["name"].endswith(".mp3") and "_64kb" not in file["name"]
    ]

    return sorted(names, key=movement_order)

def movement_order(name: str) -> tuple[int, str]:
    """Sorts Veesey's files, which are numbered in Roman numerals."""
    match = re.search(r"No_\d+_-_(I+|IV)_", name)
    numerals = ["I", "II", "III", "IV"]
    movement = numerals.index(match[1]) if match else 0

    return movement, name

def fetch_performances() -> None:
    """Fetches the MAESTRO performances and cuts them into pieces."""
    folder = RAW / "performances"

    with ThreadPoolExecutor(DOWNLOADS) as pool:
        list(
            pool.map(
                lambda name: fetch_performance(
                    PERFORMANCES[name], folder / name
                ),
                PERFORMANCES,
            )
        )

    for entry in list_scores().values():
        target = audio_path(entry.id)

        if not entry.performance or target.exists(): continue

        run_ffmpeg(
            "-ss", str(entry.first), "-to", str(entry.last),
            "-i", folder / entry.performance / "audio.mp3",
            "-b:a", "160k",
            target,
        )

def fetch_pop() -> None:
    base = f"{GITHUB}/{RWC_PATH}"
    labels = f"{base}/01_annotations_preprocessed"
    download(f"{base}/metadata.csv", RWC / "metadata.csv")

    for number in range(1, 101):
        name = f"RWC_P{number:03d}"
        download(
            f"{labels}/chords/RWC-P/{name}.csv",
            RWC / "chords" / f"{name}.csv",
        )
        download(
            f"{labels}/MIDI_aligned/RWC-P/{name}.mid",
            RWC / "midi" / f"{name}.mid",
        )

    missing = [
        number
        for number in list_songs()
        if not audio_path(song_id(number)).exists()
    ]

    with ThreadPoolExecutor(DOWNLOADS) as pool:
        list(pool.map(fetch_song, missing))

def fetch_song(number: int) -> None:
    """Pulls one song out of the 13 GB RWC archive."""
    member = f"RWC_OpenAccess_WAV/RWC-P/RWC_P{number:03d}.wav"

    with RemoteZip(RWC_ZIP) as archive:
        sound = archive.read(member)

    encode(sound, audio_path(song_id(number)))

if __name__ == "__main__":
    fetch_bach()
    fetch_corelli()
    fetch_labelled_scores()
    fetch_performances()
    fetch_pop()
