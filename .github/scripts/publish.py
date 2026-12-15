"""Convert one cloud submission to a validated vault overlay, without running generated code."""
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from brief_ops import BRIEF, NY, heartbeat_target, save_state
from check_canvas import check_story

ENTITY = r"(people|companies|topics)/([a-z0-9][a-z0-9_-]*)"


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def prose(value, limit=4000):
    require(isinstance(value, str) and 0 < len(value.strip()) <= limit, "Invalid text")
    require(not re.search(r"https?://|\]\(|\x00|\{[.#]|<\w", value, re.I), "Use citation fields for links")
    return value.strip()


def canvas_for(spec, base, urls):
    if not spec:
        return None
    try:
        require(spec["version"] == 2 and isinstance(spec["tldr"], str), "Bad canvas")
        require(1 <= len(spec["stories"]) <= 3, "Bad story count")
        for story in spec["stories"]:
            require(re.fullmatch("[a-z0-9-]+", story["id"]) and isinstance(story["question"], str), "Bad story")
            require(story["sources"] and all(x["url"] in urls for x in story["sources"]), "Bad sources")
            require(1 <= len(story["beats"]) <= 8 and all(isinstance(b["say"], str) for b in story["beats"]), "Bad beats")
            if story.get("scene") == "freeform" and check_story(story):
                story["scene"] = "text"
                story.pop("actors", None)
                for beat in story["beats"]:
                    beat.pop("draw", None)
        spec["date"], spec["session"] = base.rsplit("-", 1)
        return json.dumps(spec, ensure_ascii=False, indent=2) + "\n"
    except (ValueError, TypeError, AttributeError, KeyError, IndexError, ArithmeticError):
        print("::warning::Invalid canvas. Publishing text only.")
        return None


def render(base, submission, packet, root, published):
    require(re.fullmatch(BRIEF, base), "Invalid edition")
    date, mode = base.rsplit("-", 1)
    slot = datetime.fromisoformat(date).replace(hour=9 if mode == "morning" else 20, tzinfo=NY)
    stamp = packet["generated_at"]
    require(submission.get("generated_at") == stamp, "Snapshot mismatch")
    age = slot - datetime.fromisoformat(stamp)
    require(-timedelta(minutes=30) <= age <= timedelta(hours=3), "Stale or wrong-session snapshot")
    sources = {i["url"]: i["source"] for i in packet["items"]}
    fields = {k: set() for k in ("people", "companies", "topics")}
    files = {}

    def citation(url):
        require(url in sources and urlsplit(url).scheme in ("https", "http") and urlsplit(url).hostname
                and not re.search(r'[\s<>]', url), "Unknown or malformed citation")
        label = re.sub(r"[^\w .-]", "", sources[url]) or "Source"
        return f"[{label}](<{url}>)"

    def entity(key):
        match = re.fullmatch(ENTITY, key)
        require(match and (root / f"{key}.md").is_file(), "Invalid entity")
        fields[match[1]].add(match[2])

    sections = ["TL;DR\n" + prose(submission.get("tldr"), 500)]
    stories = submission.get("stories")
    require(isinstance(stories, list) and 1 <= len(stories) <= 16, "Missing stories")
    for item in stories:
        for key in item.get("entities", []):
            entity(key)
        links = item.get("urls")
        require(isinstance(links, list) and 1 <= len(links) <= 8, "Missing source")
        sections.append("## " + prose(item["heading"], 160) + "\n\n" + prose(item["text"]) +
                        "\n\n" + " · ".join(map(citation, links)))
    for note in submission.get("notes", []):
        key = note["entity"]
        entity(key)
        name = key + ".md"
        src = published / name if (published / name).exists() else root / name
        original = files.get(name) or src.read_text()
        heading = re.search(r"^## Recent[^\n]*$", original, re.M)
        if not heading:
            original = original.rstrip() + "\n\n## Recent\n"
            heading = re.search(r"^## Recent$", original, re.M)
        line = f"- **{date} ({mode})** {prose(note['text'], 1000)} {citation(note['url'])}"
        files[name] = original[:heading.end()] + "\n\n" + line + "\n\n" + original[heading.end():].lstrip()
    header = [f"date: {date}", f"session: {mode}", f"tags: [brief, {mode}]"]
    header.extend(f"{key}: [{', '.join(sorted(values))}]" for key, values in fields.items())
    files[f"briefs/{base}.md"] = "---\n" + "\n".join(header) + "\n---\n\n" + "\n\n".join(sections) + "\n"
    if submission.get("watchlist"):
        files["WATCHLIST.md"] = "# Watchlist\n\n" + prose(submission["watchlist"], 24000) + "\n"
    canvas = canvas_for(submission.get("canvas"), base, set(sources))
    if canvas:
        files[f"briefs/{base}.canvas.json"] = canvas
    return files


def target():
    now = datetime.now(NY)
    if os.getenv("SCHEDULE"):
        return heartbeat_target(os.environ["SCHEDULE"], now)
    return (os.getenv("BRIEF_DATE") or now.date().isoformat()) + "-" + os.environ["SESSION"]


def main():
    base = target()
    if not base:
        print("Skipping inactive DST schedule")
        return
    require(re.fullmatch(BRIEF, base), "Invalid edition")
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print(f"base={base}", file=out)
    store = Path("_intel")
    published = store / "published"
    inbox = store / f"inbox/{base}.json"
    brief = Path(f"briefs/{base}.md")
    state = store / f"state/{base}.json"
    meta = json.loads(state.read_text()) if state.exists() else {}
    deploy = False
    retry = inbox.with_suffix(".retry.json")
    if meta.get("validation_error") and retry.exists():
        inbox = retry
    if not brief.exists() and not (published / brief).exists() and inbox.exists():
        packet = json.loads((store / "data/packet.json").read_text())
        try:
            require(inbox.stat().st_size < 150000, "Oversize submission")
            data = json.loads(inbox.read_text())
            files = render(base, data, packet, Path("."), published)
        except (ValueError, AttributeError, TypeError, KeyError, IndexError) as exc:
            meta["validation_error"] = str(exc)[:200] if type(exc) is ValueError else type(exc).__name__
            save_state(state, meta)
            raise
        meta.pop("validation_error", None)
        meta.pop("verification_error", None)
        for name, text in files.items():
            dest = published / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(text)
        context = json.loads((store / "data/context.json").read_text())
        context.update(previous=base, tldr=data["tldr"])
        save_state(store / "data/context.json", context)
        meta.update(generated_at=packet["generated_at"], published_at=datetime.now(NY).isoformat())
        save_state(state, meta)
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("new=true", file=out)
        deploy = True
    elif (published / brief).exists() and not meta.get("verified_at"):
        # A failed hook or deployment can be retried without regenerating the brief.
        from brief_ops import live
        deploy = not live(base, f"https://ai-krish.vercel.app/briefs/{base}", True)
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print(f"deploy={str(deploy).lower()}", file=out)


if __name__ == "__main__":
    main()
