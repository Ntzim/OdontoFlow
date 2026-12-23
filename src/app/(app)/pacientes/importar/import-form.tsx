"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download, FileUp, ListChecks, Upload } from "lucide-react";
import { useSafeAction } from "@/components/safe-action";
import { importPatientsAction, type ImportState } from "@/server/actions/import";
import { Alert, LinkButton } from "@/components/ui";
import { Select, SubmitButton } from "@/components/form";
import { FormFeedback } from "@/components/feedback";
import { IMPORT_FIELDS, IMPORT_MAX_ROWS, IMPORT_TEMPLATE, autoMap, decodeCsv, parseCsv, toRows, type ImportField } from "@/lib/patient-import";

const SHOWN_PROBLEMS = 100;

function downloadTemplate() {
  // Com BOM: o Excel abre os acentos certos
  const url = URL.createObjectURL(new Blob(["\uFEFF" + IMPORT_TEMPLATE], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "modelo-pacientes.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportForm() {
  const [state, action] = useSafeAction<ImportState>(importPatientsAction);
  const [file, setFile] = useState<{ name: string; headers: string[]; body: string[][] } | null>(null);
  const [mapping, setMapping] = useState<(ImportField | "")[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const rowsJson = useMemo(() => (file ? JSON.stringify(toRows(file.body, mapping)) : "[]"), [file, mapping]);
  const hasName = mapping.includes("fullName");
  // O resultado só vale para a planilha e as colunas que foram conferidas
  const current = sent === rowsJson;
  const done = current && state.imported !== undefined;

  const pick = async (f: File | undefined) => {
    setReadError(null);
    setFile(null);
    setSent(null);
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) return setReadError("Este é um arquivo do Excel. Abra-o no Excel e use Arquivo › Salvar como › CSV; depois escolha o arquivo CSV aqui.");
    if (f.size > 5 * 1024 * 1024) return setReadError("Arquivo grande demais (máximo de 5 MB).");
    const table = parseCsv(decodeCsv(await f.arrayBuffer()));
    if (table.length < 2) return setReadError("Não encontramos pacientes no arquivo. A primeira linha deve ter os nomes das colunas, e as seguintes, um paciente por linha.");
    const [headers, ...body] = table;
    if (body.length > IMPORT_MAX_ROWS) return setReadError(`O arquivo tem ${body.length} linhas. Importe no máximo ${IMPORT_MAX_ROWS} por vez: divida a planilha em partes.`);
    setFile({ name: f.name, headers, body });
    setMapping(autoMap(headers));
  };

  const setField = (i: number, key: ImportField | "") =>
    setMapping((m) => m.map((v, j) => (j === i ? key : key && v === key ? "" : v)));

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-titulo font-medium text-tinta-1">1. Escolha a planilha</h2>
        <p className="text-corpo text-tinta-3">
          Arquivo CSV, com os nomes das colunas na primeira linha e um paciente por linha. No Excel ou no Google Planilhas, use <i>Salvar como</i> ou <i>Fazer download</i> › CSV.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-acao px-4 text-corpo font-medium text-acao-texto hover:opacity-90 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-acao">
            <Upload size={16} aria-hidden /> {file ? "Escolher outro arquivo" : "Escolher arquivo"}
            <input type="file" accept=".csv,text/csv,.txt,.xls,.xlsx" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <button type="button" onClick={downloadTemplate} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-corpo text-acao hover:bg-acao-suave">
            <Download size={16} aria-hidden /> Baixar planilha de exemplo
          </button>
        </div>
        {readError && <Alert tone="erro">{readError}</Alert>}
        {file && <p className="text-apoio text-tinta-2"><FileUp size={14} className="mr-1 inline" aria-hidden /> {file.name}: {file.body.length} {file.body.length === 1 ? "linha" : "linhas"}</p>}
      </section>

      {file && (
        <section className="space-y-3">
          <h2 className="text-titulo font-medium text-tinta-1">2. Confira as colunas</h2>
          <p className="text-corpo text-tinta-3">Já ligamos as colunas que reconhecemos. Ajuste o que estiver errado; colunas em “Não importar” ficam de fora.</p>
          <div className="divide-y divide-linha rounded-2xl border border-linha">
            {file.headers.map((h, i) => {
              const sample = file.body.find((r) => r[i])?.[i];
              return (
                <div key={i} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_240px] sm:items-center">
                  <p className="min-w-0 truncate font-medium text-tinta-1">{h || `Coluna ${i + 1}`}</p>
                  <p className="min-w-0 truncate text-apoio text-tinta-3">{sample ? `ex.: ${sample}` : "vazia"}</p>
                  <Select aria-label={`Campo da coluna ${h || i + 1}`} value={mapping[i] ?? ""} onChange={(e) => setField(i, e.target.value as ImportField | "")}>
                    <option value="">Não importar</option>
                    {IMPORT_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </Select>
                </div>
              );
            })}
          </div>
          {!hasName && <Alert tone="aviso">Escolha qual coluna tem o nome completo do paciente.</Alert>}
        </section>
      )}

      {file && hasName && (
        <form action={action} onSubmit={() => setSent(rowsJson)} className="space-y-4">
          <input type="hidden" name="rows" value={rowsJson} />
          <h2 className="text-titulo font-medium text-tinta-1">3. Confira e importe</h2>
          {current && !done && <FormFeedback state={state} />}
          {done && (
            <Alert tone="ok">
              <span className="inline-flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
                <span>{state.message} Cada um recebeu um número de prontuário e já aparece na lista.</span>
              </span>
            </Alert>
          )}
          {current && state.checked && !done && (
            <p className="text-corpo text-tinta-1">
              <b className="font-semibold">{state.ready}</b> {state.ready === 1 ? "paciente pronto" : "pacientes prontos"} para importar
              {state.problems?.length ? <>, <b className="font-semibold">{state.problems.length}</b> {state.problems.length === 1 ? "linha fica" : "linhas ficam"} de fora.</> : "."}
            </p>
          )}
          {current && state.problems && state.problems.length > 0 && (
            <div className="rounded-2xl bg-rebaixo p-4">
              <p className="flex items-center gap-2 text-corpo font-medium text-tinta-1"><AlertTriangle size={16} className="text-aviso" aria-hidden /> {done ? "Não importadas" : "Ficam de fora"}</p>
              <p className="mt-1 text-apoio text-tinta-3">Corrija na planilha e importe de novo só essas linhas, ou cadastre à mão. As que já entraram são reconhecidas e não se repetem.</p>
              <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto text-apoio">
                {state.problems.slice(0, SHOWN_PROBLEMS).map((p) => (
                  <li key={p.line}><span className="text-tinta-3">Linha {p.line}</span> · <span className="text-tinta-1">{p.name}</span>: {p.reason}</li>
                ))}
              </ul>
              {state.problems.length > SHOWN_PROBLEMS && <p className="mt-2 text-apoio text-tinta-3">e mais {state.problems.length - SHOWN_PROBLEMS}.</p>}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {done ? (
              <LinkButton href="/pacientes" variant="primario">Ver pacientes</LinkButton>
            ) : current && state.checked && (state.ready ?? 0) > 0 ? (
              <>
                <SubmitButton name="mode" value="check" variant="secundario" icon={ListChecks} pendingText="Conferindo…">Conferir de novo</SubmitButton>
                <SubmitButton name="mode" value="save" icon={FileUp} pendingText="Importando…">Importar {state.ready} {state.ready === 1 ? "paciente" : "pacientes"}</SubmitButton>
              </>
            ) : (
              <SubmitButton name="mode" value="check" icon={ListChecks} pendingText="Conferindo…">Conferir planilha</SubmitButton>
            )}
          </div>
          {!done && <p className="text-apoio text-tinta-3">Prefere cadastrar um por um? <Link href="/pacientes/novo" className="text-acao underline">Novo paciente</Link></p>}
        </form>
      )}
    </div>
  );
}
