"""Lists every piece, with its labels and the recording to match."""

import csv
from dataclasses import dataclass
from functools import cache
from pathlib import Path

RAW = Path(__file__).parent.parent / "data" / "raw"

# The app lists composers in this order.
COMPOSERS = [
    "Bach", "Beethoven", "Chopin", "Liszt", "Grieg",
    "Debussy", "Medtner", "Rachmaninoff", "Pop",
]

@dataclass
class Corpus:
    """A DCML corpus and the archive.org item that plays it."""

    folder: str
    composer: str
    work: str
    item: str = ""

CORPORA = [
    Corpus("beethoven_piano_sonatas", "Beethoven", "Piano sonatas"),
    Corpus("chopin_mazurkas", "Chopin", "Mazurkas", "jamendo-175047"),
    Corpus("liszt_pelerinage", "Liszt", "Italie, S. 161", "AOC24R"),
    Corpus(
        "grieg_lyric_pieces", "Grieg", "Lyric Pieces", "jamendo-175216"
    ),
    Corpus(
        "debussy_suite_bergamasque",
        "Debussy",
        "Suite bergamasque",
        "jamendo-175252",
    ),
    Corpus("medtner_tales", "Medtner", "Tales, Op. 34"),
]

# Which track of the complete mazurkas plays each labelled score. Tracks
# 4, 18 and 59 have no labels, and Op. 30 No. 1 has an unlabelled score.
# The corpus and the album swap the names of B. 134 and B. 140, so those
# two were paired by sound.
CHOPIN_TRACKS = {
    "BI16-1": 1, "BI16-2": 2, "BI18op68-2": 3, "BI34op68-3": 5,
    "BI38op68-1": 6, "BI71": 7,
    "BI60-1op06-1": 8, "BI60-2op06-2": 9,
    "BI60-3op06-3": 10, "BI60-4op06-4": 11,
    "BI61-1op07-1": 12, "BI61-2op07-2": 13, "BI61-3op07-3": 14,
    "BI61-4op07-4": 15, "BI61-5op07-5": 16,
    "BI73": 17,
    "BI77-1op17-1": 19, "BI77-2op17-2": 20,
    "BI77-3op17-3": 21, "BI77-4op17-4": 22,
    "BI85": 23, "BI93-2op67-3": 24,
    "BI89-1op24-1": 25, "BI89-2op24-2": 26,
    "BI89-3op24-3": 27, "BI89-4op24-4": 28,
    "BI93-1op67-1": 29,
    "BI105-2op30-2": 31, "BI105-3op30-3": 32, "BI105-4op30-4": 33,
    "BI134": 43,
    "BI115-1op33-1": 35, "BI115-2op33-2": 36,
    "BI115-3op33-3": 37, "BI115-4op33-4": 38,
    "BI126-3op41-1": 39, "BI122op41-2": 40,
    "BI126-4op41-3": 41, "BI126-1op41-4": 42,
    "BI140": 34,
    "BI145-1op50-1": 44, "BI145-2op50-2": 45, "BI145-3op50-3": 46,
    "BI153-1op56-1": 47, "BI153-2op56-2": 48, "BI153-3op56-3": 49,
    "BI157-1op59-1": 50, "BI157-2op59-2": 51, "BI157-3op59-3": 52,
    "BI163op67-4": 53,
    "BI162-1op63-1": 54, "BI162-2op63-2": 55, "BI162-3op63-3": 56,
    "BI168op68-4": 57, "BI167op67-2": 58,
}

# The archive.org albums that play the other Beethoven movements, by
# sonata: the item, and the track of the first movement.
BEETHOVEN_ALBUMS = {
    "01": ("jamendo-178105", 1),
    "02": ("jamendo-178105", 5),
    "03": ("jamendo-178105", 9),
    "05": ("Beethovens_Sonata_No_5_in_C_Minor-2787", 1),
    "06": ("Beethovens_Sonata_No_6_in_F_Major-2789", 1),
    "19": ("jamendo-174987", 9),
    "20": ("jamendo-174987", 11),
}

# MAESTRO performances, which come with the pianist's key presses.
PERFORMANCES = {
    "medtner": (
        "2018/MIDI-Unprocessed_Recital16_MID--AUDIO_16_R1_2018_wav--2"
    ),
    "beethoven-07": (
        "2018/MIDI-Unprocessed_Recital1-3_MID"
        "--AUDIO_03_R1_2018_wav--1"
    ),
    "beethoven-08": (
        "2009/MIDI-Unprocessed_09_R1_2009_01-04_ORIG_MID"
        "--AUDIO_09_R1_2009_09_R1_2009_03_WAV"
    ),
    "beethoven-09": (
        "2009/MIDI-Unprocessed_17_R1_2009_01-03_ORIG_MID"
        "--AUDIO_17_R1_2009_17_R1_2009_01_WAV"
    ),
    "beethoven-10": (
        "2011/MIDI-Unprocessed_09_R1_2011_MID"
        "--AUDIO_R1-D3_13_Track13_wav"
    ),
    "beethoven-16": (
        "2015/MIDI-Unprocessed_R1_D1-1-8_mid"
        "--AUDIO-from_mp3_06_R1_2015_wav--2"
    ),
    "beethoven-17": (
        "2018/MIDI-Unprocessed_Recital5-7_MID"
        "--AUDIO_06_R1_2018_wav--2"
    ),
    "beethoven-18": (
        "2014/MIDI-UNPROCESSED_04-05_R1_2014_MID"
        "--AUDIO_04_R1_2014_wav--2"
    ),
    "beethoven-21": (
        "2018/MIDI-Unprocessed_Recital17-19_MID"
        "--AUDIO_18_R1_2018_wav--1"
    ),
    "beethoven-23": (
        "2015/MIDI-Unprocessed_R1_D1-9-12_mid"
        "--AUDIO-from_mp3_10_R1_2015_wav--3"
    ),
    "beethoven-24": (
        "2008/MIDI-Unprocessed_11_R1_2008_01-04_ORIG_MID"
        "--AUDIO_11_R1_2008_wav--2"
    ),
    "beethoven-26": (
        "2009/MIDI-Unprocessed_20_R1_2009_01-05_ORIG_MID"
        "--AUDIO_20_R1_2009_20_R1_2009_01_WAV"
    ),
    "beethoven-30": (
        "2018/MIDI-Unprocessed_Recital13-15_MID"
        "--AUDIO_14_R1_2018_wav--2"
    ),
    "beethoven-31": (
        "2014/MIDI-UNPROCESSED_01-03_R1_2014_MID"
        "--AUDIO_02_R1_2014_wav--2"
    ),
    "beethoven-32": (
        "2018/MIDI-Unprocessed_Recital13-15_MID"
        "--AUDIO_15_R1_2018_wav--3"
    ),
}

# One performance can hold several movements. These are the seconds
# between which each is played.
SPANS = {
    "op34n01": ("medtner", 0, 373),
    "op34n02": ("medtner", 373, 526),
    "op34n03": ("medtner", 526, 730),
    "07-1": ("beethoven-07", 0, 310),
    "07-2": ("beethoven-07", 310, 847),
    "07-3": ("beethoven-07", 847, 1017),
    "07-4": ("beethoven-07", 1017, 1254),
    "08-1": ("beethoven-08", 0, 366),
    "08-2": ("beethoven-08", 366, 660),
    "08-3": ("beethoven-08", 660, 921),
    "09-1": ("beethoven-09", 0, 268),
    "09-2": ("beethoven-09", 268, 558),
    "09-3": ("beethoven-09", 558, 754),
    "10-1": ("beethoven-10", 0, 279),
    "16-1": ("beethoven-16", 0, 269),
    "16-2": ("beethoven-16", 269, 877),
    "17-1": ("beethoven-17", 0, 518),
    "17-2": ("beethoven-17", 518, 1061),
    "17-3": ("beethoven-17", 1061, 1452),
    "18-1": ("beethoven-18", 0, 367),
    "18-2": ("beethoven-18", 367, 664),
    "18-3": ("beethoven-18", 664, 926),
    "18-4": ("beethoven-18", 926, 1207),
    "21-1": ("beethoven-21", 0, 507),
    "21-2": ("beethoven-21", 507, 727),
    "21-3": ("beethoven-21", 727, 1307),
    "23-1": ("beethoven-23", 0, 583),
    "23-2": ("beethoven-23", 583, 954),
    "23-3": ("beethoven-23", 954, 1252),
    "24-1": ("beethoven-24", 0, 431.5),
    "24-2": ("beethoven-24", 431.5, 603),
    "26-1": ("beethoven-26", 0, 396.5),
    "26-2": ("beethoven-26", 396.5, 595.3),
    "26-3": ("beethoven-26", 595.3, 935),
    "30-1": ("beethoven-30", 0, 227),
    "30-2": ("beethoven-30", 227, 371),
    "30-3": ("beethoven-30", 371, 1177),
    "31-1": ("beethoven-31", 0, 353),
    "31-2": ("beethoven-31", 353, 472),
    "31-3": ("beethoven-31", 472, 1064),
    "32-1": ("beethoven-32", 0, 550),
    "32-2": ("beethoven-32", 550, 1591),
}

# The corpus drops the Norwegian letters.
GRIEG_TITLES = {
    "Til varen": "Til våren",
    "Drommesyn": "Drømmesyn",
    "Bryllupsdag pa Troldhaugen": "Bryllupsdag på Troldhaugen",
    "For dine fotter": "For dine føtter",
    "Aften pa hojfjellet": "Aften på høyfjellet",
    "Badnlat": "Bådnlåt",
    "Smatroll": "Småtroll",
    "Valse melancolique": "Valse mélancolique",
}

# The corpus and the album swap these two numbers. The album agrees with
# the usual catalogues, so each score takes the name of its recording.
CHOPIN_NAMES = {
    "BI134": "“Émile Gaillard”, B. 140",
    "BI140": "“Notre Temps”, B. 134",
}

SONATA_KEYS = {
    1: "f", 2: "A", 3: "C", 5: "c", 6: "F", 7: "D", 8: "c", 9: "E",
    10: "G", 16: "G", 17: "d", 18: "Eb", 19: "g", 20: "G", 21: "C",
    23: "f", 24: "F#", 26: "Eb", 30: "E", 31: "Ab", 32: "c",
}

SONATA_NAMES = {
    8: "Pathétique",
    17: "Tempest",
    21: "Waldstein",
    23: "Appassionata",
    26: "Les Adieux",
}

NUMERALS = ["I", "II", "III", "IV"]
FRENCH_TITLES = {
    "Prelude": "Prélude",
    "Clair de Lune": "Clair de lune",
    "Apres une lecture du Dante. Fantasia quasi Sonata":
        "Après une lecture du Dante",
}

@dataclass
class Entry:
    """One labelled score and where its recording comes from."""

    id: str
    composer: str
    work: str
    title: str
    folder: str
    name: str
    item: str = ""
    track: int = 0
    performance: str = ""
    first: float = 0
    last: float = 0

@cache
def list_scores() -> dict[str, Entry]:
    """Lists the DCML pieces that have both labels and a recording."""
    entries = {}

    for corpus in CORPORA:
        path = RAW / "dcml" / corpus.folder / "metadata.tsv"

        with path.open(newline="") as file:
            rows = list(csv.DictReader(file, delimiter="\t"))

        rows.sort(key=lambda row: row["piece"])

        for position, row in enumerate(rows, start=1):
            name = row["piece"]
            item, track = find_track(corpus, name, position)
            span = SPANS.get(name, ("", 0, 0))

            if track == 0 and not span[0]: continue

            slug = name.split("_")[0].replace(".", "-").lower()
            entry = Entry(
                id=f"{corpus.composer.lower()}-{slug}",
                composer=corpus.composer,
                work=corpus.work,
                title=name_piece(corpus.composer, row),
                folder=corpus.folder,
                name=name,
                item=item,
                track=track,
                performance=span[0],
                first=span[1],
                last=span[2],
            )
            entries[entry.id] = entry

    return entries

def find_track(
    corpus: Corpus,
    name: str,
    position: int,
) -> tuple[str, int]:
    """Returns the album and track, counting from 1, or 0 for none."""
    if corpus.composer == "Beethoven":
        sonata, movement = name.split("-")

        if sonata not in BEETHOVEN_ALBUMS: return "", 0

        item, first = BEETHOVEN_ALBUMS[sonata]
        return item, first + int(movement) - 1

    if corpus.composer == "Chopin":
        return corpus.item, CHOPIN_TRACKS.get(name, 0)

    if corpus.composer == "Liszt":
        track = int(name[4:6]) if name.startswith("161.") else 0
        return corpus.item, track

    if not corpus.item: return "", 0

    return corpus.item, position

def name_piece(composer: str, row: dict) -> str:
    title = row["movementTitle"]
    number = row["movementNumber"]

    if composer == "Beethoven":
        sonata, movement = row["piece"].split("-")
        opus = row["workNumber"].replace("op.", "Op. ")
        opus = opus.replace("/", " No. ")
        tempo = title.replace("broppo", "troppo").split(": Andante")[0]

        key = spell_key(SONATA_KEYS[int(sonata)])
        name = SONATA_NAMES.get(int(sonata))
        nickname = f"“{name}”, " if name else ""

        return (
            f"Sonata No. {int(sonata)} in {key}, {nickname}{opus}, "
            f"{NUMERALS[int(movement) - 1]}. {tempo}"
        )

    if composer == "Chopin":
        opus = row["workNumber"]
        key = spell_key(row["annotated_key"])

        if opus in CHOPIN_NAMES:
            return f"Mazurka in {key}, {CHOPIN_NAMES[opus]}"

        if opus.startswith("BI"):
            catalogue = opus[2:].split("-")[0]

            return f"Mazurka in {key}, B. {catalogue}"

        return f"Mazurka in {key}, {opus} No. {number}"

    if composer == "Grieg":
        title = GRIEG_TITLES.get(title, title)
        return f"{title}, {row['workNumber']} No. {number}"

    if composer == "Medtner":
        # The second tale is headed only by its tempo.
        if number == "2": title = "Tale in E minor"

        return f"{title}, Op. 34 No. {number}"

    return FRENCH_TITLES.get(title, title)

def spell_key(name: str) -> str:
    accidental = name[1:].replace("b", "♭").replace("#", "♯")
    mode = "minor" if name[0].islower() else "major"

    return f"{name[0].upper()}{accidental} {mode}"

def audio_path(piece_id: str) -> Path:
    """Finds the downloaded recording of a piece."""
    composer, _, name = piece_id.partition("-")

    if composer == "bach": return RAW / "bach" / name / "audio.mp3"
    if composer == "rachmaninoff":
        return RAW / "rachmaninoff" / "audio.mp3"

    return RAW / "audio" / f"{piece_id}.mp3"

def list_ids() -> list[str]:
    """Lists the pieces whose labels must be timed by alignment."""
    preludes = [f"bach-{number:02d}" for number in range(1, 25)]

    return [*preludes, "rachmaninoff-op42", *list_scores()]

if __name__ == "__main__":
    print("\n".join(list_ids()))
