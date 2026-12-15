"""Regression coverage for the scheduled heartbeat and live edition verification."""

import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

import brief_ops
from datetime import datetime

from brief_ops import heartbeat_target, summary


class HeartbeatTests(unittest.TestCase):
    def check_target(self, hour, utc, expected):
        now = datetime.fromisoformat(utc + "+00:00")
        self.assertEqual(heartbeat_target(f"30 {hour} * * *", now), expected)

    def test_delayed_runs_check_the_last_elapsed_slot(self):
        # GitHub ran the Dec 13 morning check after midnight in New York.
        self.check_target(14, "2026-12-14T05:09:40", "2026-12-13-morning")
        # This one ran after midnight UTC, before midnight in New York.
        self.check_target(14, "2026-12-09T00:51:41", "2026-12-08-morning")
        self.check_target(1, "2026-12-14T16:04:48", "2026-12-13-evening")

    def test_on_time_in_both_seasons(self):
        self.check_target(14, "2026-12-14T14:30", "2026-12-14-morning")
        self.check_target(1, "2027-01-01T01:30", "2026-12-31-evening")
        self.check_target(13, "2026-07-14T13:30", "2026-07-14-morning")
        self.check_target(0, "2026-07-15T00:30", "2026-07-14-evening")

    def test_dst_uses_the_offset_at_the_slot_even_if_the_runner_starts_later(self):
        # The evening checks were due before the overnight clock changes.
        self.check_target(1, "2026-03-08T10:00", "2026-03-07-evening")
        self.check_target(0, "2026-03-08T10:00", None)
        self.check_target(0, "2026-11-01T10:00", "2026-10-31-evening")
        self.check_target(1, "2026-11-01T10:00", None)
        # Morning checks on the same days use the new offset.
        self.check_target(13, "2026-03-08T15:00", "2026-03-08-morning")
        self.check_target(14, "2026-03-08T15:00", None)
        self.check_target(14, "2026-11-01T15:00", "2026-11-01-morning")
        self.check_target(13, "2026-11-01T15:00", None)


class SummaryTests(unittest.TestCase):
    def test_extracts_brief_summary(self):
        for section in (
            "TL;DR\nThe news.",
            "## TL;DR\n\nThe news.",
            "TL;DR: The news.",
            "**TL;DR:** The news.",
            "**TL;DR**\nThe news.",
        ):
            with self.subTest(section=section):
                markdown = f"---\nsession: morning\n---\n\nData age: fresh.\n\n{section}\n\n## The signal\nMore."
                self.assertEqual(summary(markdown), "The news.")

    def test_no_summary(self):
        self.assertEqual(summary("Data age: fresh.\n\n## The signal\nMore."), "")


class RecoveryTests(unittest.TestCase):
    base = "2026-12-15-morning"
    link = f"https://ai-krish.vercel.app/briefs/{base}"

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(tmp.name)
        self.addCleanup(patch.stopall)
        # Simulated failures must not create real GitHub Actions error annotations.
        patch("brief_ops.print").start()
        self.url = patch("brief_ops.urlopen").start()
        self.sleep = patch("brief_ops.time.sleep").start()
        self.state = Path(f"state/{self.base}.json")
        self.brief = Path(f"briefs/{self.base}.md")
        self.brief.parent.mkdir()
        self.brief.write_text("TL;DR\nBrief text.", encoding="utf-8")

    def page(self, status=200, markup=None):
        response = io.BytesIO((markup or f'<article data-brief-id="{self.base}">').encode())
        response.status = status
        response.geturl = lambda: self.link
        return response

    def test_waits_for_exact_rendered_marker_and_preserves_verification(self):
        redirected = self.page()
        redirected.geturl = lambda: "https://ai-krish.vercel.app/"
        self.url.side_effect = [
            HTTPError(self.link, 404, "missing", {}, None),
            self.page(markup=f'<script>data-brief-id="{self.base}"</script>'),
            self.page(markup='<article data-brief-id="2026-12-14-morning">'),
            redirected,
            self.page(),
            self.page(),
        ]
        brief_ops.verify(self.base, heartbeat=False)
        self.assertEqual(self.sleep.call_count, 4)
        state = json.loads(self.state.read_text())
        self.assertIsNotNone(datetime.fromisoformat(state["verified_at"]).tzinfo)
        self.assertEqual(state["url"], self.link)
        self.assertEqual(state["summary"], "Brief text.")
        brief_ops.verify(self.base, heartbeat=True)
        self.assertEqual(self.url.call_count, 6)
        self.assertEqual(json.loads(self.state.read_text()), state)

    def assert_failed_check(self, reason):
        with self.assertRaises(SystemExit) as error:
            brief_ops.verify(self.base, heartbeat=True)
        self.assertNotEqual(error.exception.code, 0)
        state = json.loads(self.state.read_text())
        self.assertEqual(state["verification_error"], reason)
        self.assertTrue({"verified_at", "url", "summary"}.isdisjoint(state))
        self.assertEqual(state["published_at"], "2026-12-15T14:06:00+00:00")

    def seed_verified_state(self):
        self.state.parent.mkdir()
        self.state.write_text(json.dumps({
            "published_at": "2026-12-15T14:06:00+00:00",
            "verified_at": "2026-12-15T14:09:00+00:00",
            "url": self.link,
            "summary": "Brief text.",
        }))

    def test_missing_or_blank_brief_clears_previous_verification(self):
        self.seed_verified_state()
        self.brief.unlink()
        self.assert_failed_check("MISSING")
        self.brief.write_text("   ")
        self.assert_failed_check("MISSING")
        self.url.assert_not_called()

    def test_offline_clears_previous_verification_and_recovers(self):
        self.seed_verified_state()
        self.url.side_effect = [self.page(503), TimeoutError(), self.page(markup="Wrong page"), self.page()]
        self.assert_failed_check("OFFLINE")
        self.assertEqual(self.sleep.call_count, 2)
        brief_ops.verify(self.base, heartbeat=True)
        state = json.loads(self.state.read_text())
        self.assertNotIn("verification_error", state)
        self.assertEqual(state["url"], self.link)
        self.assertEqual(state["summary"], "Brief text.")
        self.assertIn("verified_at", state)


if __name__ == "__main__":
    unittest.main()
