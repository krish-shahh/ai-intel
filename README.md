# AI Intel

AI Intel publishes a morning and evening briefing on AI and technology. Each edition
pairs cited reporting with illustrated explainers and links to the people, companies
and topics behind the stories.

[Read the latest brief](https://ai-krish.vercel.app) · [Explore the graph](https://ai-krish.vercel.app/graph) · [Check workflow runs](https://github.com/krish-shahh/ai-intel/actions) · [Troubleshoot an edition](docs/operations.md)

## System

GitHub Actions collects and ranks evidence. Two Codex web tasks use the connected
GitHub app to submit editions under the ChatGPT subscription. A third task handles
recovery. All three run in the cloud without an OpenAI API key or a local computer.

```mermaid
flowchart TD
    timer["Vercel schedule<br/>GitHub cron backup"] --> sweep["Actions sweep"]
    feeds["APIs and feeds"] --> sweep
    sweep -->|Rank and deduplicate| packet[("intel-data<br/>Snapshot and packet")]
    sweep --> archive["30-day artifact"]
    packet --> writer["Codex web writer"]
    context["Wiki and watchlist"] --> writer
    writer --> inbox["intel-data inbox"]
    repair["Codex recovery task"] -->|Missing or corrected JSON| inbox
    inbox -->|Owner push| publisher{"Validate on main"}
    publisher -->|Rejected| error["Record error"]
    error -.-> repair
    check["Scheduled heartbeat"] -.-> publisher
    publisher -->|Accepted| vault[("intel-data<br/>Published files")]
    vault -->|Deploy hook and overlay| build["Vercel production build"]
    main["Reader and vault on main"] --> build
    build --> live{"Edition ID live?"}
    live -->|Yes| state[("intel-data · verified URL and summary")]
    state --> result["Cloud task returns summary and link"]
    result --> phone["ChatGPT mobile notification"]
    live -->|Still offline| alert["Record error and fail the check"]
```

### Daily schedule

All times use **America/New_York**. Collection and writing run on independent
clocks. The publisher checks that the submission identifies the current packet
and that the packet falls within the edition's time window.

| Stage | Morning | Evening | What starts it |
| --- | --- | --- | --- |
| Collect sources | 8:15 AM | 7:15 PM | Vercel dispatches the sweep |
| Write the brief | 9:00 AM | 8:00 PM | Codex web scheduled task |
| Publish and verify | On submission | On submission | GitHub inbox workflow |
| Recover a missing or rejected edition | 9:20 AM | 8:20 PM | Codex recovery task |
| Recheck production | 9:30 AM | 8:30 PM | Vercel dispatches the heartbeat |

GitHub cron backs up collection and verification. The heartbeat can pick up a
missed handoff or retry a deployment. The task that submitted the edition checks
for a verified URL before returning a short summary and link. ChatGPT handles
mobile notifications. A successful heartbeat confirms the page is live, but
cannot confirm a phone received a notification.

### Where the files live

| Location | Contents |
| --- | --- |
| [main](https://github.com/krish-shahh/ai-intel/tree/main) | Reader, workflows, editorial rules, tracked entities and the original vault through December 14, 2026 |
| [intel-data/data](https://github.com/krish-shahh/ai-intel/tree/intel-data/data) | Full sweep, compact evidence packet, source health and entity context |
| [intel-data/inbox](https://github.com/krish-shahh/ai-intel/tree/intel-data/inbox) | Original cloud submissions and optional corrections |
| [intel-data/published](https://github.com/krish-shahh/ai-intel/tree/intel-data/published) | Validated editions, canvas files and updated wiki pages |
| `intel-data/state/` | Per-edition validation errors, publication timestamps, verification results and summaries |

Routine content commits stay on `intel-data`. A deploy hook rebuilds `main` with
the latest validated files. The reader can display a text brief if a drawing
fails validation. [Deployment and recovery details](docs/operations.md)

## Sources

The collector reads [configured RSS feeds](config/sources.json), Hacker News,
Reddit, X, Polymarket, arXiv, SEC EDGAR, GitHub releases and Trending, GDELT,
and optional NewsAPI and Mediastack feeds. Each sweep reports errors, counts and fallback
use in its Actions summary. A successful run can still have partial coverage.

| Source | How to read the results |
| --- | --- |
| Reddit | OAuth when configured. The public [Arctic Shift index](https://github.com/ArthurHeitmann/arctic_shift/tree/master/api) supplies headlines and original Reddit links when OAuth is absent or returns HTTP 401, 403 or 429. Indexing can lag. |
| X | [research-sources](https://github.com/SamuelZ12/research-sources) reads tracked timelines through FxTwitter. Eligible failures get one delayed retry. Live posts take priority over cached posts still inside the 14-hour window. |
| GDELT | The DOC API backs off on rate limits. Up to three recent quarter-hour GKG batches provide fallback headlines. |
| NewsAPI | Results are delayed by 24 hours and treated as yesterday's context. |

The [editorial policy](config/brief-generation.md) limits new claims to collected
evidence. [Preferences](config/brief-preferences.yml) guide selection and the
[cloud contract](config/cloud-brief.md) defines the JSON submission.

## Run locally

From the repository root, install the reader's locked dependencies and start Next.js.

```sh
cd web
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). By default, local and preview builds
read the checked-out vault. For the latest published content, follow the
[local preview instructions](docs/operations.md#preview-current-content).

Run the offline checks from the repository root.

```sh
python3 -m unittest discover -s .github/scripts
python3 -m unittest discover -s web/scripts
```

[Operations guide](docs/operations.md) · [Product principles](PRODUCT.md) · [MIT license](LICENSE)
