"""English GKG fallback for the rate-limited GDELT DOC service.

The last column contains GDELT's extracted page metadata:
https://blog.gdeltproject.org/new-gkg-2-0-article-metadata-fields/
"""
from datetime import datetime, timedelta, timezone
import html
from http.client import HTTPException
from io import BytesIO
import re
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import BadZipFile, ZipFile

BASE = "https://data.gdeltproject.org/gdeltv2/"
MAX_DOWNLOAD = 16 * 1024 * 1024
MAX_EXPANDED = 64 * 1024 * 1024
STAMP = "%Y%m%d%H%M%S"
TECH = re.compile(
    r"\b(?:AI|artificial intelligence|machine learning|LLMs?|large language models?|"
    r"OpenAI|ChatGPT|Anthropic|Claude Code|DeepMind|Nvidia|GPUs?|semiconductors?|"
    r"data[- ]?cent(?:er|re)s?|robotics|cybersecurity|ransomware)\b", re.I
)


def download(name, limit):
    with urlopen(BASE + name, timeout=12) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("GDELT download exceeds limit")
    return data


def timestamp(value):
    return datetime.strptime(value, STAMP).replace(tzinfo=timezone.utc)


def entries(payload, cutoff):
    with ZipFile(BytesIO(payload)) as archive:
        members = archive.infolist()
        if (len(members) != 1 or members[0].file_size > MAX_EXPANDED
                or not re.fullmatch(r"\d{14}\.gkg\.csv", members[0].filename)):
            raise ValueError("Unexpected GKG archive")
        with archive.open(members[0]) as rows:
            for line in rows:
                fields = line.decode("utf-8", "replace").rstrip("\r\n").split("\t", 26)
                if len(fields) != 27 or fields[2] != "1" or "-T" in fields[0]:
                    continue  # Web articles only, excluding translated records.
                title = re.search(r"<PAGE_TITLE>(.*?)</PAGE_TITLE>", fields[-1])
                if not title:
                    continue
                text = " ".join(html.unescape(title[1]).split())
                if not TECH.search(text):
                    continue
                url = fields[4].strip()
                precise = re.search(r"<PAGE_PRECISEPUBTIMESTAMP>(\d{14})</PAGE_PRECISEPUBTIMESTAMP>", fields[-1])
                try:
                    date = timestamp(precise[1] if precise else fields[1])
                    parsed = urlsplit(url)
                except ValueError:
                    continue
                if (date < cutoff or parsed.scheme not in ("https", "http") or not parsed.hostname
                        or parsed.username is not None or re.search(r"\s", url)):
                    continue
                yield dict(source="gdelt", source_id=url, title=text, url=url,
                           published_at=date.isoformat(), domain=parsed.hostname,
                           language="English", feed="gkg")


def collect(cutoff):
    """Read up to three recent batches, retaining the newest unique headlines."""
    manifest = download("lastupdate.txt", 4096).decode("ascii")
    match = re.search(r"\bhttps?://data\.gdeltproject\.org/gdeltv2/(\d{14})\.gkg\.csv\.zip(?:\s|$)", manifest)
    if not match:
        raise ValueError("Missing GKG batch in lastupdate.txt")
    latest = timestamp(match[1])
    records = []
    errors = []
    succeeded = False
    for index in range(3):
        batch = latest - timedelta(minutes=15 * index)
        if batch < cutoff:
            break
        try:
            payload = download(batch.strftime(STAMP) + ".gkg.csv.zip", MAX_DOWNLOAD)
            records.extend(list(entries(payload, cutoff)))
            succeeded = True
        except (OSError, HTTPException, BadZipFile, ValueError) as error:
            # A missing/corrupt quarter-hour file should not hide the others.
            errors.append(error)
    if errors and not succeeded:
        raise errors[-1]
    seen_urls, seen_titles, result = set(), set(), []
    for row in sorted(records, key=lambda r: r["published_at"], reverse=True):
        url = row["url"].split("#", 1)[0].rstrip("/")
        title = row["title"].casefold()
        if url in seen_urls or title in seen_titles:
            continue
        seen_urls.add(url)
        seen_titles.add(title)
        result.append(row)
        if len(result) == 75:
            break
    return result
