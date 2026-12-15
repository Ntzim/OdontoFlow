import { SearchX } from "lucide-react";
import { EmptyState, LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center p-6">
      <EmptyState icon={SearchX} title="Página não encontrada" action={<LinkButton href="/" variant="primario">Voltar ao início</LinkButton>}>
        O endereço pode estar errado ou o registro não existe mais.
      </EmptyState>
    </main>
  );
}
