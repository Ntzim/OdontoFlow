import Link from "next/link";
import { Box, FileArchive, FileText } from "lucide-react";
import { FILE_KIND_LABEL, isImage } from "@/lib/files";
import { formatDate, formatDateOnly } from "@/lib/format";
import { Badge } from "@/components/ui";

export type GridFile = { id: string; kind: string; originalName: string; mimeType: string; takenAt: Date | null; createdAt: Date; archivedAt: Date | null; patient?: { fullName: string } | null };

export function FileGrid({ files }: { files: GridFile[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {files.map((f) => {
        const Icon = f.mimeType === "model/stl" ? Box : f.mimeType === "application/pdf" ? FileText : FileArchive;
        return (
          <li key={f.id}>
            <Link href={`/exames/${f.id}`} className="block overflow-hidden rounded-2xl border border-linha hover:border-linha-forte hover:shadow-card">
              <div className="flex aspect-[4/3] items-center justify-center bg-rebaixo">
                {isImage(f.mimeType) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- arquivo privado: o otimizador do Next não tem a sessão
                  <img src={`/api/arquivos/${f.id}`} alt={`${FILE_KIND_LABEL[f.kind]}: ${f.originalName}`} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <Icon size={36} strokeWidth={1.4} className="text-tinta-3" aria-hidden />
                )}
              </div>
              <div className="p-3 text-apoio">
                {f.patient && <span className="block truncate">{f.patient.fullName}</span>}
                <span className={f.patient ? "block truncate text-legenda text-tinta-3" : "block truncate"}>{f.originalName}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-legenda text-tinta-3">
                  <Badge tone={f.archivedAt ? "neutro" : "marca"}>{f.archivedAt ? "Arquivado" : FILE_KIND_LABEL[f.kind]}</Badge>
                  <span className="num">{f.takenAt ? formatDateOnly(f.takenAt) : formatDate(f.createdAt)}</span>
                </span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
