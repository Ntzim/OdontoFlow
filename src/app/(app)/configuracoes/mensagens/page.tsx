import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { requireUser } from "@/server/auth";
import { db } from "@/lib/db";
import { MESSAGE_MARKERS } from "@/lib/messages";
import { Panel, PanelHeader } from "@/components/ui";
import { MessageTemplateForm } from "@/components/messages/forms";

export const metadata: Metadata = { title: "Mensagens" };

export default async function MessagesPage() {
  const user = await requireUser("settings.write");
  const templates = await db.messageTemplate.findMany({ where: { clinicId: user.clinicId }, orderBy: { createdAt: "asc" } });
  return (
    <div className="space-y-5">
      <Panel>
        <PanelHeader icon={MessageCircle} title="Modelos de WhatsApp" subtitle="O sistema só prepara o texto. Quem revisa e envia é você, no seu WhatsApp." />
        <p className="text-apoio text-tinta-3">Marcadores disponíveis:</p>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-apoio">{MESSAGE_MARKERS.map((m) => <li key={m.key} className="rounded-full bg-rebaixo px-3 py-1"><code>{`{{${m.key}}}`}</code> <span className="text-tinta-3">{m.label}</span></li>)}</ul>
      </Panel>
      <div className="grid gap-5 xl:grid-cols-2">{templates.map((t) => <Panel key={t.id} className="min-w-0"><MessageTemplateForm t={{ id: t.id, name: t.name, body: t.body, active: t.active }} /></Panel>)}</div>
    </div>
  );
}
