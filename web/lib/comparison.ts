import type { BenchmarkInfo } from "./results.ts";

export function rate(bench: BenchmarkInfo, product: string) {
  const row = bench.overview?.find(item => item.id === product);
  if (!row || row.count === null || row.total <= 0) return null;
  return row.mean ?? row.count / row.total;
}

export function sharedAxes(benchmarks: BenchmarkInfo[], products: string[]) {
  if (!products.length) return [];
  return benchmarks.filter(bench => !bench.overview?.some(row => row.detected !== undefined)
    && products.every(product => rate(bench, product) !== null));
}

export function comparison(benchmarks: BenchmarkInfo[]) {
  const names = new Map(benchmarks.flatMap(b => (b.overview ?? []).map(row => [row.id, row.name] as const)));
  const ranked = Array.from(names, ([id, name]) => {
    const axes = sharedAxes(benchmarks, [id]);
    const mean = axes.reduce((sum, bench) => sum + rate(bench, id)!, 0) / (axes.length || 1);
    return { id, name, coverage: axes.length, mean };
  }).sort((a,b) => b.coverage - a.coverage || b.mean - a.mean);
  const columns = ranked.slice(0, 5).map(row => row.id);
  const eligible = ranked.slice(0, 5).filter(row => row.coverage >= 3);
  // Prefer the highest-ranked pair with enough common scores to draw a polygon.
  for (const [i, first] of eligible.entries()) {
    const second = eligible.slice(i+1).find(other => sharedAxes(benchmarks, [first.id, other.id]).length >= 3);
    if (second) return { ranked, columns, initial: [first.id, second.id] };
  }
  return { ranked, columns, initial: columns.slice(0,2) };
}

export function radarAxes(benchmarks: BenchmarkInfo[], series: string[]) {
  const common = sharedAxes(benchmarks, series);
  if (common.length >= 3) return {axes:common, partial:false};
  const scored = benchmarks.filter(b => !b.overview?.some(r => r.detected !== undefined));
  const available = scored.filter(b => series.some(id => rate(b,id) !== null));
  return {axes:available.length >= 3 ? available : scored, partial:true};
}

export const benchmarkLimit = 10;

export function defaultBenchmarks(ids:string[]) {
  return ids.slice(0,benchmarkLimit);
}

export function toggleBenchmark(selected:string[], id:string) {
  if (selected.includes(id)) return selected.length > 1 ? selected.filter(key=>key!==id) : selected;
  return selected.length < benchmarkLimit ? [...selected,id] : selected;
}
