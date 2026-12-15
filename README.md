# ai-intel

Collects AI and tech updates from APIs, RSS, and research feeds, then turns them into
cited briefs and linked wiki pages.

## System

```mermaid
flowchart TD
  V[Vercel schedule] --> G[GitHub Actions sweep]
  G --> A[30-day snapshot artifact]
  G --> D[(intel-data branch)]
  D -->|Ranked evidence packet| C[Codex web scheduled tasks]
  C -->|One JSON submission| I[intel-data inbox]
  I --> P[Trusted publisher on main]
  V -->|Recovery check| P
  B[GitHub backup schedules] --> P
  B --> G
  P -->|Validated Markdown, canvas, wiki| D
  P --> H[Vercel deploy hook]
  H --> W[Production reader]
  D -->|Published files only| W
  W -->|Verify edition marker| N[ntfy]
  N -->|Receipt| D
```

All times are New York local time. Vercel dispatches collection at 08:15 and
19:15. The sweep saves the full snapshot, per-source health and a compact packet
on the separate [intel-data branch](https://github.com/krish-shahh/ai-intel/tree/intel-data).
Only the collector has provider credentials. Its GitHub fallback checks freshness
and skips late runs. NewsAPI results are delayed by 24 hours.

At 09:00 and 20:00 two subscription-backed Codex web tasks use the connected
GitHub app. They read the packet and write a single submission following
[the cloud contract](config/cloud-brief.md). No OpenAI API key is required.
The tasks and the sweep have independent schedules. A stale packet blocks publication.
The owner-only inbox workflow dispatches the publisher on main. The publisher
validates the snapshot timestamp, URLs and entity names, adds wiki notes and
repairs canvas layouts. Invalid canvases fall back to text.

Generated files and receipts stay on intel-data. History through December 14,
2026 stays in the main vault. A Vercel production build overlays published files
on that vault. Local development and previews use the checkout by default.
To preview current content without modifying the main checkout, use a disposable
worktree and run `cd web && VERCEL_ENV=production npm run prebuild` there.

## Operations

- Set the repository secrets for your data providers and optional Jev scoring.
  For local collection use an ignored .env and run `python3 .github/scripts/sweep.py`.
- The Vercel production project needs GITHUB_DISPATCH_TOKEN with Actions write
  access on this repository. Store a Vercel main deploy hook as the GitHub
  secret INTEL_DEPLOY_HOOK. Keep the inbox workflow in sync on both branches.
- Create the two standalone tasks in Codex web Scheduled with GitHub connected.
  Give each its session, the repository, the cloud contract on main, and write
  permission limited to its inbox file. Enable a fresh chat on each run.
- The default ntfy topic ai-intel is public. For a reserved topic, configure
  NTFY_TOPIC and NTFY_TOKEN as Actions secrets and update device subscriptions.
- At 09:20 and 20:20 a third cloud task checks for a missing submission or a
  recorded validation error. It may submit one correction as inbox/BASE.retry.json.
  At 09:30 and 20:30 Vercel requests another production check. GitHub cron is a
  backup. The workflow can publish a missed submission, retry deployment, or
  deliver a missing notification. Receipts suppress repeated sends. A submission still missing after recovery
  needs a rerun from Scheduled. Inspect the sweep summary first.
- To retry a specific edition, use **Publish and verify brief** with its New York
  date and session. Inspect `state/<date>-<session>.json` on intel-data. A receipt
  confirms server acceptance. Failed submissions must be corrected before retrying.
  A later sweep changes the packet. Recover the original from the sweep artifact
  when replaying older submissions.
- New repo setup requires an intel-data branch with data/context.json (tracked
  entity keys), data/sweep-latest.json, and .github/workflows/inbox.yml.
  The publisher executes code only from main.
- Run `python3 -m unittest discover -s .github/scripts` and
  `python3 -m unittest discover -s web/scripts` before changing the handoff.

## Sources

Reddit uses OAuth when configured. Without it, the collector reads public
[Arctic Shift](https://github.com/ArthurHeitmann/arctic_shift/tree/master/api)
headlines with links back to Reddit. The index can lag and has no post body in
our packet. GDELT DOC throttling triggers bounded backoff followed by up to
three quarter-hour English GKG batches. These are headline-only records.
If FxTwitter fails, the sweep retries unavailable timelines once after a minute
and can retain still-current posts from the recent data history. Cached posts
retain the original timestamp and are marked in the packet and Actions summary.
The intel-data branch must retain its web/vercel.json preview exclusion.


The collector uses Hacker News, Reddit, Polymarket, arXiv, SEC EDGAR, GitHub, GDELT,
the RSS feeds in `config/sources.json`, and the X timelines of everyone in `people/`
(read with [research-sources](https://github.com/SamuelZ12/research-sources); install
with `uv tool install research-sources==0.2.0`, or the collector skips X). NewsAPI and Mediastack are optional. Jev
scores items when `TYPESAFE_API_KEY` is set; scores affect ranking, not story facts.
GitHub Trending is read from its public HTML page, so GitHub markup changes may require
parser updates.

## Reader

`cd web && npm install && npm run dev`

MIT license. Collector and agent settings: `config/`, `.github/scripts/`, and
`.agents/skills/ai-intel-brief/`.
