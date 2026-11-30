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
    SweepClock[sweep.yml<br/>every 4 hours] --> Script[sweep.py]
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

  subgraph Briefs[GitHub Actions: scheduled brief runs]
    Clock[Routine cron<br/>9 AM and 8 PM New York time] --> Claude[Claude Code routine<br/>runs the collector first]
    Prompt[Versioned prompt and skill<br/>no discovery search] --> Claude
    Records --> Claude
    Claude --> Output[Briefs, drawn-explainer specs, and linked wiki pages<br/>people · companies · topics]
    Output --> Branch[Routine commits to claude/* branch]
    Branch --> Publish[GitHub Action validates generated files and copies them to main]
  end

  Publish --> Notify[ntfy notifications]
  Publish --> Linkcheck[Source link checks]
  Publish --> Voice[Kokoro narration<br/>rendered into briefs/audio]
  Heartbeat[Missed-run heartbeat] -. checks .-> Publish
  Publish --> Web[Next.js reader<br/>narrated hand-drawn explainers · Gemini Nano Q&A<br/>Vercel deployment]
```

The Claude routine runs on its own cron at 9 AM and 8 PM New York time. (GitHub
Actions schedules were dropped because they started 7–8 hours late.) The cron is in UTC
(`0 1,14 * * *` for EST), so move it an hour earlier when daylight saving time starts
and back when it ends. Each run collects fresh records first, then writes the brief
and a `briefs/<date>-<session>.canvas.json` explainer spec (stories, actors and narrated beats). Its task prompt and Claude
skill live in the repo, and collected records are its only way to discover stories.
The routine writes to its `claude/*` branch, and a narrowly scoped publisher action
copies the brief, spec and wiki changes onto `main`, where the reader and notifications
pick them up. A spec that fails validation is dropped, and that brief falls back to text.

The publisher then renders each beat's narration with Kokoro (voice `af_heart`) into
`briefs/audio/<slug>/` and commits it to `main`. If that step fails, the reader shows
timed captions instead.

The web reader turns each brief into hand-drawn scenes on one canvas, with the camera
moving between stories. Lead stories play as short narrated lessons, one beat at a
time; the rest are one-frame sketches. On a laptop in Chrome with on-device AI, you can
click or drag-select parts of a drawing and ask Gemini Nano about them; it answers from
the brief alone. Phones get the drawings and narration without the AI. Briefs without a
spec render as text.

## Set up

1. For local collection, copy `.env.example` to `.env` and add credentials. `.env` is
   ignored by Git. Run a sweep with `python3 .github/scripts/sweep.py`.
2. For GitHub Actions, add `TYPESAFE_API_KEY`, Reddit credentials, and any optional
   provider keys as repository **secrets**. Set `SEC_USER_AGENT` as a repository
   **variable**. GitHub supplies `GITHUB_TOKEN` automatically.
3. Optional manual fires: add `CLAUDE_AI_INTEL_ROUTINE_FIRE_TOKEN` as a repository
   secret and set `CLAUDE_ROUTINES_VIA_API=true` as a repository variable, then run the
   workflow from the Actions tab.

For a fork, create a Claude routine with a cron schedule and replace the routine ID in
`.github/workflows/fire-claude-routines.yml` with yours.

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
