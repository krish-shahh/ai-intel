# Operating AI Intel

[System diagram and schedule](../README.md#system) · [GitHub Actions](https://github.com/krish-shahh/ai-intel/actions) · [Cloud tasks](https://chatgpt.com/scheduled) · [Data branch](https://github.com/krish-shahh/ai-intel/tree/intel-data)

## Diagnose an edition

Use its New York date and session throughout. For example, the December 15
evening edition is `2026-12-15-evening`, even when its UTC date is December 16.
Below, `BASE` means that full identifier. All paths in this table are on
`intel-data`.

| Symptom | Check | Recovery |
| --- | --- | --- |
| Missing or stale evidence | **Deterministic sweep** summary and `data/packet.json` → `generated_at` | Check the source table. Rerun collection during the edition window if needed. |
| No submission | `inbox/BASE.json` and the matching cloud task's run history | The recovery task checks 20 minutes after the slot. For today's edition, use **Run now** on the matching task if still missing. |
| Submission rejected | `state/BASE.json` → `validation_error` | Recovery can create one `inbox/BASE.retry.json`. Check the rejected URL, timestamp or entity against the packet and context. |
| Submission exists but no publication | **Cloud brief handoff** on `intel-data`, then **Publish and verify brief** on `main` | Verify the repository owner created the submission. Dispatch the publisher manually if the handoff was missed. |
| Published but unavailable | `published/briefs/BASE.md`, `published_at` and Vercel production logs | Check the deploy hook and the build's published-file count. Rerun the publisher to retry an offline edition after a failed check. |
| Live but no notification | Check `verified_at`, `url` and `summary`, then the cloud task result in Scheduled. | Check ChatGPT push settings and phone permissions. GitHub cannot resend a task result or confirm device delivery. |

A missing file or key can simply mean that stage has yet to run. The publisher
checks for an HTTP 200 response at the exact edition URL with a matching
`data-brief-id` element. The source-link check runs only when the workflow publishes a new edition
and the publication job, including production verification, succeeds.
A link warning concerns an article cited in the brief.

### Empty homepage or missing archives

The reader builds static pages from the vault during deployment. Each publication
triggers a fresh build. Keep timed revalidation off because the runtime may lack
the Markdown files needed to render those pages again. The postbuild check
verifies that the homepage has a brief and every vault page is prerendered
without timed revalidation. If a page disappears after verification, inspect
the production build log and the live homepage as well as the edition URL.

### Retry publication

In [Publish and verify brief](https://github.com/krish-shahh/ai-intel/actions/workflows/heartbeat.yml),
choose **Run workflow**, branch `main`, the session and the New York date. Leave
`handoff` off for a manual check. You can also run the workflow with GitHub CLI.

```sh
gh workflow run heartbeat.yml --ref main -f session=evening -f brief_date=2026-12-15
```

This can deploy content and update verification state. Existing editions skip
rendering, so repeating a check preserves previous wiki updates. A missing or
offline edition clears the verified URL and records `verification_error` as
`MISSING` or `OFFLINE`. A successful recheck clears that error.

For an unpublished edition, the submitted `generated_at` must match the current
packet exactly and fall between three hours before and 30 minutes after the
09:00 or 20:00 slot. A new sweep replaces the packet. For an older rejection,
download the matching 30-day artifact from the original sweep and reproduce
validation in a disposable checkout before attempting a repair. A scheduled
**Run now** uses today's New York date.

## Configuration

| Location | Setting |
| --- | --- |
| Vercel | Production branch `main`, root directory `web`. Set `GITHUB_DISPATCH_TOKEN` in Production with Actions read/write access to this repository. |
| GitHub Actions secrets | `INTEL_DEPLOY_HOOK` holds a Vercel deploy hook pointing to `main`. Treat the full URL as a credential. |
| GitHub Actions variables | `SEC_USER_AGENT` identifies the application and provides a contact email for EDGAR. |
| Optional provider secrets | `TYPESAFE_API_KEY` for Jev ranking, `NEWSAPI_KEY`, `MEDIASTACK_KEY`, and the pair `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`. Actions supplies `GITHUB_TOKEN`. |
| Notifications | Enable Push for tasks in ChatGPT notification settings and allow notifications on the phone. Keep the emoji in the scheduled task title only. |
| Codex web | Connect GitHub and allow access to this repository. Use a fresh chat for each run and the America/New_York timezone. Runs use subscription capacity. |

The morning and evening tasks each read the [cloud contract](../config/cloud-brief.md)
on `main` and may create one session-specific inbox file. The third task runs
twice daily. It skips published editions, fills missing submissions and may
write one correction after a recorded rejection. The schedules live in the
account's Scheduled view. Repository changes alone cannot create them.

The task that writes the submission follows the [notification instructions](../config/cloud-brief.md#mobile-result).
It checks the edition state for up to five minutes. If the build takes longer,
the result may say verification is pending. The later heartbeat updates GitHub
state without generating a second mobile result. Check failed workflows in
Actions for deployment problems.

### Branch and build requirements

- Keep the [handoff workflow](../.github/workflows/inbox.yml) synchronized on
  both branches. GitHub runs the push trigger from `intel-data` and dispatches
  the [publisher](../.github/workflows/heartbeat.yml) on `main`.
- Keep [the preview exclusion](https://github.com/krish-shahh/ai-intel/blob/intel-data/web/vercel.json)
  on `intel-data`. A missing `web` root in a preview of that branch means Vercel
  tried to build a data commit. Check the branch and commit before changing project settings.
- The [production loader](../web/scripts/load_published.py) downloads the public
  branch archive and copies only allowed files under `published/`. It requires
  a nonempty `data/sweep-latest.json`. Keep `data/context.json` in sync with
  tracked entity slugs. Published pages override matching files in the base vault.
- The repository name, archive root and production URL are configured in the
  [dispatch route](../web/app/api/fire-sweep/route.ts), production loader and
  [verification script](../.github/scripts/brief_ops.py). Update these and the cloud
  task prompts when moving the project.

## Preview current content

The production loader writes into the checkout. Use a disposable worktree to
avoid modifying local wiki pages. Start in the original repository root.

```sh
git worktree add --detach ../ai-intel-preview HEAD
cd ../ai-intel-preview/web
npm ci
VERCEL_ENV=production npm run prebuild
npm run dev
```

## Collect locally

Copy [.env.example](../.env.example) to an ignored `.env` if you need provider
credentials. The optional X adapter uses `uv tool install research-sources==0.2.0`.
Run `python3 .github/scripts/sweep.py` from the repository root. The local files
in `data/` stay outside Git. Only the [Actions sweep](../.github/workflows/sweep.yml)
publishes scheduled snapshots and archives them as artifacts.
