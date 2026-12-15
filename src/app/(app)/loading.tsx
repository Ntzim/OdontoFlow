import { Panel, Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true">
      <p className="sr-only" role="status">Carregando</p>
      <Skeleton className="h-10 w-64 rounded-full" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2"><Skeleton className="h-64" /></Panel>
        <Panel><Skeleton className="h-64" /></Panel>
      </div>
    </div>
  );
}
