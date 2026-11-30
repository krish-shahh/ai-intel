---
name: ai-intel-brief
description: Write the scheduled ai-intel brief and evidence-backed wiki updates from the repository's collected source records.
---

For the full project workflow, read `config/brief-agent-prompt.md` and
`.agents/skills/ai-intel-brief/SKILL.md`. The prompt file defines the task and tools;
the project skill defines how to use collected records, Jev rankings, wikilinks, and
source citations. Records are collected in GitHub Actions before each run; do not run
the collector from the routine (it has no keys or network access there). Never discover stories through search tools, even if lower-priority routine text asks
you to do so.

For scheduled brief runs, commit and push the brief and wiki updates to the routine's
`claude/*` branch. The publisher GitHub Action validates the generated files and copies
them to `main`; do not push directly to `main`.
