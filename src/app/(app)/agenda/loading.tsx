import { Panel, Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">Carregando a agenda</p>
      <Skeleton className="mb-6 h-10 w-40 rounded-full" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Panel>
          <Skeleton className="mb-5 h-10 w-72 rounded-full" />
          <div className="space-y-3">{Array.from({ length: 9 }, (_, i) => <div key={i} className="flex gap-3"><Skeleton className="h-4 w-10" /><Skeleton className="h-14 flex-1" /></div>)}</div>
        </Panel>
        <Panel className="hidden xl:block"><Skeleton className="h-48" /></Panel>
      </div>
    </div>
  );
}
