"""Overlay the public, validated intel-data vault during a Vercel production build."""
import gzip
from http.client import HTTPException
from io import BytesIO
import json
import os
from pathlib import Path
import re
import tarfile
import time
from urllib.request import Request, urlopen
import zlib

ARCHIVE = "https://codeload.github.com/krish-shahh/ai-intel/tar.gz/refs/heads/intel-data"
ROOT = "ai-intel-intel-data"
VAULT = Path(__file__).resolve().parents[2]
PUBLISHED = re.compile(
    r"WATCHLIST\.md|(?:people|topics|companies)/[a-z0-9][a-z0-9_-]*\.md|"
    r"briefs/[0-9]{4}-[0-9]{2}-[0-9]{2}-(?:morning|evening)\.(?:md|canvas\.json)"
)
MAX_COMPRESSED = 32 * 1024 * 1024
MAX_EXPANDED = 128 * 1024 * 1024


def read_overlay(compressed):
    """Read only known regular files. Never extract archive paths onto disk."""
    with gzip.GzipFile(fileobj=BytesIO(compressed)) as stream:
        raw = stream.read(MAX_EXPANDED + 1)
    if len(raw) > MAX_EXPANDED:
        raise ValueError("Oversized intel-data archive")
    files = {}
    snapshot = False
    with tarfile.open(fileobj=BytesIO(raw), mode="r:") as archive:
        for entry in archive:
            root, _, name = entry.name.partition("/")
            if root != ROOT or ".." in name.split("/") or "\\" in name or name.startswith("/"):
                raise ValueError("Unexpected intel-data archive path")
            if entry.isdir():
                continue
            if not entry.isfile() or entry.issparse():
                raise ValueError("Non-regular intel-data archive member")
            if name == "data/sweep-latest.json" and entry.size:
                snapshot = True
            if not name.startswith("published/"):
                continue
            path = name.removeprefix("published/")
            if not PUBLISHED.fullmatch(path) or path in files or not 0 < entry.size <= 2 * 1024 * 1024:
                raise ValueError(f"Invalid published entry: {path!r}")
            data = archive.extractfile(entry).read()
            text = data.decode("utf-8")
            if not text.strip() or "\x00" in text:
                raise ValueError(f"Empty or binary published file: {path}")
            if path.endswith(".canvas.json") and not isinstance(json.loads(text), dict):
                raise ValueError(f"Invalid canvas: {path}")
            files[path] = data
    # Before the first publication the branch contains only the source snapshot.
    if not snapshot:
        raise ValueError("Missing intel-data snapshot")
    return files


def download():
    for attempt in range(4):
        try:
            request = Request(f"{ARCHIVE}?build={time.time_ns()}", headers={"Cache-Control": "no-cache"})
            with urlopen(request, timeout=30) as response:
                if response.status != 200:
                    raise OSError(f"Codeload returned HTTP {response.status}")
                compressed = response.read(MAX_COMPRESSED + 1)
            if len(compressed) > MAX_COMPRESSED:
                raise ValueError("Oversized intel-data download")
            return read_overlay(compressed)
        except (OSError, HTTPException, EOFError, zlib.error, tarfile.TarError) as error:
            if attempt == 3:
                raise
            print(f"intel-data fetch failed ({error}), retrying", flush=True)
            time.sleep(2 ** (attempt + 1))


def install(vault, files):
    # Validate every destination before making any changes to the build tree.
    for name in files:
        dest = vault / name
        if (not PUBLISHED.fullmatch(name) or vault.is_symlink() or dest.parent.is_symlink()
                or dest.is_symlink() or (dest.exists() and (not dest.is_file() or dest.stat().st_nlink != 1))):
            raise ValueError(f"Unsafe vault destination: {name!r}")
    for name, data in files.items():
        dest = vault / name
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(data)


def main():
    if os.environ.get("VERCEL_ENV") != "production":
        print("Using the checked-out vault for local and preview builds.")
        return
    files = download()
    install(VAULT, files)
    print(f"Loaded {len(files)} published vault files from intel-data.")


if __name__ == "__main__":
    main()
