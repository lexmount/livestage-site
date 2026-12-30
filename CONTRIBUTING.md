# Contributing to the LiveStage website

For a new result, follow the [submission guide](.agents/skills/submit-livestage-result/SKILL.md) and the [versioning rules](https://livestage.lexmount.io/versioning). Include the exact agent version, task set, scoring rules and public evidence. Review the [security policy](SECURITY.md) before uploading files.

For a dashboard change, run the [local preview checks](README.md#local-preview) and verify the affected pages in English and Chinese on a phone and a desktop. Include a regression case for a bug fix. Check counts against the source data when changing a score display.

Open a pull request with a title such as `fix: show the sample size next to each score`. Describe what changed for readers and how you checked it. Submit changes to tasks, adapters or scoring in the [runner repository](https://github.com/lexmount/livestage).

## Choose a contribution

| Change | What the PR needs |
| --- | --- |
| Topic | Propose a navigation group in `benchmarks/catalog.json` only if no group fits. Explain the reader question, English and Chinese names, and affected tracks. |
| Track | Give it a stable ID and group, scope, comparable metrics and benchmark list. External tracks link to their owner. Check navigation in both languages. |
| Benchmark | Link the [runner and scoring change](https://github.com/lexmount/livestage/blob/main/CONTRIBUTING.md). Pin the task set and license, population, scorer and metric direction. Register a catalog definition and a reproducible example. Test a pass, a failure and missing data. |
| Method | Add the standalone adapter or configuration to LiveStage with a bounded smoke run. Use the [submission skill](.agents/skills/submit-livestage-result/SKILL.md) to publish reviewed evidence. Reuse the method ID for the same setup. Register the official project URL and provider IDs. Document distinct configurations. |
| Result or update | Use the pinned LiveStage snapshot and [versioning rules](https://livestage.lexmount.io/versioning). Check task counts and evidence hashes. Keep generated output out of Git. Include the method build, settings, failures, denominators and public evidence. Explain corrections and review the recording below. |

## Same-task recordings

We strongly recommend a fresh screen recording per method for the designated task on every new or updated result. It is optional. A missing clip never changes eligibility, rank or evidence requirements.

1. Before running, use `npm run demos` in this checkout. It reads `example.taskId` or, where the catalog has no example, `demoTaskId`. Use the same task, mode, inputs, seed and reset state across methods. If no task is designated, propose one separately instead of picking a success. For MacArena use `e889968b-c6a6-4d45-a5de-3cd4285dcac1` ([create src/main.js](https://livestage.lexmount.io/studies/macarena/en/advanced_apps-e889968b-c6a6-4d45-a5de-3cd4285dcac1.html)). Use spoken input for MiniWoB++ and game 14 (Slalom) for Game Bench. The audio ID combines arm and clip number. Earlier paired examples are separate demonstrations.
2. Record from the input through the outcome, including failures. Disclose edits and timing. Never include recording overhead in the measured interval. Label a separate replay and keep it out of scores. Keep raw captures private. Review frames and audio for personal data, keys and licensed content. Obtain explicit approval to publish the redacted clip. Otherwise omit it.
3. Update the approved link alongside the result. Set the source’s own `version` too. Remove an outdated demo link if no replacement is available. Omit an empty source and preserve unrelated evidence. Use the existing `reports/metadata.json` entry at `evaluations[resultId][providerId]`. Preserve its publisher, origin and other links. Append at most one item like this to `links`, replacing the placeholders with the exact published values.

```json
{"label":"Task recording","url":"https://media.example.org/path/to/clip","demo":{"taskId":"TASK_ID","version":"v1.0.0","kind":"measured"}}
```

Use `replay` for a separate demonstration. Use a stable HTTPS link without credentials or query parameters. Check anonymous playback and compare the input, method build and edition against the evidence before approval. Never relabel an older recording. If a correction changes the run, revisit the clip even if the edition stays the same. Follow the public link review below with a `link` decision for `reference/<resultId>/<providerId>`. Run `npm run prepare:data` to check the binding and see missing recordings for current results.

## Public reports

For optional reports or source material, use the list of links under
`evaluations[resultId][providerId]` in `reports/metadata.json`. Include the
measured result version. Use one `link` decision for
`reference/<resultId>/<providerId>`. Comparison articles only need benchmark
IDs. Keep private attachments out of forks and pull requests.

Keep reports local by default. Publish only when the user clearly asks for that
edition on the public LiveStage site. An evaluation, draft, internal share or
score update alone grants no permission. Check before uploading or pushing to
this public repository. The site builds study pages directly from the results.

Read the proposed report, the studies in [metadata](reports/metadata.json)
and the [comparison articles](reports/articles.json) that share a benchmark.
Check the runs, tasks, methods, scoring and conclusions. Reuse an existing
report for the same analysis. Correct the same ID for an erratum. Keep earlier
editions available when a new analysis warrants a separate report.

New publications need `official: true`, benchmark IDs and both languages.
Official articles appear first. Keep existing dates, language links, benchmark
coverage and official status. Only an explicit withdrawal request allows an
article ID in `retired`. Include a separate `retire` decision for it.

In the PR body, summarize the user's public request without private quotes or
links. The submitting agent and independent reviewer must verify the scope of
that request and compare the reports themselves. If either check is inconclusive,
keep the report private.

Use one line per publication. For example, a new study with one earlier report:

```text
Report review: {"id":"demo-v2","action":"add","publicRequest":"The owner requested a public LiveStage study of the second trial.","reason":"New trial with a different task set.","compared":{"demo-v1":"The first trial covered only browser tasks."}}
```

Use `update` for corrections and `promote` only when the user requests official status. List each overlapping ID for additions, promotions,
expanded coverage and new measurements. Use an empty `compared` object when
no comparison is required. For changed benchmark report links or the shared
comparison digest, use `link` with ID `benchmark/<benchmark-id>` or `comparison`.

The [PR workflow](.github/workflows/pr-title.yml) pins Webstone Site's report
and title checks. The build and deployed site run independently. To check a PR
locally, use that revision in a neighboring checkout and keep the PR text outside
the repository.

```sh
node scripts/review-publications.mjs origin/main HEAD ../webstone-site ../pr-body.md
```
