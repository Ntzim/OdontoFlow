import { Skeleton, SkeletonList } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">Carregando</p>
      <Skeleton className="mb-6 h-10 w-56 rounded-full" />
      <SkeletonList />
    </div>
  );
}
