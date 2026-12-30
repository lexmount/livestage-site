import {evaluationSource} from "./evaluation-source";
import registry from "../../reports/articles.json";
import reportMetadata from "../../reports/metadata.json";
import type { Language } from "./i18n.ts";
import type { BenchmarkInfo, Catalog, Snapshot } from "./results.ts";

export const DATASETS_URL = "https://github.com/lexmount/livestage#prepare-a-new-live-run";

export const WEBSTONE_REPOSITORY_URL = "https://github.com/lexmount/livestage";
export const FEEDBACK_URL = "https://github.com/lexmount/livestage-site/issues";
export const EVALUATION_URL = WEBSTONE_REPOSITORY_URL + "#prepare-a-new-live-run";
export const EVALUATION_SKILL = "https://github.com/lexmount/livestage/blob/main/.agents/skills/livestage/SKILL.md";

export const SUBMISSION_URL = "https://github.com/lexmount/livestage-site#for-agents";
export const SUBMISSION_SKILL = "https://github.com/lexmount/livestage-site/blob/main/.agents/skills/submit-livestage-result/SKILL.md";

// Relative links keep the reader on the English or Chinese copy of the page.
export function trackHref(id: string) {
  return `?${new URLSearchParams({track: id})}`;
}

export function benchmarkHref(id: string) {
  return `?${new URLSearchParams({ benchmark: id })}`;
}

export function navigationGroups(catalog: Catalog) {
  const groups = catalog.navigationGroups ?? [{ id: "tracks", name: "Tracks", description: "" }];
  return groups.map(group => ({
    ...group,
    upcoming: group.upcoming ?? [],
    tracks: catalog.tracks.filter(track => !catalog.navigationGroups || track.groupId === group.id).map(track => ({
      ...track, benchmarks: catalog.benchmarks.filter(benchmark => benchmark.trackId === track.id),
    })),
  }));
}

export function outputLayers(benchmarks: BenchmarkInfo[]) {
  return [...new Set(benchmarks.flatMap(bench=>bench.outputLayer ? [bench.outputLayer] : []))].sort();
}

export function benchmarkTabs(benchmarks: BenchmarkInfo[]) {
  return benchmarks.filter((bench,index)=>!bench.searchGroup ||
    benchmarks.findIndex(item=>item.searchGroup===bench.searchGroup)===index);
}

export function trackOverview(catalog: Catalog) {
  return navigationGroups(catalog).flatMap(group => group.tracks.filter(track => !track.url).map(track => ({
    ...track, groupName: group.name, views: track.benchmarks,
    benchmarks: benchmarkTabs(track.benchmarks),
  })));
}

type ReportMetadata = {
  version?: string;
  publishedAt: string;
  title: string;
  summary: string;
  benchmarkIds: string[];
  versionReport?: boolean;
  urls?: Partial<Record<Language, string>>;
  originalLanguage?: string;
};
const reports: Record<string, ReportMetadata> = reportMetadata.reports;

type Translation = {title:string; summary:string; url:string};
type Article = Record<Language,Translation> & {
  id:string; kind:string; date:string; benchmarks:string[];
  results?: {resultId:string; version:string; providerIds:string[]}[];
};
export const articles: Article[] = registry.articles.slice().sort((a,b) =>
  b.date.localeCompare(a.date));

export function localizedReport(id: string | undefined, fallback: string, language: Language) {
  if (id && reports[id]?.version) return `/studies/${id}/${language}/index.html`;
  return reportDestination(reports[id ?? ""] ?? {}, fallback, language).href;
}

export function reportDestination(metadata: Pick<ReportMetadata, "urls" | "originalLanguage">, fallback: string, language: Language) {
  const available = metadata.urls?.[language];
  if (available) return { href: available, language };
  const originalLanguage = metadata.originalLanguage;
  if (originalLanguage === "en" || originalLanguage === "zh") return { href: fallback, language: originalLanguage };
  return { href: fallback, language: undefined };
}

export type ReportReference = Pick<Snapshot, "id" | "performance"> & {
  benchmarks: Pick<Snapshot["benchmarks"][number], "reportUrl" | "id">[];
};

export function evaluationReports(catalog: Catalog, snapshots: ReportReference[], language: Language = "en") {
  const benches = trackOverview(catalog).flatMap(track => track.benchmarks);
  return Object.entries(reports).flatMap(([source, { publishedAt, title, summary, benchmarkIds, versionReport, urls, originalLanguage }]) => {
    const snapshot = snapshots.find(item => item.id === source);
    const benchmarks = benches.filter(bench => benchmarkIds.includes(bench.id));
    const date = publishedAt.slice(0, 10);
    const href = versionReport ? snapshot?.benchmarks[0]?.reportUrl : benchmarks[0]?.reportUrl;
    if (!snapshot || !date || !href || !benchmarks.length) return [];
    const destination = reportDestination({ urls, originalLanguage }, href, language);
    const track = catalog.tracks.find(item => item.id === benchmarks[0].trackId);
    const groupLabel = track && catalog.tracks.some(other=>other.id!==track.id && other.name===track.name)
      ? catalog.navigationGroups?.find(group=>group.id===track.groupId)?.name : undefined;
    const trackLanding = track && benches.find(bench => bench.trackId === track.id);
    return track && trackLanding ? [{ source, groupLabel, title, summary, date, publishedAt, href: localizedReport(source, href, language), yours: destination.href.startsWith("https://yours.lexmount.cn/") ? destination.href : undefined, language: destination.language, benchmarks, track, trackLanding }] : [];
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

type Edition = Pick<Snapshot, "id" | "version" | "benchmarks">;

export function isPublishedEdition(result: Pick<Snapshot,"id"|"version">) {
  return reports[result.id]?.version === result.version;
}

export function reportCards(catalog: Catalog, language: Language, scope: {
  trackId?: string; benchmarkId?: string; result?: Edition; providerId?: string;
} = {}) {
  const all = trackOverview(catalog).flatMap(track => track.benchmarks);
  const {result, benchmarkId, providerId} = scope;
  const measured = result?.benchmarks.find(bench=>bench.id===benchmarkId)?.providers ?? [];
  if (providerId && !measured.some(p=>p.id===providerId)) return [];
  const current = result && measured.length && isPublishedEdition(result) ? result : null;
  const cards = articles.flatMap(article => {
    if (article.kind !== "blog" && (!current || !article.results?.some(binding =>
      binding.resultId === current.id && binding.version === current.version &&
      (!providerId || binding.providerIds.includes(providerId))))) return [];
    if (providerId && article.kind !== "report") return [];
    const benchmarks = all.filter(bench => article.benchmarks.includes(bench.id));
    if (!benchmarks.some(bench => benchmarkId ? bench.id === benchmarkId : !scope.trackId || bench.trackId === scope.trackId)) return [];
    const { url, title, summary } = article[language];
    const tracks = catalog.tracks.filter(track => benchmarks.some(bench => bench.trackId === track.id));
    return [{ id: article.id, blog: article.kind === "blog", href: url, date: article.date, benchmarks, tracks, title, summary }];
  });
  if (!current || !benchmarkId) return cards;
  const study = reports[current.id];
  const benchmarks = all.filter(b=>b.id === benchmarkId && study.benchmarkIds.includes(b.id));
  if (!benchmarks.length) return [];
  const tracks = catalog.tracks.filter(track=>track.id === benchmarks[0].trackId);
  const base = {blog:false, tracks, benchmarks, date:study.publishedAt.slice(0,10)};
  cards.push({...base, id:current.id, href:localizedReport(current.id,"",language), title:study.title, summary:study.summary});
  // One public source can support multiple methods. Never infer a binding from a product name.
  for (const id of providerId ? [providerId] : measured.map(p=>p.id)) {
    const source = evaluationSource(current.id,id,current.version);
    if (!source) continue;
    for (const [index,link] of source.links.entries()) {
      if (link.demo || cards.some(card=>card.href===link.url)) continue;
      const names = measured.filter(p=>evaluationSource(current.id,p.id,current.version)?.links
        .some(other=>!other.demo && other.url===link.url)).map(p=>p.name);
      cards.push({...base, id:current.id+"/"+id+"/"+index, href:link.url,
        title:link.label, summary:names.join(" · ")+" · "+source.version});
    }
  }
  return cards.sort((a,b)=>b.date.localeCompare(a.date));
}
