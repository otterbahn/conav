"""Makes the small web font that draws sharps, flats and naturals.

Noto Music sets these signs for a stave, so in running text its sharp
sinks below the line. This moves them up to match the capitals. Needs
the brotli package, and only has to run again if the signs change.
"""

from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

WEB = Path(__file__).parent.parent / "web"
SOURCE = (
    WEB / "node_modules/@fontsource/noto-music/files"
    / "noto-music-music-400-normal.woff2"
)
TARGET = WEB / "src/fonts/conav-accidentals.woff2"

# Each sign's scale and upward shift, in thousandths of the type size.
CHANGES = {"♭": (1.12, 47), "♯": (1.0, 217), "♮": (1.0, 211)}

# Noto leaves 50 units on each side, which looks loose beside letters.
TRIM = 22

def main() -> None:
    font = TTFont(SOURCE)
    options = Options()
    options.layout_features = []
    options.hinting = False
    options.name_IDs = ["*"]
    subsetter = Subsetter(options)
    subsetter.populate(text="".join(CHANGES))
    subsetter.subset(font)
    glyphs = font.getGlyphSet()
    names = font.getBestCmap()
    redrawn = {}

    for sign, (scale, shift) in CHANGES.items():
        name = names[ord(sign)]
        pen = TTGlyphPen(None)
        change = Transform(scale, 0, 0, scale, -TRIM, shift)
        glyphs[name].draw(TransformPen(pen, change))
        width = round(glyphs[name].width * scale) - 2 * TRIM
        redrawn[name] = (pen.glyph(), width)

    for name, (glyph, width) in redrawn.items():
        font["glyf"][name] = glyph
        glyph.recalcBounds(font["glyf"])
        font["hmtx"][name] = (width, glyph.xMin)

    for record in font["name"].names:
        if record.nameID in (1, 4, 6, 16):
            record.string = "ConavAccidentals"

    font.flavor = "woff2"
    font.save(TARGET)

if __name__ == "__main__":
    main()
