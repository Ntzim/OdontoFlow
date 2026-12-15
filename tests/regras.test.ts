import { NEXT_STATUS, actionLabel, isMovable, snapStart } from "@/lib/agenda";
import { evolutionDraftHref, evolutionDraftKey, parseDraftKey, sanitizeEvolutionDraft } from "@/lib/drafts";
import { describe, expect, it } from "vitest";
import { addDays, fillMessage, layoutLanes } from "@/lib/agenda";
import { diffChange } from "@/lib/audit-labels";
import { sniffFile } from "@/lib/files";
import { receivableBalance, shiftMonth, statusFromPayments } from "@/lib/finance";
import { isValidCpf, numberToWordsBRL, parseDateOnly, toDateInput } from "@/lib/format";
import { evolutionHash } from "@/lib/integrity";
import { parseQty, pickLots } from "@/lib/inventory";
import { needsAppointment, unknownMarkers, whatsappNumber } from "@/lib/messages";
import { currentState } from "@/lib/odontogram";
import { can } from "@/lib/permissions";
import { allocate, reportPeriod, toCsv } from "@/lib/reports";
import { publicUrl, safeNext, sameOrigin } from "@/lib/request";
import { addMonthsIso, optionTotals, splitInstallments } from "@/lib/treatment";

const bytes = (s: string) => new TextEncoder().encode(s);

describe("cadastro e documentos", () => {
  it("valida CPF pelos dígitos", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    for (const v of ["529.982.247-24", "111.111.111-11", "123", ""]) expect(isValidCpf(v)).toBe(false);
  });
  it("escreve valores por extenso", () => {
    const w = (n: number) => numberToWordsBRL(n).toLowerCase();
    expect(w(1)).toBe("um real");
    expect(w(250.5)).toBe("duzentos e cinquenta reais e cinquenta centavos");
    expect(w(1000)).toBe("mil reais");
    expect(w(0.01)).toContain("um centavo");
  });
  it("data sem hora não muda de dia", () => expect(toDateInput(parseDateOnly("2026-03-01"))).toBe("2026-03-01"));
  it("recusa data inexistente", () => expect(parseDateOnly("2026-02-30")).toBeNull());
});

describe("prontuário", () => {
  const e = { patientId: "p", performedAt: new Date("2026-12-15T12:00:00Z"), procedure: "Restauração", description: "Resina A2" };
  it("hash muda com qualquer alteração clínica", () => {
    expect(evolutionHash({ ...e })).toBe(evolutionHash(e));
    expect(evolutionHash({ ...e, description: "Resina A3" })).not.toBe(evolutionHash(e));
  });
  it("extração zera as faces registradas antes", () => {
    const r = { tooth: 16, status: "DONE", notes: null };
    const before = currentState([{ ...r, condition: "CARIES", surfaces: ["O"], createdAt: "2026-01-01" }]);
    expect(Object.keys(before.get(16)!.faces)).toEqual(["O"]);
    const after = currentState([{ ...r, condition: "EXTRACTED", surfaces: [], createdAt: "2026-02-01" }, { ...r, condition: "CARIES", surfaces: ["O"], createdAt: "2026-01-01" }]);
    expect(after.get(16)!.faces).toEqual({});
    expect(after.get(16)!.whole?.condition).toBe("EXTRACTED");
  });
});

describe("agenda", () => {
  it("separa em colunas só o que se sobrepõe", () => {
    const l = layoutLanes([{ start: 0, end: 60 }, { start: 30, end: 90 }, { start: 90, end: 120 }]);
    expect(l.map((x) => [x.lane, x.lanes])).toEqual([[0, 2], [1, 2], [0, 1]]);
  });
  it("vira o mês e o ano", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
});

describe("financeiro", () => {
  it("parcelas somam o total", () => {
    for (const [t, n] of [[100, 3], [0.05, 2], [1999.99, 7]]) expect(Math.round(splitInstallments(t, n).reduce((a, b) => a + b, 0) * 100)).toBe(Math.round(t * 100));
  });
  it("vencimento no dia 31 não pula mês", () => expect([1, 2].map((m) => addMonthsIso("2026-12-31", m))).toEqual(["2027-01-31", "2027-02-28"]));
  it("saldo ignora estornos e considera desconto", () => {
    const b = receivableBalance({ amount: "100", discount: "20", payments: [{ amount: 50 }, { amount: 30, cancelledAt: new Date() }] });
    expect(b).toEqual({ due: 80, paid: 50, balance: 30 });
  });
  it("situação segue os pagamentos", () => {
    expect(statusFromPayments("OPEN", 80, 0)).toBe("OPEN");
    expect(statusFromPayments("OPEN", 80, 50)).toBe("PARTIAL");
    expect(statusFromPayments("PARTIAL", 80, 80)).toBe("PAID");
    expect(statusFromPayments("CANCELLED", 80, 80)).toBe("CANCELLED");
  });
  it("orçamento aplica descontos do item e da opção", () => expect(optionTotals({ discount: 10, items: [{ unitPrice: 100, quantity: 2, discount: 5 }] }).total).toBe(185));
});

describe("relatórios", () => {
  it("rateio sempre fecha com o valor pago", () => {
    expect(allocate(100, [1, 1, 1]).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10);
    expect(allocate(90, [200, 100])).toEqual([60, 30]);
    expect(allocate(50, [0, 0])).toEqual([0, 0]);
  });
  it("período inválido, invertido ou longo demais", () => {
    expect(reportPeriod("x", undefined, "2026-12").from).toBe("2026-07");
    expect(reportPeriod("2026-05", "2026-03", "2026-12").months).toEqual(["2026-03", "2026-04", "2026-05"]);
    expect(reportPeriod("1990-01", "2026-12", "2026-12").months).toHaveLength(24);
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("CSV em português e sem fórmulas", () => {
    const csv = toCsv({ columns: [{ label: "Nome", type: "text" }, { label: "Valor", type: "money" }], rows: [["=HYPERLINK(1)", 1234.5], ['a;"b"', -1]] });
    expect(csv).toBe('\uFEFFNome;Valor\r\n\'=HYPERLINK(1);1234,50\r\n"a;""b""";-1,00\r\n');
  });
});

describe("estoque", () => {
  it("lê quantidades em português", () => {
    expect(parseQty("1.500,5")).toBe(1500.5);
    for (const v of ["1.5", "-1", "abc", ""]) expect(parseQty(v)).toBeNaN();
  });
  it("usa antes o que vence primeiro e nunca o vencido", () => {
    const lots = [{ id: "c", expiresAt: null, quantity: 5 }, { id: "b", expiresAt: "2027-05-01", quantity: 2 }, { id: "a", expiresAt: "2026-01-01", quantity: 9 }];
    expect(pickLots(lots, 3, "2026-12-15").picks).toEqual([{ id: "b", quantity: 2 }, { id: "c", quantity: 1 }]);
    expect(pickLots(lots, 10, "2026-12-15").missing).toBe(3);
  });
});

describe("arquivos e mensagens", () => {
  it("reconhece pelo conteúdo, não pelo nome", () => {
    expect(sniffFile(bytes("%PDF-1.7"))?.ext).toBe("pdf");
    expect(sniffFile(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    for (const s of ["<html><script>", "<svg xmlns=", "MZ programa", ""]) expect(sniffFile(bytes(s))).toBeNull();
  });
  it("número de WhatsApp com DDD", () => {
    expect(whatsappNumber("(14) 99123-4567")).toBe("14991234567");
    expect(whatsappNumber("+55 14 99123-4567")).toBe("14991234567");
    expect(whatsappNumber("99123-4567", null)).toBeNull();
  });
  it("marcadores", () => {
    expect(unknownMarkers("Oi {{paciente.nome}} {{x}}")).toEqual(["x"]);
    expect(needsAppointment("às {{ consulta.hora }}")).toBe(true);
    expect(fillMessage("Oi {{paciente.nome}}", { "paciente.nome": "Ana" })).toBe("Oi Ana");
  });
});

describe("segurança", () => {
  it("destino do login nunca sai do sistema", () => {
    expect(safeNext("/pacientes?q=1")).toBe("/pacientes?q=1");
    for (const v of ["//mal.com", "/\\mal.com", "https://mal.com", "/\t/mal.com", ""]) expect(safeNext(v)).toBe("/");
  });
  it("origem conferida pelo endereço público, atrás do proxy", () => {
    const r = (h: Record<string, string>) => ({ headers: new Headers(h), nextUrl: { host: "localhost:3040", protocol: "http:" } });
    const proxy = { "x-forwarded-host": "clinica.com.br", "x-forwarded-proto": "https" };
    expect(sameOrigin(r({ ...proxy, origin: "https://clinica.com.br" }))).toBe(true);
    expect(sameOrigin(r({ ...proxy, origin: "https://mal.com" }))).toBe(false);
    expect(sameOrigin(r({ ...proxy, origin: "null" }))).toBe(false);
    expect(publicUrl(r(proxy), "/login").href).toBe("https://clinica.com.br/login");
  });
  it("recepção não vê prontuário nem relatórios", () => {
    for (const p of ["clinical.read", "reports.read", "audit.read", "files.write"] as const) expect(can("RECEPTION", p)).toBe(false);
    expect(can("ASSISTANT", "clinical.write")).toBe(false);
  });
  it("auditoria mostra só o que mudou", () => expect(diffChange({ a: 1, b: "x" }, { a: 1, b: "y" })).toEqual([{ field: "b", before: "x", after: "y" }]));
});

describe("chegada e remarcação", () => {
  it("permite registrar e desfazer a chegada", () => {
    expect(NEXT_STATUS.SCHEDULED).toContain("WAITING");
    expect(NEXT_STATUS.CONFIRMED).toContain("WAITING");
    expect(NEXT_STATUS.COMPLETED).not.toContain("WAITING");
    expect(actionLabel("WAITING", "CONFIRMED")).toBe("Desfazer chegada");
  });
  it("só move o que ainda não começou", () => {
    expect((["SCHEDULED", "CONFIRMED", "WAITING"] as const).every(isMovable)).toBe(true);
    expect((["IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"] as const).some(isMovable)).toBe(false);
  });
  it("encaixa em 15 minutos e não passa da janela", () => {
    expect(snapStart(608, 30, 480, 1080)).toBe(615);
    expect(snapStart(100, 30, 480, 1080)).toBe(480);
    expect(snapStart(1075, 50, 480, 1080)).toBe(1020);
  });
});

describe("rascunho automático", () => {
  it("aceita só chaves conhecidas", () => {
    expect(parseDraftKey("ANAMNESIS")?.type).toBe("form");
    expect(parseDraftKey(evolutionDraftKey("new"))).toEqual({ type: "evolution", mode: "new", ref: null });
    for (const k of ["EVOLUTION:edit", "EVOLUTION:new:../x", "OUTRO", null, 3]) expect(parseDraftKey(k)).toBeNull();
    expect(evolutionDraftHref("EVOLUTION:amend:abc")).toBe("?corrigir=abc#nova-evolucao");
    expect(evolutionDraftHref("EVOLUTION:new:abc")).toBe("?nova=1&consulta=abc#nova-evolucao");
  });
  it("guarda só os campos da evolução, como texto", () => {
    const d = sanitizeEvolutionDraft({ procedure: "x", status: "FINALIZED", notes: { a: 1 } });
    expect(d.procedure).toBe("x");
    expect(d.notes).toBe("");
    expect("status" in d).toBe(false);
  });
});
