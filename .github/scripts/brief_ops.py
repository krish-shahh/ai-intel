"""Shared heartbeat and ntfy delivery for published briefs."""
import argparse
from datetime import datetime, timedelta, timezone
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
BRIEF = r"\d{4}-\d{2}-\d{2}-(morning|evening)"


def heartbeat_target(schedule, now):
    # GitHub supplies the cron expression but no nominal execution timestamp.
    # Find its latest elapsed UTC slot, then evaluate DST at that instant.
    minute, hour, *_ = schedule.split()
    now = now.astimezone(timezone.utc)
    slot = now.replace(hour=int(hour), minute=int(minute), second=0, microsecond=0)
    if slot > now:
        slot -= timedelta(days=1)
    local = slot.astimezone(NY)
    session = {9: "morning", 20: "evening"}.get(local.hour)
    return f"{local.date()}-{session}" if session else None


def summary(markdown):
    lines = iter(markdown.splitlines())
    for line in lines:
        match = re.match(r"^\s*#*\s*\**TL;DR\b[\s*:\-–—]*(.*)", line, re.I)
        if match:
            text = match[1].strip() or next((s.strip() for s in lines if s.strip()), "")
            if text.startswith("#"):
                return ""
            text = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", text).replace("**", "")
            return text if len(text) <= 350 else text[:349].rstrip() + "…"
    return ""


def send(title, message, **fields):
    topic = os.environ.get("NTFY_TOPIC") or "ai-intel"
    payload = dict(topic=topic, title=title, message=message, **fields)
    request = Request("https://ntfy.sh/", data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json"})
    for attempt in range(3):
        delay = 2 ** (attempt + 1)
        try:
            with urlopen(request, timeout=20) as response:
                receipt = json.load(response)
        except HTTPError as error:
            if error.code not in (408, 429, 500, 502, 503, 504):
                raise
            retry_after = error.headers.get("Retry-After", "")
            if retry_after.isdigit():
                delay = max(delay, int(retry_after))
            if attempt == 2 or delay > 60:
                raise
            print(f"ntfy HTTP {error.code}, retrying in {delay}s")
        except (OSError, HTTPException) as error:
            if attempt == 2:
                raise
            print(f"ntfy connection failure ({error}), retrying in {delay}s")
        else:
            if (not isinstance(receipt, dict) or receipt.get("event") != "message"
                    or receipt.get("topic") != topic or not receipt.get("id")):
                raise RuntimeError("ntfy did not acknowledge the message")
            print(f"ntfy accepted message {receipt['id']}")
            return
        time.sleep(delay)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["heartbeat", "notify", "links"])
    parser.add_argument("base", nargs="?")
    args = parser.parse_args()
    base = args.base
    if args.command == "heartbeat":
        now = datetime.now(NY)
        schedule = os.environ.get("SCHEDULE")
        if schedule:
            base = heartbeat_target(schedule, now)
            if not base:
                print("Skipping inactive daylight saving schedule.")
                return
        else:
            date = os.environ.get("BRIEF_DATE") or now.date().isoformat()
            base = f"{date}-{os.environ['SESSION']}"
    if not base or not re.fullmatch(BRIEF, base):
        parser.error("Expected YYYY-MM-DD-morning or YYYY-MM-DD-evening")
    path = Path(f"briefs/{base}.md")
    if args.command == "heartbeat":
        if path.is_file() and path.stat().st_size:
            print(f"OK: {path} is present.")
            return
        print(f"::error::Missing or empty {path}", flush=True)
        send(f"ai-intel · {base} MISSING", f"No {base} brief on main. Check the routine and publisher.",
             priority=4, tags=["rotating_light"])
        sys.exit(1)
    if args.command == "links":
        send(f"ai-intel link check · {base}", sys.stdin.read()[:1000], priority=4, tags=["warning"])
        return
    link = f"https://ai-krish.vercel.app/briefs/{base}"
    text = summary(path.read_text(encoding="utf-8")) or "New brief is up."
    send(f"ai-intel · {base}", f"{text}\n\n{link}", click=link)


if __name__ == "__main__":
    main()
