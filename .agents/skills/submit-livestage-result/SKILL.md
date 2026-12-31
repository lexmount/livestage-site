---
name: submit-livestage-result
description: Prepare a paired LiveStage leaderboard submission from published benchmark evidence.
---

Before starting or resuming a run, [check the benchmark notes](https://github.com/lexmount/livestage-site/blob/main/CONTRIBUTING.md#comparing-results).
Record the expected total and metric. In `## Comparability`, give the final
count against that total per method, link evidence and explain material
differences in the scored population or metric. Count a retried task once.
Keep partial runs unranked.

Check the [contribution routes and recording instructions](https://github.com/lexmount/livestage-site/blob/main/CONTRIBUTING.md#same-task-recordings) in the site checkout. Run `npm run demos` before evaluation or submission. Strongly recommend one optional screen recording per method on the designated task. On updates, check the task, input, method and version again. Replace the recording or omit it. Never pass off an earlier clip or a replay as a measured run. Only link reviewed recordings explicitly approved for public release. Update the approved link alongside the result. Set the source’s own `version` too. Remove an outdated demo link if no replacement is available. Omit an empty source and preserve unrelated evidence. Mention any missing demo in the handoff and continue without it.

Keep blogs, reports and optional references local unless the user clearly asks
to publish the specific item on LiveStage. A clear request in ordinary language
is sufficient. Run the [publication check](../../../CONTRIBUTING.md#public-reports)
on the local commit before pushing. Check the audience and edition before uploading, pushing a
branch or opening a PR. A request for analysis, a leaderboard update or an
internal share does not grant permission. LiveStage renders public study pages
from the results. If the user asked for scores alone, keep the linked study out
of the site submission. Follow [public report review](../../../CONTRIBUTING.md#public-reports).

Read the benchmark definition in benchmarks/catalog.json. Check the product builds, input digests, task IDs, scoring rules and per-metric denominators against the released report. Keep every graded failure. Exclude interrupted captures until the runner has a valid replacement.

For an authorized publication, link the published language editions in reports/metadata.json and bind the evidence with SHA-256. Use the shared LiveStage snapshot command. Add a protocol adapter in LiveStage for new evidence formats and test its denominators. Never copy study-specific numbers or findings into the site components. Keep raw recordings, credentials and private screen contents outside the submission.

Run npm ci, npm test, npm run build and npm run test:browser. Check the exported JSON and both language links before preparing the pull request.
