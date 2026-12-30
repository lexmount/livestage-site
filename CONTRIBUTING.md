# Contributing to the LiveStage website

For a new result, follow the [submission guide](.agents/skills/submit-livestage-result/SKILL.md) and the [versioning rules](https://livestage.lexmount.io/versioning). Include the exact agent version, task set, scoring rules and public evidence. Review the [security policy](SECURITY.md) before uploading files.

For a dashboard change, run the [local preview checks](README.md#local-preview) and verify the affected pages in English and Chinese on a phone and a desktop. Include a regression case for a bug fix. Check counts against the source data when changing a score display.

Open a pull request with a title such as `fix: show the sample size next to each score`. Describe what changed for readers and how you checked it. Submit changes to tasks, adapters or scoring in the [runner repository](https://github.com/lexmount/livestage).

## Choose a contribution

A category groups tracks. Each track contains benchmarks with a common goal. A method can compete on several benchmarks. Each result identifies the method, benchmark and version.

| Change | What the PR needs |
| --- | --- |
| Category | Reuse an entry in `navigationGroups` in `benchmarks/catalog.json` when possible. For a new category, give its English and Chinese names, the question it answers and the tracks it covers. |
| Track | Give the track a stable ID. Set `groupId` to its category ID and list its scope, comparable metrics and benchmarks. External tracks link to their owner. Check navigation in both languages. |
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

### Historical recordings of the designated tasks

These clips show Skydive on the left and Freefall on the right. They were recorded separately from the scored runs. Use them to check the task and framing. A new result needs its own recording if you include one.

| Benchmark | Task | Recording |
| --- | --- | --- |
| MiniWoB++ | `ascending-numbers` | [Spoken instruction](https://livestage.lexmount.io/results/examples/6532abfeddcf48e441e598691cd4af36cc024983528751671412438e2e05387d.mp4) |
| Cekura | `NB-21-x1-f-gb` | [Side-by-side replay](https://livestage.lexmount.io/results/examples/74e7b970fbb8e9264cb4847cf8d31c6faa1d3139f18ee73eeec401b078e07ac0.mp4) |
| Full-Duplex-Bench · Actions | `user_interruption-1` | [Side-by-side replay](https://livestage.lexmount.io/results/examples/6d726fe775af1338cbd3dff344d1e886e741d37ea514a109a5742534d9cdbba5.mp4) |
| macOSWorld | `259bcb80-aa2b-8291-1d11-6ff4ae36f8cb` | [Side-by-side replay](https://livestage.lexmount.io/results/examples/c2f10a7aced40445875a34f78744012dbfd853a69c79604e7b2a9ec3fd0a8ecf.mp4) |
| Full-Duplex-Bench · Audio | `user_interruption/1` | [Audio monitor · Skydive produced no speech](https://livestage.lexmount.io/results/examples/d78a2518c1af1482ace8b9904f611c1ac38a2c06e85ef95a4095c49d6d41a462.mp4) |
| Game Bench | `14` | [Slalom · replay and separate Freefall run with gpt-6-luna](https://livestage.lexmount.io/results/examples/67aded77dfb0ecd40547d90a13f2b49c577b7ef425e766ce97b48d37037d6986.mp4) |
| OSWorld v2.1 | `044` | [Shotcut export · silent pilot, seconds 24–62](https://livestage.lexmount.io/results/examples/1c36e402fab12b226b9ece264fa4784ff6d440ee813705438ecf0384630ad8a7.mp4) |

## Public reports

For optional reports or source material, use the list of links under
`evaluations[resultId][providerId]` in `reports/metadata.json`. Include the
measured result version. Use one `link` decision for
`reference/<resultId>/<providerId>`. Keep private attachments out of forks and pull requests.

Use `reports/articles.json` for bilingual articles. A `blog` in the `kind` field
needs only the benchmarks it covers. A `report` also needs a `results` list
with the exact `resultId`, `version` and measured `providerIds` for each benchmark.
One article can cover several methods. Keep its ID and both original titles.
A score submission alone never authorizes an article or a source link.

Keep blogs, reports and links local by default. Publish only when the user clearly asks for that
edition on the public LiveStage site. An evaluation, draft, internal share or
score update alone grants no permission. Check before uploading or pushing to
this public repository. The site builds study pages directly from the results.

Read the proposed report, the studies in [metadata](reports/metadata.json)
and the [comparison articles](reports/articles.json) that share a benchmark.
Check the runs, tasks, methods, scoring and conclusions. Reuse an existing
report for the same analysis. Correct the same ID for an erratum. Keep earlier
editions available when a new analysis warrants a separate report.

New publications need `official: true`, benchmark IDs and both languages.
The homepage lists blogs newest first. Keep existing dates, language links, benchmark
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
and title checks. The build and deployed site run independently. Before pushing a submission, use that revision in a neighboring checkout and keep the PR text outside
the repository.

```sh
node scripts/review-publications.mjs origin/main HEAD ../webstone-site ../pr-body.md
```

## Comparing results

Before a first run or refresh, note the intended case count and check the
relevant item below. Save outcomes as you go, including timeouts and failures.

- Game Bench: record the effective per-game clock, seed and early stops.
  Mention locale or outer time limits if they changed play.
- Full-Duplex Audio: distinguish speaking from stopping. With no speech,
  stopping is inapplicable.
- OSWorld: record the task subset and use partial credit consistently.

For each new or updated method, put the final count against the expected
count and an evidence link in the PR's `## Comparability` section. Group
methods with identical coverage. For example,
“Both methods covered 50/50 tasks across two shifts, including two timeouts.”
Explain exclusions, retries or scoring changes that could affect the order.
A different operator, build or dataset label alone needs no investigation.

The [reviewer and maintainer](docs/references/review-guidelines.md#result-comparability)
check the comparison. Apply these checks on the next run. Leave older rows
alone unless there is evidence of a material problem.
