import { reportCards } from "../lib/overview";
import type { Catalog, Snapshot } from "../lib/results";
import type { Language } from "../lib/i18n";
import { evaluationSource, evaluationOrigin, type EvaluationSource as Source } from '../lib/evaluation-source';

export function MethodReports({catalog, result, benchmarkId, providerId, language, t}: {
  catalog:Catalog; result:Snapshot; benchmarkId:string; providerId:string; language:Language; t:(text:string)=>string;
}) {
  const reports=reportCards(catalog,language,{result,benchmarkId,providerId});
  if (!reports.length) return null;
  const source=evaluationSource(result.id,providerId,result.version);
  return <section className="method-reports evaluation-source">
    <h3>{t("Reports")} · {result.version}</h3>
    {reports.map(report=><a key={report.href} href={report.href} target="_blank" rel="noreferrer">{t(report.title)}</a>)}
    {source && <p>{source.publisher} · {t(evaluationOrigin(source))}</p>}
  </section>;
}

export default function EvaluationSource({source, t}: {source: Source; t: (text: string) => string}) {
  return <section className="evaluation-source" aria-label={t('Evaluation source')}>
    <h3>{t('Evaluation source')}</h3>
    <p>{source.publisher} · {t(evaluationOrigin(source))}</p>
    <ul>{source.links.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{t(link.label)}</a></li>)}</ul>
  </section>;
}

export function EvaluationOrigin({resultId, version, providerId, t}: {resultId?: string; version?:string; providerId: string; t: (text: string) => string}) {
  const source = evaluationSource(resultId, providerId, version);
  if (!source) return null;
  return <small className="evaluation-source-label">{t(evaluationOrigin(source))}</small>;
}

export function DemoLinks({result, providers, task, zh}: {
  result: {id:string; version:string}; providers: {id:string; name:string}[]; task:string; zh:boolean;
}) {
  const clips = providers.flatMap(provider => {
    const clip = evaluationSource(result.id,provider.id,result.version)?.links.find(link =>
      link.demo?.taskId === task && link.demo.version === result.version);
    if (!clip) return [];
    const kind = clip.demo?.kind === "replay" ? (zh?"补录":"Replay") : (zh?"实测":"Measured");
    return <a key={provider.id} href={clip.url} target="_blank" rel="noopener noreferrer">
      {provider.name} · {kind} ↗
    </a>;
  });
  if (!clips.length) return null;
  return <div className="benchmark-links demo-links">
    <strong>{zh?"同题录屏":"Task videos"} · {task}</strong>{clips}
  </div>;
}
