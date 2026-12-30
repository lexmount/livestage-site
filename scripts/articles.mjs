import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function checkArticles(registry, catalog, previous = []) {
  assert(Array.isArray(registry?.articles), "Expected an articles list");
  const {articles, retired} = registry;
  assert(Array.isArray(retired) && retired.every(id => typeof id === "string"), "Expected a retired ID list");
  assert(Array.isArray(catalog?.benchmarks), "Expected a benchmark list");
  const ids = new Set();
  const links = new Map();
  for (const article of articles) {
    assert(article && typeof article === "object", "Invalid article");
    const {id, benchmarks, official, date} = article;
    assert(typeof id === "string" && /^[a-z0-9-]+$/.test(id) && !ids.has(id) && !retired.includes(id), 'Invalid or duplicate article '+id);
    ids.add(id);
    assert.equal(typeof official, 'boolean');
    assert(Number.isFinite(Date.parse(date)));
    assert(Array.isArray(benchmarks) && benchmarks.length && benchmarks.every(key => catalog.benchmarks.some(b => b?.id === key)), 'Unknown benchmark for '+id);
    assert(new Set(benchmarks).size===benchmarks.length, 'Duplicate benchmark for '+id);
    assert(['blog','report'].includes(article.kind), 'Choose blog or report for '+id);
    if (article.kind === 'blog') {
      assert(article.results === undefined, 'Blogs only bind to benchmarks');
    } else {
      assert(Array.isArray(article.results) && article.results.length, 'Missing results for '+id);
      const bound = new Set();
      for (const {resultId,version,providerIds} of article.results) {
        assert(typeof resultId === 'string' && resultId && !bound.has(resultId) &&
          /^v\d+\.\d+\.\d+$/.test(version) && Array.isArray(providerIds) && providerIds.length &&
          new Set(providerIds).size === providerIds.length &&
          providerIds.every(provider=>catalog.methods.some(method=>method.providerIds.includes(provider))),
          'Invalid report binding for '+id);
        bound.add(resultId);
      }
    }
    for (const translation of [article.en, article.zh]) {
      const {url, title, summary} = translation ?? {};
      assert([url, title, summary].every(value => typeof value === "string" && value.trim()) &&
        URL.canParse(url) && new URL(url).protocol === 'https:' && !new URL(url).username && !new URL(url).password, 'Incomplete article '+id);
      assert(!links.has(url) || links.get(url) === id, 'Duplicate article link '+url);
      links.set(url, id);
    }
  }
  for (const {id, official} of previous) {
    if (official) assert(articles.some(a => a.id === id && a.official) || retired.includes(id),
      'Official report missing or demoted. To remove it explicitly, add its ID to retired: '+id);
  }
}

// Preserve old bindings when a newer result replaces the measured edition.
export function checkBindings(articles, files) {
  for (const article of articles.filter(a=>a.kind==='report')) {
    const covered = new Set();
    for (const {resultId, version, providerIds} of article.results) {
      const result = files.find(f=>f.report.id===resultId)?.report;
      assert(result, 'Unknown result '+resultId);
      for (const bench of result.benchmarks) {
        assert(article.benchmarks.includes(bench.id), 'Wrong benchmark for '+article.id);
        covered.add(bench.id);
        if (result.version===version) assert(providerIds.every(id=>bench.providers.some(p=>p.id===id)),
          'Unmeasured provider for '+article.id);
      }
    }
    assert(article.benchmarks.every(id=>covered.has(id)), 'Missing benchmark result for '+article.id);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = 'reports/articles.json';
  const base = process.argv[2];
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'});
  const previous = base && git('ls-tree', base, '--', path) ? JSON.parse(git('show', base+':'+path)).articles : [];
  checkArticles(JSON.parse(readFileSync(path)), JSON.parse(readFileSync('benchmarks/catalog.json')), previous);
}
