"""Offline coverage of source collection, scheduling, and cloud input."""
from collections import Counter
from datetime import datetime, timedelta, timezone
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError

import sweep


NOW = datetime(2026, 12, 14, 13, 35, tzinfo=timezone.utc)


class BackupTests(unittest.TestCase):
    def test_window_follows_new_york_and_skips_fresh_data(self):
        for slot in ("2026-12-14T13:35", "2026-12-15T00:35", "2026-07-14T12:35", "2026-07-14T23:35"):
            now = datetime.fromisoformat(slot + "+00:00")
            self.assertTrue(sweep.backup_due(now, {}))
            self.assertFalse(sweep.backup_due(now, {"generated_at": (now - timedelta(minutes=20)).isoformat()}))
        self.assertFalse(sweep.backup_due(NOW + timedelta(hours=1), {}))
        self.assertFalse(sweep.backup_due(NOW - timedelta(hours=1), {}))


class PacketTests(unittest.TestCase):
    def test_bounded_packet_carries_rare_feeds_and_original_links(self):
        rows = [
            sweep.record("newsapi", i, "Headline", f"https://example.com/{i}", NOW.isoformat(),
                         "é" * 800, delayed_hours=24, jev={"recommended": True})
            for i in range(1, 101)
        ]
        rows.extend(sweep.record("rss", i, "Headline", f"https://example.org/{i}", summary="🚀" * 800)
                    for i in range(1, 101))
        rows.append(sweep.record("x", "42", "Statement", "https://x.com/a/status/42", author="a", reposted_by="b"))
        raw = sweep.encode_packet({"items": rows, "generated_at": NOW.isoformat()})
        self.assertLess(len(raw.encode()), 45000)
        packet = json.loads(raw)
        count = Counter(row["source"] for row in packet["items"])
        self.assertEqual(count["newsapi"], 6)
        self.assertGreater(count["rss"], 1)
        self.assertEqual(count["x"], 1)
        self.assertEqual(packet["items"][0]["delayed_hours"], 24)
        self.assertTrue(packet["items"][0]["jev"]["recommended"])
        self.assertEqual(packet["items"][2]["reposted_by"], "b")
        self.assertEqual(packet["items"][2]["url"], rows[-1]["url"])
        self.assertEqual(packet["items"][2]["id"], rows[-1]["id"])


class HealthTests(unittest.TestCase):
    @patch.dict("os.environ", {"NEWSAPI_KEY": "dummy"})
    def test_failed_fetch_does_not_poison_twelve_hour_cache(self):
        history = {}
        unavailable = Mock(side_effect=OSError())
        self.assertEqual(sweep.collect_source("newsapi", unavailable, NOW, history, []), ([], "failed", 1))
        self.assertNotIn("newsapi", history)
        row = {"source": "newsapi"}
        self.assertEqual(sweep.collect_source("newsapi", lambda: [row], NOW, history, []), ([row], "ok", 0))
        self.assertEqual(sweep.collect_source("newsapi", unavailable, NOW, history, [row]), ([row], "cached", 0))
        unavailable.assert_called_once()

    @patch("sweep.time.sleep")
    @patch("sweep.urllib.request.urlopen")
    def test_retries_temporary_http_errors_but_not_forbidden(self, request, sleep):
        url = "https://example.org/archive?apiKey=private"
        request.side_effect = [HTTPError(url, 503, "", {}, None), io.BytesIO(b"[]"),
                               HTTPError(url, 403, "", {}, None)]
        with patch("sys.stdout", new_callable=io.StringIO) as output:
            self.assertEqual(sweep.collect_source("rss", lambda: sweep.fetch_json(url), NOW, {}, []),
                             ([], "empty", 0))
            def partial():
                sweep.fetch_json(url)
                return [1]
            self.assertEqual(sweep.collect_source("rss", partial, NOW, {}, []), ([1], "partial", 1))
            self.assertNotIn("private", output.getvalue())
        sleep.assert_called_once()
        self.assertEqual(request.call_count, 3)

    def test_no_current_items_preserves_both_previous_files(self):
        with tempfile.TemporaryDirectory() as tmp, patch("sweep.load_local_env"), \
                patch("sys.argv", ["sweep.py", "--data-dir", tmp]), \
                patch("sweep.collect_source", return_value=([], "empty", 0)), \
                patch.dict("os.environ", {"GITHUB_STEP_SUMMARY": ""}):
            for name in ("sweep-latest.json", "packet.json"):
                Path(tmp, name).write_text('{"items":[]}')
            with self.assertRaises(SystemExit):
                sweep.main()
            for name in ("sweep-latest.json", "packet.json"):
                self.assertEqual(Path(tmp, name).read_text(), '{"items":[]}')

    def test_arxiv_receives_the_same_cutoff_as_rss(self):
        def only_arxiv(source, adapter, now, history, previous):
            if source in ("arxiv", "rss"):
                adapter()
            return [], "empty", 0
        with tempfile.TemporaryDirectory() as tmp, patch("sweep.load_local_env"), \
                patch("sys.argv", ["sweep.py", "--data-dir", tmp]), \
                patch("sweep.collect_source", side_effect=only_arxiv), \
                patch("sweep.fetch_arxiv", autospec=True) as arxiv, \
                patch("sweep.fetch_rss", autospec=True) as rss, \
                patch.dict("os.environ", {"GITHUB_STEP_SUMMARY": ""}):
            with self.assertRaises(SystemExit):
                sweep.main()
            arxiv.assert_called_once_with(rss.call_args.args[0])

    @patch("sweep.reddit_oauth_token", return_value=None)
    @patch("sweep.time.sleep")
    @patch("sweep.urllib.request.urlopen")
    def test_reddit_stops_after_repeated_denials(self, request, sleep, oauth):
        request.side_effect = HTTPError("https://www.reddit.com", 403, "", {}, None)
        result = sweep.collect_source("reddit", lambda: sweep.fetch_reddit(0), NOW, {}, [])
        self.assertEqual(result, ([], "failed", 3))
        self.assertEqual(request.call_count, 3)
