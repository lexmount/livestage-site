import { execFileSync } from "node:child_process";
import { studies } from "./studies.mjs";
import { secureExport } from "../web/shared/release/export.mjs";
export { inlineScriptHashes } from "../web/shared/release/export.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

async function main() {
  const root = new URL("../web/out/", import.meta.url);
  // Keep existing evidence links and the diagnostic archive available.
  for (const file of ["archive.html", "pilots.json", "screens", "sine.jpg", "actions.json", "standalone.json", "navigation.json"]) {
    await cp(new URL("../out/" + file, import.meta.url), new URL(file, root), { recursive: true });
  }
  const metadata = JSON.parse(await readFile(new URL("../reports/metadata.json", import.meta.url), "utf8"));
  const comparisonStudies = metadata.comparisonSha256
    ? new Set(Object.keys(JSON.parse(await readFile(new URL("../results/freefall-031.json", import.meta.url), "utf8")).studies))
    : new Set();
  for (const [id, report] of Object.entries(metadata.reports)) {
    if (!report.version) continue;
    assert.match(id, /^[a-z][a-z0-9-]*$/);
    for (const lang of ["en", "zh"]) {
      const url = report.urls[lang];
      if (url !== `/studies/${id}/${lang}/index.html`)
        assert.match(url, /^https:\/\/yours\.lexmount\.cn\/artifact-site\/[sv]\/[A-Za-z0-9_-]+$/);
    }
    const study = studies.find(item=>item.source===id);
    assert(study);
    const source = fileURLToPath(new URL(`../results/${study.file}`, import.meta.url));
    assert.equal(createHash("sha256").update(await readFile(source)).digest("hex"), report.evidenceSha256);
    const python = process.env.LIVESTAGE_PYTHON ?? fileURLToPath(new URL("../../livestage/.venv/controller/bin/python", import.meta.url));
    execFileSync(python, ["-I", "-m", "livestage.cli", "report", source, fileURLToPath(new URL("studies/" + id, root))], {stdio:"inherit"});
    if (metadata.comparisonSha256 && comparisonStudies.has(path.parse(study.file).name)) {
      execFileSync(python, ["-I", "-m", "livestage.round_report", source, fileURLToPath(new URL("studies/" + id, root))], {stdio:"inherit"});
    }
  }
  // On Yours the report's LiveStage link opens its own overview. Here it leads back to this site.
  const sections = {Overview:"概览", "Task explorer":"逐题对比", Findings:"结果分析", Dataset:"题库", Methods:"方法", Audit:"评分核查", Reproduce:"复算", Editions:"版本"};
  for (const study of studies) for (const lang of ["en", "zh"]) {
    const folder = new URL(`studies/${study.source}/${lang}/`, root);
    for (const file of (await readdir(folder)).filter(name => name.endsWith(".html"))) {
      const html = await readFile(new URL(file, folder), "utf8");
      const brand = '<a class="shell-brand" href="index.html">LiveStage</a>';
      assert(html.includes(brand), `${study.source}/${lang}/${file}`);
      let page = html.replace(brand, `<a class="shell-brand" href="${lang === "zh" ? "/zh" : "/"}">← LiveStage</a>`);
      if (lang === "zh") page = page.replace(/<title>([^<·]+?) · /, (title, name) => sections[name] ? `<title>${sections[name]} · ` : title);
      await writeFile(new URL(file, folder), page);
    }
  }
  // The root layout serves both languages. Name the right one in the Chinese copies.
  for (const file of ["zh.html", "zh/versioning.html"]) {
    const html = await readFile(new URL(file, root), "utf8");
    assert(html.includes('<html lang="en"'), file);
    await writeFile(new URL(file, root), html.replace('<html lang="en"', '<html lang="zh"'));
  }
  // Standalone evidence still needs CSP hashes, but has no Next bootstrap.
  await secureExport(root, file => file !== "archive.html" && !file.startsWith("studies/"));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
