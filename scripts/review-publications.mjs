// Run the base revision of this adapter against the candidate Git tree.
// Neither public report content nor contributor code is executed.
import { isDeepStrictEqual } from "node:util";
import { checkArticles } from "./articles.mjs";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function publications(metadata, registry, catalog, {base=false} = {}) {
  // Published entries before the split have no kind or result bindings.
  if (!base) checkArticles(registry, catalog);
  const reports = metadata?.reports;
  if (!reports || typeof reports !== "object" || Array.isArray(reports)) throw new Error("Invalid report metadata");
  const entries = Object.assign(Object.create(null), reports);
  const benchmarks = new Set(catalog.benchmarks.map(b => b?.id));
  for (const article of registry.articles) {
    const {id, date, benchmarks: benchmarkIds, en, zh} = article;
    if (Object.hasOwn(entries, id)) throw new Error("Duplicate publication ID: " + id);
    entries[id] = {...article, publishedAt:date, benchmarkIds, urls:{en:en.url, zh:zh.url}};
  }
  for (const [id, report] of Object.entries(entries)) {
    const ids = report?.benchmarkIds;
    if (!Array.isArray(ids) || !ids.length || ids.some(key => !benchmarks.has(key)) || new Set(ids).size !== ids.length ||
        !report.urls?.en || !report.urls.zh || !Number.isFinite(Date.parse(report.publishedAt)))
      throw new Error("Invalid report binding: " + id);
  }
  return entries;
}

export function referenceChanges(before, after) {
  const links = [];
  for (const [id, sources] of Object.entries(after.evaluations ?? {})) {
    for (const [provider, source] of Object.entries(sources)) {
      const previous = before.evaluations?.[id]?.[provider];
      // Existing links implicitly belong to the version already on the site.
      const prior = previous && {version:before.reports?.[id]?.version, ...previous};
      if (!isDeepStrictEqual(prior, source)) links.push(`reference/${id}/${provider}`);
    }
  }
  return links;
}

// Check the handoff only. Reviewers decide whether the evidence supports a comparison.
export function requireComparability(body) {
  const section = (body ?? "").replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .split(/^##[ \t]+Comparability[ \t]*\r?$/im)[1]?.split(/^#{1,2}[ \t]+/m)[0]
    .replace(/^[ \t]*(?:[-*] \[[ xX]\]|Report review:).*$/gm, "").trim();
  // Check for a count in the handoff. Reviewers assess exclusions and fairness.
  const prose = (section ?? "").replace(/https?:\/\/\S+|\bv?\d+(?:\.\d+)+\b|[\d,]+\s*[%％]/gi, "");
  const ratio = /\b\d[\d,]*\s*(?:\/|of)\s*[1-9][\d,]*\b/i;
  const labeled = /(?:\b(?:cases|tasks|coverage|samples|queries|questions|pages|games|trials|clips)|样本数|题数|任务数)\s*[:：=]\s*\d/i;
  const counted = /\b\d[\d,]*\s*(?:cases?|tasks?|samples?|quer(?:y|ies)|questions?|pages?|games?|trials?|clips?|runs?|episodes?|trajectories|prompts?|URLs?|items?)\b|\d\s*个?\s*(?:任务|样本|用例|游戏|题|页|次)/i;
  if (![ratio, labeled, counted].some(pattern => pattern.test(prose)))
    throw new Error("Add ## Comparability with final/expected cases per method (e.g. 50/50), evidence and material differences.");
}

export function check(base, head, body, {reviewPublications, reportLinks}) {
  const read = (revision, path) => JSON.parse(execFileSync("git", ["show", revision + ":" + path],
    {encoding:"utf8", maxBuffer:8*1024*1024}));
  function snapshot(revision) {
    const catalog = read(revision, "benchmarks/catalog.json");
    const metadata = read(revision, "reports/metadata.json");
    const articles = read(revision, "reports/articles.json");
    return {catalog, metadata, articles, entries:publications(metadata, articles, catalog, {base:revision===base})};
  }
  const paths = execFileSync("git", ["diff","--no-renames","--name-only",base,head,"--","reports/"],{encoding:"utf8"});
  if (paths.split("\n").some(path=>path && !["reports/articles.json","reports/metadata.json"].includes(path)))
    throw new Error("Keep attachments local. Only submit approved publication links.");
  const before = snapshot(base);
  const after = snapshot(head);
  const results = execFileSync("git", ["diff", "--no-renames", "--name-only", base, head, "--", "results/"]);
  if (results.length || before.metadata.comparisonSha256 !== after.metadata.comparisonSha256 ||
      Object.entries(after.metadata.reports).some(([id, report]) =>
        before.metadata.reports[id]?.evidenceSha256 !== report.evidenceSha256)) requireComparability(body);
  for (const article of after.articles.articles) {
    const prior = before.articles.articles.find(old=>old.id===article.id);
    for (const binding of article.results ?? []) {
      if (prior?.results?.some(old=>isDeepStrictEqual(old,binding))) continue;
      const study = after.metadata.reports[binding.resultId];
      if (!study || binding.version !== study.version ||
          !study.benchmarkIds.every(id=>article.benchmarks.includes(id)))
        throw new Error("Link a current result edition for "+article.id);
    }
  }
  const links = reportLinks(before.catalog, after.catalog);
  links.push(...referenceChanges(before.metadata, after.metadata));
  // This digest controls the extra comparison pages rendered by secure-export.
  if (before.metadata.comparisonSha256 !== after.metadata.comparisonSha256) links.push("comparison");
  const retired = before.articles.articles.filter(a => after.articles.retired.includes(a.id)).map(a => a.id);
  reviewPublications(before.entries, after.entries, body, {retired, links});
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head, checks, file] = process.argv.slice(2);
  const body = process.env.GITHUB_EVENT_NAME === "pull_request"
    ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).pull_request.body ?? ""
    : file ? readFileSync(file, "utf8") : "";
  check(base, head, body, await import(pathToFileURL(resolve(checks, "scripts/report-review.mjs"))));
}
