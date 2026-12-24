"""Prepares the scores that the web app draws."""

import json
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from bars import corelli_id
from catalogue import RAW, list_scores
from read_bach import FOLDER as BACH
from read_dcml import read_table

PUBLIC = Path(__file__).parent.parent / "web" / "public" / "scores"
MUSESCORE = "/Applications/MuseScore 4.app/Contents/MacOS/mscore"

RUNS = 5

# The app names chords itself, in the system the user picked. Titles and
# page layout mean nothing in an excerpt.
UNWANTED = {
    "harmony", "credit", "print", "defaults", "work", "movement-title",
    "movement-number", "identification",
}

CONTAINER = """<?xml version="1.0" encoding="UTF-8"?>
<container>
  <rootfiles>
    <rootfile full-path="score.xml"/>
  </rootfiles>
</container>
"""

def list_sources() -> dict[str, Path]:
    """Lists the file behind each score."""
    sources = {
        f"bach-{number:02d}": BACH / f"{number:02d}" / "score.mxl"
        for number in range(1, 25)
    }

    for path in sorted((RAW / "rachmaninoff" / "scores").glob("*.mscx")):
        sources[corelli_id(path.stem)] = path

    for entry in list_scores().values():
        folder = RAW / "dcml" / entry.folder / "scores"
        sources[entry.id] = folder / f"{entry.name}.mscx"

    return sources

def convert(sources: dict[str, Path], target: Path) -> None:
    """Turns MuseScore files into MusicXML, a few runs at a time."""
    jobs = [
        {"in": str(source), "out": str(target / f"{score_id}.musicxml")}
        for score_id, source in sources.items()
    ]
    batches = [jobs[i::RUNS] for i in range(min(RUNS, len(jobs)))]

    with ThreadPoolExecutor(RUNS) as pool:
        list(pool.map(convert_batch, batches))

    missing = [job["in"] for job in jobs if not Path(job["out"]).exists()]

    if missing: raise RuntimeError(f"MuseScore could not read {missing}")

def convert_batch(jobs: list[dict]) -> None:
    plan = Path(jobs[0]["out"]).with_suffix(".jobs.json")
    plan.write_text(json.dumps(jobs))

    # It warns about bars of uneven length, but still writes them.
    subprocess.run([MUSESCORE, "-f", "-j", plan], capture_output=True)

def read_xml(path: Path) -> str:
    if path.suffix != ".mxl": return path.read_text()

    with zipfile.ZipFile(path) as archive:
        name = next(
            name
            for name in archive.namelist()
            if name.endswith(".xml") and not name.startswith("META-INF")
        )

        return archive.read(name).decode()

def clean(text: str, source: Path) -> bytes:
    root = ET.fromstring(text)

    if source.suffix == ".mscx": number_bars(root, source)

    for parent in list(root.iter()):
        for name in ("default-x", "default-y", "width"):
            parent.attrib.pop(name, None)

        for child in list(parent):
            if child.tag in UNWANTED: parent.remove(child)

    parts = root.find("part-list")

    for part in parts.findall("score-part"):
        for child in list(part):
            if child.tag != "part-name": part.remove(child)

        part.find("part-name").text = ""

    # Some scores store the two hands as separate parts.
    if len(parts) > 1:
        parts.insert(0, make_group("start"))
        parts.append(make_group("stop"))

    return ET.tostring(root, encoding="UTF-8", xml_declaration=True)

def number_bars(root: ET.Element, source: Path) -> None:
    """Prints the bar numbers that the labels use.

    MuseScore counts pickups and split bars in its own way.
    """
    folder = source.parent.parent / "measures"
    rows = read_table(folder / f"{source.stem}.measures.tsv")

    for part in root.findall("part"):
        measures = part.findall("measure")

        if len(measures) != len(rows):
            raise ValueError(f"{source.stem} has bars without labels")

        for measure, row in zip(measures, rows):
            measure.set("number", row["mn"])

def make_group(kind: str) -> ET.Element:
    group = ET.Element("part-group", number="1", type=kind)

    if kind == "start":
        ET.SubElement(group, "group-symbol").text = "brace"
        ET.SubElement(group, "group-barline").text = "yes"

    return group

def save(score_id: str, xml: bytes) -> None:
    path = PUBLIC / f"{score_id}.mxl"

    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("META-INF/container.xml", CONTAINER)
        archive.writestr("score.xml", xml)

def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    sources = {
        score_id: source
        for score_id, source in list_sources().items()
        if not (PUBLIC / f"{score_id}.mxl").exists()
    }
    written = {
        score_id: source
        for score_id, source in sources.items()
        if source.suffix == ".mscx"
    }

    with tempfile.TemporaryDirectory() as folder:
        if written: convert(written, Path(folder))

        for score_id, source in sources.items():
            path = source

            if score_id in written:
                path = Path(folder) / f"{score_id}.musicxml"

            save(score_id, clean(read_xml(path), source))

    print(len(sources), "scores prepared")

if __name__ == "__main__":
    main()
