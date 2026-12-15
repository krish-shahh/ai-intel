#!/usr/bin/env python3
"""Deterministic collectors for ai-intel. No generative web search is used.

Each adapter returns normalized source records. Collection, freshness filtering,
deduplication, and basic ranking are code-driven; the brief writer consumes the
resulting data/sweep-latest.json.
"""
import argparse
import gdelt_feed
import base64
from collections import deque
import email.utils
import html
from html.parser import HTMLParser
import json
import os
import re
import shutil
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
FRESHNESS_HOURS = 14
# NewsAPI's free plan only returns articles at least 24 hours old, so a plain 14-hour
# window drops every one of them. Its window starts that much earlier instead.
SOURCE_DELAY_HOURS = {"newsapi": 24}
UA = "ai-intel-sweep/2.0 (https://github.com/krish-shahh/ai-intel)"
SUBREDDITS = [
    "LocalLLaMA", "LocalLLM", "ollama", "SillyTavern", "StableDiffusion", "comfyui",
    "AI_Agents", "LLMDevs", "ChatGPTCoding", "cursor", "LangChain", "RAG",
    "ClaudeAI", "Anthropic", "OpenAI", "OpenAIDev", "GeminiAI", "MistralAI",
    "grok", "perplexity_ai", "MachineLearning", "deeplearning", "artificial",
    "singularity", "accelerate", "agi",
]
HN_TERMS = ["AI agent", "LLM", "Claude", "Anthropic", "OpenAI", "machine learning"]
ARXIV_QUERY = "cat:cs.AI OR cat:cs.LG OR cat:cs.CL OR cat:cs.CV OR cat:stat.ML"
GDELT_QUERY = '("artificial intelligence" OR "AI model" OR semiconductor OR "data center" OR datacenter OR robotics OR cybersecurity) sourcelang:english'


# Collectors run sequentially. Count final failures (including worker threads
# for X) even when an adapter recovers by returning [] or a partial feed.
_failures = []
_retry_budget = 0


def failed(reason):
    _failures.append(reason)
    print(f"  {reason}")


def fetch(url, headers=None, timeout=20):
    global _retry_budget
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    # Never log query strings: some providers pass their key in the URL.
    host = urllib.parse.urlsplit(url).hostname
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            detail = f"HTTP {exc.code}"
            retry = exc.code in (408, 500, 502, 503, 504)
            delay = 2
            if exc.code == 422 and host == "arctic-shift.photon-reddit.com":
                # This index also uses 422 for query timeouts, not just invalid input.
                retry = b"timeout" in exc.read(1024).lower()
                delay = 8
            if exc.code == 429 and host == "api.gdeltproject.org":
                hint = exc.headers.get("Retry-After", "")
                # Respect long or date-based limits by going straight to the bulk feed.
                delay = max(6, int(hint)) if hint.isdigit() else 10
                retry = (not hint or hint.isdigit()) and delay <= 30
            exc.close()
        except OSError as exc:
            detail = type(exc).__name__
            delay = 2
            retry = True
        if attempt or not retry or not _retry_budget:
            failed(f"{host}: {detail}")
            return None
        _retry_budget -= 1
        time.sleep(delay)


def load_local_env():
    """Load simple KEY=VALUE pairs from .env without overriding injected secrets."""
    path = ROOT / ".env"
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip()
        if key and key not in os.environ:
            if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                value = value[1:-1]
            os.environ[key] = value


def fetch_json(url, headers=None, timeout=20):
    raw = fetch(url, headers, timeout)
    if not raw:
        return None
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        failed(f"invalid JSON from {urllib.parse.urlsplit(url).hostname}")
        return None


def iso_date(value):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt.astimezone(timezone.utc).isoformat()
    except (ValueError, TypeError):
        try:
            dt = email.utils.parsedate_to_datetime(value)
            return dt.astimezone(timezone.utc).isoformat()
        except (ValueError, TypeError, OverflowError):
            return None


def record(source, source_id, title, url, published_at=None, summary="", **extra):
    return {
        "id": f"{source}:{source_id or url}", "source": source,
        "source_id": str(source_id or ""), "title": clean(title),
        "url": url, "published_at": iso_date(published_at),
        "summary": clean(summary), **extra,
    }


def clean(value):
    if not value:
        return ""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", str(value)))).strip()


def tracked_names():
    names = []
    for folder in ("people", "companies", "topics"):
        for path in (ROOT / folder).glob("*.md"):
            text = path.read_text(encoding="utf-8")
            match = re.search(r"^(?:name|title):\s*(.+)$", text, re.MULTILINE)
            names.append(match.group(1).strip().strip("'\"" ) if match else path.stem.replace("-", " "))
    return names


def tracked_tickers():
    tickers = []
    for path in (ROOT / "companies").glob("*.md"):
        text = path.read_text(encoding="utf-8")
        match = re.search(r"^ticker:\s*([A-Z0-9.=-]+)$", text, re.MULTILINE)
        if match and "." not in match.group(1):
            tickers.append(match.group(1))
    return sorted(set(tickers))


def reddit_archive(cutoff_ts):
    """Public headline index. Keep canonical Reddit URLs, no usernames or archived bodies."""
    items = []
    consecutive_errors = 0
    for index, sub in enumerate(SUBREDDITS):
        if index:
            time.sleep(1)
        params = urllib.parse.urlencode(dict(subreddit=sub, after=cutoff_ts, sort="desc",
            limit=15, fields="id,title,created_utc,subreddit,score,num_comments"))
        data = fetch_json("https://arctic-shift.photon-reddit.com/api/posts/search?" + params, timeout=8)
        if not data or not isinstance(data.get("data"), list):
            if data is not None:
                failed("Invalid Arctic Shift response")
            consecutive_errors += 1
            if consecutive_errors >= 3 or (_failures and _failures[-1].endswith(("403", "429"))):
                break
            continue
        consecutive_errors = 0
        for post in data["data"]:
            pid = post.get("id") or ""
            created = post.get("created_utc")
            title = clean(post.get("title"))
            if (not re.fullmatch("[a-z0-9]+", pid) or not isinstance(created, (int, float))
                    or not cutoff_ts <= created <= time.time() + 300
                    or (post.get("subreddit") or "").lower() != sub.lower()
                    or not title or title.lower() in ("[deleted]", "[removed]")):
                continue
            items.append(record("reddit", pid, title, f"https://www.reddit.com/r/{sub}/comments/{pid}/",
                datetime.fromtimestamp(created, timezone.utc).isoformat(), subreddit=sub,
                score=post.get("score"), comments=post.get("num_comments"), feed="arctic-shift"))
    return items


def fetch_reddit(cutoff_ts):
    token = reddit_oauth_token()
    if not token:
        print("  Reddit: using public Arctic Shift headlines")
        return reddit_archive(cutoff_ts)
    headers = {"Authorization": f"Bearer {token}"}
    items, seen = [], set()
    for sub in SUBREDDITS:
        for endpoint in (f"r/{sub}/new?limit=50", f"r/{sub}/top?t=day&limit=25"):
            data = fetch_json(f"https://oauth.reddit.com/{endpoint}", headers)
            if data is None and _failures and _failures[-1].endswith(("401", "403", "429")):
                return items + reddit_archive(cutoff_ts)
            time.sleep(.4)
            for child in (data or {}).get("data", {}).get("children", []):
                d = child.get("data", {})
                pid = d.get("id")
                if not pid or pid in seen or (d.get("created_utc") or 0) < cutoff_ts:
                    continue
                seen.add(pid)
                items.append(record("reddit", pid, d.get("title"), "https://www.reddit.com" + (d.get("permalink") or ""),
                    datetime.fromtimestamp(d["created_utc"], timezone.utc).isoformat() if d.get("created_utc") else None,
                    d.get("selftext", ""), subreddit=sub, score=d.get("score", 0), comments=d.get("num_comments", 0)))
    return items


def reddit_oauth_token():
    cid, secret = os.getenv("REDDIT_CLIENT_ID"), os.getenv("REDDIT_CLIENT_SECRET")
    if not cid or not secret:
        return None
    basic = base64.b64encode(f"{cid}:{secret}".encode()).decode()
    req = urllib.request.Request("https://www.reddit.com/api/v1/access_token", data=b"grant_type=client_credentials",
        headers={"Authorization": f"Basic {basic}", "User-Agent": UA}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            return json.loads(response.read().decode()).get("access_token")
    except Exception as exc:
        failed(f"Reddit OAuth failed: {type(exc).__name__}")
        return None


def fetch_hn(cutoff_ts, names):
    items, seen = [], set()
    terms = list(dict.fromkeys(HN_TERMS + names))
    for term in terms:
        query = urllib.parse.urlencode({"query": term, "tags": "story", "hitsPerPage": 30})
        data = fetch_json(f"https://hn.algolia.com/api/v1/search?{query}") or {}
        time.sleep(.25)
        for hit in data.get("hits", []):
            oid = hit.get("objectID")
            if not oid or oid in seen or (hit.get("created_at_i") or 0) < cutoff_ts:
                continue
            points, comments = hit.get("points") or 0, hit.get("num_comments") or 0
            if points < 10 and comments < 5:
                continue
            seen.add(oid)
            items.append(record("hackernews", oid, hit.get("title"), hit.get("url") or f"https://news.ycombinator.com/item?id={oid}",
                hit.get("created_at"), hit.get("story_text", ""), thread_url=f"https://news.ycombinator.com/item?id={oid}",
                points=points, comments=comments, matched_term=term))
    return items


def tracked_handles():
    handles = []
    for path in (ROOT / "people").glob("*.md"):
        match = re.search(r"^handle:\s*@?([A-Za-z0-9_]+)\s*$", path.read_text(encoding="utf-8"), re.MULTILINE)
        if match:
            handles.append(match.group(1))
    return sorted(set(handles))


def read_x_timeline(handle):
    # rsrc may have valid results even if a later page failed. Never log its
    # full output, environment or upstream response bodies.
    try:
        proc = subprocess.run(["rsrc", "x", "timeline", handle, "--limit", "20", "--max-requests", "2"],
            capture_output=True, text=True, timeout=30, env={**os.environ, "RSRC_NO_UPDATE_CHECK": "1"})
        response = json.loads(proc.stdout or "{}")
        error = response.get("error") or {}
        reason = None
        if proc.returncode or error or response.get("ok") is False:
            match = re.search(r"HTTP [0-9]{3}", str(error.get("message", "")))
            reason = match[0] if match else f"adapter exit {proc.returncode}"
        return response.get("items") or [], reason
    except (subprocess.TimeoutExpired, json.JSONDecodeError, OSError) as exc:
        return [], type(exc).__name__


def fetch_x(cutoff):
    if not shutil.which("rsrc"):
        return []
    handles = tracked_handles()
    items = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = dict(zip(handles, pool.map(read_x_timeline, handles)))
        # Known accounts sometimes return a transient 404. Space a second
        # attempt out instead of immediately burning the same request budget.
        retry = [h for h, (posts, reason) in results.items() if not posts and reason and
                 (reason in ("HTTP 404", "TimeoutExpired") or reason.startswith("HTTP 5"))]
        if retry and not any(reason == "HTTP 429" for _, reason in results.values()):
            print(f"  X: retrying {len(retry)} unavailable timelines after 60s")
            time.sleep(60)
            results.update(zip(retry, pool.map(read_x_timeline, retry)))
    for handle, (posts, reason) in results.items():
        if reason:
            failed(f"X timeline {handle}: {reason}")
        for post in posts:
            url = post.get("url") or ""
            published = iso_date(post.get("published_at"))
            if "/status/" not in url or not published or datetime.fromisoformat(published) < cutoff:
                continue
            text = post.get("text") or ""
            author = post.get("author") or url.split("/")[3]
            extra = {} if author.lower() == handle.lower() else {"reposted_by": handle}
            items.append(record("x", post.get("id"), text[:140], url, published, text,
                author=author, engagement=post.get("engagement") or {}, **extra))
    return items


def recent_x(previous, cutoff, now, live):
    """Retain only tracked, still-current, previously observed posts on a degraded run."""
    tracked = {handle.lower() for handle in tracked_handles()}
    seen = {row["url"] for row in live}
    result = []
    for row in previous:
        if row.get("source") != "x" or not row.get("url") or row["url"] in seen:
            continue
        owner = row.get("reposted_by") or row.get("author") or ""
        stamp = iso_date(row.get("published_at"))
        if owner.lower() in tracked and stamp and cutoff <= datetime.fromisoformat(stamp) <= now:
            result.append(dict(row, cached=True))
            seen.add(row["url"])
    return result


def fetch_polymarket():
    items = []
    terms = ["artificial intelligence", "AI model", "OpenAI", "Anthropic", "NVIDIA", "semiconductor", "data center"]
    seen = set()
    for term in terms:
        query = urllib.parse.urlencode({"active": "true", "closed": "false", "limit": 100, "q": term})
        data = fetch_json(f"https://gamma-api.polymarket.com/markets?{query}") or []
        for market in (data if isinstance(data, list) else data.get("markets", [])):
            slug = market.get("slug")
            if not slug or slug in seen:
                continue
            seen.add(slug)
            try:
                volume = float(market.get("volume") or 0)
            except (TypeError, ValueError):
                volume = 0
            if volume < 10000:
                continue
            question = market.get("question", "")
            if not re.search(r"\b(ai|artificial intelligence|openai|anthropic|nvidia|semiconductor|chip|data cent(?:er|re)|llm|model)\b", question, re.I):
                continue
            items.append(record("polymarket", slug, question, f"https://polymarket.com/market/{slug}",
                summary="", volume=volume, outcome_prices=market.get("outcomePrices")))
    return items


def read_feed(url, source, cutoff, metadata=None):
    raw = fetch(url, {"Accept": "application/atom+xml, application/rss+xml, application/xml"})
    if not raw:
        return []
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as exc:
        failed(f"invalid feed on {urllib.parse.urlsplit(url).hostname}: {exc}")
        return []
    out = []
    for entry in root.iter():
        tag = entry.tag.rsplit("}", 1)[-1].lower()
        if tag not in ("item", "entry"):
            continue
        fields = {}
        for child in list(entry):
            fields[child.tag.rsplit("}", 1)[-1].lower()] = child
        def txt(*keys):
            for key in keys:
                if key in fields:
                    return "".join(fields[key].itertext()).strip()
            return ""
        link = ""
        link_element = fields.get("link")
        if link_element is not None:
            link = link_element.attrib.get("href") or (link_element.text or "").strip()
        date = iso_date(txt("published", "pubdate", "date", "updated"))
        if date and datetime.fromisoformat(date) < cutoff:
            continue
        if link and link.startswith("http"):
            out.append(record(source, link, txt("title"), link, date, txt("summary", "description", "content"), **(metadata or {})))
    return out


def fetch_rss(cutoff):
    config = json.loads((ROOT / "config" / "sources.json").read_text(encoding="utf-8"))
    items = []
    for source in config.get("feeds", []):
        metadata = {key: source[key] for key in ("name", "kind", "publisher") if source.get(key)}
        rows = read_feed(source["url"], source["id"], cutoff, metadata)
        items.extend(rows)
        print(f"  RSS {source['id']}: {len(rows)} items")
    return items


def score_with_jev(items, previous_items):
    """Add structured relevance/topic signals from Jev when an API key is set."""
    api_key = os.getenv("TYPESAFE_API_KEY")
    if not api_key:
        print("  Jev: TYPESAFE_API_KEY not configured; keeping deterministic source ranking")
        return

    cached = {item.get("id"): item["jev"] for item in previous_items if item.get("id") and item.get("jev")}
    reused = 0
    for item in items:
        if item.get("id") in cached:
            item["jev"] = cached[item["id"]]
            reused += 1

    candidates = [item for item in items if not item.get("jev") and item.get("title")]
    candidates.sort(key=lambda item: item.get("published_at") or "", reverse=True)
    try:
        max_items = max(0, int(os.getenv("JEV_MAX_ITEMS_PER_SWEEP", "100")))
    except ValueError:
        max_items = 100
    try:
        min_relevance = float(os.getenv("JEV_MIN_RELEVANCE_SCORE", "2"))
    except ValueError:
        min_relevance = 2.0
    if len(candidates) > max_items:
        print(f"  Jev: scoring newest {max_items} of {len(candidates)} uncached items")

    questions = {
        "relevance": {
            "type": "score",
            "instructions": "How relevant is this item to a personal AI and technology intelligence brief? Score its direct usefulness, not how broadly popular it is.",
            "criteria": [
                "Not relevant to AI or technology learning/current awareness",
                "Tangentially related or low practical/news value",
                "Relevant background or a modestly useful update",
                "Directly useful: substantive AI, software, research, policy, or technology business news",
                "Highly useful: major development, strong learning value, or clear impact on AI/software/hardware ecosystems",
            ],
        },
        "topic": {
            "type": "choice",
            "instructions": "Choose the best primary topic for this item.",
            "criteria": {
                "ai_models_research": "AI models, agents, machine learning research, benchmarks, or AI products",
                "developer_tools": "Software engineering, coding tools, open-source software, or developer workflows",
                "hardware_datacenters": "Semiconductors, compute, networking, power, cooling, or data centers",
                "policy_business": "AI policy, regulation, company strategy, funding, or market activity",
                "other_technology": "Technology news that does not fit the categories above",
            },
        },
    }
    scored = 0
    for item in candidates[:max_items]:
        state = {
            "title": item.get("title", "")[:500],
            "summary": item.get("summary", "")[:3500],
            "source": item.get("source", ""),
            "publisher": item.get("publisher") or item.get("name") or item.get("domain", ""),
        }
        request_body = json.dumps({"model": "jev-latest", "state": state, "questions": questions}).encode()
        req = urllib.request.Request(
            "https://api.typesafe.ai/v1/systemone", data=request_body,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "User-Agent": UA},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as response:
                result = json.loads(response.read().decode("utf-8"))
            answers = result.get("answers", {})
            relevance = answers.get("relevance", {})
            topic = answers.get("topic", {})
            item["jev"] = {
                "model": result.get("model", "jev-latest"),
                "relevance_score": relevance.get("score"),
                "recommended": relevance.get("score") is not None and float(relevance["score"]) >= min_relevance,
                "relevance_confidence": relevance.get("confidence"),
                "relevance_probabilities": relevance.get("probabilities"),
                "topic": topic.get("choice"),
                "topic_confidence": topic.get("confidence"),
                "topic_probabilities": topic.get("probabilities"),
            }
            scored += 1
        except Exception as exc:
            print(f"  Jev: scoring failed for {item.get('id')}: {exc}")
        time.sleep(.1)
    print(f"  Jev: scored {scored} items; reused {reused} cached scores; left {max(0, len(candidates) - max_items)} unscored by per-run limit")


def fetch_arxiv(cutoff):
    params = urllib.parse.urlencode({"search_query": ARXIV_QUERY, "start": 0, "max_results": 100, "sortBy": "submittedDate", "sortOrder": "descending"})
    raw = fetch(f"https://export.arxiv.org/api/query?{params}")
    if not raw:
        return []
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        failed("invalid arXiv XML")
        return []
    ns = {"a": "http://www.w3.org/2005/Atom"}
    out = []
    for entry in root.findall("a:entry", ns):
        date = iso_date(entry.findtext("a:published", default="", namespaces=ns))
        if date and datetime.fromisoformat(date) < cutoff:
            continue
        url = entry.findtext("a:id", default="", namespaces=ns)
        authors = [a.findtext("a:name", default="", namespaces=ns) for a in entry.findall("a:author", ns)]
        cats = [c.attrib.get("term", "") for c in entry.findall("a:category", ns)]
        out.append(record("arxiv", url.rsplit("/", 1)[-1], entry.findtext("a:title", default="", namespaces=ns), url, date,
            entry.findtext("a:summary", default="", namespaces=ns), authors=authors, categories=cats))
    return out


def fetch_sec(cutoff):
    agent = os.getenv("SEC_USER_AGENT")
    if not agent:
        print("  SEC: set SEC_USER_AGENT (include a contact email) to enable EDGAR requests")
        return []
    headers = {"User-Agent": agent}
    tickers = tracked_tickers()
    directory = fetch_json("https://www.sec.gov/files/company_tickers.json", headers) or {}
    lookup = {str(v.get("ticker", "")).upper(): (str(v.get("cik_str", "")).zfill(10), v.get("title", "")) for v in directory.values()}
    out = []
    cutoff_date = cutoff.date().isoformat()
    for ticker in tickers:
        found = lookup.get(ticker)
        if not found:
            continue
        cik, name = found
        data = fetch_json(f"https://data.sec.gov/submissions/CIK{cik}.json", headers) or {}
        recent = data.get("filings", {}).get("recent", {})
        for i, filed in enumerate(recent.get("filingDate", [])):
            if filed < cutoff_date:
                break
            form = recent.get("form", [""])[i]
            if form not in ("8-K", "10-K", "10-Q", "6-K", "20-F", "40-F"):
                continue
            accession = recent.get("accessionNumber", [""])[i].replace("-", "")
            primary = recent.get("primaryDocument", [""])[i]
            url = f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{accession}/{primary}"
            out.append(record("sec_edgar", accession, f"{name} filed {form}", url, filed, ticker=ticker, form=form, cik=cik))
        time.sleep(.12)
    return out


def fetch_github(cutoff):
    since = (datetime.now(timezone.utc) - timedelta(days=2)).date().isoformat()
    query = urllib.parse.urlencode({"q": f"topic:artificial-intelligence created:>{since} stars:>50", "sort": "stars", "order": "desc", "per_page": 50})
    headers = {"Accept": "application/vnd.github+json"}
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = fetch_json(f"https://api.github.com/search/repositories?{query}", headers) or {}
    out = []
    for repo in data.get("items", []):
        created = iso_date(repo.get("created_at"))
        out.append(record("github", repo.get("full_name"), repo.get("full_name"), repo.get("html_url"), created,
            repo.get("description", ""), stars=repo.get("stargazers_count", 0), language=repo.get("language"),
            topics=repo.get("topics", []), updated_at=repo.get("updated_at")))
    return out


class GitHubTrendingParser(HTMLParser):
    """Extract repository cards from GitHub's public Trending page."""
    def __init__(self):
        super().__init__()
        self.rows = []
        self.current = None
        self.in_description = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "article" and "Box-row" in attrs.get("class", "").split():
            self.current = {"text": [], "description": [], "links": []}
        elif self.current is not None and tag == "a" and attrs.get("href"):
            self.current["links"].append(attrs["href"])
        elif self.current is not None and tag == "p":
            self.in_description = True

    def handle_data(self, data):
        if self.current is not None and data.strip():
            self.current["text"].append(data.strip())
            if self.in_description:
                self.current["description"].append(data.strip())

    def handle_endtag(self, tag):
        if tag == "article" and self.current is not None:
            self.rows.append(self.current)
            self.current = None
        elif tag == "p":
            self.in_description = False


def fetch_github_trending():
    """Collect daily trending repositories from GitHub's public HTML page."""
    raw = fetch("https://github.com/trending", {"Accept": "text/html"})
    if not raw:
        return []
    parser = GitHubTrendingParser()
    try:
        parser.feed(raw.decode("utf-8", errors="replace"))
    except Exception as exc:
        failed(f"GitHub Trending: could not parse page: {exc}")
        return []
    now = datetime.now(timezone.utc).isoformat()
    out = []
    for row in parser.rows:
        repo_path = next((path for path in row["links"] if re.fullmatch(r"/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", path)), None)
        if not repo_path:
            continue
        name = repo_path.strip("/")
        summary = " ".join(row["description"])
        out.append(record("github_trending", name, name, f"https://github.com/{name}", now,
            summary[:1200], trending_period="daily", trending_page="https://github.com/trending"))
    print(f"  GitHub Trending: parsed {len(out)} repository cards")
    return out


def fetch_gdelt(cutoff):
    params = urllib.parse.urlencode({"query": GDELT_QUERY, "mode": "ArtList", "format": "json", "sort": "DateDesc", "maxrecords": 75, "timespan": "14h"})
    data = fetch_json(f"https://api.gdeltproject.org/api/v2/doc/doc?{params}") or {}
    out = []
    if not data.get("articles"):
        print("  GDELT: DOC unavailable or empty, reading public GKG batches")
        return [record(**row) for row in gdelt_feed.collect(cutoff)]
    for article in data.get("articles", []):
        out.append(record("gdelt", article.get("url"), article.get("title"), article.get("url"), article.get("seendate"),
            article.get("socialimage", ""), domain=article.get("domain"), language=article.get("language"), country=article.get("sourcecountry")))
    return out


def fetch_newsapi():
    key = os.getenv("NEWSAPI_KEY")
    if not key:
        print("  NewsAPI: NEWSAPI_KEY not configured")
        return []
    query = '"artificial intelligence" OR semiconductor OR "data center" OR robotics'
    params = urllib.parse.urlencode({"q": query, "language": "en", "sortBy": "publishedAt", "pageSize": 100, "apiKey": key})
    data = fetch_json(f"https://newsapi.org/v2/everything?{params}") or {}
    if data.get("status") == "error":
        failed("NewsAPI rejected request")
        return []
    return [record("newsapi", a.get("url"), a.get("title"), a.get("url"), a.get("publishedAt"), a.get("description", ""), publisher=(a.get("source") or {}).get("name"), delayed_hours=SOURCE_DELAY_HOURS["newsapi"]) for a in data.get("articles", [])]


def fetch_mediastack():
    key = os.getenv("MEDIASTACK_KEY")
    if not key:
        print("  Mediastack: MEDIASTACK_KEY not configured")
        return []
    params = urllib.parse.urlencode({"access_key": key, "keywords": "artificial intelligence,semiconductor,data center,robotics", "languages": "en", "sort": "published_desc", "limit": 100})
    data = fetch_json(f"https://api.mediastack.com/v1/news?{params}") or {}
    if data.get("error"):
        failed("Mediastack rejected request")
        return []
    return [record("mediastack", a.get("url"), a.get("title"), a.get("url"), a.get("published_at"), a.get("description", ""), publisher=a.get("source")) for a in data.get("data", [])]


def normalize(items, cutoff):
    seen, out = set(), []
    for item in items:
        url = item.get("url") or ""
        if not url.startswith(("https://", "http://")):
            continue
        key = url.split("#", 1)[0].rstrip("/").lower()
        if not key or key in seen:
            continue
        date = item.get("published_at")
        if date:
            try:
                if datetime.fromisoformat(date) < cutoff - timedelta(hours=SOURCE_DELAY_HOURS.get(item.get("source"), 0)):
                    continue
            except ValueError:
                pass
        seen.add(key)
        out.append(item)
    return sorted(out, key=lambda i: i.get("published_at") or "", reverse=True)


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def make_packet(snapshot):
    """Provide a bounded, source-diverse selection, preserving exact citation URLs."""
    packet = {k: snapshot[k] for k in ("generated_at", "window_hours", "health") if k in snapshot}
    packet["items"] = []
    size = len(compact(packet).encode()) + 1
    # Input is already ranked by Jev and recency. Round-robin across feeds so a
    # high-volume source cannot hide every other source. Cap delayed material.
    feeds = {}
    for row in snapshot["items"]:
        bucket = feeds.setdefault(row["source"], deque())
        if not row.get("delayed_hours") or len(bucket) < 6:
            bucket.append(row)
    if "x" in feeds:
        # Keep the Jev order within each group and give live posts first use of the packet.
        feeds["x"] = deque(sorted(feeds["x"], key=lambda row: bool(row.get("cached"))))
    while any(feeds.values()):
        for bucket in feeds.values():
            if not bucket:
                continue
            row = bucket.popleft()
            item = {k: row[k] for k in ("id", "source", "url", "published_at",
                    "author", "reposted_by", "publisher", "delayed_hours", "feed", "cached") if k in row}
            item["title"] = (row.get("title") or "")[:300]
            # GDELT's socialimage URL is not supporting prose.
            item["summary"] = "" if row["source"] == "gdelt" else (row.get("summary") or "")[:560]
            if row.get("jev"):
                item["jev"] = {k: row["jev"].get(k) for k in
                               ("recommended", "relevance_score", "relevance_confidence", "topic")}
            cost = len(compact(item).encode()) + 1
            if size + cost <= 44500:
                packet["items"].append(item)
                size += cost
    return packet


def encode_packet(snapshot):
    return compact(make_packet(snapshot)) + "\n"


def backup_due(now, previous):
    local = now.astimezone(ZoneInfo("America/New_York"))
    if local.hour not in (8, 19) or not 25 <= local.minute <= 55:
        return False
    last = iso_date(previous.get("generated_at"))
    return not last or now - datetime.fromisoformat(last) >= timedelta(hours=1)


def collect_source(source, collector, now, history, previous_items):
    global _retry_budget
    config = {"newsapi": "NEWSAPI_KEY", "mediastack": "MEDIASTACK_KEY", "sec_edgar": "SEC_USER_AGENT"}
    if (source in config and not os.getenv(config[source])) or (source == "x" and not shutil.which("rsrc")):
        return [], "disabled", 0
    if source in ("newsapi", "mediastack"):
        last = iso_date(history.get(source))
        if last and now - datetime.fromisoformat(last) < timedelta(hours=12):
            return [i for i in previous_items if i.get("source") == source], "cached", 0
    _failures.clear()
    _retry_budget = 2  # Limit the time spent on outages across large fan-outs.
    try:
        rows = collector()
    except Exception as exc:
        failed(f"{source} collector failed: {type(exc).__name__}")
        rows = []
    if _failures:
        return rows, "partial" if rows else "failed", len(_failures)
    history[source] = now.isoformat()
    return rows, "ok" if rows else "empty", 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--check-backup", action="store_true")
    args = parser.parse_args()
    out_path = args.data_dir / "sweep-latest.json"
    load_local_env()
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=FRESHNESS_HOURS)
    names = tracked_names()
    source_rows = {}
    previous = {}
    try:
        previous = json.loads(out_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        pass
    if args.check_backup:
        print("true" if backup_due(now, previous) else "false")
        return
    previous_items = previous.get("items", [])
    history = previous.get("source_fetched_at", {})
    next_history = dict(history)
    collectors = {
        "reddit": lambda: fetch_reddit(int(cutoff.timestamp())),
        "hackernews": lambda: fetch_hn(int(cutoff.timestamp()), names),
        "x": lambda: fetch_x(cutoff),
        "polymarket": fetch_polymarket,
        "rss": lambda: fetch_rss(cutoff),
        "arxiv": lambda: fetch_arxiv(cutoff),
        "sec_edgar": lambda: fetch_sec(cutoff),
        "github": lambda: fetch_github(cutoff),
        "github_trending": fetch_github_trending,
        "gdelt": lambda: fetch_gdelt(cutoff),
        "newsapi": fetch_newsapi,
        "mediastack": fetch_mediastack,
    }
    health = {}
    for source, collector in collectors.items():
        print(f"collecting {source}...")
        rows, status, errors = collect_source(source, collector, now, next_history, previous_items)
        info = {}
        if source == "x" and status in ("partial", "failed", "disabled"):
            cache = previous_items
            if os.getenv("X_CACHE_FILE"):
                cache = json.loads(Path(os.environ["X_CACHE_FILE"]).read_text())
            retained = recent_x(cache, cutoff, now, rows)
            if retained:
                info["cached_count"] = len(retained)
                print(f"  X: {len(rows)} live and {len(retained)} still in-window from prior collection")
                status = "partial" if rows else "cached"
                rows = rows + retained
        if rows and rows[0].get("feed"):
            info["feed"] = rows[0]["feed"]
        source_rows[source] = rows
        health[source] = {"status": status, "count": len(rows), "errors": errors, **info}
        prefix = "::warning::" if errors else ""
        print(f"{prefix}{source}: {status}, {len(rows)} raw items, {errors} errors")
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as report:
            print("|Source|Status|Raw items|Errors|\n|---|---|---:|---:|", file=report)
            for source, h in health.items():
                detail = h.get("feed") or (f"{h['cached_count']} cached" if h.get("cached_count") else "")
                print(f"|{source}|{h['status']} {detail}|{h['count']}|{h['errors']}|", file=report)
    all_items = normalize([item for rows in source_rows.values() for item in rows], cutoff)
    if not any(item.get("published_at") and not item.get("delayed_hours") and not item.get("cached") for item in all_items):
        raise SystemExit("No current, non-delayed records. Keeping the previous snapshot.")
    score_with_jev(all_items, previous_items)
    all_items.sort(key=lambda item: (
        item.get("jev", {}).get("recommended", False),
        item.get("jev", {}).get("relevance_score") or 0,
        item.get("published_at") or "",
    ), reverse=True)
    out = {
        "generated_at": now.isoformat(), "window_hours": FRESHNESS_HOURS,
        "collection_mode": "deterministic_api_and_feeds_no_web_search_with_optional_jev_scoring",
        "source_fetched_at": next_history,
        "health": health,
        "counts": {source: len(rows) for source, rows in source_rows.items()},
        "items": all_items,
        # Compatibility fields for the existing brief routine while it is migrated.
        "reddit": source_rows["reddit"], "hn": source_rows["hackernews"],
        "polymarket": source_rows["polymarket"],
    }
    packet = make_packet(out)
    if not packet["items"]:
        raise SystemExit("No records fit the packet. Keeping the previous snapshot.")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (args.data_dir / "packet.json").write_text(compact(packet) + "\n", encoding="utf-8")
    print(f"wrote {len(all_items)} unique items to {out_path}, {len(packet['items'])} in packet")


if __name__ == "__main__":
    main()
