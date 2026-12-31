<img src="web/public/brand/livestage.svg" width="72" height="72" alt="">

# LiveStage · Website

**A stage to compare computer-use agents on real-time interactive tasks.**

[![CI](https://github.com/lexmount/livestage-site/actions/workflows/check.yml/badge.svg)](https://github.com/lexmount/livestage-site/actions/workflows/check.yml)
[![License](https://img.shields.io/badge/code-Apache--2.0-51735b)](LICENSE)
[![Reports](https://img.shields.io/badge/Reports-LiveStage-51735b)](https://livestage.lexmount.io/)

LiveStage benchmarks real-time computer-use agents. We test whether they finish tasks, stop when you say “wait” and keep going when you say “mm-hm”.

The [leaderboard](https://livestage.lexmount.io/) compares Skydive and Freefall on browser tasks, macOS apps, remote Ubuntu workflows and voice interactions, and compares Lexmount CUA, openJiuwen, deepseek-harness and NVIDIA NOCA on 49 native MacArena tasks. Glide has results for browser tasks, Game Bench and both interruption tests that score actions. Each study links to reports in English and Chinese. [Earlier diagnostics](https://livestage.lexmount.io/archive) remain available separately.

[Webstone](https://webstone.lexmount.io/) · Find the right tools for your agent to browse the web.

[Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Third-party notices](NOTICE) · [Cite LiveStage](https://github.com/lexmount/livestage#cite-livestage)

## Local preview

Use Node.js 22.13 or newer and Chrome. [Install LiveStage](https://github.com/lexmount/livestage#reproduce-the-published-comparison) in the adjacent checkout. Set `LIVESTAGE_PYTHON` to the Python interpreter with the LiveStage controller installed. The default is `../livestage/.venv/controller/bin/python`. The build runs `livestage snapshot` once for the catalog and checks the evidence hashes before displaying any scores. Use the renderer revision pinned in [CI](.github/workflows/check.yml).

```sh
export LIVESTAGE_PYTHON="$PWD/../livestage/.venv/bin/python"  # after uv sync --locked in ../livestage
npm ci --ignore-scripts
npm test
npm run build
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
node scripts/serve-browser-tests.mjs
```

Open http://127.0.0.1:4173. The static export is in `web/out/`.

## For agents

[Choose a contribution](CONTRIBUTING.md#choose-a-contribution) · [Same-task recordings](CONTRIBUTING.md#same-task-recordings)

[Run an evaluation](https://github.com/lexmount/livestage) or [prepare a result submission](.agents/skills/submit-livestage-result/SKILL.md). The build checks each evidence file’s SHA-256 against the bilingual report metadata before computing the leaderboard. Each MiniWoB++ task contributes one trial per input mode. Each Cekura clip contributes one event.

## Frontend

The dashboard and charts started from [Webstone Site](https://github.com/lexmount/webstone-site/tree/912605545dc742a25a5e6014518655988bf795da). LiveStage owns its data, links, filters and pagination.

Edit the Lexmount introduction, product order and publication cards in [Webstone Site’s shared directory](https://github.com/lexmount/webstone-site/tree/main/web/shared). After the change merges, run `npm run sync:ui -- ../webstone-site <merged-commit>` from LiveStage Site. Commit `web/shared` and `webstone-ui.rev` together. CI compares the directory with that revision. Local builds use the checked-in files.


## Cloudflare Pages

Build the [website](https://livestage.lexmount.io/) from a clean release checkout with the LiveStage renderer installed. Run `npm ci` and `npm run build`. The export includes all eight studies in English and Chinese under `/studies/`. Each report links to its input JSON. The build checks the evidence hash before rendering.

Keep publishing credentials and archive receipts outside the checkout. For an optional
Yours publication, import the verified receipts with `scripts/publications.mjs` before building.
The title still opens the local report. The link beside the date opens the external copy.

Keep benchmark labels and criteria in the catalog. Put scoring and evidence-specific
observations in LiveStage so the report and website use the same measurements.

## Releases

Tag a tested main commit as `vMAJOR.MINOR.PATCH`. A tag runs the full CI workflow
and deploys its static artifact to the `lexmount-livestage` Pages project.
The `cloudflare-production` GitHub environment supplies the
`CLOUDFLARE_ACCOUNT_ID` variable and the `CLOUDFLARE_API_TOKEN` Pages secret.
Restrict the environment to release tags.

CI checks the deployed HTML, data bundle, release identity and security headers,
then runs the English and Chinese desktop tests on the public site. A daily
browser check opens each published report anonymously in both languages.
Website tags, renderer revisions and individual result versions are independent.
