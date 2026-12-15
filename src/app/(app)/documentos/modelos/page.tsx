import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, LibraryBig, Plus, Trash2, Star } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { DEFAULT_BODIES, DOC_KINDS, DOC_META, isDocKind } from "@/lib/documents";
import { Alert, Badge, LinkButton, PageHeader, Panel, PanelHeader, cx } from "@/components/ui";
import { TemplateForm } from "@/components/documents/template-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { deleteTemplateAction } from "@/server/actions/documents";

export const metadata: Metadata = { title: "Modelos de documentos" };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ editar?: string; novo?: string; salvo?: string }> }) {
  const user = await requireUser("documents.issue");
  const sp = await searchParams;
  const templates = await db.documentTemplate.findMany({ where: { clinicId: user.clinicId }, orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }] });
  const editing = sp.editar ? templates.find((t) => t.id === sp.editar) : undefined;
  const newKind = isDocKind(sp.novo) && DOC_META[sp.novo].layout === "letterhead" ? sp.novo : undefined;
  const letterheadKinds = DOC_KINDS.filter((k) => DOC_META[k].layout === "letterhead");

  return (
    <>
      <PageHeader
        title="Modelos de documentos"
        hint="Textos prontos para atestados, termos e declarações. O prontuário e o contrato seguem o modelo fixo do consultório."
        actions={<LinkButton href="/documentos" variant="fantasma" icon={ArrowLeft}>Documentos</LinkButton>}
      />
      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Panel className="self-start">
          <PanelHeader icon={LibraryBig} title="Biblioteca" action={<LinkButton href="/documentos/modelos?novo=CERTIFICATE" size="sm" icon={Plus}>Novo</LinkButton>} />
          <ul className="space-y-3">
            {letterheadKinds.map((k) => {
              const own = templates.filter((t) => t.type === k);
              return (
                <li key={k}>
                  <p className="mb-1 text-legenda font-medium tracking-wide text-tinta-3 uppercase">{DOC_META[k].label}</p>
                  <ul className="space-y-1">
                    <li>
                      <Link href={`/documentos/modelos?novo=${k}`} className={cx("flex items-center justify-between rounded-xl px-3 py-1.5 pointer-coarse:min-h-11 text-corpo hover:bg-hover", newKind === k && !editing && "bg-acao-suave text-acao")}>
                        Padrão do sistema {own.some((t) => t.isDefault) ? null : <Star size={13} className="text-marca" aria-label="padrão" />}
                      </Link>
                    </li>
                    {own.map((t) => (
                      <li key={t.id}>
                        <Link href={`/documentos/modelos?editar=${t.id}`} className={cx("flex items-center justify-between rounded-xl px-3 py-1.5 pointer-coarse:min-h-11 text-corpo hover:bg-hover", editing?.id === t.id && "bg-acao-suave text-acao")}>
                          {t.name} {t.isDefault && <Star size={13} className="text-marca" aria-label="padrão" />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel className="self-start">
          {sp.salvo && <div className="mb-4"><Alert tone="ok">Modelo salvo.</Alert></div>}
          {editing ? (
            <>
              <PanelHeader
                title={editing.name}
                subtitle={DOC_META[editing.type as keyof typeof DOC_META]?.label}
                action={
                  <form action={deleteTemplateAction}>
                    <input type="hidden" name="id" value={editing.id} />
                    <ConfirmSubmit title="Excluir este modelo?" description="Os documentos já emitidos com ele não mudam." confirm="Excluir modelo" className="inline-flex min-h-9 pointer-coarse:min-h-11 items-center gap-1 rounded-full px-3 py-1 text-apoio text-erro hover:bg-erro-suave"><Trash2 size={13} aria-hidden /> Excluir modelo</ConfirmSubmit>
                  </form>
                }
              />
              <TemplateForm key={editing.id} template={{ id: editing.id, type: editing.type, name: editing.name, body: editing.body, isDefault: editing.isDefault }} />
              <p className="mt-3 text-legenda text-tinta-3">Excluir um modelo não altera documentos já emitidos.</p>
            </>
          ) : newKind ? (
            <>
              <PanelHeader title="Novo modelo" subtitle={<>Partindo do texto padrão de <Badge tone="marca">{DOC_META[newKind].label}</Badge></>} />
              <TemplateForm key={newKind} template={{ type: newKind, name: "", body: DEFAULT_BODIES[newKind] || "", isDefault: true }} />
            </>
          ) : (
            <p className="py-10 text-center text-corpo text-tinta-3">Escolha um modelo na biblioteca para editar, ou um padrão do sistema para criar o seu a partir dele.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
