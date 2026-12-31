"use client";

import type { Language } from "../lib/i18n";
import { MethodTags } from "./method-label";
import RunSettings from "./run-settings";
import ResultDialog from "./result-dialog";
import {canonicalVersion, formatMetric, type Catalog} from '../lib/results';
import {instanceId} from '../lib/methods';
import {benchmarkHref} from '../lib/overview';
import type {ComparisonRow} from '../lib/track-comparison';
import {MethodReports} from './evaluation-source';

type Props = {
  language: Language; row: ComparisonRow; catalog: Catalog; t: (text:string)=>string;
  onClose: ()=>void;
};

export default function ProductDetails({language,row,catalog,t,onClose}:Props) {
  const cells = Object.values(row.results);
  return <ResultDialog className="method-dialog product-dialog" title={row.name} closeLabel={t("Close details")} onClose={onClose}>
    <div className="method-identity">{t('Product ID')} · <code>{row.productId}</code></div>
    {cells.map(({column,provider:item})=>{
      const {info,snapshot,metric}=column;
      const version=canonicalVersion(snapshot!.version);
      const project=catalog.providerUrls[item.id];

      const counts=item.counts?.[metric.id];
      const value=item.scores[metric.id];
      return <fieldset key={info.id} className="method-history">
        <legend><a href={`${benchmarkHref(info.id)}&version=${version}&metric=${metric.id}`}>{t(info.name)} · {version}</a></legend>
        <span>{t(metric.label)}</span>
        <ul><li>
            <label>
              <strong>{item.name.split(' · ').map(t).join(' · ')}<MethodTags tags={item.tags} t={t}/></strong>
              <b>{formatMetric(value,metric.unit,metric.decimals)}</b>{counts&&<small> {counts.count}/{counts.total}</small>}
            </label>
            <div>{t('Method ID')} · <code>{row.id}</code></div>
            <div>{t('Test instance ID')} · <code>{instanceId(snapshot!.id,item.id)}</code></div>
            <RunSettings resultVersion={version} provider={item} language={language}/>
            {project && <a href={project} target="_blank" rel="noreferrer">{t('project')}</a>}
            <MethodReports catalog={catalog} result={snapshot!} benchmarkId={info.id}
              providerId={item.id} language={language} t={t}/>
          </li></ul>
      </fieldset>;
    })}
  </ResultDialog>;
}
