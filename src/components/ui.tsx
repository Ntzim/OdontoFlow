// Peças básicas da interface. Servem em componentes de servidor e de cliente.
import { Illustration, type IllustrationName } from "@/components/illustrations";
import Link from "next/link";
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import type { LucideIcon } from "lucide-react";
import { Children, cloneElement, isValidElement, useId, type ComponentProps, type ReactElement, type ReactNode } from "react";

// Ensina ao tailwind-merge os tamanhos da nossa escala (senão "text-apoio text-tinta-3" seria lido como duas cores)
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["legenda", "apoio", "corpo", "titulo", "numero-sm", "numero", "tela", "saudacao"] } },
});

/** Junta classes e resolve conflitos do Tailwind (a última vence: "inline-flex" + "hidden" → "hidden"). */
export const cx = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

// ─── Botões ───────────────────────────────────────────────────────────────

type Variant = "primario" | "secundario" | "fantasma" | "perigo" | "suave";
type Size = "sm" | "md";

const VARIANT: Record<Variant, string> = {
  primario: "bg-acao text-acao-texto hover:bg-acao-hover shadow-sm",
  secundario: "bg-superficie text-tinta-1 border border-linha hover:border-linha-forte hover:bg-hover",
  fantasma: "text-tinta-2 hover:bg-hover hover:text-tinta-1",
  perigo: "bg-erro-suave text-erro hover:brightness-95",
  suave: "bg-acao-suave text-acao hover:brightness-[0.97]",
};
const SIZE: Record<Size, string> = {
  sm: "h-9 px-3.5 text-apoio gap-1.5 pointer-coarse:min-h-11",
  md: "h-10 px-4 text-corpo gap-2 pointer-coarse:min-h-11",
};

export function buttonClass(variant: Variant = "secundario", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none select-none",
    VARIANT[variant],
    SIZE[size],
    extra,
  );
}

/** Filtro em pílula (listas). */
export const chipClass = (active: boolean) =>
  cx(
    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-apoio transition-colors pointer-coarse:min-h-11",
    active ? "border-acao bg-acao text-acao-texto" : "border-linha bg-superficie text-tinta-2 hover:border-linha-forte hover:text-tinta-1",
  );

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; icon?: LucideIcon };

export function Button({ variant = "secundario", size = "md", icon: Icon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon size={size === "sm" ? 14 : 16} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: LucideIcon };

export function LinkButton({ variant = "secundario", size = "md", icon: Icon, className, children, ...rest }: LinkButtonProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon size={size === "sm" ? 14 : 16} strokeWidth={2} aria-hidden />}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: ComponentProps<"button"> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-linha bg-superficie text-tinta-2 transition-colors pointer-coarse:size-11 hover:border-linha-forte hover:text-tinta-1",
        className,
      )}
      {...rest}
    >
      <Icon size={17} strokeWidth={1.9} aria-hidden />
    </button>
  );
}

// ─── Superfícies ──────────────────────────────────────────────────────────

export function Panel({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("min-w-0 rounded-[var(--radius-painel)] border border-linha bg-superficie p-5 shadow-card sm:p-6", className)} {...rest}>
      {children}
    </section>
  );
}

export function PanelHeader({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-4 flex flex-wrap items-start gap-x-3 gap-y-2">
      {Icon && <IconBadge icon={Icon} />}
      <div className="min-w-[min(100%,9rem)] flex-1">
        <h2 className="text-titulo font-medium text-tinta-1">{title}</h2>
        {subtitle && <p className="mt-0.5 text-apoio text-tinta-3">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function IconBadge({ icon: Icon, tone = "neutro", size = 36 }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  return (
    <span
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full", TONE_BG[tone])}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon size={Math.round(size * 0.45)} strokeWidth={1.9} />
    </span>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutro",
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <IconBadge icon={Icon} tone={tone} size={32} />
        <span className="text-corpo leading-tight text-tinta-2">{label}</span>
      </div>
      <div>
        <div className="num text-numero font-normal tracking-tight text-tinta-1">{value}</div>
        {hint && <div className="mt-0.5 text-apoio text-tinta-3">{hint}</div>}
      </div>
    </>
  );
  const cls =
    "flex min-h-[132px] flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-linha bg-superficie p-4 shadow-card transition duration-150";
  if (href)
    return (
      <Link href={href} className={cx(cls, "hover:-translate-y-0.5 hover:border-linha-forte hover:shadow-elevada")}>
        {body}
      </Link>
    );
  return <div className={cls}>{body}</div>;
}

// ─── Selos ────────────────────────────────────────────────────────────────

export type Tone = "neutro" | "marca" | "agua" | "ok" | "aviso" | "erro" | "info";

const TONE_BG: Record<Tone, string> = {
  neutro: "bg-rebaixo text-tinta-2",
  marca: "bg-marca-suave text-marca",
  agua: "bg-agua-suave text-agua-tinta",
  ok: "bg-ok-suave text-ok",
  aviso: "bg-aviso-suave text-aviso",
  erro: "bg-erro-suave text-erro",
  info: "bg-info-suave text-info",
};

export function Badge({ tone = "neutro", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-legenda font-medium whitespace-nowrap", TONE_BG[tone], className)}>
      {children}
    </span>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const parts = name.trim().split(/\s+/);
  const letters = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-marca-suave font-medium text-marca"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden
    >
      {letters}
    </span>
  );
}

// ─── Estados vazios e cabeçalhos ──────────────────────────────────────────

/** `art`: ilustração para quando a área ainda não tem nada no consultório. Filtro sem resultado fica só com o ícone. */
export function EmptyState({ icon: Icon, title, children, action, art }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; art?: IllustrationName }) {
  return (
    <div className={cx("flex flex-col items-center justify-center px-6 text-center", art ? "py-8 sm:py-10" : "py-12")}>
      {art ? (
        <span className="mb-4 sm:mb-5"><Illustration name={art} /></span>
      ) : (
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-rebaixo text-tinta-3">
          <Icon size={24} strokeWidth={1.6} aria-hidden />
        </span>
      )}
      <p className="text-titulo text-tinta-1">{title}</p>
      {children && <p className="mt-1 max-w-sm text-corpo text-tinta-3">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** `subtitle` é dado da tela e aparece sempre; `hint` é explicação e some no celular, para o conteúdo começar antes. */
export function PageHeader({ title, subtitle, hint, actions }: { title: ReactNode; subtitle?: ReactNode; hint?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:mb-6 sm:flex-nowrap sm:items-end">
      <div className="min-w-0">
        <h1 className="titulo-tela text-numero-sm text-tinta-1 sm:text-tela">{title}</h1>
        {subtitle && <p className="mt-1 text-corpo text-tinta-3 sm:mt-1.5">{subtitle}</p>}
        {hint && <p className="mt-1.5 hidden text-corpo text-tinta-3 sm:block">{hint}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:max-w-[60%] sm:shrink-0">{actions}</div>}
    </div>
  );
}

// ─── Formulários ──────────────────────────────────────────────────────────

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const auto = useId();
  // O campo é o primeiro elemento filho (o resto pode ser um <datalist>)
  const items = Children.toArray(children);
  const target = items.find((c): c is ReactElement<Record<string, unknown>> => isValidElement(c));
  const id = htmlFor ?? (target?.props.id as string | undefined) ?? auto;
  const help = error || hint ? `${id}-ajuda` : undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-apoio font-medium text-tinta-2">
        {label}
        {required && <span className="ml-0.5 text-erro" aria-hidden>*</span>}
      </label>
      {items.map((c) => (c === target ? cloneElement(target, { id, "aria-describedby": help, "aria-required": required || undefined }) : c))}
      {error ? (
        <p id={help} className="text-apoio text-erro">{error}</p>
      ) : hint ? (
        <p id={help} className="text-apoio text-tinta-3">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-linha pt-6 first-of-type:border-t-0 first-of-type:pt-0 lg:grid-cols-[220px_1fr]">
      <legend className="sr-only">{title}</legend>
      <div>
        <h3 className="text-corpo font-medium text-tinta-1">{title}</h3>
        {description && <p className="mt-1 text-apoio leading-relaxed text-tinta-3">{description}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">{children}</div>
    </fieldset>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "ok" | "aviso" | "erro"; children: ReactNode }) {
  return (
    <div role={tone === "erro" ? "alert" : "status"} className={cx("rounded-2xl px-4 py-3 text-corpo", TONE_BG[tone])}>
      {children}
    </div>
  );
}

// ─── Tabela ───────────────────────────────────────────────────────────────

type AnyProps = { children?: ReactNode } & Record<string, unknown>;
const elements = (n: ReactNode) => Children.toArray(n).filter((c): c is ReactElement<AnyProps> => isValidElement(c));
const rowsOf = (section: ReactElement<AnyProps>) => elements(section.props.children);

/** Copia o título de cada coluna para as células, para a linha virar cartão no celular sem perder o rótulo. */
function asCards(children: ReactNode, main: number) {
  const sections = elements(children);
  const head = sections.find((s) => s.type === "thead");
  const labels = head ? elements(rowsOf(head)[0]?.props.children).map((th) => (typeof th.props.children === "string" ? th.props.children : undefined)) : [];
  return sections.map((section) =>
    cloneElement(section, { role: "rowgroup" }, rowsOf(section).map((row) => {
      if (row.type !== "tr") return row;
      const isHead = section.type === "thead";
      return cloneElement(row, { role: "row" }, elements(row.props.children).map((cell, i) => {
        if (isHead) return cloneElement(cell, { role: "columnheader" });
        const empty = elements(cell.props.children).length === 0 && !Children.toArray(cell.props.children).length;
        return cloneElement(cell, { role: "cell", "data-principal": i === main ? "" : undefined, "data-rotulo": i === main ? undefined : labels[i], "data-vazio": empty ? "" : undefined });
      }));
    })),
  );
}

/**
 * Tabela com rolagem própria. `cards` troca as linhas por cartões no celular; `main` é a coluna que vira título do cartão.
 * `label` nomeia a área de rolagem e a deixa acessível por teclado (use quando não houver links dentro).
 */
export function Table({ children, className, narrow, cards, main = 0, label }: { children: ReactNode; className?: string; narrow?: boolean; cards?: boolean; main?: number; label?: string }) {
  return (
    <div className={cx("-mx-5 overflow-x-auto sm:-mx-6 rolagem-fina", className)} {...(label ? { role: "region", "aria-label": label, tabIndex: 0 } : {})}>
      <table role={cards ? "table" : undefined} className={cx("w-full border-collapse text-left text-corpo", narrow ? "min-w-[300px]" : "min-w-[640px]", cards && "tabela-cartoes")}>
        {cards ? asCards(children, main) : children}
      </table>
    </div>
  );
}

export function Th({ children, className, ...rest }: ComponentProps<"th">) {
  return (
    <th scope="col" className={cx("border-b border-linha px-3 py-2.5 xl:px-5 text-legenda font-medium text-tinta-3 first:pl-5 sm:first:pl-6 last:pr-5 sm:last:pr-6", className)} {...rest}>
      {children}
    </th>
  );
}

export function Td({ children, className, ...rest }: ComponentProps<"td">) {
  return <td className={cx("border-b border-linha px-3 py-3 xl:px-5 align-middle first:pl-5 sm:first:pl-6 last:pr-5 sm:last:pr-6", className)} {...rest}>{children}</td>;
}

// ─── Carregamento ─────────────────────────────────────────────────────────

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-linha/70", className)} aria-hidden />;
}

/** Esqueleto de lista dentro de painel. */
export function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <Panel>
      <div className="mb-5 flex justify-between gap-3"><Skeleton className="h-10 w-64 rounded-full" /><Skeleton className="hidden h-9 w-80 rounded-full sm:block" /></div>
      <div className="space-y-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3"><Skeleton className="size-9 rounded-full" /><Skeleton className="h-4 flex-1" /><Skeleton className="hidden h-4 w-32 sm:block" /><Skeleton className="h-6 w-20 rounded-full" /></div>
        ))}
      </div>
    </Panel>
  );
}
