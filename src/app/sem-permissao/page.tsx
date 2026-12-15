import { ShieldOff } from "lucide-react";
import { EmptyState, LinkButton } from "@/components/ui";

export default function NoPermission() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <EmptyState icon={ShieldOff} title="Você não tem acesso a esta área" action={<LinkButton href="/" variant="primario">Voltar ao início</LinkButton>}>
        Peça à responsável pela conta para liberar o acesso, se precisar.
      </EmptyState>
    </main>
  );
}
