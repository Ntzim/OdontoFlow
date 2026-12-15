"use client";

import { AlertTriangle, LogIn } from "lucide-react";
import { Button, EmptyState, LinkButton } from "@/components/ui";
import { SESSION_OVER } from "@/lib/action";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  if (error.digest === SESSION_OVER)
    return (
      <EmptyState icon={LogIn} title="Sua sessão terminou" action={<LinkButton href="/login" variant="primario">Entrar de novo</LinkButton>}>
        Ela se encerra depois de 2 horas sem uso. A última ação não foi feita.
      </EmptyState>
    );
  return (
    <EmptyState
      icon={AlertTriangle}
      title="Esta tela não abriu"
      action={<Button variant="primario" onClick={reset}>Tentar de novo</Button>}
    >
      Se você acabou de enviar algo, o servidor pode não ter confirmado: confira se já aparece na lista antes de repetir. {error.digest ? `Código do erro: ${error.digest}` : ""}
    </EmptyState>
  );
}
