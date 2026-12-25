"""Gathers the licence texts that ship inside the app.

Run it after changing an npm or Rust dependency. It needs the npm
packages installed, and cargo, which downloads any missing crates.
"""

import json
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).parent.parent
WEB = ROOT / "web"
TAURI = WEB / "src-tauri"
TEXTS = ROOT / "licences"
TARGET = WEB / "public" / "licences"

PLATFORMS = [
    "aarch64-apple-darwin",
    "x86_64-apple-darwin",
    "x86_64-pc-windows-msvc",
    "x86_64-unknown-linux-gnu",
]

# Their styles are built into the app, though npm lists them as tools.
STYLE_PACKAGES = ["tailwindcss", "tw-animate-css"]

LICENCE_NAMES = ("license", "licence", "copying", "notice", "unlicense")

@dataclass
class Entry:
    title: str
    licence: str
    texts: list[str]

def run(folder: Path, *command: str) -> str:
    result = subprocess.run(
        command, cwd=folder, capture_output=True, text=True, check=True
    )

    return result.stdout

def read_licences(folder: Path) -> list[str]:
    """Reads the licence files at the top of one package."""
    texts = []

    for path in sorted(folder.iterdir()):
        if not path.name.lower().startswith(LICENCE_NAMES): continue

        # Some packages keep their licences in a folder.
        files = sorted(path.iterdir()) if path.is_dir() else [path]
        texts += [file.read_text(errors="replace") for file in files]

    return texts

def make_entry(title: str, licence: str, texts: list[str]) -> Entry:
    return Entry(title, licence, [text.strip() for text in texts])

def read_standard(licence: str) -> str:
    """Stands in for a package that ships no licence file."""
    name = "MIT" if "MIT" in licence else licence

    return (TEXTS / "standard" / f"{name}.txt").read_text()

def write_entries(entries: list[Entry]) -> list[str]:
    """Writes each text once, then refers back to it."""
    seen = {}
    written = []

    for entry in entries:
        parts = [f"{entry.title}\nLicence: {entry.licence}"]

        for text in entry.texts:
            words = " ".join(text.split())

            if words in seen:
                parts.append(f"Same text as under {seen[words]}.")
                continue

            seen[words] = entry.title
            parts.append(text)

        written.append("\n\n".join(parts) + "\n")

    return written

def list_npm() -> list[Entry]:
    listing = run(WEB, "npm", "ls", "--omit=dev", "--all", "--parseable")
    folders = [Path(line) for line in listing.splitlines()[1:]]
    folders += [WEB / "node_modules" / name for name in STYLE_PACKAGES]
    entries = []

    for folder in sorted(set(folders)):
        details = json.loads((folder / "package.json").read_text())
        name = details["name"]

        # Type declarations are not part of the built app.
        if name.startswith("@types/") or name == "csstype": continue

        title = f"{name} {details['version']}"
        home = f"https://www.npmjs.com/package/{name}"
        texts = read_licences(folder)

        # Verovio's own licences are listed with the others.
        if name == "verovio": texts = [f"Source: {home}"]
        if not texts: texts = [read_standard(details["license"])]

        entries.append(make_entry(title, details["license"], texts))

    return entries

def list_crate_names() -> set[tuple[str, str]]:
    """Lists the crates compiled into any of the installers."""
    names = set()

    for platform in PLATFORMS:
        tree = run(
            TAURI,
            "cargo", "tree", "--locked",
            "--edges", "normal",
            "--target", platform,
            "--prefix", "none",
            "--format", "{p}",
        )

        for line in tree.splitlines():
            if not line: continue

            name, version = line.split()[:2]
            names.add((name, version.removeprefix("v")))

    return names

def list_crates() -> list[Entry]:
    wanted = list_crate_names()
    output = run(
        TAURI, "cargo", "metadata", "--locked", "--format-version", "1"
    )
    entries = []

    for crate in json.loads(output)["packages"]:
        key = (crate["name"], crate["version"])

        if key not in wanted or crate["name"] == "conav": continue

        folder = Path(crate["manifest_path"]).parent
        home = f"https://crates.io/crates/{key[0]}/{key[1]}"
        authors = ", ".join(crate["authors"]) or "its contributors"
        header = f"By {authors}. Source: {home}"
        licences = read_licences(folder)
        licences = licences or [read_standard(crate["license"])]
        texts = [header, *licences]
        title = f"{key[0]} {key[1]}"
        entries.append(make_entry(title, crate["license"], texts))

    return sorted(entries, key=lambda entry: entry.title)

def list_others() -> list[Entry]:
    """Lists what no package manager knows about."""
    fonts = WEB / "src" / "fonts"
    verovio = TEXTS / "verovio"
    other = TEXTS / "other"
    parts = [
        ("JuliaMono, as Conav Mono", "SIL OFL 1.1",
         fonts / "JuliaMono-LICENSE.txt"),
        ("Noto Music, as ConavAccidentals", "SIL OFL 1.1",
         fonts / "conav-accidentals-LICENSE.txt"),
        ("TeX Gyre Schola", "GUST Font License",
         fonts / "GUST-FONT-LICENSE.txt"),
        ("shadcn/ui components", "MIT", other / "shadcn-ui.txt"),
        ("Emscripten runtime, in Verovio", "MIT or NCSA",
         other / "emscripten.txt"),
        ("Rust standard library", "MIT or Apache-2.0",
         other / "rust-std.txt"),
        ("WebView2 loader, in the Windows app", "BSD-3-Clause",
         other / "webview2-loader.txt"),
        ("NSIS, the Windows installer", "zlib and others",
         other / "nsis.txt"),
        ("Verovio: GNU Lesser General Public License", "LGPL-3.0",
         verovio / "COPYING.LESSER"),
        ("Verovio: GNU General Public License", "GPL-3.0",
         verovio / "COPYING"),
        ("Verovio: its bundled components", "various",
         verovio / "THIRD_PARTY_NOTICES.md"),
    ]
    parts += [
        (f"Verovio component: {path.stem}", "see below", path)
        for path in sorted((verovio / "components").glob("*.txt"))
    ]

    return [
        make_entry(title, licence, [path.read_text()])
        for title, licence, path in parts
    ]

def main() -> None:
    TARGET.mkdir(parents=True, exist_ok=True)
    intro = (
        "Conav includes the software and fonts below. Verovio is used "
        "unmodified under the LGPL; you may replace it and rebuild Conav "
        "from https://github.com/otterbahn/conav. Its source is at "
        "https://github.com/rism-digital/verovio.\n"
    )
    entries = list_others() + list_npm() + list_crates()
    written = write_entries(entries)
    rule = "\n" + "-" * 70 + "\n\n"
    notices = rule.join([intro, *written])
    (TARGET / "third-party.txt").write_text(notices)
    shutil.copy(ROOT / "LICENSE", TARGET / "conav.txt")
    shutil.copy(ROOT / "DATA-LICENSES.md", TARGET / "data.txt")
    print(len(entries), "notices written")

if __name__ == "__main__":
    main()
