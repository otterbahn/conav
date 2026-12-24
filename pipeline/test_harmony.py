"""Checks chord naming and basses on examples with known answers."""

import unittest

from bars import Bar, find_place, frame_change, list_bars
from build import (
    drop_mislabelled,
    drop_misplaced,
    merge_repeated,
    read_changes,
    read_path,
)
from harmony import Chord, Note, Piece, describe, mark_heard_basses, node_id
from read_corelli import read_corelli
from read_dcml import CORPORA, Score
from read_rwc import agree_on_key, read_chord

def make_chord(**changes) -> Chord:
    fields = {
        "start": 0.0,
        "end": 1.0,
        "measure": "1",
        "tonic": 0,
        "minor": False,
        "root": 0,
        "quality": "M",
        "bass": 0,
        "label": "I",
        "key": "C major",
    }

    return Chord(**{**fields, **changes})

def make_row(start: float, **changes) -> dict:
    chord = make_chord(start=start, end=start + 1, **changes)

    return {
        **vars(chord),
        "audio_start": start,
        "audio_end": start + 1,
        "section": "",
    }

class NamingTest(unittest.TestCase):
    def test_bass_makes_a_different_node(self):
        root_position = node_id(make_chord(bass=0), 0)
        first_inversion = node_id(make_chord(bass=4), 0)
        second_inversion = node_id(make_chord(bass=7), 0)
        nodes = {root_position, first_inversion, second_inversion}
        self.assertEqual(len(nodes), 3)

    def test_same_function_matches_across_keys(self):
        in_c = make_chord(root=7, quality="Mm7", bass=11)
        in_d = make_chord(root=9, quality="Mm7", bass=1, tonic=2)
        self.assertEqual(node_id(in_c, 0), node_id(in_d, 2))

    def test_names(self):
        cases = {
            "7:Mm7:11": ("V", "65", "", "G7/B"),
            "2:Mm7:6": ("V", "65", "V", "D7/F♯"),
            "6:o7:6": ("vii°", "7", "V", "F♯dim7"),
            "2:%7:5": ("ii", "65", "", "Dm7♭5/F"),
            "5:M:7": ("IV", "/V", "", "F/G"),
            "6:Ger:8": ("Ger", "6", "", "Ger6/A♭"),
        }

        for node, expected in cases.items():
            name = describe(node)
            numeral = name["numeral"].replace("ø", "")
            actual = (
                numeral,
                name["figure"],
                name["target"],
                name["symbol"],
            )
            self.assertEqual(actual, expected, node)

class BassTest(unittest.TestCase):
    def test_pedal_note_hides_the_labelled_bass(self):
        chord = make_chord(root=5, bass=5)
        notes = [Note(0, 1, 36), Note(0, 1, 53), Note(0, 1, 57)]
        piece = Piece("x", "", "", "", [chord], notes)
        mark_heard_basses(piece)
        self.assertFalse(chord.bass_heard)

    def test_late_bass_of_a_broken_chord_counts(self):
        chord = make_chord()
        notes = [Note(0, 0.5, 64), Note(0.5, 1, 48)]
        piece = Piece("x", "", "", "", [chord], notes)
        mark_heard_basses(piece)
        self.assertTrue(chord.bass_heard)

class ChangesTest(unittest.TestCase):
    def test_repeated_chord_is_one_chord(self):
        rows = [make_row(0), make_row(1, label="I again")]
        merged = merge_repeated(rows)
        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]["audio_end"], 2)

    def test_skipped_bars_are_dropped(self):
        rows = [make_row(i) for i in range(60)]

        # The recording leaves out quarters 30 to 45.
        for i, row in enumerate(rows):
            skipped = min(max(i - 30, 0), 15) * 0.98
            row["audio_start"] = i - skipped
            row["audio_end"] = i + 1 - min(max(i - 29, 0), 15) * 0.98

        kept = drop_misplaced(rows)
        self.assertIsNone(kept[38])
        self.assertIsNotNone(kept[10])
        self.assertIsNotNone(kept[55])

    def test_passage_in_the_wrong_key_is_dropped(self):
        wrong = [make_row(i, key="F♯ minor") for i in range(20)]
        right = [
            make_row(i + 20, key="D major", bass_heard=True)
            for i in range(20)
        ]
        kept = drop_mislabelled(wrong + right)
        self.assertEqual(kept[:20], [None] * 20)
        self.assertEqual(kept[20:], right)

    def test_path_keeps_repeats_and_names_chords_in_their_own_key(self):
        rows = [
            make_row(0, root=0, bass=0),
            make_row(1, root=7, bass=7),
            None,
            make_row(3, root=0, bass=0),
            make_row(4, root=7, bass=7, tonic=7),
        ]
        path = read_path({"id": "test", "chords": rows}, {})
        nodes = [step["node"] for step in path]
        self.assertEqual(nodes[0], nodes[2])
        self.assertNotEqual(nodes[0], nodes[1])

        # G is home once the key is G, and unknown chords leave a gap.
        self.assertEqual(nodes[3], nodes[0])
        self.assertLess(path[1]["end"], path[2]["start"])

    def test_unknown_chord_breaks_the_chain(self):
        rows = [make_row(0), None, make_row(2, root=7, bass=7)]
        piece = {"id": "x", "chords": rows}
        self.assertEqual(read_changes(piece, [], {}), [])

    def test_new_key_is_named_from_the_old_one(self):
        dominant = make_row(1, root=2, quality="Mm7", bass=2, tonic=7)
        piece = {"id": "x", "chords": [make_row(0), dominant]}
        nodes = {}
        change = read_changes(piece, [], nodes)[0]
        self.assertTrue(change["modulates"])
        self.assertEqual(nodes[change["to"]]["target"], "V")

class CorelliTest(unittest.TestCase):
    def test_reads_every_section(self):
        piece, sections = read_corelli()
        keys = {chord.key for chord in piece.chords if chord}
        self.assertEqual(len(sections), 22)
        self.assertEqual(len(piece.chords), 1141)
        self.assertIn("D♭ major", keys)
        self.assertIn("F major", keys)

class RepeatsTest(unittest.TestCase):
    def test_repeats_and_da_capo_are_written_out(self):
        folder = CORPORA / "chopin_mazurkas"
        score = Score(folder, "BI77-1op17-1")
        routes = score.list_routes()
        fullest = max(routes, key=len)

        # The return to the start ends at the Fine, in measure 41.
        self.assertEqual(fullest[-1], 41)
        self.assertEqual(max(fullest), 61)
        self.assertGreater(len(routes), 1)

    def test_minuet_returns_before_the_coda(self):
        folder = CORPORA / "beethoven_piano_sonatas"
        routes = Score(folder, "03-3").list_routes()
        fullest = max(routes, key=len)
        trio_end = fullest.index(109)

        # The scherzo comes back whole, then the coda ends the piece.
        self.assertEqual(fullest[trio_end + 1], 1)
        self.assertEqual(fullest[-1], 132)
        self.assertEqual(fullest[fullest.index(110) - 1], 67)

    def test_every_route_moves_forward_in_time(self):
        folder = CORPORA / "chopin_mazurkas"
        score = Score(folder, "BI61-2op07-2")

        for route in score.list_routes():
            chords, _ = score.play(route)
            starts = [chord.start for chord in chords if chord]
            self.assertEqual(starts, sorted(starts))

class PopTest(unittest.TestCase):
    def read(self, label: str) -> Chord | None:
        return read_chord({"t_start": "1", "t_end": "2", "chord": label})

    def test_reads_slash_basses(self):
        cases = {
            "Eb:maj/3": (3, "M", 7),
            "A:min7/b7": (9, "mm7", 7),
            "F#:7": (6, "Mm7", 6),
            "C/5": (0, "M", 7),
            "G:sus4(b7)": (7, "7sus4", 7),
        }

        for label, expected in cases.items():
            chord = self.read(label)
            actual = (chord.root, chord.quality, chord.bass)
            self.assertEqual(actual, expected, label)

    def test_unclear_labels_are_unknown(self):
        for label in ("N", "C:maj(*3)", "D:min(*b3,*5)"):
            self.assertIsNone(self.read(label), label)

    def test_songs_need_two_sources_for_the_key(self):
        self.assertIsNotNone(agree_on_key(1))
        self.assertIsNone(agree_on_key(31))

class BarsTest(unittest.TestCase):
    """Bars 1 and 2 are repeated, then bar 3 follows."""

    def setUp(self):
        self.bars = [
            Bar(4.0 * position, "piece", number)
            for position, number in enumerate([1, 2, 1, 2, 3])
        ]

    def frame(self, start: float, change: float, end: float):
        before = find_place(self.bars, start, change)
        after = find_place(self.bars, change, end)

        return frame_change(before, after)

    def test_change_over_a_barline_shows_both_bars(self):
        self.assertEqual(self.frame(2, 4, 6), (1, 2))

    def test_change_inside_a_bar_shows_one_bar(self):
        self.assertEqual(self.frame(4, 6, 8), (2, 2))

    def test_chord_that_lasts_shows_the_next_bar(self):
        self.assertEqual(self.frame(12, 14, 18), (2, 3))

    def test_jump_back_shows_only_the_new_bar(self):
        self.assertEqual(self.frame(6, 8, 10), (1, 1))

    def test_pop_has_no_bars(self):
        self.assertEqual(list_bars({"composer": "Pop"}), [])

if __name__ == "__main__":
    unittest.main()
