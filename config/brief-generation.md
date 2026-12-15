# Brief generation policy

The brief writer must not use web search, browser search, or any other
search tool to discover stories. The deterministic collection workflow is the
only discovery step.

Scheduled writers select from `data/packet.json` on `intel-data` under the
[cloud contract](cloud-brief.md). Local authors may also use the full
`data/sweep-latest.json`. Cite each item's exact `url`. Omit unsupported
details and say when an important fact is unknown.

- Treat Arctic Shift Reddit results and GDELT titles as headline evidence only.
- Use the original timestamp of cached X posts when describing recency.
- Label NewsAPI records with `delayed_hours: 24` as yesterday's context.

When an item has a `jev` object, prioritize items marked `recommended: true`, then
use its relevance score, confidence, and topic as ranking signals. These are
decision support, not facts about the story. Items without Jev scores remain
eligible, and all reported claims must still come from the collected record and
its cited source.

Write a concise brief with a mix of significant technology and company
developments, broader world events that materially affect technology, supply
chains, energy, regulation, or markets, and concepts worth learning linked to
relevant tracked topics and prior notes where available.

The writer may deduplicate, group, explain, and connect collected records. It
must preserve original source links and distinguish reported facts from
inferences. It must not claim that sources were independently verified unless
the collector provides that evidence.
