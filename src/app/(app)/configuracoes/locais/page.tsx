import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Plus, Star, Pencil, Phone } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { toggleLocationAction } from "@/server/actions/settings";
import { Badge, EmptyState, LinkButton, Panel, PanelHeader, cx } from "@/components/ui";
import { formatCep, formatPhone } from "@/lib/format";
import { LocationForm } from "./location-form";

export const metadata: Metadata = { title: "Locais de atendimento" };

export default async function LocationsPage({ searchParams }: { searchParams: Promise<{ editar?: string; novo?: string }> }) {
  const user = await requireUser("settings.write");
  const sp = await searchParams;
  const locations = await db.location.findMany({ where: { clinicId: user.clinicId }, orderBy: [{ active: "desc" }, { isDefault: "desc" }, { name: "asc" }] });
  const editing = sp.editar ? locations.find((l) => l.id === sp.editar) ?? null : null;
  const showForm = !!editing || sp.novo === "1" || locations.length === 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_440px]">
      <Panel>
        <PanelHeader
          icon={MapPin}
          title="Locais de atendimento"
          subtitle="Endereço e telefone que vão no rodapé dos atestados e receitas. Você escolhe o local na hora de emitir."
          action={locations.length > 0 ? <LinkButton href="/configuracoes/locais?novo=1" size="sm" variant="primario" icon={Plus}>Adicionar</LinkButton> : undefined}
        />
        {locations.length === 0 ? (
          <EmptyState icon={MapPin} title="Nenhum local cadastrado">Cadastre o endereço do seu consultório em “Novo local”.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {locations.map((l) => (
              <li key={l.id} className={cx("rounded-2xl border border-linha p-4", !l.active && "bg-rebaixo", editing?.id === l.id && "border-marca")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-corpo text-tinta-1">
                      {l.name}
                      {l.isDefault && <Badge tone="marca"><Star size={11} aria-hidden /> Padrão</Badge>}
                      {!l.active && <Badge>Desativado</Badge>}
                    </p>
                    <p className="mt-1 text-apoio text-tinta-2">
                      {[l.street, l.number].filter(Boolean).join(", ")}{l.complement ? ` – ${l.complement}` : ""}
                      {l.district ? ` – ${l.district}` : ""}, {l.city} – {l.state}{l.zip ? `, ${formatCep(l.zip)}` : ""}
                    </p>
                    {l.phone && <p className="mt-1 inline-flex items-center gap-1.5 text-apoio text-tinta-3"><Phone size={13} aria-hidden /> {formatPhone(l.phone)}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/configuracoes/locais?editar=${l.id}`} className="inline-flex h-9 pointer-coarse:min-h-11 items-center gap-1.5 rounded-full border border-linha px-3 text-apoio text-tinta-2 hover:bg-hover">
                      <Pencil size={13} /> Editar
                    </Link>
                    <form action={toggleLocationAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <button className="inline-flex h-8 pointer-coarse:min-h-11 items-center rounded-full px-3 text-apoio text-tinta-3 hover:bg-hover hover:text-tinta-1">{l.active ? "Desativar" : "Reativar"}</button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {showForm && (
        <Panel className="self-start">
          <LocationForm key={editing?.id ?? "novo"} location={editing} first={locations.length === 0} />
        </Panel>
      )}
    </div>
  );
}
