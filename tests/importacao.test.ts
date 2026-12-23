import { describe, expect, it } from "vitest";
import { autoMap, decodeCsv, normalizeDate, normalizePhone, parseCsv, rowToPatient, toRows, IMPORT_TEMPLATE } from "@/lib/patient-import";
import { patientSchema } from "@/lib/patient-schema";

describe("importação de pacientes", () => {
  it("lê CSV do Excel em português (ponto e vírgula, aspas, quebra de linha dentro da célula)", () => {
    const t = parseCsv('\uFEFFNome;Obs\r\n"Silva; Maria";"linha 1\nlinha 2"\r\n;\r\nJoão;"diz ""oi"""\r\n');
    expect(t).toEqual([["Nome", "Obs"], ["Silva; Maria", "linha 1\nlinha 2"], ["João", 'diz "oi"']]);
  });

  it("lê CSV com vírgula", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("decodifica arquivo em Windows-1252", () => {
    const buf = new Uint8Array([0x4a, 0x6f, 0xe3, 0x6f]).buffer; // "João" em Windows-1252
    expect(decodeCsv(buf)).toBe("João");
  });

  it("reconhece as colunas e não repete campo", () => {
    expect(autoMap(["Nome do paciente", "CPF", "Dt Nasc.", "Celular", "Telefone", "Nome do responsável", "Telefone do responsável", "Telefone 2", "Cor favorita"]))
      .toEqual(["fullName", "cpf", "birthDate", "whatsapp", "phone", "guardianName", "guardianPhone", "", ""]);
  });

  it("converte datas e telefones", () => {
    expect(normalizeDate("31/12/1990")).toBe("1990-12-31");
    expect(normalizeDate("5/8/16")).toBe("2016-08-05");
    expect(normalizeDate("1990-1-2")).toBe("1990-01-02");
    expect(normalizeDate("31/02/1990")).toBe("31/02/1990"); // inválida: a validação acusa
    expect(normalizePhone("+55 (14) 99123-4567")).toBe("14991234567");
    expect(normalizePhone("014 3222-1111")).toBe("1432221111");
  });

  it("a planilha de exemplo passa nas regras do cadastro", () => {
    const [h, ...body] = parseCsv(IMPORT_TEMPLATE);
    const rows = toRows(body, autoMap(h));
    for (const r of rows) expect(patientSchema.safeParse(rowToPatient(r)).success).toBe(true);
    expect(rowToPatient(rows[1]).guardians[0]).toMatchObject({ name: "Ana Pereira", phone: "14997654321", kinship: "Mãe" });
  });

  it("menor sem responsável e paciente sem contato não passam", () => {
    expect(patientSchema.safeParse(rowToPatient({ fullName: "Criança Teste", birthDate: "01/01/2020", whatsapp: "14991234567" })).success).toBe(false);
    expect(patientSchema.safeParse(rowToPatient({ fullName: "Sem Contato" })).success).toBe(false);
  });
});
