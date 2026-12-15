"""Deterministic tests for the English Global Knowledge Graph adapter."""
from datetime import datetime, timezone
from io import BytesIO
from unittest import TestCase
from unittest.mock import patch
from zipfile import BadZipFile, ZipFile

import gdelt_feed as feed

MANIFEST = b"123 abc http://data.gdeltproject.org/gdeltv2/20261215000000.gkg.csv.zip\n"
CUTOFF = datetime(2026, 12, 14, 22, tzinfo=timezone.utc)


def row(url, title, date="20261214234500", precise=None, translated=False):
    fields = [""] * 27
    fields[0] = date + ("-T1" if translated else "-1")
    fields[1], fields[2], fields[4] = date, "1", url
    if title:
        fields[-1] = f"<PAGE_TITLE>{title}</PAGE_TITLE>"
    if precise:
        fields[-1] += f"<PAGE_PRECISEPUBTIMESTAMP>{precise}</PAGE_PRECISEPUBTIMESTAMP>"
    return "\t".join(fields) + "\n"


def archive(*rows):
    buffer = BytesIO()
    with ZipFile(buffer, "w") as zipped:
        zipped.writestr("20261214234500.gkg.csv", "".join(rows))
    return buffer.getvalue()


class GdeltFeedTests(TestCase):
    def test_uses_only_fresh_english_web_titles_with_direct_urls(self):
        data = archive(
            row("https://example.org/ai", "AI &amp; robots", precise="20261214231202"),
            row("https://example.org/ai-search", None),
            row("https://example.org/ai-tag", "Market update"),
            row("https://example.org/old", "New AI launch", precise="20261213181500"),
            row("https://example.org/translated", "AI news", translated=True),
            row("javascript:bad", "AI report"),
            row("https://example.org/baddate", "AI report", date="invalid"),
        )
        articles = list(feed.entries(data, CUTOFF))
        self.assertEqual(len(articles), 1)
        self.assertEqual(articles[0]["title"], "AI & robots")
        self.assertEqual(articles[0]["url"], "https://example.org/ai")
        self.assertEqual(articles[0]["published_at"], "2026-12-14T23:12:02+00:00")

    @patch("gdelt_feed.download")
    def test_crosses_midnight_skips_bad_batch_and_deduplicates(self, download):
        download.side_effect = [
            MANIFEST,
            archive(row("https://one.example/a", "New semiconductor model")),
            b"bad zip",
            archive(row("https://two.example/b", "New semiconductor model", "20261214233000"),
                    row("https://one.example/a#anchor", "AI update", "20261214233000"),
                    row("https://three.example/c", "GPU costs", "20261214233000")),
        ]
        self.assertEqual([r["url"] for r in feed.collect(CUTOFF)],
                         ["https://one.example/a", "https://three.example/c"])
        self.assertEqual([c.args[0] for c in download.call_args_list],
                         ["lastupdate.txt", "20261215000000.gkg.csv.zip",
                          "20261214234500.gkg.csv.zip", "20261214233000.gkg.csv.zip"])

    @patch("gdelt_feed.download")
    def test_result_limit_and_failed_batches(self, download):
        data = archive(*(row(f"https://example.org/{i}", f"AI project {i}") for i in range(100)))
        download.side_effect = [MANIFEST, data, data, data]
        self.assertEqual(len(feed.collect(CUTOFF)), 75)
        download.side_effect = [MANIFEST, b"bad", b"bad", b"bad"]
        with self.assertRaises(BadZipFile):
            feed.collect(CUTOFF)

    def test_enforces_download_and_expansion_limits(self):
        with patch("gdelt_feed.urlopen", return_value=BytesIO(b"too large")):
            with self.assertRaises(ValueError):
                feed.download("lastupdate.txt", 4)
        with patch("gdelt_feed.MAX_EXPANDED", 16):
            with self.assertRaises(ValueError):
                list(feed.entries(archive(row("https://example.org/a", "AI headline")), CUTOFF))
