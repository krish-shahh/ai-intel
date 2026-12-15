"""Offline contract tests for the cloud brief publisher."""
import json
import os
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from publish import main, render


class PublishTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "main"
        self.published = Path(temp.name) / "published"
        self.base = "2026-12-15-morning"
        self.url = "https://example.com/news"
        self.packet = {
            "generated_at": "2026-12-15T13:20:00+00:00",
            "items": [{"url": self.url, "source": "news"}],
        }
        self.submission = {
            "generated_at": self.packet["generated_at"],
            "tldr": "Sam Altman announced a research project.",
            "stories": [{
                "heading": "A research project",
                "text": "Sam Altman announced a new research project on Tuesday.",
                "urls": [self.url],
                "entities": ["people/sama"],
            }],
            "notes": [{
                "entity": "people/sama",
                "text": "Announced the research project.",
                "url": self.url,
            }],
        }
        self.entity = "people/sama.md"
        for folder in (self.root, self.published):
            (folder / "people").mkdir(parents=True)
            (folder / self.entity).write_text("---\nname: Sam Altman\n---\n\n## Recent\n\n- Original entry.\n")
        self.previous = (self.published / self.entity).read_text() + "\n- Previous cloud update.\n"
        (self.published / self.entity).write_text(self.previous)

    def render(self):
        return render(self.base, self.submission, self.packet, self.root, self.published)

    def test_brief_metadata_and_source(self):
        files = self.render()
        path = f"briefs/{self.base}.md"
        intro, metadata, body = files[path].split("---", 2)
        self.assertFalse(intro.strip())
        self.assertIn("date: 2026-12-15", metadata)
        self.assertIn("session: morning", metadata)
        self.assertIn("people: [sama]", metadata)
        self.assertIn(self.submission["tldr"], body)
        self.assertIn(self.submission["stories"][0]["text"], body)
        self.assertIn(self.url, body)
        self.assertFalse((self.published / path).exists())

    def test_notes_preserve_previous_overlay_and_leave_input_untouched(self):
        wiki = self.render()[self.entity]
        self.assertIn("Previous cloud update.", wiki)
        self.assertIn("Original entry.", wiki)
        self.assertIn(self.submission["notes"][0]["text"], wiki)
        self.assertIn(self.url, wiki)
        self.assertEqual((self.published / self.entity).read_text(), self.previous)

    def test_rejects_unknown_and_missing_sources(self):
        for urls in ([], ["https://example.com/unseen"], [self.url, "https://example.com/unseen"]):
            with self.subTest(urls=urls), self.assertRaises(ValueError):
                self.submission["stories"][0]["urls"] = urls
                self.render()

    def test_rejects_unsafe_entity_paths(self):
        for field, key, value in (
            ("stories", "entities", ["people/../people/sama"]),
            ("notes", "entity", "../main/people/sama"),
        ):
            item = self.submission[field][0]
            original = item[key]
            item[key] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.render()
            item[key] = original

    def test_rejects_other_snapshot(self):
        self.submission["generated_at"] = "2026-12-15T13:21:00+00:00"
        with self.assertRaises(ValueError):
            self.render()

    def test_rejects_stale_snapshot_even_when_timestamps_match(self):
        self.packet["generated_at"] = self.submission["generated_at"] = "2026-12-14T13:20:00+00:00"
        with self.assertRaises(ValueError):
            self.render()


    def test_rejection_repair_and_idempotent_replay(self):
        original = Path.cwd()
        self.addCleanup(os.chdir, original)
        os.chdir(self.root)
        for name in ("_intel/inbox", "_intel/data"):
            Path(name).mkdir(parents=True)
        Path("_intel/data/packet.json").write_text(json.dumps(self.packet))
        Path("_intel/data/context.json").write_text("{}")
        inbox = Path(f"_intel/inbox/{self.base}.json")
        inbox.write_text("not json")
        state = Path(f"_intel/state/{self.base}.json")
        with patch.dict(os.environ, SCHEDULE="", SESSION="morning", BRIEF_DATE="2026-12-15",
                        GITHUB_OUTPUT="outputs"):
            with self.assertRaises(ValueError):
                main()
            self.assertIn("validation_error", json.loads(state.read_text()))
            inbox.with_suffix(".retry.json").write_text(json.dumps(self.submission))
            main()
            meta = json.loads(state.read_text())
            self.assertNotIn("validation_error", meta)
            self.assertIn("published_at", meta)
            self.assertIn("deploy=true", Path("outputs").read_text())
            with patch("brief_ops.live", return_value=False) as live:
                main()
                live.assert_called_once()
                self.assertTrue(Path("outputs").read_text().endswith("deploy=true\n"))
                live.return_value = True
                main()
                self.assertTrue(Path("outputs").read_text().endswith("deploy=false\n"))
            state.write_text(json.dumps(dict(meta, verified_at="2026-12-15T14:09:00+00:00")))
            with patch("brief_ops.live", return_value=False) as live:
                main()
                live.assert_not_called()
            self.assertTrue(Path("outputs").read_text().endswith("deploy=false\n"))
            self.assertEqual(Path("_intel/published/people/sama.md").read_text().count("research project"), 1)


if __name__ == "__main__":
    unittest.main()
