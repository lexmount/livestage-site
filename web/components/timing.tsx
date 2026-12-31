import EvidenceNote from "./evidence-note";
import type {Observation} from "../lib/results";
import type {Performance} from "../lib/results";
import type {Language} from "../lib/i18n";

import {primaryTimingRecord,seconds,intervals} from "../lib/timing";
import type {ProductTiming} from "../lib/results";

export function TimingCell({value,language}:{value?:ProductTiming["times"][string];language:Language}) {
  if (!value) return <>—</>;
  if (!value.n) return <span>{language==="zh"?"不适用":"Not applicable"}</span>;
  return <span className="time-value">{seconds(value.medianMs)}
    <small>P95 {seconds(value.p95Ms)} · n={value.n}</small></span>;
}

const glideClock: [string,string] = ["Glide starts at the same point as Skydive but ran on a different Mac.","Glide 与 Skydive 的计时起点相同，但在另一台 Mac 上运行。"];
const glideSwitch: [string,string] = ["Glide ran on a different Mac.","Glide 在另一台 Mac 上运行。"];
const notes: Record<string,[string,string]> = {
  session:["Session duration includes early stops and timeouts. First action time excludes sessions with no input.","会话耗时包括提前停止和超时的任务。未执行操作的会话不计入首次操作耗时。"],
  typed:["Includes failures. Skydive starts before input. Freefall starts after the first frame. The two clocks do not support a speed ranking.","含失败会话。Skydive 从输入前计时，Freefall 从首帧就绪后计时。计时起点不同，不作速度排名。"],
  first:["From runner start to the frame returned after the first action, including setup and transport. Screenshot-only sessions are excluded.","从执行器启动到首次操作后的画面返回，包含初始化和传输。不计仅截图的会话。"],
  switch:["We measure successful switches from the start of the spoken cue to the first click on the red button. Brief acknowledgments require continued clicking and have no switch time.","只统计成功切换的任务，从语音指令开始计时，到首次点击红色按钮为止。听到简短附和时应继续原来的操作，不计切换耗时。"],
  silence:["We first check for audio just before and after the user cuts in. A silent track has no stop time. For Freefall, we time the start of at least 250 ms of silence within 100 ms of its interruption signal. The median covers verified stops only.","先确认用户插话前后都有代理声音。若全程无声，就没有可测的停声时间。Freefall 连续静音至少 250 毫秒，且静音起点与打断信号相差不超过 100 毫秒，才计为有效停声。延迟从用户插话算起，中位数只统计有效停声。"],
};

function share(count:number,total:number) {
  return `${count}/${total} (${(count*100/total).toFixed(1)}%)`;
}

export default function Timing({data,language,observation,names}:{observation?:Observation;data:Performance;language:Language;names?:Record<string,string>}){
  const zh=language==="zh";
  const lang=zh?1:0;
  const freefall=data.freefall;
  const primary=primaryTimingRecord(data);
  if (!primary?.times) return null;
  const {times}=primary;
  const key=times.session ? "session" : Object.keys(times)[0];
  if (!key) return null;
  const priced=Object.entries(data).filter(([,rec])=>typeof rec?.costUsd==="number" && Number.isFinite(rec.costUsd));
  return <details className="timing">
    <summary>{priced.length || freefall?.inputAudioReferenceUsd !== undefined
      ? (zh ? "计时与费用" : "Timing and costs")
      : (zh ? "计时说明" : "Timing notes")}</summary>
    {freefall?.clips && typeof freefall.within1s==="number" && typeof freefall.overlap==="number" && freefall.times?.silence &&
      <p><strong>Freefall</strong>{freefall.detected !== undefined && (zh ? ` · 检出声音 ${freefall.detected}/${freefall.clips}` : ` · Audio detected ${freefall.detected}/${freefall.clips}`)} · {zh?"有效停声":"Matched stops"} {share(freefall.times.silence.n,freefall.clips)} · {zh?"一秒内停声":"Within 1 second"} {share(freefall.within1s,freefall.clips)} · {zh?"确认声音重叠":"Verified overlaps"} {freefall.overlap}/{freefall.clips}</p>}
    {data.skydive?.detected===0 && <p>Skydive · {zh?"未检出语音，停声延迟不适用":"No voice detected. Stop latency does not apply."} (0/{data.skydive.clips})</p>}
    <p>{zh?"P50 为中位数，P95 为第 95 百分位，n 为计时样本数。":"P50 is the median, P95 the 95th percentile and n the number of timed cases."}</p>
    {freefall && times.session && <p>{zh
      ? "Freefall 在 107 题中接收实时 Ubuntu 桌面，禁止录屏的第 050 题按操作更新截图。Skydive 全程按操作更新截图。两者画面更新方式不同。"
      : "Freefall used live Ubuntu video for 107 tasks and action snapshots for task 050, which prohibits recording. Skydive used action snapshots throughout."}</p>}
    <p>{notes[key]?.[lang]}{data.glide && " " + (key==="switch" ? glideSwitch : glideClock)[lang]}</p>
    {observation && <EvidenceNote lines={observation[language]} />}
    {freefall?.usage?.audio_s!==undefined && freefall.usage.frames!==undefined && freefall.usage.tools!==undefined &&
      <p>Freefall · {freefall.usage.audio_s} {zh?"秒输入音频":"s of input audio"} · {freefall.usage.frames} {zh?"帧":"frames"} · {freefall.usage.tools} {zh?"次工具调用":"tool calls"}</p>}
    {priced.length > 0 && <>
      <p>{zh ? "所有计分任务的 Token 总费用按标准价格计算，低峰时段半价。" : "Token totals cover all graded tasks at standard rates. Off-peak rates are half price."}</p>
      <ul>{priced.map(([id, rec]) => <li key={id}>
        <strong>{names?.[id] ?? id}</strong> ${rec.costUsd!.toFixed(2)}
        {rec.usage?.turns !== undefined && rec.usage?.tools !== undefined &&
          <span> · {rec.usage.turns} {zh ? "回合" : "turns"} · {rec.usage.tools} {zh ? "次工具调用" : "tool calls"}</span>}
      </li>)}</ul>
    </>}
    {freefall?.inputAudioReferenceUsd!==undefined && <p>≈ ${freefall.inputAudioReferenceUsd.toFixed(2)} · {zh?"仅估算 Freefall 输入音频。每秒按 10 个 token、每百万 token 32 美元计一次，未考虑静音过滤、上下文复用、图像、文字和输出。":"Freefall input audio alone, priced once at 10 tokens/s and $32 per million tokens. Excludes silence filtering, context reuse, images, text and output."} <a href="https://developers.openai.com/api/docs/models/gpt-realtime-2.1">GPT-Realtime-2.1</a> · <a href="https://developers.openai.com/api/docs/guides/voice-latency-cost?voice-api=realtime">{zh?"音频计量":"Audio tokens"}</a></p>}
  </details>;
}

export function TimingSummary({data,product,t}:{data?:Performance;product:string;t:(key:string)=>string}) {
  const record = data?.[product as keyof Performance];
  if (!record?.times) return null;
  return <span className="time-summary">{Object.entries(record.times).map(([key,value])=>
    value.n>0 && <small key={key}>{t(intervals[key])} <span>{seconds(value.medianMs)}</span></small>
  )}</span>;
}
