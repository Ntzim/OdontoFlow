"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckCircle2, FileUp, Loader2, Save, XCircle } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { archiveFileAction, updateFileAction } from "@/server/actions/files";
import { ACCEPT, FILE_KINDS, MAX_FILE_MB, fmtSize } from "@/lib/files";
import { checkConnection } from "@/lib/connection";
import { Button, Field, cx } from "@/components/ui";
import { Input, Select, SubmitButton, Textarea } from "@/components/form";
import { FormFeedback } from "@/components/feedback";

type Item = { file: File; status: "waiting" | "sending" | "done" | "error"; error?: string };

export function UploadForm({ patientId, today }: { patientId: string; today: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [kind, setKind] = useState("");
  const [kindError, setKindError] = useState<string>();

  const add = (files: FileList | null) => {
    if (!files) return;
    // Copia agora: a FileList é esvaziada quando o campo é limpo, antes de o estado ser atualizado
    const picked = [...files];
    setItems((old) => [
      ...old.filter((i) => i.status !== "done"),
      ...picked.map((file): Item => (file.size > MAX_FILE_MB * 1024 * 1024 ? { file, status: "error", error: `Passa de ${MAX_FILE_MB} MB.` } : { file, status: "waiting" })),
    ]);
  };

  const send = async (form: HTMLFormElement) => {
    if (!kind) return setKindError("Escolha o tipo.");
    setBusy(true);
    const base = new FormData(form);
    const patch = (file: File, p: Partial<Item>) => setItems((l) => l.map((i) => (i.file === file ? { ...i, ...p } : i)));
    for (const { file } of items.filter((i) => i.status === "waiting")) {
      patch(file, { status: "sending" });
      const body = new FormData();
      for (const k of ["kind", "takenAt", "notes"]) body.set(k, String(base.get(k) ?? ""));
      body.set("patientId", patientId);
      body.set("file", file);
      try {
        const r = await fetch("/api/arquivos", { method: "POST", body });
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        patch(file, r.ok ? { status: "done" } : { status: "error", error: j.error ?? "Não foi possível enviar." });
      } catch {
        patch(file, { status: "error", error: "Sem resposta do servidor. Confira se já aparece na lista antes de enviar de novo." });
        void checkConnection();
      }
    }
    setBusy(false);
    router.refresh();
  };
  const waiting = items.filter((i) => i.status === "waiting").length;

  return (
    <form onSubmit={(e) => { e.preventDefault(); void send(e.currentTarget); }} className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={cx("rounded-2xl border border-dashed p-5 text-center", over ? "border-acao bg-acao-suave" : "border-linha-forte")}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" aria-label="Arquivos" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <Button icon={FileUp} onClick={() => input.current?.click()} disabled={busy}>Escolher arquivos</Button>
        <p className="mt-2 text-apoio text-tinta-3">Ou arraste para cá. JPG, PNG, WebP, GIF, PDF, DICOM, STL ou ZIP, até {MAX_FILE_MB} MB cada.</p>
      </div>
      {items.length > 0 && (
        <ul className="space-y-1.5 text-apoio" aria-live="polite">
          {items.map((i, n) => (
            <li key={n} className="flex items-center gap-2">
              {i.status === "sending" ? <Loader2 size={15} className="shrink-0 animate-spin text-marca" aria-label="Enviando" /> : i.status === "done" ? <CheckCircle2 size={15} className="shrink-0 text-ok" aria-label="Enviado" /> : i.status === "error" ? <XCircle size={15} className="shrink-0 text-erro" aria-label="Erro" /> : <FileUp size={15} className="shrink-0 text-tinta-3" aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{i.file.name}</span>
              <span className={cx("text-legenda", i.status === "error" ? "text-erro" : "text-tinta-3")}>{i.status === "error" ? i.error : i.status === "done" ? "enviado" : fmtSize(i.file.size)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="up-kind" required error={kindError}>
          <Select id="up-kind" name="kind" value={kind} onChange={(e) => { setKind(e.target.value); setKindError(undefined); }} error={kindError}>
            <option value="" disabled>Escolha…</option>
            {FILE_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </Select>
        </Field>
        <Field label="Data do exame" htmlFor="up-date"><Input id="up-date" name="takenAt" type="date" max={today} defaultValue={today} /></Field>
        <Field label="Observações" htmlFor="up-notes" className="sm:col-span-2"><Textarea id="up-notes" name="notes" rows={2} maxLength={2000} /></Field>
      </div>
      <Button type="submit" variant="primario" icon={FileUp} disabled={busy || waiting === 0}>{busy ? "Enviando…" : waiting > 1 ? `Anexar ${waiting} arquivos` : "Anexar ao prontuário"}</Button>
    </form>
  );
}

export function FileDetailsForm({ f, today }: { f: { id: string; kind: string; takenAt: string; notes: string }; today: string }) {
  const [state, action] = useSafeAction(updateFileAction);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={f.id} />
      <FormFeedback state={state} />
      <Field label="Tipo" htmlFor="f-kind" error={e.kind}><Select id="f-kind" name="kind" defaultValue={v.kind ?? f.kind}>{FILE_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</Select></Field>
      <Field label="Data do exame" htmlFor="f-date" error={e.takenAt}><Input id="f-date" name="takenAt" type="date" max={today} defaultValue={v.takenAt ?? f.takenAt} /></Field>
      <Field label="Observações" htmlFor="f-notes" error={e.notes}><Textarea id="f-notes" name="notes" rows={4} maxLength={2000} defaultValue={v.notes ?? f.notes} /></Field>
      <SubmitButton icon={Save} variant="secundario">Salvar</SubmitButton>
    </form>
  );
}

export function ArchiveFile({ id, archived }: { id: string; archived: boolean }) {
  const [state, action] = useSafeAction(archiveFileAction);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      {!archived && <Field label="Motivo para arquivar" htmlFor="f-reason" error={state.fieldErrors?.reason}><Input id="f-reason" name="reason" maxLength={500} placeholder="Ex.: anexado no paciente errado" /></Field>}
      <SubmitButton icon={archived ? ArchiveRestore : Archive} variant="secundario">{archived ? "Restaurar" : "Arquivar"}</SubmitButton>
    </form>
  );
}
