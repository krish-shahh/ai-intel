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


    def test_live_x_posts_come_before_cached_posts(self):
        cached = sweep.record("x", "1", "Cached", "https://x.com/a/status/1", cached=True)
        live = sweep.record("x", "2", "Live", "https://x.com/a/status/2")
        packet = sweep.make_packet({"items": [cached, live]})
        self.assertEqual(packet["items"][0]["id"], live["id"])
        self.assertTrue(packet["items"][1]["cached"])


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
    def test_reddit_stops_immediately_on_archive_denial(self, request, sleep, oauth):
        request.side_effect = HTTPError("https://www.reddit.com", 403, "", {}, None)
        result = sweep.collect_source("reddit", lambda: sweep.fetch_reddit(0), NOW, {}, [])
        self.assertEqual(result, ([], "failed", 1))
        self.assertEqual(request.call_count, 1)

    @patch("sweep.SUBREDDITS", ["LocalLLaMA"])
    @patch("sweep.reddit_oauth_token", return_value=None)
    @patch("sweep.fetch_json")
    def test_archive_uses_original_links_and_only_recent_public_headlines(self, fetch, oauth):
        row = dict(id="abc123", title="Local models", created_utc=1000, subreddit="LocalLLaMA",
                   selftext="archived body")
        fetch.return_value = {"data": [row, dict(row, created_utc=200), dict(row, title="[removed]"),
                                       dict(row, subreddit="other"), dict(row, id="../bad")]}
        items = sweep.fetch_reddit(900)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["url"], "https://www.reddit.com/r/LocalLLaMA/comments/abc123/")
        self.assertEqual(items[0]["summary"], "")
        self.assertIn("arctic-shift", fetch.call_args.args[0])

    @patch("sweep.tracked_handles", return_value=["sama"])
    def test_x_cache_preserves_dates_and_filters_untracked_and_old_posts(self, tracked):
        current = dict(source="x", author="sama", url="https://x.com/sama/status/1",
                       published_at=NOW.isoformat())
        old = dict(current, published_at=(NOW-timedelta(hours=16)).isoformat(), url="old")
        other = dict(current, author="other", url="other")
        rows = sweep.recent_x([old, other, current, current], NOW-timedelta(hours=14), NOW, [])
        self.assertEqual(rows, [dict(current, cached=True)])
        self.assertEqual(sweep.recent_x([current], NOW-timedelta(hours=14), NOW, [current]), [])

    @patch("sweep.shutil.which", return_value="rsrc")
    @patch("sweep.tracked_handles", return_value=["sama"])
    @patch("sweep.time.sleep")
    @patch("sweep.subprocess.run")
    def test_x_retries_upstream_404_once_and_keeps_partial_results(self, run, sleep, tracked, binary):
        failure = Mock(returncode=1, stdout=json.dumps({"error": {"message": "HTTP 404"}}))
        post = dict(url="https://x.com/sama/status/1", published_at=NOW.isoformat(), text="A post")
        partial = Mock(returncode=1, stdout=json.dumps({"items": [post], "error": {"message": "HTTP 500"}}))
        run.side_effect = [failure, partial]
        rows, status, errors = sweep.collect_source("x", lambda: sweep.fetch_x(NOW), NOW, {}, [])
        self.assertEqual((len(rows), status, errors), (1, "partial", 1))
        sleep.assert_called_once_with(60)

    @patch("sweep.time.sleep")
    @patch("sweep.gdelt_feed.collect")
    @patch("sweep.urllib.request.urlopen")
    def test_gdelt_rate_limit_uses_bulk_after_bounded_backoff(self, get, bulk, sleep):
        url = "https://api.gdeltproject.org/api/v2/doc/doc"
        get.side_effect = [HTTPError(url, 429, "", {"Retry-After": "12"}, None),
                           HTTPError(url, 429, "", {}, None)]
        bulk.return_value = [dict(source="gdelt", source_id="1", title="AI", url="https://example.org",
                                  published_at=NOW.isoformat(), feed="gkg")]
        rows, status, errors = sweep.collect_source("gdelt", lambda: sweep.fetch_gdelt(NOW), NOW, {}, [])
        self.assertEqual((rows[0]["feed"], status, errors), ("gkg", "partial", 1))
        sleep.assert_called_once_with(12)

    @patch("sweep.time.sleep")
    @patch("sweep.urllib.request.urlopen")
    def test_archive_timeout_backs_off_but_invalid_request_does_not(self, get, sleep):
        url = "https://arctic-shift.photon-reddit.com/api/posts/search"
        get.side_effect = [
            HTTPError(url, 422, "", {}, io.BytesIO(b'{"error":"Timeout. Maybe slow down a bit"}')),
            io.BytesIO(b"[]"),
            HTTPError(url, 422, "", {}, io.BytesIO(b'{"error":"Invalid field"}')),
        ]
        self.assertEqual(sweep.collect_source("reddit", lambda: sweep.fetch_json(url), NOW, {}, []),
                         ([], "empty", 0))
        self.assertIsNone(sweep.fetch_json(url))
        sleep.assert_called_once_with(8)

    @patch("sweep.SUBREDDITS", list("ABCDE"))
    @patch("sweep.time.sleep")
    @patch("sweep.fetch_json")
    def test_archive_does_not_abandon_healthy_communities_after_scattered_failures(self, fetch, sleep):
        sweep._failures.clear()
        fetch.side_effect = [None, {"data": []}, None, None, {"data": []}]
        sweep.reddit_archive(0)
        self.assertEqual(fetch.call_count, 5)
