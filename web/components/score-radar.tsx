import type { BenchmarkInfo } from "../lib/results";
import { benchmarkHref } from "../lib/overview";

import { rate } from "../lib/comparison";

const radius = 122;
const rings = [25, 50, 75, 100];

export function ScoreRadar({axes, products, colors, t}: {
  axes: BenchmarkInfo[]; products: string[]; colors: Record<string,string>; t: (key: string) => string;
}) {
  function point(index: number, distance: number) {
    const angle = 2 * Math.PI * index / axes.length;
    return {x: Number((Math.sin(angle) * distance).toFixed(3)), y: Number((-Math.cos(angle) * distance).toFixed(3))};
  }
  function polygon(distances: number[]) {
    return distances.map((distance, i) => {
      const {x,y} = point(i, distance);
      return x + "," + y;
    }).join(" ");
  }
  return <svg className="score-radar" viewBox="-220 -168 440 336" aria-label={t("Scores on shared tasks")}>
    {rings.map(value => <polygon key={value} points={polygon(axes.map(() => radius * value / 100))}
      fill="none" stroke="#cddbd3" />)}
    {axes.map((bench,i) => {
      const {x,y} = point(i, radius);
      const label = point(i, radius + 10);
      let anchor: "middle" | "start" | "end" = "middle";
      if (x > 1) anchor = "start";
      if (x < -1) anchor = "end";
      return <g key={bench.id}>
        <line x2={x} y2={y} stroke="#cddbd3" />
        <a href={benchmarkHref(bench.id)} aria-label={t(bench.name)}>
          <text x={label.x} y={label.y + Math.sign(Math.round(y)) * 9} dy=".35em" textAnchor={anchor} data-lower={y > 0 || undefined}>
            {t(bench.axisLabel || bench.name.split(" · ")[0])}
          </text>
        </a>
      </g>;
    })}
    {products.map(product => {
      const lengths = axes.map(bench => {
        const value = rate(bench, product);
        return value === null ? null : radius * value;
      });
      const complete = lengths.every(value => value !== null);
      return <g key={product} data-series={product} style={{color:colors[product]}}>
        {complete && <polygon points={polygon(lengths)} fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="2.5" />}
        {!complete && lengths.map((distance,i) => {
          const next = lengths[(i+1) % lengths.length];
          if (distance === null || next === null) return null;
          const a = point(i,distance), b = point(i+1,next);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth="2.5" />;
        })}
        {lengths.map((distance,i) => {
          if (distance === null) return null;
          const {x,y} = point(i,distance);
          return <circle key={axes[i].id} cx={x} cy={y} r="4.5" stroke="white" strokeWidth="1.5" fill="currentColor">
            <title>{[t(axes[i].name), axes[i].overview?.find(row => row.id === product)?.name, (distance * 100 / radius).toFixed(1) + "%"].join(" · ")}</title>
          </circle>;
        })}
      </g>;
    })}
    {rings.map(value => <text key={value} className="radar-scale" x="7" y={-radius * value / 100 + 3}>{value}%</text>)}
  </svg>;
}
