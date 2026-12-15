"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buttonClass, cx } from "@/components/ui";
import type { ComponentProps } from "react";

export function SubmitButton({
  children,
  pendingText = "Salvando…",
  icon: Icon,
  variant = "primario",
  size = "md",
  className,
  ...rest
}: ComponentProps<"button"> & { size?: "sm" | "md"; pendingText?: string; icon?: LucideIcon; variant?: "primario" | "secundario" | "perigo" | "suave" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || rest.disabled} className={buttonClass(variant, size, className)} {...rest}>
      {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : Icon ? <Icon size={16} aria-hidden /> : null}
      {pending ? pendingText : children}
    </button>
  );
}

type InputProps = ComponentProps<"input"> & { error?: string };

export function Input({ error, className, ...rest }: InputProps) {
  return <input className={cx("campo", className)} aria-invalid={error ? true : undefined} {...rest} />;
}

export function Textarea({ error, className, ...rest }: ComponentProps<"textarea"> & { error?: string }) {
  return <textarea className={cx("campo", className)} aria-invalid={error ? true : undefined} {...rest} />;
}

export function Select({ error, className, children, ...rest }: ComponentProps<"select"> & { error?: string }) {
  return (
    <select className={cx("campo", className)} aria-invalid={error ? true : undefined} {...rest}>
      {children}
    </select>
  );
}
