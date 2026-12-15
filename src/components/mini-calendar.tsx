import Link from "next/link";
import { cx } from "@/components/ui";

const WEEK = ["S", "T", "Q", "Q", "S", "S", "D"];
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function MiniCalendar({ year, month, today, busyDays, linkDays }: { year: number; month: number; today: number; busyDays: number[]; linkDays: boolean }) {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7; // semana começa na segunda
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const busy = new Set(busyDays);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div>
      <p className="mb-3 text-corpo text-tinta-1">{MONTHS[month]} {year}</p>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w, i) => <span key={i} className="pb-1 text-legenda text-tinta-3">{w}</span>)}
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const cls = cx(
            "num relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-apoio",
            d === today ? "bg-acao text-acao-texto" : "text-tinta-2",
            linkDays && d !== today && "hover:bg-hover",
          );
          const dot = busy.has(d) && <span className={cx("absolute bottom-1 h-1 w-1 rounded-full", d === today ? "bg-acao-texto" : "bg-marca")} aria-hidden />;
          const label = `${d} de ${MONTHS[month].toLowerCase()}${busy.has(d) ? ", com consultas" : ""}`;
          return linkDays ? (
            <Link key={i} href={`/agenda?v=dia&data=${iso}`} className={cls} aria-label={label}>{d}{dot}</Link>
          ) : (
            <span key={i} className={cls} aria-label={label}>{d}{dot}</span>
          );
        })}
      </div>
    </div>
  );
}
