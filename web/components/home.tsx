"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpenText, Database, FileJson2, Star, ArrowRight, ArrowUpRight, Bot, Clipboard, Gamepad2, Globe2, MousePointerClick } from "lucide-react";
import { reportCards, trackHref, benchmarkHref, DATASETS_URL, EVALUATION_URL, EVALUATION_SKILL, SUBMISSION_SKILL, SUBMISSION_URL, WEBSTONE_REPOSITORY_URL, trackOverview } from "../lib/overview";
import { OverviewBars } from "./overview-bars";
import type { Language } from "../lib/i18n";
import type { ReportReference } from "../lib/overview";
import type { Catalog } from "../lib/results";

type Props = { catalog: Catalog; snapshots: ReportReference[]; language?: Language; t: (value: string) => string };
export const TRACK_ICONS: Record<string, typeof Globe2> = { browser: MousePointerClick, games: Gamepad2, interruption: Bot };

type Cards = ReturnType<typeof reportCards>;
type Copy = Pick<Props,"language"|"t">;

function Blog({catalog,language="en",t,cards}: Copy & {catalog:Catalog; cards:Cards}) {
  const [track,setTrack] = useState("");
  const [benchmark,setBenchmark] = useState("");
  const tracks = trackOverview(catalog);
  const selected = tracks.find(item=>item.id===track);
  const matches = cards.filter(card=>card.benchmarks.some(b=>
    (!track || b.trackId===track) && (!benchmark || b.id===benchmark)));
  return <EvaluationReports filter={track+"/"+benchmark} reports={matches} language={language} t={t} blog home>
    <div className="publication-filters">
      <div role="group" aria-label={t("Track")}>
        <button aria-pressed={!track} onClick={()=>{setTrack(""); setBenchmark("");}}>{t("All tracks")}</button>
        {tracks.map(item=><button key={item.id} data-track={item.id} aria-pressed={track===item.id}
          onClick={()=>{setTrack(item.id); setBenchmark("");}}>{t(item.name)}</button>)}
      </div>
      {selected && <div role="group" aria-label={t("Benchmarks")}>
        <button aria-pressed={!benchmark} onClick={()=>setBenchmark("")}>{t("Any benchmark")}</button>
        {selected.benchmarks.map(item=><button key={item.id} data-benchmark={item.id}
          aria-pressed={benchmark===item.id} onClick={()=>setBenchmark(item.id)}>{t(item.name)}</button>)}
      </div>}
    </div>
  </EvaluationReports>;
}

export function EvaluationReports({reports,t,language="en",blog=false,home=false,filter="",children}:Copy & {
  reports:Cards; blog?:boolean; home?:boolean; filter?:string; children?:React.ReactNode;
}) {
  const grid=useRef<HTMLDivElement>(null);
  const [columns,setColumns]=useState(1);
  const [page,setPage]=useState(0);
  useEffect(()=>setPage(0),[filter]);
  useEffect(()=>{
    const element=grid.current!;
    const observer=new ResizeObserver(()=>{
      setColumns(getComputedStyle(element).gridTemplateColumns.split(" ").length);
    });
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);
  const size=columns*(home?2:1);
  const pages=Math.ceil(reports.length/size);
  const current=Math.max(0,Math.min(page,pages-1));
  const id=blog?"blog":"reports";
  return <section className="evaluation-articles" id={id} aria-labelledby={id+"-heading"}>
    <h2 id={id+"-heading"}>{t(blog?"Blog":"Reports")}</h2>
    {children}
    {!reports.length && <p>{t("No blog posts match these filters.")}</p>}
    <div className="article-grid" ref={grid}>
      {reports.slice(current*size,(current+1)*size).map(report=>{
        const Icon = report.tracks.length>1 ? BookOpenText : TRACK_ICONS[report.tracks[0].id] ?? BookOpenText;
        // The last word stays with the arrow, so the arrow never wraps onto a line of its own.
        const title=blog ? report.title : t(report.title);
        const end = title.match(/(?:[!-~]+|.)$/u)?.[0] ?? "";
        return <article key={report.id} className="article-card" data-report={report.id}>
          <div className="article-topic"><Icon size={18} aria-hidden="true"/><span>{report.tracks.map(track=>t(track.name)).join(" · ")}</span></div>
          <h3><a href={report.href} hrefLang={language} target="_blank" rel="noreferrer">{title.slice(0,title.length-end.length)}<span className="article-title-end">{end}{"\u00a0"}<ArrowUpRight size={15} aria-hidden="true"/></span><span className="sr-only"> ({t("opens in a new tab")})</span></a></h3>
          <p>{t(report.summary)}</p>
          <div className="article-date">{t("Published")} <time dateTime={report.date}>{report.date}</time></div>
          <details className="article-links">
            <summary>{language==="zh"?`相关评测（${report.benchmarks.length}）`:`Benchmarks (${report.benchmarks.length})`}</summary>
          <div className="article-related"><span>{t("Track")}</span>{report.tracks.map(track=><a key={track.id} href={track.overview ? trackHref(track.id) : benchmarkHref(report.benchmarks.find(bench=>bench.trackId===track.id)!.id)}>{t(track.name)} <ArrowRight size={12} aria-hidden="true"/></a>)}</div>
          <div className="article-tags">
            <span className="article-related-label">{t("Benchmarks")}</span>
            {report.benchmarks.map(bench=><a key={bench.id} href={benchmarkHref(bench.id)}>{t(bench.name)} <ArrowRight size={12} aria-hidden="true"/></a>)}
          </div>
          </details>
        </article>;
      })}
    </div>
    {pages>1 && <nav className="report-pagination" aria-label={t(blog?"Blog":"Reports")}>
      <button disabled={!current} onClick={()=>setPage(current-1)}>{t("Previous")}</button>
      <span role="status">{current+1} / {pages}</span>
      <button disabled={current===pages-1} onClick={()=>setPage(current+1)}>{t("Next")}</button>
    </nav>}
  </section>;
}

export default function Home({ catalog, snapshots, t, language = "en" }: Props) {
  const tracks = trackOverview(catalog);
  const blogs = reportCards(catalog,language);
  const count = new Set(tracks.flatMap(track => track.benchmarks.map(benchmark => benchmark.name))).size;
  const evaluationPrompt = t("Install and use the LiveStage evaluation skill at {skill} to evaluate [the tools or models I want to compare].").replace("{skill}", EVALUATION_SKILL) + " " + t("Before running, check the site catalog for example.taskId or demoTaskId. A fresh screen recording of that task for each method is strongly recommended but optional. Keep it private unless I approve publication.");
  const submissionPrompt = t("Install the LiveStage submission skill at {skill} and use it to submit these benchmark results and public evidence as a pull request to lexmount/livestage-site.").replace("{skill}", SUBMISSION_SKILL) + " " + t("Keep blogs, reports and source links private unless I explicitly request their publication on LiveStage.") + " " + t("Run npm run demos in the site checkout. Strongly recommend an optional screen recording of the designated task per method. Refresh it with each result update or omit it. Label replays. Only link clips approved for public release.");

  return <div className="overview">
    <section className="overview-hero">
      <div>
        <h1>LiveStage</h1>
        <p><strong>{t("A stage to compare computer-use agents on real-time interactive tasks.")}</strong>{t("LiveStage tests how agents use apps, play games and respond to interruptions.")}</p>
        <div className="overview-actions">
          <a href="#overview-title" className="overview-primary">{t("Compare results")} <ArrowRight size={17} aria-hidden="true" /></a>
          <a className="overview-star" href={WEBSTONE_REPOSITORY_URL} target="_blank" rel="noreferrer"><Star size={16} aria-hidden="true" />{language==="zh"?"在 GitHub 上加星":"Star on GitHub"} <ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
      <dl className="overview-stats">
        <div><dt>{t("Tracks")}</dt><dd>{tracks.length}</dd></div>
        <div><dt>{t("Benchmarks")}</dt><dd>{count}</dd></div>
        <div><dt>{language==="zh"?"方法":"Methods"}</dt><dd>{new Set(catalog.benchmarks.flatMap(b=>b.overview?.map(r=>r.id)??[])).size}</dd></div>
        <div><dt>{t("Blogs")}</dt><dd>{blogs.length}</dd></div>
      </dl>
      <div className="overview-about">
        <nav aria-label={t("Lexmount projects")}>
          <a className="company" href="https://lexmount.com/" target="_blank" rel="noopener" referrerPolicy="origin">
            <img src="/brand/lexmount.png" alt="" width={24} height={24} /><b>{t("About Lexmount")}</b><ArrowUpRight size={14} aria-hidden="true" />
            <span>{t("Agent apps and infrastructure for browsers and computers")}</span>
            <span className="compact-copy">{t("Apps & infrastructure")}</span>
          </a>
          {[
            { name: "Lexmount Browser", logo: "/brand/browser.png", href: "https://browser.lexmount.com/",
              description: t("Cloud browsers for agents"), compact: t("Cloud sessions") },
            { name: "Yours", logo: "/brand/yours.png", href: "https://yours.lexmount.com/artifact-site",
              description: t("Host and share agent work"), compact: t("Share agent work") },
            { name: "Moli", logo: "/brand/moli.png", href: "https://github.com/lexmount/moli",
              description: t("Fast, precise, memory-efficient agent-native browser"), compact: t("Fast, precise, low-RAM browser") },
            { name: "Webstone", logo: "/brand/webstone.png", href: "https://webstone.lexmount.io/",
              description: t("Compare browsers and web tools"), compact: t("Rank browsers & web tools") },
          ].map(({ name, logo, href, description, compact }) => (
            <a key={name} href={href} target="_blank" rel="noopener" referrerPolicy="origin">
              <img src={logo} alt="" width={24} height={24} /><b>{name}</b><ArrowUpRight size={14} aria-hidden="true" />
              <span>{description}</span><span className="compact-copy">{compact}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
    <section className="getting-started" aria-label={t("Get started")}>
      <article id="run-evaluation" className="getting-started-card">
        <Bot size={23} aria-hidden="true" />
        <h2>{t("Run an evaluation")}</h2>
        <p>{t("Choose benchmarks, run tools and score results with LiveStage.")}</p>
        <div className="getting-started-actions"><AgentPrompt id="evaluation-prompt" prompt={evaluationPrompt} t={t} /><a href={EVALUATION_URL} target="_blank" rel="noreferrer">livestage <ArrowUpRight size={14} aria-hidden="true" /></a></div>
      </article>
      <article id="submit-results" className="getting-started-card">
        <FileJson2 size={23} aria-hidden="true" />
        <h2>{t("Submit results")}</h2>
        <p>{t("Submit results and evidence. A recording of the shared task is optional but encouraged.")}</p>
        <div className="getting-started-actions"><AgentPrompt id="submission-prompt" prompt={submissionPrompt} t={t} /><a href={SUBMISSION_URL} target="_blank" rel="noreferrer">livestage-site <ArrowUpRight size={14} aria-hidden="true" /></a></div>
      </article>
      <article className="getting-started-card">
        <Database size={23} aria-hidden="true" />
        <h2>{t("Get datasets")}</h2>
        <p>{t("Download the original tasks and verify the audio files.")}</p>
        <div className="getting-started-actions"><a className="dataset-action" href={DATASETS_URL} target="_blank" rel="noreferrer">{t("Get instructions")} <ArrowUpRight size={16} aria-hidden="true" /></a></div>
      </article>
    </section>
    <OverviewBars snapshots={snapshots} catalog={catalog} t={t} language={language}/>
    <Blog catalog={catalog} cards={blogs} t={t} language={language} />
  </div>;
}

function AgentPrompt({ id, prompt, t }: { id: string; prompt: string; t: Props["t"] }) {
  const [copyStatus, setCopyStatus] = useState("");
  const promptRef = useRef<HTMLTextAreaElement>(null);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      setCopyStatus("Select and copy the prompt below.");
      promptRef.current?.focus();
      promptRef.current?.select();
      return;
    }
    setCopyStatus("Prompt copied");
  }

  return (
    <div className="prompt-panel">
      <button type="button" onClick={copyPrompt}><Clipboard size={16} aria-hidden="true" />{t(copyStatus === "Prompt copied" ? copyStatus : "Copy prompt")}</button>
      <span className="sr-only" role="status">{copyStatus && t(copyStatus)}</span>
      {copyStatus === "Select and copy the prompt below." && <textarea ref={promptRef} id={id} aria-label={t("Copy prompt")} readOnly value={prompt} autoFocus onFocus={event => event.currentTarget.select()} />}
      {copyStatus === "Select and copy the prompt below." && <p className="copy-hint">{t("Prompt selected. Use your device’s copy command.")}</p>}
    </div>
  );
}
