"""Makes small web fonts from JuliaMono, with only the characters needed.

The full fonts are about 1 MB each. Their licence reserves the name
JuliaMono for unchanged copies, so these are called Conav Mono inside.
Needs brotli, and JuliaMono's web fonts in data/raw/juliamono.
"""

from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = Path(__file__).parent.parent
SOURCE = ROOT / "data/raw/juliamono"
TARGET = ROOT / "web/src/fonts"

WEIGHTS = ["Regular", "Medium", "SemiBold"]
NAME = "Conav Mono"

# Name records: family, unique id, full name, PostScript name and the
# typographic family.
NAME_IDS = [1, 3, 4, 6, 16]

# Latin letters with accents, punctuation, and musical accidentals.
CHARACTERS = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x180),
    *range(0x2010, 0x2027),
    0x0394,
    *range(0x266D, 0x2670),
]

def make_font(weight: str) -> None:
    font = TTFont(SOURCE / f"JuliaMono-{weight}.woff2")

    # Ligatures would join characters such as "->".
    options = Options()
    options.layout_features = ["ccmp", "mark"]
    options.flavor = "woff2"

    subsetter = Subsetter(options)
    subsetter.populate(unicodes=CHARACTERS)
    subsetter.subset(font)

    for record in font["name"].names:
        if record.nameID not in NAME_IDS: continue

        name = f"{NAME} {weight}"

        if record.nameID == 6: name = name.replace(" ", "-")
        if record.nameID == 16: name = NAME

        record.string = name

    font.flavor = "woff2"
    font.save(TARGET / f"conav-mono-{weight.lower()}.woff2")

def main() -> None:
    for weight in WEIGHTS:
        make_font(weight)

if __name__ == "__main__":
    main()
