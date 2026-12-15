"""Regression coverage for the scheduled heartbeat and ntfy brief text."""

import io
import json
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


if __name__ == "__main__":
    unittest.main()
