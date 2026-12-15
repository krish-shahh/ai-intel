"""Regression coverage for the scheduled heartbeat and ntfy brief text."""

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


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.url = patch("brief_ops.urlopen").start()
        self.sleep = patch("brief_ops.time.sleep").start()
        patch.dict("os.environ", NTFY_TOPIC="test-topic").start()
        self.addCleanup(patch.stopall)

    def test_retries_transient_errors_and_checks_receipt(self):
        self.url.side_effect = [
            TimeoutError(), HTTPError("url", 503, "down", {}, None),
            io.BytesIO(b'{"event":"message","topic":"test-topic","id":"abc"}'),
        ]
        brief_ops.send("Title", "Body", priority=4)
        self.assertEqual(self.sleep.call_count, 2)
        request = self.url.call_args.args[0]
        self.assertEqual(json.loads(request.data), {
            "topic": "test-topic", "title": "Title", "message": "Body", "priority": 4,
        })

    def test_permanent_rejection_fails_immediately(self):
        self.url.side_effect = HTTPError("url", 403, "forbidden", {}, None)
        with self.assertRaises(HTTPError):
            brief_ops.send("Title", "Body")
        self.sleep.assert_not_called()

    def test_bounded_retries(self):
        self.url.side_effect = HTTPError("url", 429, "busy", {"Retry-After": "5"}, None)
        with self.assertRaises(HTTPError):
            brief_ops.send("Title", "Body")
        self.assertEqual(self.url.call_count, 3)
        self.sleep.assert_called_with(5)

    def test_unacknowledged_message_fails(self):
        self.url.return_value = io.BytesIO(b'{"error":"failed"}')
        with self.assertRaises(RuntimeError):
            brief_ops.send("Title", "Body")

    @patch.dict("os.environ", NTFY_TOKEN="example")
    def test_optional_token_is_only_attached_to_original_request(self):
        self.url.return_value = io.BytesIO(b'{"event":"message","topic":"test-topic","id":"abc"}')
        self.assertEqual(brief_ops.send("Title", "Body"), "abc")
        request = self.url.call_args.args[0]
        self.assertEqual(request.get_header("Authorization"), "Bearer example")
        self.assertNotIn("Authorization", request.headers)
        self.assertNotIn(b"example", request.data)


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
        self.send = patch("brief_ops.send", return_value="receipt").start()
        self.receipt = Path(f"state/{self.base}.json")
        self.brief = Path(f"briefs/{self.base}.md")
        self.brief.parent.mkdir()
        self.brief.write_text("TL;DR\nBrief text.", encoding="utf-8")

    def page(self, status=200, markup=None):
        response = io.BytesIO((markup or f'<article data-brief-id="{self.base}">').encode())
        response.status = status
        response.geturl = lambda: self.link
        return response

    def test_waits_for_exact_rendered_marker_and_deduplicates_reruns(self):
        self.url.side_effect = [
            HTTPError(self.link, 404, "missing", {}, None),
            self.page(markup=f'<script>data-brief-id="{self.base}"</script>'),
            self.page(markup='<article data-brief-id="2026-12-14-morning">'),
            self.page(),
        ]
        brief_ops.deliver(self.base, heartbeat=False)
        brief_ops.deliver(self.base, heartbeat=False)
        self.assertEqual(self.sleep.call_count, 3)
        self.send.assert_called_once_with(f"ai-intel · {self.base}", f"Brief text.\n\n{self.link}", click=self.link)
        self.assertEqual(json.loads(self.receipt.read_text())["notification_id"], "receipt")

    def test_heartbeat_reports_missing_once_and_recovers(self):
        self.brief.unlink()
        for _ in range(2):
            with self.assertRaises(SystemExit):
                brief_ops.deliver(self.base, heartbeat=True)
        self.url.assert_not_called()
        self.send.assert_called_once()
        self.brief.write_text("Brief returned.")
        self.url.side_effect = [self.page(), self.page()]
        brief_ops.deliver(self.base, heartbeat=True)
        brief_ops.deliver(self.base, heartbeat=True)
        self.assertEqual(self.send.call_count, 2)
        self.assertEqual(self.url.call_count, 2)
        state = json.loads(self.receipt.read_text())
        self.assertEqual(state["alerts"]["MISSING"], "receipt")
        self.assertEqual(state["notification_id"], "receipt")

    def test_deployment_error_even_after_delivery(self):
        self.receipt.parent.mkdir()
        self.receipt.write_text('{"notification_id":"previous","generation":"ok"}')
        self.url.side_effect = [self.page(503), TimeoutError(), self.page(markup="Wrong page")]
        with self.assertRaises(SystemExit):
            brief_ops.deliver(self.base, heartbeat=True)
        self.assertEqual(self.sleep.call_count, 2)
        self.assertIn("OFFLINE", self.send.call_args.args[0])
        state = json.loads(self.receipt.read_text())
        self.assertEqual(state["notification_id"], "previous")
        self.assertEqual(state["generation"], "ok")

    def test_rejected_push_does_not_prevent_recovery(self):
        self.url.side_effect = [self.page(), self.page()]
        self.send.side_effect = [RuntimeError("bad receipt"), "recovered"]
        with self.assertRaises(RuntimeError):
            brief_ops.deliver(self.base, heartbeat=False)
        self.assertFalse(self.receipt.exists())
        brief_ops.deliver(self.base, heartbeat=True)
        self.assertEqual(json.loads(self.receipt.read_text())["notification_id"], "recovered")

    def test_legacy_dates_never_send_retroactive_pushes(self):
        legacy = "2026-12-14-evening"
        with self.assertRaises(SystemExit):
            brief_ops.deliver(legacy, heartbeat=True)
        self.brief.rename(f"briefs/{legacy}.md")
        with patch("brief_ops.live", return_value=True):
            brief_ops.deliver(legacy, heartbeat=True)
        self.send.assert_not_called()


if __name__ == "__main__":
    unittest.main()
