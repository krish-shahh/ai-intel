"""Shared heartbeat and ntfy delivery for published briefs."""
import argparse
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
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
# Earlier editions were announced before receipts were tracked.
FIRST_TRACKED_DATE = "2026-12-15"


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
    if token := os.environ.get("NTFY_TOKEN"):
        request.add_unredirected_header("Authorization", f"Bearer {token}")
    for attempt in range(3):
        delay = 2 ** (attempt + 1)
        try:
            with urlopen(request, timeout=20) as response:
                receipt = json.load(response)
        except HTTPError as error:
            error.close()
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
                    or receipt.get("topic") != topic or not isinstance(receipt.get("id"), str)
                    or not receipt["id"].strip()):
                raise RuntimeError("ntfy did not acknowledge the message")
            print(f"ntfy accepted message {receipt['id']}")
            return receipt["id"]
        time.sleep(delay)


class BriefMarker(HTMLParser):
    """Look for rendered markup, ignoring text in scripts and comments."""
    def __init__(self, base):
        super().__init__()
        self.base = base
        self.found = False

    def handle_starttag(self, tag, attrs):
        if ("data-brief-id", self.base) in attrs:
            self.found = True


def live(base, link, heartbeat):
    # A new deployment may still be building when the publisher finishes.
    attempts, interval = (3, 10) if heartbeat else (20, 15)
    for attempt in range(attempts):
        try:
            request = Request(link, headers={"Cache-Control": "no-cache"})
            with urlopen(request, timeout=10) as response:
                marker = BriefMarker(base)
                marker.feed(response.read(4 * 1024 * 1024).decode("utf-8", errors="replace"))
                if response.status == 200 and response.geturl() == link and marker.found:
                    return True
                reason = f"HTTP {response.status} without the expected brief at this URL"
        except (OSError, HTTPException) as error:
            if isinstance(error, HTTPError):
                error.close()
            reason = str(error) or type(error).__name__
        print(f"Production check {attempt + 1}/{attempts} for {base}: {reason}", flush=True)
        if attempt + 1 < attempts:
            time.sleep(interval)
    return False


def save_state(path, state):
    path.parent.mkdir(parents=True, exist_ok=True)
    pending = path.with_suffix(".tmp")
    pending.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    pending.replace(path)


def deliver(base, heartbeat):
    path = Path(f"briefs/{base}.md")
    state_path = Path(f"state/{base}.json")
    state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {}
    if not heartbeat and state.get("notification_id"):
        print(f"Already notified: {base}")
        return

    link = f"https://ai-krish.vercel.app/briefs/{base}"
    text = path.read_text(encoding="utf-8").strip() if path.is_file() else ""
    legacy = base[:10] < FIRST_TRACKED_DATE
    if not text:
        problem, message = "MISSING", f"No {base} brief found. Check generation and publication."
    elif not live(base, link, heartbeat):
        problem, message = "OFFLINE", f"The {base} brief is unavailable at {link}. Check the deployment."
    else:
        if legacy or state.get("notification_id"):
            print(f"OK: {base} is live, no further push needed.")
            return
        state["verified_at"] = datetime.now(timezone.utc).isoformat()
        snippet = summary(text) or "New brief is up."
        state["notification_id"] = send(f"ai-intel · {base}", f"{snippet}\n\n{link}", click=link)
        state["notified_at"] = datetime.now(timezone.utc).isoformat()
        save_state(state_path, state)
        return

    print(f"::error::{message}", flush=True)
    alerts = state.setdefault("alerts", {})
    if not legacy and problem not in alerts:
        alerts[problem] = send(f"ai-intel · {base} {problem}", message,
                               priority=4, tags=["rotating_light"])
        save_state(state_path, state)
    sys.exit(1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["heartbeat", "notify", "links"])
    parser.add_argument("base", nargs="?")
    args = parser.parse_args()
    base = args.base
    if args.command == "heartbeat" and not base:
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
    if args.command == "links":
        send(f"ai-intel link check · {base}", sys.stdin.read()[:1000], priority=4, tags=["warning"])
        return
    deliver(base, args.command == "heartbeat")


if __name__ == "__main__":
    main()
