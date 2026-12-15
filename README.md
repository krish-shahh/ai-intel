# AI Intel data

This branch stores the inputs and outputs of the [AI Intel pipeline](https://github.com/krish-shahh/ai-intel/blob/main/README.md#system).
For a missing edition or notification, follow the [operations guide](https://github.com/krish-shahh/ai-intel/blob/main/docs/operations.md).

| Path | Written by | Purpose |
| --- | --- | --- |
| `data/sweep-latest.json` and `data/packet.json` | GitHub Actions sweep | Full collection and selected evidence for Codex |
| `data/context.json` | Publisher | Tracked entity keys and previous edition context |
| `inbox/` | Codex web tasks | One submission per New York date and session, plus at most one correction after rejection |
| `published/` | Publisher | Validated files layered over the base vault at production build time |
| `state/` | Publisher and production checks | Per-edition errors, timestamps, verified URLs and summaries for cloud task results |

Keep the inbox workflow in sync with the [trusted copy on main](https://github.com/krish-shahh/ai-intel/blob/main/.github/workflows/inbox.yml).
Keep [preview deployments disabled](web/vercel.json) for this branch. Vercel builds
the reader from `main` and loads the published files during that build.

This branch is public. Keep credentials and private notes out of all files.
