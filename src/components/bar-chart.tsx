"use client";

import { useState } from "react";

export type BarDatum = { label: string; fullLabel: string; value: number; display: string };

/**
 * Gráfico de colunas de uma série só: sem legenda, barras finas com ponta arredondada,
 * grade discreta, dica ao passar o mouse e tabela para leitores de tela.
 */
export function BarChart({ data, caption, emptyText = "Sem dados no período." }: { data: BarDatum[]; caption: string; emptyText?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 200;
  const pad = { top: 12, right: 8, bottom: 26, left: 8 };
  const innerH = H - pad.top - pad.bottom;
  const max = Math.max(...data.map((d) => d.value), 0);
  const slot = (W - pad.left - pad.right) / Math.max(data.length, 1);
  const barW = Math.min(24, slot * 0.5);
  const y = (v: number) => pad.top + innerH - (max ? (v / max) * innerH : 0);
  const empty = max === 0;

  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={caption}>
        {[0.5, 1].map((f) => (
          <line key={f} x1={pad.left} x2={W - pad.right} y1={pad.top + innerH * (1 - f)} y2={pad.top + innerH * (1 - f)} stroke="var(--linha)" strokeDasharray="2 4" />
        ))}
        <line x1={pad.left} x2={W - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} stroke="var(--linha-forte)" />
        {data.map((d, i) => {
          const cx = pad.left + slot * i + slot / 2;
          const top = y(d.value);
          const h = pad.top + innerH - top;
          const r = Math.min(4, h);
          const x0 = cx - barW / 2;
          const base = pad.top + innerH;
          const path = h > 0
            ? `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + barW - r} Q${x0 + barW},${top} ${x0 + barW},${top + r} V${base} Z`
            : "";
          return (
            <g key={d.label}>
              {path && <path d={path} fill="var(--grafico)" opacity={hover === null || hover === i ? 1 : 0.45} />}
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--tinta-3)">{d.label}</text>
              {/* Área de toque maior que a barra */}
              <rect
                x={pad.left + slot * i}
                y={pad.top}
                width={slot}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                role="img"
                tabIndex={0}
                aria-label={`${d.fullLabel}: ${d.display}`}
              />
            </g>
          );
        })}
      </svg>
      {empty && <p className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6 text-apoio text-tinta-3">{emptyText}</p>}
      {hover !== null && !empty && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-linha bg-superficie px-3 py-2 text-apoio shadow-elevada"
          style={{ left: `${((pad.left + slot * hover + slot / 2) / W) * 100}%` }}
        >
          <div className="text-tinta-3">{data[hover].fullLabel}</div>
          <div className="num font-medium text-tinta-1">{data[hover].display}</div>
        </div>
      )}
      <div className="sr-only"><table>
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}><th scope="row">{d.fullLabel}</th><td>{d.display}</td></tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
}
