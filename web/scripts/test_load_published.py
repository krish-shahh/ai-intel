from io import BytesIO
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import load_published as loader


def archive(entries, snapshot=True):
    out = BytesIO()
    with tarfile.open(fileobj=out, mode="w:gz") as tar:
        if snapshot:
            entries = [("data/sweep-latest.json", b"{}"), *entries]
        for path, data in entries:
            info = tarfile.TarInfo(f"{loader.ROOT}/{path}")
            if data is None:
                info.type = tarfile.SYMTYPE
                info.linkname = "outside"
                tar.addfile(info)
            else:
                info.size = len(data)
                tar.addfile(info, BytesIO(data))
    return out.getvalue()


class OverlayTests(unittest.TestCase):
    def test_download_and_install_only_published_files(self):
        expected = {
            "WATCHLIST.md": b"Updated",
            "briefs/2026-12-15-morning.md": b"News",
            "briefs/2026-12-15-morning.canvas.json": b'{"version":2}',
            "people/a_b.md": b"Person",
            "topics/a-b.md": b"Topic",
            "companies/c.md": b"Company",
        }
        entries = [(f"published/{path}", data) for path, data in expected.items()]
        entries += [("state/latest.json", b"{}"), ("README.md", b"ignored")]
        response = BytesIO(archive(entries))
        response.status = 200
        with TemporaryDirectory() as tmp, patch.object(loader, "VAULT", Path(tmp)), \
                patch.dict("os.environ", VERCEL_ENV="production"), \
                patch.object(loader, "urlopen", return_value=response):
            (Path(tmp) / "WATCHLIST.md").write_text("Original")
            loader.main()
            actual = {str(p.relative_to(tmp)): p.read_bytes() for p in Path(tmp).rglob("*") if p.is_file()}
            self.assertEqual(actual, expected)

    def test_refuses_traversal_symlinks_duplicates_and_code(self):
        valid = ("published/people/a.md", b"Person")
        for entry in [
            ("published/../.env", b"bad"),
            ("published/people/../../web/package.json", b"bad"),
            ("published/people/a.md", None),
            ("published/web/package.json", b"{}"),
            ("published/briefs/2026-12-15-evening.canvas.json", b"not json"),
            ("published/people/b.md", b""),
            valid,
        ]:
            with self.subTest(entry=entry), self.assertRaises(ValueError):
                loader.read_overlay(archive([valid, entry]))

    def test_refuses_destination_symlinks_before_writing(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "topics").symlink_to(root, target_is_directory=True)
            (root / "WATCHLIST.md").symlink_to(root / "target")
            for name in ["topics/a.md", "WATCHLIST.md"]:
                with self.assertRaises(ValueError):
                    loader.install(root, {"people/p.md": b"First", name: b"Second"})
                self.assertFalse((root / "people").exists())
                self.assertFalse((root / "target").exists())

    def test_bootstrap_requires_snapshot(self):
        self.assertEqual(loader.read_overlay(archive([])), {})
        with self.assertRaises(ValueError):
            loader.read_overlay(archive([], snapshot=False))

    def test_normal_local_and_preview_builds_do_not_download(self):
        with patch.object(loader, "download") as fetch:
            for env in ("", "development", "preview"):
                with patch.dict("os.environ", VERCEL_ENV=env):
                    loader.main()
            fetch.assert_not_called()

    def test_production_fails_closed_after_bounded_retries(self):
        with patch.dict("os.environ", VERCEL_ENV="production"), \
                patch.object(loader.time, "sleep") as sleep, \
                patch.object(loader, "urlopen", side_effect=TimeoutError("down")) as fetch, \
                patch.object(loader, "install") as install:
            with self.assertRaises(TimeoutError):
                loader.main()
            self.assertEqual(fetch.call_count, 4)
            self.assertEqual(sleep.call_count, 3)
            install.assert_not_called()
