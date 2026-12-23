"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buttonClass, cx } from "@/components/ui";
import { useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";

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

export function Select({ error, className, children, ref, ...rest }: ComponentProps<"select"> & { error?: string }) {
  const own = useRef<HTMLSelectElement>(null);
  const fallback = useRef(rest.defaultValue);
  useLayoutEffect(() => {
    fallback.current = rest.defaultValue;
  });
  useEffect(() => {
    const el = own.current;
    const form = el?.form;
    if (!el || !form || rest.value !== undefined) return;
    // Depois de cada envio o React limpa o formulário. Campo de texto volta ao valor enviado,
    // mas a lista volta à opção que tinha quando a página abriu: sem isto, um erro de validação
    // trocaria em silêncio o que foi escolhido (ex.: a função de um usuário novo).
    const restore = () =>
      setTimeout(() => {
        if (fallback.current !== undefined && !el.multiple) el.value = String(fallback.current);
      }, 0);
    form.addEventListener("reset", restore);
    return () => form.removeEventListener("reset", restore);
  }, [rest.value]);
  return (
    <select
      ref={(node) => {
        own.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      className={cx("campo", className)}
      aria-invalid={error ? true : undefined}
      {...rest}
    >
      {children}
    </select>
  );
}
