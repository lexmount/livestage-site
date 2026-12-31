import type { Language } from "../lib/i18n";
import type { Provider } from "../lib/results";

export default function RunSettings({provider, language, resultVersion}: {provider: Provider; language: Language; resultVersion?: string}) {
  const settings = provider.settings;
  if (!settings) return null;
  const zh = language === "zh";
  const defaults = Boolean(settings.source);
  return <details className="run-settings">
    <summary>{zh ? "实测配置" : "Run settings"}
      {resultVersion && (zh ? ` · 结果 ${resultVersion}` : ` · Results ${resultVersion}`)}
    </summary>
    <table>
      <thead><tr>
        <th scope="col">{zh ? "设置" : "Setting"}</th>
        {defaults && <th scope="col"><a href={settings.source} target="_blank" rel="noreferrer">
          {zh ? "上游默认值 ↗" : "Upstream default ↗"}
        </a></th>}
        <th scope="col">{zh ? "实测值" : "This run"}</th>
      </tr></thead>
      <tbody>{settings.rows.map(row => {
        const [label, original, used] = row[language];
        const changed = defaults && original !== "—" && used !== original;
        return <tr key={label}>
          <th scope="row">{label}</th>
          {defaults && <td>{original}</td>}
          <td>{changed ? <strong>{used}</strong> : used}</td>
        </tr>;
      })}</tbody>
    </table>
    {defaults && <small>{zh ? "以实测版本为准。粗体表示改动，横线表示没有对应默认值。" : "Defaults refer to the tested release. Bold values changed. A dash means no matching default."}</small>}
  </details>;
}
