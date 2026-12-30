import metadata from '../../reports/metadata.json';

export type EvaluationSource = {
  version: string;
  publisher: string;
  origin: 'author' | 'blog' | 'paper' | 'repository' | 'model-card' | 'archive';
  links: {label: string; url: string; demo?: {taskId:string; version:string; kind:"measured"|"replay"}}[];
};
const evaluations = metadata.evaluations as Record<string, Record<string, EvaluationSource>>;
export function evaluationSource(resultId: string | undefined, providerId: string, version?: string) {
  if (!resultId) return null;
  const source = evaluations[resultId]?.[providerId];
  const studies: Record<string,{title:string;version?:string}> = metadata.reports;
  return source && (!version || source.version === version) && source.version === studies[resultId]?.version ? source : null;
}
export function evaluationOrigin(source: EvaluationSource) {
  if (source.origin === 'author') return 'Report author’s evaluation';
  if (source.origin === 'blog') return 'Official blog';
  if (source.origin === 'paper') return 'Research paper';
  if (source.origin === 'repository') return 'Public code and results';
  if (source.origin === 'model-card') return 'Model card';
  return 'Published trajectories';
}
