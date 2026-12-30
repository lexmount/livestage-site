import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparison, sharedAxes, defaultBenchmarks, toggleBenchmark} from '../web/lib/comparison.ts';

test('rank by coverage then score, skipping incompatible pairs and speech diagnostics', () => {
  const bench = scores => ({overview:Object.entries(scores).map(([id,count])=>({id,name:id,count,total:10}))});
  const tasks = [bench({only:10,c:5,a:7}),bench({c:4,a:6}),bench({c:3,a:5}),
    ...Array.from({length:3},()=>bench({b:9}))];
  const audio = bench({c:10,a:2});
  audio.overview[0].detected = 10;
  const {ranked,initial} = comparison([...tasks,audio]);
  assert.deepEqual(ranked.map(r=>r.id), ['b','a','c','only']);
  assert.deepEqual(initial,['a','c']);
  assert.deepEqual(sharedAxes([...tasks,audio],initial),tasks.slice(0,3));
  assert.deepEqual(sharedAxes(tasks,[]),[]);
});

test('aliases join across tasks while two models of one product stay independent', async () => {
  const {trackComparison} = await import('../web/lib/track-comparison.ts');
  const methods = [
    {id:'bu_claude',productId:'bu',name:'BU Claude',providerIds:['a','b']},
    {id:'bu_gpt',productId:'bu',name:'BU GPT',providerIds:['c']},
  ];
  const definition = {id:'v1',primaryMetric:'score',metrics:[{id:'score',direction:'desc'}]};
  const benchmarks = ['first','second'].map(id=>({id,name:id,trackId:'tasks',definitions:[definition]}));
  const catalog = {methods,benchmarks,tracks:[{id:'tasks',overview:{}}]};
  const snapshots = benchmarks.map(({id},i)=>({version:'v1.0.0',benchmarks:[{id,definitionId:'v1',
    providers:[{id:i?'b':'a',scores:{score:10+i}},...i?[]:[{id:'c',scores:{score:90}}]]}]}));
  const {rows,profile} = trackComparison(catalog,snapshots,'tasks');
  assert.deepEqual(rows.map(row=>row.id),['bu_gpt','bu_claude']);
  assert.deepEqual(profile.providers.map(p=>p.scores['second:score']),[null,11]);
  assert.equal(rows[1].results.second.provider.id,'b');
});

test('the first ten benchmarks are selected and a swap leaves the rest intact', () => {
  const ids = Array.from({length:12}, (_,i) => 'bench-'+i);
  const current = defaultBenchmarks(ids);
  assert.deepEqual(current, ids.slice(0,10));
  assert.deepEqual(toggleBenchmark(current, ids[10]), current);
  const swapped = toggleBenchmark(toggleBenchmark(current, ids[0]), ids[11]);
  assert.deepEqual(swapped, [...ids.slice(1,10),ids[11]]);
  assert.deepEqual(defaultBenchmarks(ids.slice(0,3)), ids.slice(0,3));
  assert.deepEqual(toggleBenchmark(['only'], 'only'), ['only']);
});
