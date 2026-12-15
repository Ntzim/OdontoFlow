"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button, cx } from "@/components/ui";

type Point = { x: number; y: number };
const INK = "#1b2430";

function draw(ctx: CanvasRenderingContext2D, strokes: Point[][], scale: number, width: number) {
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.lineWidth = width * scale;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of strokes) {
    ctx.beginPath();
    if (s.length < 3) {
      ctx.arc(s[0].x * scale, s[0].y * scale, (width * scale) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(s[0].x * scale, s[0].y * scale);
    for (let i = 1; i < s.length - 1; i++) ctx.quadraticCurveTo(s[i].x * scale, s[i].y * scale, ((s[i].x + s[i + 1].x) / 2) * scale, ((s[i].y + s[i + 1].y) / 2) * scale);
    ctx.lineTo(s[s.length - 1].x * scale, s[s.length - 1].y * scale);
    ctx.stroke();
  }
}

/** Recorta o traço e devolve um PNG de fundo transparente. */
function exportPng(strokes: Point[][]) {
  const all = strokes.flat();
  const pad = 8;
  const x0 = Math.min(...all.map((p) => p.x)) - pad;
  const y0 = Math.min(...all.map((p) => p.y)) - pad;
  const w = Math.max(...all.map((p) => p.x)) + pad - x0;
  const h = Math.max(...all.map((p) => p.y)) + pad - y0;
  const scale = Math.min(3, 1200 / w, 500 / h);
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  draw(c.getContext("2d")!, strokes.map((s) => s.map((p) => ({ x: p.x - x0, y: p.y - y0 }))), scale, 2.4);
  return c.toDataURL("image/png");
}

/** Comprimento do traço: um toque sem querer não vale como assinatura. */
const inkLength = (strokes: Point[][]) => strokes.reduce((sum, s) => sum + s.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - s[i].x, p.y - s[i].y), 0), 0);

export function SignaturePad({ onChange, error, describedBy }: { onChange: (png: string | null) => void; error?: boolean; describedBy?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const active = useRef<number | null>(null);
  const [empty, setEmpty] = useState(true);

  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const scale = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    const w = Math.round(r.width * scale);
    const h = Math.round(r.height * scale);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, strokes.current, scale, 2.4);
  };
  useEffect(() => {
    const o = new ResizeObserver(redraw); // girar o tablet não apaga o que já foi assinado
    o.observe(canvas.current!);
    return () => o.disconnect();
  }, []);

  const point = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const end = (e: React.PointerEvent) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    onChange(inkLength(strokes.current) >= 60 ? exportPng(strokes.current) : null);
  };
  const clear = () => {
    strokes.current = [];
    setEmpty(true);
    onChange(null);
    redraw();
  };

  return (
    <div>
      <div className={cx("relative overflow-hidden rounded-2xl border-2 bg-white", error ? "border-erro" : "border-dashed border-borda-campo")}>
        <canvas
          ref={canvas}
          role="img"
          aria-label="Espaço para assinar com o dedo, a caneta ou o mouse"
          aria-describedby={describedBy}
          className="block h-48 w-full cursor-crosshair touch-none select-none sm:h-56"
          onPointerDown={(e) => {
            if (active.current !== null || e.button !== 0) return; // a palma da mão não risca junto
            e.preventDefault();
            active.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            strokes.current.push([point(e)]);
            setEmpty(false);
            redraw();
          }}
          onPointerMove={(e) => {
            if (active.current !== e.pointerId) return;
            const list = e.nativeEvent.getCoalescedEvents?.() ?? [];
            strokes.current[strokes.current.length - 1].push(...(list.length ? list : [e.nativeEvent]).map(point));
            redraw();
          }}
          onPointerUp={end}
          onPointerCancel={end}
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-8 bottom-10 border-t border-[#8a949e]" />
        {empty && <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-apoio text-[#5b6570]">Assine acima da linha</p>}
      </div>
      <div className="mt-2 flex justify-end">
        <Button size="sm" variant="fantasma" icon={Eraser} disabled={empty} onClick={clear}>Limpar e assinar de novo</Button>
      </div>
    </div>
  );
}
