"use client";

import { useEffect, useState } from "react";
import { ArrowRight, FileText, Play } from "lucide-react";
import type { Language } from "../lib/i18n";
import type { BenchmarkInfo, Catalog } from "../lib/results";
import { benchmarkHref, trackHref, trackOverview } from "../lib/overview";
import { ScoreRadar } from "./score-radar";
import { benchmarkLimit, comparison, defaultBenchmarks, rate, radarAxes, toggleBenchmark } from "../lib/comparison";
import { methodColor } from "./method-selector";
import ChartSwitch, { type ChartView } from "./chart-switch";
import EvidenceNote from "./evidence-note";
import {TimingSummary} from "./timing";
import type {ReportReference} from "../lib/overview";
import InfoTooltip from "./info-tooltip";
import ExampleDialog from "./example-dialog";

type Local = { language: Language; t: (text: string) => string };
export function SampleButtons({ bench, language, t }: Local & { bench: BenchmarkInfo }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const zh = language === "zh";
  if (bench.id==="osworld" && !bench.sample) return <span className="sample-buttons"><a className="case-link" href={`/studies/osworld-v21/${language}/ubuntu-044.html`}
    title={zh?"第 044 题":"Task 044"} aria-label={zh?"看例题 · OSWorld 第 044 题":"View task · OSWorld 044"}><FileText size={13} aria-hidden="true"/><span>{zh?"看例题":"View task"}</span></a></span>;
  if (bench.id==="macarena" && !bench.sample) return <span className="sample-buttons"><a className="case-link" href={`/studies/macarena/${language}/tasks.html`}
    title={zh?"逐题对比":"Task explorer"} aria-label={zh?"看例题 · MacArena":"View tasks · MacArena"}><FileText size={13} aria-hidden="true"/><span>{zh?"看例题":"View tasks"}</span></a></span>;
  if (!bench.sample) return null;
  const label = zh ? "视频示例" : "Video example";
  return (
    <>
      <span className="sample-buttons">
        <button
          title={t(bench.name)}
          aria-label={`${label} · ${t(bench.name)}`}
          data-sample="example"
          disabled={!ready}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <Play size={13} fill="currentColor" />
          <span>{label}</span>
        </button>
      </span>
      {open && (
        <ExampleDialog
          title={bench.name}
          description={bench.description}
          benchmarks={[bench]}
          onClose={() => setOpen(false)}
          t={t}
          language={language}
        />
      )}
    </>
  );
}

export function OverviewBars({
  catalog, snapshots,
  language,
  t,
}: Local & { catalog: Catalog; snapshots: ReportReference[] }) {
  const zh = language === "zh";
  const [showTimes,setShowTimes] = useState(false);
  const times = new Map(snapshots.flatMap(s=>s.benchmarks.map(b=>[b.id,s.performance] as const)));
  const tracks = trackOverview(catalog).filter(track=>track.benchmarks.length);
  const all = tracks.flatMap(track=>track.benchmarks);
  const first = defaultBenchmarks(all.map(bench=>bench.id));
  const [selected,setSelected] = useState(first);
  const groups = tracks.map(track=>({
    ...track, benchmarks:track.benchmarks.filter(bench=>selected.includes(bench.id)),
  })).filter(track=>track.benchmarks.length);
  const benchmarks = groups.flatMap(group => group.benchmarks);
  const {ranked, columns:defaults, initial} = comparison(all);
  const colors = Object.fromEntries(ranked.map(({id}, i) => [id, methodColor(i,id)]));
  const [series, setSeries] = useState(initial);
  const [columns, setColumns] = useState(defaults);
  const products = new Map(ranked.filter(row => columns.includes(row.id)).map(row => [row.id, row.name]));
  function toggleColumn(id:string) {
    if (columns.includes(id)) {
      const remaining = columns.filter(key => key !== id);
      const kept = series.filter(key => key !== id);
      setColumns(remaining);
      setSeries(kept.length ? kept : remaining.slice(0,1));
    } else if (columns.length < 5) {
      setColumns([...columns,id]);
    }
  }
  const audioStudy = benchmarks.find(b => b.overview?.some(row => row.detected !== undefined));
  const playback = audioStudy?.overview;
  const freefall = playback?.find(row => row.id === "freefall" || row.id === "lex-freefall");
  const silent = playback?.filter(row => row.detected === 0) ?? [];
  const {axes,partial} = radarAxes(benchmarks, series);
  const [view, setView] = useState<ChartView>("radar");
  const canRadar = axes.length >= 3;
  const radar = canRadar && view === "radar";
  return (
    <section className="score-overview" aria-labelledby="overview-title">
      <div className="score-heading">
        <h2 id="overview-title" tabIndex={-1}>{zh ? "评测总览" : "Benchmark overview"}</h2>
        <div className="score-controls">
          <label className="show-times"><input type="checkbox" checked={showTimes} onChange={e=>setShowTimes(e.target.checked)}/>{zh?"显示用时":"Show times"}</label>
          <ChartSwitch view={radar ? "radar" : "bars"} canRadar={canRadar} t={t} onChange={setView} />
        </div>
      </div>
      <p>{zh
        ? "OSWorld 显示平均得分，其他项目显示通过率。下划线标出所选产品中的最高分。"
        : "OSWorld shows mean scores. Other rows show pass rates. Underlines mark the leader among selected products."}</p>
      {showTimes && <p role="note">{zh
        ? "用时取中位数，单位为秒。各项目的计时起点不同，有的还包含提前停下的任务，所以用时短不一定代表更快。"
        : "Times are medians in seconds. Benchmarks start the clock at different points, and some include runs that stopped early, so a shorter time doesn’t always mean a faster agent."}</p>}
      <div className="comparison-tools">
        <details className="benchmark-picker" name="overview-filter">
          <summary>{zh?"评测项目":"Benchmarks"} · {selected.length}/{Math.min(all.length,benchmarkLimit)}</summary>
          <div className="benchmark-options">
            {tracks.map(track=><fieldset className="comparison-options" key={track.id}>
              <legend>{t(track.name)}</legend>
              {track.benchmarks.map(bench=>{
                const checked = selected.includes(bench.id);
                return <label key={bench.id}>
                  <input type="checkbox" value={bench.id} checked={checked}
                    disabled={checked ? selected.length===1 : selected.length>=benchmarkLimit}
                    onChange={()=>setSelected(current=>toggleBenchmark(current,bench.id))}/>
                  {t(bench.name)}
                </label>;
              })}
            </fieldset>)}
          </div>
          {all.length>benchmarkLimit && <small>{zh
            ? `最多选 ${benchmarkLimit} 项，取消一项即可换选。`
            : `Choose up to ${benchmarkLimit} benchmarks. Deselect one to swap it.`}</small>}
        </details>
        <details className="column-picker" name="overview-filter">
          <summary>{zh?"表格方法":"Methods"} · {columns.length}/5</summary>
          <fieldset className="comparison-options">
            <legend>{zh?"最多选 5 个。取消一个即可换选。":"Choose up to 5. Deselect one to swap it."}</legend>
            {ranked.map(({id,name}) => <label key={id}>
              <input type="checkbox" checked={columns.includes(id)} disabled={columns.includes(id) ? columns.length===1 : columns.length===5}
                onChange={()=>toggleColumn(id)} />{name}
            </label>)}
          </fieldset>
        </details>
        {radar && <fieldset className="series-picker">
          <legend className="sr-only">{zh?"雷达图方法":"Radar methods"}</legend>
          <span>{zh?"雷达图":"On radar"}</span>
          {Array.from(products, ([id,name]) => <label key={id} style={{color:colors[id]}}>
            <input type="checkbox" checked={series.includes(id)} disabled={series.length===1 && series.includes(id)}
              onChange={e=>setSeries(e.target.checked ? [...series,id] : series.filter(key=>key!==id))} />{name}
          </label>)}
        </fieldset>}
        <button className="comparison-reset" onClick={()=>{setSelected(first); setColumns(defaults); setSeries(initial)}}>{zh?"重置":"Reset"}</button>
      </div>
      <div className={radar ? "overview-radar" : undefined}>
        {radar && <div className="overview-chart">
          <ScoreRadar axes={axes} products={series} colors={colors} t={t} />
          <p role="status">{partial
            ? (zh?"只连接相邻的实测成绩，缺测处留空。":"Lines connect adjacent scores. Gaps mean no data.")
            : (zh ? `共同项目 ${axes.length} 项，不含停声测试。` : `${axes.length} shared benchmarks, excluding speech stops.`)}</p>
        </div>}
        <div className="comparison-table">
          <div className="score-scroll" role="region" aria-labelledby="overview-title" tabIndex={0}>
        <table className="score-table" aria-labelledby="overview-title">
          <thead>
            <tr>
              <th scope="col">{zh ? "评测项目" : "Benchmark"}</th>
              {Array.from(products, ([id, name]) => (
                <th scope="col" key={id} data-product={id}>
                  <span className="score-dot" style={{background:colors[id]}} />{name}
                </th>
              ))}
              <th scope="col"><span className="sr-only">{zh ? "示例" : "Example"}</span></th>
            </tr>
          </thead>
          {groups.map(group => (
            <tbody className="score-group" key={group.id}>
              <tr><th scope="rowgroup" colSpan={products.size + 2}><a href={group.overview ? trackHref(group.id) : benchmarkHref(group.benchmarks[0].id)}>{t(group.name)} <ArrowRight size={14} aria-hidden="true" /></a></th></tr>
              {group.benchmarks.map(bench => (
                <tr className="score-row" key={bench.id} data-benchmark={bench.id}>
                  <th scope="row">
                    <a href={benchmarkHref(bench.id)}>
                      {t(bench.name).replace(/\s*·\s*\d+\/\d+$/, "")} <ArrowRight size={14} aria-hidden="true" />
                    </a>
                    {bench.criterion && <InfoTooltip label={t(bench.name)} description={bench.criterion[language]} detailsLabel={t("details")} />}
                    <p>{bench.overview?.[0]?.total && <span className="case-count">{bench.overviewLabel && `${bench.overviewLabel[language]} · `}<span style={{whiteSpace:"nowrap"}}>{zh ? `${bench.overview[0].total} 个用例` : `${bench.overview[0].total} cases`}</span></span>}</p>
                  </th>
                  {Array.from(products.keys(), id => {
                    const value = rate(bench, id);
                    const pct = value === null ? null : value * 100;
                    const audio = bench.overview?.some(row => row.detected !== undefined);
                    const result = bench.overview?.find(row => row.id === id);
                    const peers = [...products.keys()].filter(other => other !== id)
                      .map(other => rate(bench, other)).filter(peer => peer !== null);
                    const leads = !audio && value !== null && peers.length > 0 && peers.every(peer => value > peer);
                    return (
                      <td key={id} data-product={id} className="score-line" data-leading={leads || undefined}
                          aria-label={leads && pct !== null ? (zh ? "领先 " : "Highest ") + pct.toFixed(1) + "%" : undefined}>
                        {pct === null ? (
                          <span className="score-na">{result?.detected === 0 ? <>
                            {zh ? "不适用" : <><span className="stop-label">Not applicable</span><abbr className="stop-short" title="Not applicable">N/A</abbr></>}
                            <small>{zh ? "发声" : "Voice"} {result.detected}/{result.total}</small>
                          </> : audio && result?.detected !== undefined ? (zh ? "插话时无重叠" : "No overlap")
                            : <><span aria-hidden="true">—</span><span className="sr-only">{zh ? "暂无数据" : "No data"}</span></>}</span>
                        ) : (
                          <>
                            <b>{pct.toFixed(1)}%</b>
                            {!radar && !audio && <span className="score-track">
                              <span style={{ width: pct + "%", background:colors[id] }} />
                            </span>}
                          </>
                        )}
                        {showTimes && <TimingSummary data={times.get(bench.id)} product={result?.providerId ?? id} t={t} median={false}/>}
                      </td>
                    );
                  })}
                  <td><SampleButtons bench={bench} t={t} language={language} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
          </div>
        </div>
      </div>
      <div className="overview-notes">
      {silent.filter(row=>columns.includes(row.id)).map(row => <details key={row.id} className="speech-check audio-context">
        <summary>{zh ? `为什么停声评测不适用于 ${row.name}？` : `Why is the speech stop test not applicable to ${row.name}?`}</summary>
        <p>{zh
          ? `在本次测试模式下，${row.name} 在 ${row.total} 次测试中都没有发声。没有语音可打断，就无法计算停声率和停声时间。用户改口后它能否调整操作，另行评分。`
          : `In the mode we tested, we detected no voice output from ${row.name} in any of the ${row.total} clips. Without speech to interrupt, we can’t measure a stop rate or a stop time. We score changes in the agent’s actions separately.`}</p>
        {freefall && columns.includes(freefall.id) && freefall.count !== null && freefall.detected !== undefined && <p>{zh
          ? `${freefall.name} 有 ${freefall.detected} 条录音检出声音。上表的停声率按全部 ${freefall.total} 条计算，其中 ${freefall.count} 条确认停声。`
          : `We detected ${freefall.name} audio in ${freefall.detected} clips. The stop rate above counts ${freefall.count} verified stops across all ${freefall.total} clips.`}</p>}
      </details>)}
      {benchmarks.map(bench => bench.observation && <EvidenceNote key={bench.id} lines={bench.observation[language]} />)}
      </div>
    </section>
  );
}
