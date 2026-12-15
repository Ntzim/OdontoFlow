import { Panel, Skeleton } from "@/components/ui";

/** Troca de aba do paciente: o cabeçalho e as abas continuam na tela. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">Carregando</p>
      <Panel className="space-y-4"><Skeleton className="h-6 w-48" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-40" /></Panel>
    </div>
  );
}
