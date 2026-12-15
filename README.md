# ai-intel

Collects AI and tech updates from APIs, RSS, and research feeds, then turns them into
cited briefs and linked wiki pages.

## System

```mermaid
flowchart LR
  subgraph Sources[Source data]
    HN[Hacker News Algolia]
    Reddit[Reddit API or public JSON]
    Poly[Polymarket Gamma]
    Research[arXiv and SEC EDGAR]
    GitHub[GitHub Search API and Trending page]
    News[GDELT]
    RSS[RSS registry<br/>MIT Tech Review · TechCrunch · The Verge<br/>a16z · TLDR · IEEE · NVIDIA · Ars]
    X[X timelines of tracked people<br/>via research-sources]
    Paid[Optional NewsAPI and Mediastack]
  end

  subgraph Collect[GitHub Actions: deterministic collection]
    SweepClock[Vercel schedule<br/>8:15 AM and 7:15 PM New York<br/>+ GitHub cron backup] --> Script[sweep.py]
    Script --> Fresh[Normalize · filter · deduplicate]
    Fresh --> Jev[Jev / TypeSafe<br/>optional relevance and topic scores]
    Fresh --> Records[data/sweep-latest.json]
    Jev -. ranking signals .-> Records
  end

  HN --> Script
  Reddit --> Script
  Poly --> Script
  Research --> Script
  GitHub --> Script
  News --> Script
  RSS --> Script
  X --> Script
  Paid --> Script

  subgraph Briefs[Claude routine on claude.ai: scheduled brief runs]
    Clock[Routine cron<br/>9 AM and 8 PM New York time] --> Claude[Claude Code routine<br/>reads the latest sweep]
    Prompt[Versioned prompt and skill<br/>no discovery search] --> Claude
    Records --> Claude
    Claude --> Output[Text brief · drawn-explainer spec · wiki updates<br/>people · companies · topics]
    Output --> Branch[Routine commits to claude/* branch]
  end

  subgraph PublishJob[GitHub Actions: publisher]
    Branch --> Publish[Validate paths and spec<br/>copy to main]
    Publish --> Linkcheck[Source link checks]
    Publish --> Notify[ntfy notifications]
  end

  Heartbeat[Missed-run heartbeat] -. checks .-> Publish

  subgraph Reader[Next.js reader on Vercel]
    Publish --> Web[Top 1-3 stories drawn<br/>one canvas · moving camera · beat by beat]
    Web --> Ask[Select parts of a drawing<br/>Gemini Nano Q&A, laptop Chrome only]
    Web --> Text[Full text brief below the drawings]
  end
```

Collection happens only in GitHub Actions, where the API keys live. A Vercel schedule
(`web/vercel.json`) starts the sweep at 8:15 AM and 7:15 PM New York time, about 45
minutes before each brief, because GitHub's own cron often runs hours late; that cron
stays as a twice-daily backup. The routine's cloud sandbox has no keys and can't reach
most sources, so it never collects. NewsAPI's plan only returns day-old articles, so
its records get a 24-hour-earlier window and are marked `delayed_hours`.

The Claude routine runs on its own cron at 9 AM and 8 PM New York time. (GitHub
Actions schedules were dropped because they started 7–8 hours late.) The cron is in UTC
(`0 1,14 * * *` for EST), so move it an hour earlier when daylight saving time starts
and back when it ends. Each run reads the latest committed sweep, then writes the brief
and a `briefs/<date>-<session>.canvas.json` explainer spec. For each drawn story the
routine decides the picture: a template scene (flow, chain, standoff, before/after,
timeline), a free-form drawing it composes itself from shapes at explicit coordinates,
or text only when nothing visual helps. It checks free-form coordinates with
`.github/scripts/check_canvas.py`, and the publisher runs the same check, turning a
drawing that still overlaps into a text-only story. Its
task prompt and Claude skill live in the repo, and collected records are its only way to
discover stories. The routine writes to its `claude/*` branch, and a narrowly scoped
publisher action copies the brief, spec and wiki changes onto `main`, where the reader
and notifications pick them up. A spec that fails validation is dropped, and that brief
falls back to text.

The web reader draws the day's 1-3 key stories as hand-drawn lessons on one canvas. You
step through each one beat at a time while the camera moves between stories, and the
full text brief follows below the drawings. On a laptop in Chrome with on-device AI, you
can click or drag-select parts of a drawing to open a small, movable chat and ask Gemini
Nano about them; it answers from the brief alone. Phones get the drawings without the
AI. Briefs without a spec render as text.

## Set up

1. For local collection, copy `.env.example` to `.env` and add credentials. `.env` is
   ignored by Git. Run a sweep with `python3 .github/scripts/sweep.py`.
2. For GitHub Actions, add `TYPESAFE_API_KEY`, Reddit credentials, and any optional
   provider keys as repository **secrets**. Set `SEC_USER_AGENT` as a repository
   **variable**. GitHub supplies `GITHUB_TOKEN` automatically.
3. Optional manual fires: add `CLAUDE_AI_INTEL_ROUTINE_FIRE_TOKEN` as a repository
   secret and set `CLAUDE_ROUTINES_VIA_API=true` as a repository variable, then run the
   workflow from the Actions tab.
4. For the sweep and heartbeat, create a fine-grained GitHub token with **Actions:
   Read and write** on this repository only, and add it to the Vercel project as
   `GITHUB_DISPATCH_TOKEN` (Production). Both schedules appear under the project's
   **Schedules** tab after the next production deploy.

For a fork, create a Claude routine with a cron schedule and replace the routine ID in
`.github/workflows/fire-claude-routines.yml` with yours.

## Monitoring and recovery

Vercel dispatches the heartbeat at 9:30 AM and 8:30 PM New York time. GitHub cron
also checks the most recent elapsed slot for each schedule. If the brief is still
missing, the backup can send a second alert. To check a specific date, run
**Brief heartbeat** manually with the New York date and session.

The publisher sends the brief’s TL;DR and link in a separate **notify** job.
If it fails, use **Re-run failed jobs** in Actions. A message ID in the log
confirms ntfy accepted the push. Phone delivery depends on the subscription and
device settings. The default topic `ai-intel` is public. To change it, set the
`NTFY_TOPIC` Actions variable and subscribe to that same topic.

## Sources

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
