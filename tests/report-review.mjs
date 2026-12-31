// Run with the same pinned checks as the PR workflow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { publications } from '../scripts/review-publications.mjs';
import { reviewPublications } from '../.checks/scripts/report-review.mjs';
import catalog from '../benchmarks/catalog.json' with {type:'json'};
import metadata from '../reports/metadata.json' with {type:'json'};
import registry from '../reports/articles.json' with {type:'json'};

const before = publications(metadata, registry, catalog);
const decision = data => "Report review: " + JSON.stringify({
  publicRequest:"The owner requested the public LiveStage edition.", reason:"Updated study.", compared:{}, ...data,
});

test("a new study needs permission and comparisons with articles and studies", () => {
  const study = before["miniwob-standalone"];
  const demo = {...study, official:true, urls:{en:"/studies/demo/en/", zh:"/studies/demo/zh/"}};
  const next = {...before, demo};
  const add = {id:"demo", action:"add"};
  assert.throws(() => reviewPublications(before, next, ""), /publicRequest/);
  assert.throws(() => reviewPublications(before, next, decision(add)), /miniwob-standalone.*freefall-vs-skydive/);
  const compared = Object.fromEntries(Object.entries(before).filter(([,v])=>v.benchmarkIds.includes("miniwob"))
    .map(([id])=>[id,"Earlier product release."]));
  assert.throws(() => reviewPublications(before, next, decision({...add,compared,publicRequest:""})), /publicRequest/);
  reviewPublications(before, next, decision({...add,compared}));
  assert.throws(() => reviewPublications(before, {...next,demo:{...demo,official:false}}, decision({...add,compared})), /official/);
});

test("a correction cannot replace or demote an official article", () => {
  const id = "freefall-vs-skydive";
  const change = patch => ({...before,[id]:{...before[id], ...patch}});
  const review = decision({id,action:"update"});
  reviewPublications(before, change({en:{...before[id].en,title:"Corrected title"}}), review);
  assert.throws(() => reviewPublications(before, change({official:false}), review), /Preserve/);
  assert.throws(() => reviewPublications(before, change({urls:{en:"https://example.org/"}}), review), /Preserve/);
  const withdrawn = {...before};
  delete withdrawn[id];
  assert.throws(() => reviewPublications(before,withdrawn,"",{retired:[id]}), /retire/);
  reviewPublications(before,withdrawn,decision({id,action:"retire"}),{retired:[id]});
});

test('a score submission does not authorize optional links for a method', async () => {
  const {referenceChanges} = await import('../scripts/review-publications.mjs');
  const {validateReferences} = await import('../scripts/prepare-data.mjs');
  const source = metadata.evaluations['game-bench'].skydive;
  const evaluations = {run:{agent:source}};
  const files = [{report:{id:'run',version:source.version,benchmarks:[{providers:[{id:'agent'}]}]}}];
  validateReferences(evaluations,files);
  assert.throws(()=>validateReferences({run:{other:source}},files), /method reference/);
  assert.throws(()=>validateReferences({run:{agent:{...source,version:'v0.0.0'}}},files), /method reference/);
  const links = referenceChanges({}, {evaluations});
  assert.throws(()=>reviewPublications({}, {}, '', {links}), /reference\/run\/agent/);
  reviewPublications({}, {}, decision({id:'reference/run/agent',action:'link'}), {links});
  assert.deepEqual(referenceChanges({evaluations},{evaluations}),[]);
});

test('publishing a blog or changing the methods on a report needs its own request',()=>{
  const blog=registry.articles.find(a=>a.kind==='blog');
  const report=registry.articles.find(a=>a.kind==='report');
  const corrected={...report,results:report.results.map(binding=>({...binding,providerIds:binding.providerIds.slice(0,1)}))};
  const next=publications(metadata,{...registry,articles:[blog,corrected]},catalog);
  const published={...before};
  delete published[blog.id];
  const compared=Object.fromEntries(Object.entries(published)
    .filter(([,item])=>item.benchmarkIds.some(id=>blog.benchmarks.includes(id)))
    .map(([id])=>[id,"A different measurement."]));
  const grant=decision({id:blog.id,action:'add',compared});
  assert.throws(()=>reviewPublications(published,next,''),/publicRequest/);
  assert.throws(()=>reviewPublications(published,next,grant),/publicRequest/);
  reviewPublications(published,next,grant+'\n'+decision({id:report.id,action:'update'}));
});

import { check } from '../scripts/review-publications.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test("only result changes require a handoff, even without an article", () => {
  const original = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), "study-review-"));
  const git = (...args) => execFileSync("git", args);
  const verify = body => check("HEAD^", "HEAD", body, {reviewPublications, reportLinks: () => []});
  try {
    process.chdir(dir);
    git("init", "-q");
    const commit = () => {
      git("add", ".");
      git("-c","user.name=Tester","-c","user.email=test@example.org","commit","-qm","Fixture");
    };
    for (const folder of ["benchmarks","results","reports"]) mkdirSync(folder);
    writeFileSync("benchmarks/catalog.json", JSON.stringify(catalog));
    writeFileSync("reports/metadata.json", JSON.stringify(metadata));
    writeFileSync("reports/articles.json", JSON.stringify(registry));
    commit();
    writeFileSync("README.md", "Documentation");
    commit();
    verify("");
    writeFileSync("results/run.json", "{}");
    commit();
    for (const note of ["", "<!-- prompt -->", "TBD", "Same grader as v1.", "- [x] Reviewed", "Report review: {}"])
      assert.throws(() => verify("## Comparability\n"+note+"\n## Verification\nTests passed"), /Comparability/);
    for (const note of ["1. Same grader.", "Accuracy was 94%.", "Cases: 94%", "https://example.org/50/50"])
      assert.throws(() => verify("## Comparability\n"+note), /Comparability/);
    for (const note of ["50 个任务", "50 tasks", "50 questions out of 50 expected", "Questions: 50", "Cases: 1,387", "450/450", "50 of 50"])
      verify("## Comparability\n"+note);
    verify("## Comparability\r\nAll 50 game IDs match v1, including two timeouts. See the run manifest.");
    const changed = structuredClone(metadata);
    Object.values(changed.reports)[0].evidenceSha256 = "a".repeat(64);
    writeFileSync("reports/metadata.json", JSON.stringify(changed));
    commit();
    assert.throws(() => verify(""), /Comparability/);
  } finally {
    process.chdir(original);
    rmSync(dir, {recursive:true,force:true});
  }
});
