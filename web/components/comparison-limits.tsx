import type { Language } from "../lib/i18n";
import osworld from "../lib/osworld-lex.json";
import game from "../lib/game-bench-lex.json";
import typed from "../lib/miniwob-typed.json";

const action = {
  en: "Wait up to 10 s for the first click after the cue. Observe until 6 s after the clip ends.",
  zh: "提示音结束后最多等 10 秒，录音播完后继续观察 6 秒。",
};
const limits: Record<string, Record<Language, string>> = {
  osworld: {
    en: "LiveStage allows 30 min and 500 individual inputs per task across all phases, including planning and verification. OSWorld can count multiple inputs as one step.",
    zh: "108 题，LiveStage 每题最多 30 分钟、500 次输入。多个阶段共用额度，规划和自检均计时。OSWorld 官方的一步可含多次输入。",
  },
  macarena: {
    en: "49 MacPaw tasks, 30 min each in a fresh macOS guest.",
    zh: "MacPaw 原创 49 题，每题 30 分钟，每次使用全新的 macOS 客机。",
  },
  miniwob: {
    en: "65 s per episode, seed 1. Text and audio each cover 130 tasks.",
    zh: "每题 65 秒，随机种子为 1。文本和语音各 130 题。",
  },
  "game-bench": {
    en: "English, seed 1. One 4-hour session. Levels 1–20 get 180 s each, 29–40 get 300 s, level 50 gets 600 s and all others get 240 s.",
    zh: "英文版，随机种子为 1。单次连续运行最多 4 小时。第 1–20 关每关 180 秒，第 29–40 关每关 300 秒，第 50 关 600 秒，其余每关 240 秒。",
  },
  cekura: action,
  "full-duplex-bench": action,
  "full-duplex-audio": {
    en: "400 clips played at real speed with 3 s of observation after each clip. A stop requires 250 ms of continuous silence.",
    zh: "400 段录音按原速播放，每段播完后再观察 3 秒。连续静音 250 毫秒才算停声。",
  },
};

function DesktopResults({zh}: {zh: boolean}) {
  const trials = osworld.trials;
  const mean = (rows: typeof trials) =>
    (100 * rows.reduce((sum, row) => sum + row.score, 0) / rows.length).toFixed(2);
  const full = trials.filter(row => row.score === 1).length;
  const count = (status: string) => trials.filter(row => row.status === status).length;
  const selection = trials.filter(row => row.group === "selection");
  const rest = trials.filter(row => row.group !== "selection");
  const unseen = rest.filter(row => row.group === "unseen");
  return <details>
    <summary>Lex-Freefall {osworld.version} · {zh ? "均分" : "Mean"} {mean(trials)}/100 · {zh ? "满分" : "Full credit"} {full}/{trials.length}</summary>
    <p>OpenAI · {osworld.planner} · {osworld.decider} · 4 FPS · {zh ? "每次最多 4,096 个输出 token" : "4,096 output tokens per request"}</p>
    <p>{zh
      ? (<>选型 {selection.length} 题均分 {mean(selection)}，其余 {rest.length} 题均分 {mean(rest)}。后者去掉 4 道曾用于试跑的题，剩下 {unseen.length} 题均分 {mean(unseen)}。</>)
      : (<>Mean scores out of 100 were {mean(selection)} on the {selection.length} selection tasks and {mean(rest)} on the other {rest.length}. Excluding four earlier pilot tasks leaves {unseen.length} tasks with a mean of {mean(unseen)}.</>)}</p>
    <p>{zh
      ? <>达到时限的有 {count("timeout")} 题，另有 {count("stopped")} 题因操作保护规则提前结束。两类都保留实际得分。下方历史榜单使用当时的配置。</>
      : <>{count("timeout")} tasks reached the deadline and {count("stopped")} ended at an action safeguard. Both retain partial credit. The historical leaderboard below uses its original settings.</>}</p>
    <ul>{trials.map(row => <li key={row.task}>
      {row.task} · {(row.score * 100).toFixed(2)}/100 · {Math.round(row.seconds)} s · {row.actions} {zh ? "次输入" : "inputs"} · {row.turns} {zh ? "轮" : "turns"}
    </li>)}</ul>
  </details>;
}

export default function ComparisonLimits({id, language}: {id: string; language: Language}) {
  const limit = limits[id];
  if (!limit) return null;
  const zh = language === "zh";
  const passed = typed.trials.filter(row => row.passed).length;
  return <div className="comparison-limits benchmark-description">
    <strong>{zh ? "统一评测上限" : "Comparison limits"}</strong> · {limit[language]}
    {id === "osworld" && <DesktopResults zh={zh} />}
    {id === "game-bench" && <details>
      <summary>Lex-Freefall {game.version} · {game.score}/100 · {zh ? "通关" : "Cleared"} {game.passed}/{game.levels.length}</summary>
      {game.planner} · {game.decider} · {zh ? "每关通关得 2 分，其余按完成进度最多得 1 分。" : "Each clear earns 2 points. Partial progress earns up to 1 point."}
      <ol>{game.levels.map(row => <li key={row.game}>
        {row.game} · {row.state === "pass" ? (zh ? "通关" : "Cleared") : (zh ? "超时" : "Time up")} · {Math.round(row.far * 100)}% · {row.sec} s
      </li>)}</ol>
    </details>}
    {id === "miniwob" && <details>
      <summary>Lex-Freefall {typed.version} · {zh ? "仅文本" : "Typed only"} · {passed}/{typed.trials.length} ({(100 * passed / typed.trials.length).toFixed(2)}%)</summary>
      {zh ? "文本组按满分题数统计，单独列出。下方历史榜单仍使用原配置。" : "Full-credit tasks in the text arm. The historical leaderboard below keeps its original settings."}
      {" "}{typed.planner} · {typed.decider} · {zh ? "规划最多 60 秒、16 轮" : "Up to 60 s and 16 planning turns"}
    </details>}
  </div>;
}
