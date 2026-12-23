// Importação de pacientes de uma planilha (CSV). Tudo aqui é puro: roda no navegador
// para mostrar a prévia e de novo no servidor, que confere tudo antes de gravar.
import { onlyDigits } from "@/lib/format";

export const IMPORT_MAX_ROWS = 2000;

/** Campos que dá para importar, com os nomes de coluna que costumam aparecer nas planilhas. */
export const IMPORT_FIELDS = [
  { key: "fullName", label: "Nome completo", aliases: ["nome", "nome completo", "paciente", "nome do paciente", "cliente"] },
  { key: "socialName", label: "Nome social", aliases: ["nome social", "apelido"] },
  { key: "cpf", label: "CPF", aliases: ["cpf", "cpf do paciente"] },
  { key: "rg", label: "RG", aliases: ["rg", "identidade"] },
  { key: "birthDate", label: "Data de nascimento", aliases: ["nascimento", "data de nascimento", "data nascimento", "dt nascimento", "dt nasc", "data nasc", "aniversario"] },
  { key: "sex", label: "Sexo", aliases: ["sexo", "genero"] },
  { key: "whatsapp", label: "WhatsApp", aliases: ["whatsapp", "whats", "zap", "celular", "cel", "telefone celular"] },
  { key: "phone", label: "Telefone", aliases: ["telefone", "fone", "tel", "telefone fixo", "telefone residencial"] },
  { key: "email", label: "E-mail", aliases: ["email", "e-mail", "e mail"] },
  { key: "occupation", label: "Profissão", aliases: ["profissao", "ocupacao"] },
  { key: "maritalStatus", label: "Estado civil", aliases: ["estado civil"] },
  { key: "zip", label: "CEP", aliases: ["cep"] },
  { key: "street", label: "Rua / endereço", aliases: ["endereco", "rua", "logradouro", "endereco completo"] },
  { key: "number", label: "Número", aliases: ["numero", "num", "nº", "n"] },
  { key: "complement", label: "Complemento", aliases: ["complemento", "compl"] },
  { key: "district", label: "Bairro", aliases: ["bairro"] },
  { key: "city", label: "Cidade", aliases: ["cidade", "municipio"] },
  { key: "state", label: "UF", aliases: ["uf", "estado"] },
  { key: "insurance", label: "Convênio", aliases: ["convenio", "plano", "plano odontologico"] },
  { key: "insuranceNumber", label: "Nº do convênio", aliases: ["carteirinha", "numero do convenio", "n convenio", "matricula"] },
  { key: "referredBy", label: "Indicação", aliases: ["indicacao", "indicado por"] },
  { key: "previousDentist", label: "Dentista anterior", aliases: ["dentista anterior"] },
  { key: "firstVisitAt", label: "Primeiro atendimento", aliases: ["primeiro atendimento", "primeira consulta", "data de cadastro", "cadastro", "desde"] },
  { key: "notes", label: "Observações", aliases: ["observacoes", "observacao", "obs", "anotacoes"] },
  { key: "guardianName", label: "Responsável (nome)", aliases: ["responsavel", "nome do responsavel", "mae", "pai"] },
  { key: "guardianPhone", label: "Responsável (telefone)", aliases: ["telefone do responsavel", "fone responsavel", "celular do responsavel"] },
  { key: "guardianCpf", label: "Responsável (CPF)", aliases: ["cpf do responsavel", "cpf responsavel"] },
  { key: "guardianKinship", label: "Responsável (parentesco)", aliases: ["parentesco", "grau de parentesco"] },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type ImportRow = Partial<Record<ImportField, string>>;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[._:/()-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Lê CSV com vírgula, ponto e vírgula ou tabulação (o Excel em português salva com ponto e vírgula). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (c: string) => firstLine.split(c).length - 1;
  const sep = [";", ",", "\t"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

/** Arquivo do Excel brasileiro costuma vir em Windows-1252, não em UTF-8. */
export function decodeCsv(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** Sugere o campo de cada coluna pelo nome do cabeçalho: primeiro os nomes exatos, depois os parecidos. Cada campo vai para uma coluna só. */
export function autoMap(headers: string[]): (ImportField | "")[] {
  const used = new Set<string>();
  const names = headers.map(norm);
  const out: (ImportField | "")[] = names.map(() => "");
  names.forEach((n, i) => {
    const f = IMPORT_FIELDS.find((f) => !used.has(f.key) && (f.aliases as readonly string[]).includes(n));
    if (!f) return;
    out[i] = f.key;
    used.add(f.key);
  });
  names.forEach((n, i) => {
    if (out[i]) return;
    const f = IMPORT_FIELDS.find((f) => !used.has(f.key) && f.aliases.some((a) => a.length > 3 && n.startsWith(a)));
    if (!f) return;
    out[i] = f.key;
    used.add(f.key);
  });
  return out;
}

export function toRows(table: string[][], mapping: (ImportField | "")[]): ImportRow[] {
  return table.map((cells) => {
    const row: ImportRow = {};
    mapping.forEach((key, i) => {
      const v = cells[i]?.trim();
      if (!key || !v) return;
      row[key] = row[key] ? `${row[key]} ${v}` : v;
    });
    return row;
  });
}

/** 31/12/1990, 31-12-90, 1990-12-31 → 1990-12-31. Devolve o texto original se não entender (a validação acusa). */
export function normalizeDate(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.trim().split(/[ T]/)[0];
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return v;
  let year = Number(m[3]);
  if (m[3].length === 2) year += year > new Date().getFullYear() % 100 ? 1900 : 2000;
  const [d, mo] = [Number(m[1]), Number(m[2])];
  const date = new Date(Date.UTC(year, mo - 1, d));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return v;
  return `${year}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** +55 (14) 99123-4567 e 014991234567 → 14991234567. */
export function normalizePhone(v: string | undefined): string | undefined {
  if (!v) return undefined;
  let d = onlyDigits(v);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if ((d.length === 11 || d.length === 12) && d.startsWith("0")) d = d.slice(1);
  return d || undefined;
}

const SEX_MAP: Record<string, string> = { f: "Feminino", feminino: "Feminino", fem: "Feminino", m: "Masculino", masculino: "Masculino", masc: "Masculino" };

/** Linha da planilha → dados no formato do cadastro de paciente (o mesmo que o formulário envia). */
export function rowToPatient(r: ImportRow) {
  const guardianName = r.guardianName?.trim();
  return {
    status: "ACTIVE" as const,
    fullName: r.fullName?.replace(/\s+/g, " ").trim(),
    socialName: r.socialName,
    cpf: r.cpf && onlyDigits(r.cpf) ? onlyDigits(r.cpf).padStart(11, "0") : undefined,
    rg: r.rg,
    birthDate: normalizeDate(r.birthDate),
    sex: r.sex ? SEX_MAP[norm(r.sex)] ?? r.sex : undefined,
    whatsapp: normalizePhone(r.whatsapp),
    phone: normalizePhone(r.phone),
    email: r.email?.toLowerCase(),
    occupation: r.occupation,
    maritalStatus: r.maritalStatus,
    zip: r.zip,
    street: r.street,
    number: r.number,
    complement: r.complement,
    district: r.district,
    city: r.city,
    state: r.state && r.state.trim().length === 2 ? r.state.trim().toUpperCase() : r.state,
    insurance: r.insurance,
    insuranceNumber: r.insuranceNumber,
    referredBy: r.referredBy,
    previousDentist: r.previousDentist,
    firstVisitAt: normalizeDate(r.firstVisitAt),
    notes: r.notes,
    guardians: guardianName
      ? [{ name: guardianName, phone: normalizePhone(r.guardianPhone), cpf: r.guardianCpf ? onlyDigits(r.guardianCpf).padStart(11, "0") : undefined, kinship: r.guardianKinship, isTreatmentResponsible: true }]
      : [],
  };
}

/** Planilha de exemplo para baixar e preencher. */
export const IMPORT_TEMPLATE =
  "Nome completo;CPF;Data de nascimento;WhatsApp;Telefone;E-mail;Endereço;Número;Bairro;Cidade;UF;CEP;Convênio;Observações;Responsável;Telefone do responsável;Parentesco\r\n" +
  "Maria da Silva;529.982.247-25;12/03/1985;(14) 99123-4567;;maria@exemplo.com;Rua das Flores;120;Centro;Bauru;SP;17010-000;;;;;\r\n" +
  "João Pereira;;05/08/2016;(14) 99765-4321;;;;;;Bauru;SP;;;WhatsApp da mãe;Ana Pereira;(14) 99765-4321;Mãe\r\n";
