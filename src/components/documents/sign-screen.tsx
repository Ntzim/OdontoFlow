"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, PenLine, X } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { signDocumentAction } from "@/server/actions/documents";
import { SIGNER_RELATIONS, signatureStatement } from "@/lib/documents";
import { Alert, Button, Field, buttonClass } from "@/components/ui";
import { Input, Select, SubmitButton } from "@/components/form";
import { SignaturePad } from "@/components/documents/signature-pad";

type Props = { id: string; title: string; body: string | null; fileUrl: string; patient: string; guardian: string | null; professional: string | null; issuedAt: string; signed: boolean };

/** Tela cheia entregue ao paciente: só o documento e a assinatura, sem o resto do sistema por perto. */
export function SignScreen({ id, title, body, fileUrl, patient, guardian, professional, issuedAt, signed }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action] = useSafeAction(signDocumentAction);
  const [relation, setRelation] = useState<string>(guardian ? SIGNER_RELATIONS[1] : SIGNER_RELATIONS[0]);
  const [signer, setSigner] = useState(guardian ?? patient);
  const [accepted, setAccepted] = useState(false);
  const [png, setPng] = useState<string | null>(null);
  const done = signed || !!state.ok;
  const e = state.fieldErrors ?? {};

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    if (done) ref.current?.scrollTo(0, 0);
  }, [done]);
  useEffect(() => {
    if (state.error) ref.current?.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView({ block: "center" });
  }, [state]);

  const leave = () => router.replace(`/documentos/${id}`);
  return (
    <dialog ref={ref} aria-labelledby="assinar-titulo" onCancel={(ev) => { ev.preventDefault(); if (!png) leave(); }} className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-superficie p-0 text-tinta-1">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col px-4 py-5 sm:px-8 sm:py-8">
        <header className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 id="assinar-titulo" className="text-titulo font-medium sm:text-2xl">{title}</h1>
            <p className="mt-1 text-apoio text-tinta-2">{patient}{professional ? ` · ${professional}` : ""} · emitido em <span className="num">{issuedAt}</span></p>
          </div>
          {!done && <Button variant="fantasma" size="sm" icon={X} onClick={leave}>Sair</Button>}
        </header>

        {done ? (
          <div role="status" className="grid flex-1 place-items-center text-center">
            <div className="max-w-md">
              <CheckCircle2 size={44} className="mx-auto text-ok" aria-hidden />
              <p className="mt-4 text-xl">Assinatura registrada. Obrigado!</p>
              <p className="mt-2 text-corpo text-tinta-2">Devolva o aparelho para a equipe do consultório.</p>
              <Button variant="primario" className="mt-6" onClick={leave}>Concluir</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="space-y-6" noValidate>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="signature" value={png ?? ""} />
            {body ? (
              <div className="rounded-2xl border border-linha bg-rebaixo/50 p-4 text-base leading-relaxed whitespace-pre-line sm:p-6">{body}</div>
            ) : (
              <iframe src={fileUrl} title={`Documento: ${title}`} className="hidden h-[60vh] w-full rounded-2xl border border-linha bg-rebaixo sm:block" />
            )}
            <a href={fileUrl} target="_blank" rel="noopener" className={buttonClass("secundario", "sm")}><ExternalLink size={14} aria-hidden /> Abrir o PDF completo</a>

            {state.error && <Alert tone="erro">{state.error}</Alert>}
            <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
              <Field label="Quem está assinando" htmlFor="relation" error={e.relation}>
                <Select id="relation" name="relation" value={relation} onChange={(ev) => {
                  const r = ev.target.value;
                  // Troca o nome junto, a menos que já tenha sido escrito outro
                  if (signer === patient || signer === guardian || !signer) setSigner(r === SIGNER_RELATIONS[0] ? patient : guardian ?? "");
                  setRelation(r);
                  setAccepted(false); // a declaração mudou: precisa aceitar de novo
                }}>
                  {SIGNER_RELATIONS.map((r) => <option key={r}>{r}</option>)}
                </Select>
              </Field>
              <Field label="Nome completo" htmlFor="signer" error={e.signer} required>
                <Input id="signer" name="signer" value={signer} onChange={(ev) => { setSigner(ev.target.value); setAccepted(false); }} error={e.signer} autoComplete="off" />
              </Field>
            </div>
            <div>
              <label className="flex items-start gap-3 text-corpo">
                <input type="checkbox" name="accepted" value="1" checked={accepted} onChange={(ev) => setAccepted(ev.target.checked)} aria-invalid={e.accepted && !accepted ? true : undefined} aria-describedby={e.accepted && !accepted ? "aceite-erro" : undefined} className="mt-0.5 size-5 shrink-0 accent-[var(--acao)]" />
                <span>{signatureStatement({ signer: signer.trim() || "…", relation, patient, title, issuedAt })}</span>
              </label>
              {e.accepted && !accepted && <p id="aceite-erro" className="mt-1 pl-8 text-apoio text-erro">{e.accepted}</p>}
            </div>
            <div>
              <p className="mb-1.5 text-apoio font-medium text-tinta-2">Assinatura</p>
              <SignaturePad onChange={setPng} error={!!e.signature && !png} describedBy="assinatura-ajuda" />
              <p id="assinatura-ajuda" className="text-apoio text-tinta-2">
                {e.signature && !png && <span className="mb-1 block text-erro">Falta assinar no quadro acima.</span>}
                Se preferir, peça para assinar no papel. Esta é uma assinatura eletrônica simples, sem certificado digital ICP-Brasil; ficam registrados a data, a hora e este aparelho.
              </p>
            </div>
            <div className="flex justify-end border-t border-linha pt-4">
              <SubmitButton icon={PenLine} pendingText="Registrando…" className="w-full sm:w-auto">Assinar documento</SubmitButton>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
