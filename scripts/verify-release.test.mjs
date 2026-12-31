import assert from "node:assert/strict";
import test from "node:test";
import {checkTag,verify} from "./verify-release.mjs";

test("Release tags carry three canonical numbers",()=>{
  for (const tag of ["v0.1.0","v1.27.10"]) checkTag(tag);
  for (const tag of ["v1","v01.2.3","1.2.3","v1.0.1-beta","v1.0.0\n"]) assert.throws(()=>checkTag(tag));
});

test("A current manifest cannot hide a stale dashboard or cached HTML",async()=>{
  const release = {release:"expected", builtAt:"today"};
  const page = text => new Response(`<script data-build="${text}"></script>`,{headers:{
    "content-security-policy":"script-src 'self' 'sha256-test'",
    "cache-control":"no-store", "x-content-type-options":"nosniff",
  }});
  const run = (html, data, zh = html, deep = html) => verify("https://site.example", release, async url =>
    url.searchParams.has("benchmark") ? page(deep) : url.pathname === "/" ? page(html) : url.pathname === "/zh" ? page(zh) : Response.json(url.pathname === "/release.json" ? release : data));
  await run("today", release);
  await assert.rejects(run("today", release, "today", "yesterday"), /Stale page/);
  await assert.rejects(run("today", {release:"yesterday"}));
  await assert.rejects(run("yesterday", release));
  await assert.rejects(run("today", release, "yesterday"));
});

test("a shared-only change invalidates the dashboard release", async t => {
  const { releaseFingerprint } = await import("./prepare-data.mjs");
  const { mkdir, mkdtemp, rm, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join, dirname } = await import("node:path");
  const root = await mkdtemp(join(tmpdir(), "livestage-release-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const file of ["web/app/page.tsx", "web/components/home-page.tsx", "web/shared/site.css",
    "web/lib/results.ts", "web/public/brand/icon.svg", "benchmarks/catalog.json",
    "benchmarks/dataset-profiles.json", "reports/metadata.json", "web/next.config.ts",
    "web/package.json", "package-lock.json", "scripts/prepare-data.mjs"]) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), "initial");
  }
  const first = await releaseFingerprint([], root);
  await writeFile(join(root, "web/shared/site.css"), "updated");
  assert.notEqual(await releaseFingerprint([], root), first);
});
