import "server-only";
import type { ReactNode } from "react";
import { Document, Page, Polygon, Rect, Svg, Text, View, Line } from "@react-pdf/renderer";
import { SPECS, type FieldSpec, type FormSpec, type YesNo } from "@/lib/clinical-forms";
import { CONDITION_LABEL, DECIDUOUS_LOWER, DECIDUOUS_UPPER, PERMANENT_LOWER, PERMANENT_UPPER, STATUS_LABEL, currentState } from "@/lib/odontogram";
import type { ChartSection } from "@/lib/documents";
import { INK, INK_SOFT, LogoMark, RED, RULE, TechFooter, brandName, type PdfLocation, type PdfProfessional } from "./theme";

// Prontuário no modelo "Prontuario Ana Laura Perini.pdf" (carta, 612 × 792 pt):
// faixa lateral na cor da marca com logo, painel branco com canto inferior esquerdo arredondado,
// títulos vermelhos em itálico, campos sobre linha. Sem dado registrado, a linha fica em branco
// para preenchimento à mão, como no papel.

export type ChartPatient = {
  recordNumber: number;
  fullName: string;
  rg: string | null;
  rgIssuer: string | null;
  cpf: string | null;
  birthDate: string | null;
  sex: string | null;
  birthplace: string | null;
  nationality: string | null;
  maritalStatus: string | null;
  occupation: string | null;
  address: string | null;
  workAddress: string | null;
  referredBy: string | null;
  insurance: string | null;
  insuranceNumber: string | null;
  previousDentist: string | null;
  firstVisitAt: string | null;
};

export type ChartGuardian = { name: string; rg: string | null; rgIssuer: string | null; cpf: string | null; maritalStatus: string | null; kinship: string | null } | null;

export type ChartForm = { data: Record<string, unknown>; version: number; date: string } | null;

export type ChartEvolution = { date: string; text: string; ack: string | null; amendment: string | null };

export type ChartPlanOption = { number: number; title: string | null; description: string | null; lines: string[]; total: string | null };
export type ChartPlan = { title: string; options: ChartPlanOption[]; chosen: string | null; execution: string | null } | null;

export type ChartTooth = { tooth: number; condition: string; status: string; surfaces: string[]; notes: string | null; createdAt: string };

export type ChartInput = {
  code: string;
  sections: ChartSection[];
  professional: PdfProfessional;
  location: PdfLocation;
  patient: ChartPatient;
  guardian: ChartGuardian;
  forms: { ANAMNESIS: ChartForm; DENTAL_INQUIRY: ChartForm; CLINICAL_EXAM: ChartForm };
  evolutions: ChartEvolution[];
  plan: ChartPlan;
  teeth: ChartTooth[];
  contract: { amount: string | null; amountWords: string | null; noticeHours: string | null; city: string };
  place: string;
  dateText: string;
};

const PAGE = { w: 612, h: 792 };
const BAND = 129;
const PANEL_LEFT = 23;
const PANEL_BOTTOM = 749;
const VALUE = "#2b3238";

function Background({ p, first }: { p: PdfProfessional; first: boolean }) {
  const top = first ? 147 : 85;
  const color = p.brandColor;
  return (
    <>
      <View fixed style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: BAND, backgroundColor: color }} />
      <View fixed style={{ position: "absolute", left: PANEL_LEFT, right: 0, top, height: PANEL_BOTTOM - top, backgroundColor: "#ffffff", borderBottomLeftRadius: 44 }} />
      <View fixed style={{ position: "absolute", left: 0, top: first ? 12 : 7, width: BAND, alignItems: "center", lineHeight: 1.15 }}>
        <LogoMark p={p} size={first ? 56 : 34} color={color} />
        <Text style={{ color: "#ffffff", fontSize: first ? 11.5 : 6.5, marginTop: first ? 6 : 3, lineHeight: 1 }}>{brandName(p)}</Text>
        <Text style={{ color: "#ffffff", fontSize: first ? 8 : 5, marginTop: first ? 3 : 2, lineHeight: 1 }}>{p.title}</Text>
        <View style={{ width: first ? 50 : 30, height: 0.6, backgroundColor: "#ffffff", marginVertical: first ? 4 : 1.5, opacity: 0.8 }} />
        <Text style={{ color: "#ffffff", fontSize: first ? 7.5 : 4.8, lineHeight: 1 }}>CRO: {p.cro}</Text>
      </View>
    </>
  );
}

function ChartPage({ input, first = false, children, fixedTitle }: { input: ChartInput; first?: boolean; children: ReactNode; fixedTitle?: string }) {
  return (
    <Page size="LETTER" style={{ fontFamily: "Jakarta", fontSize: 10.2, color: INK, paddingTop: first ? 172 : fixedTitle ? 136 : 112, paddingBottom: PAGE.h - PANEL_BOTTOM + 16, paddingLeft: 52, paddingRight: 34, lineHeight: 1.45 }}>
      <Background p={input.professional} first={first} />
      {fixedTitle && (
        <Text fixed style={{ position: "absolute", top: 108, left: 52, right: 34, textAlign: "center", color: RED, fontWeight: 800, fontStyle: "italic", fontSize: 10.5 }}>{fixedTitle}</Text>
      )}
      {children}
      <TechFooter code={`${input.code} · prontuário nº ${input.patient.recordNumber}`} left={PANEL_LEFT + 30} bottom={PAGE.h - PANEL_BOTTOM + 4} />
    </Page>
  );
}

const Title = ({ children, size = 19, center, mt = 0 }: { children: ReactNode; size?: number; center?: boolean; mt?: number }) => (
  <Text style={{ color: RED, fontWeight: 800, fontStyle: "italic", fontSize: size, marginTop: mt, marginBottom: 8, textAlign: center ? "center" : "left", lineHeight: 1.2 }}>{children}</Text>
);

/** "Rótulo ______valor______" numa linha. */
function F({ label, value, grow = 1, minW }: { label: string; value?: string | null; grow?: number; minW?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", flexGrow: grow, flexBasis: 0, minWidth: minW, marginRight: 8 }}>
      <Text style={{ marginRight: 4 }}>{label}</Text>
      <View style={{ flexGrow: 1, borderBottomWidth: 0.6, borderBottomColor: RULE, paddingBottom: 0.5, minHeight: 13 }}>
        <Text style={{ color: VALUE }}>{value || " "}</Text>
      </View>
    </View>
  );
}

const Row = ({ children, mb = 5 }: { children: ReactNode; mb?: number }) => <View style={{ flexDirection: "row", marginBottom: mb }}>{children}</View>;

function Blank({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ height: 15, borderBottomWidth: 0.6, borderBottomColor: RULE }} />
      ))}
    </>
  );
}

/** Texto já registrado ou, sem registro, linhas para escrever à mão. */
function Para({ label, value, blank = 3 }: { label?: string; value?: string | null; blank?: number }) {
  return (
    <View style={{ marginBottom: 6 }} wrap={!value ? false : value.length > 600}>
      {label && <Text>{label}</Text>}
      {value ? <Text style={{ color: VALUE, borderBottomWidth: 0.6, borderBottomColor: RULE, paddingBottom: 2 }}>{value}</Text> : <Blank n={blank} />}
    </View>
  );
}

const box = (on: boolean) => (on ? "( X )" : "(    )");

function SignatureLines({ left, right, leftName }: { left: string; right: string; leftName?: string }) {
  return (
    <View wrap={false} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 34 }}>
      {[left, right].map((label, i) => (
        <View key={label} style={{ width: 215, alignItems: "center" }}>
          <Text style={{ color: VALUE, fontSize: 9.5, minHeight: 13 }}>{i === 0 && leftName ? leftName : " "}</Text>
          <View style={{ width: 215, height: 0.8, backgroundColor: INK }} />
          <Text style={{ textAlign: "center", marginTop: 3 }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

// ───────────────────────── seções ─────────────────────────

function Ficha({ input }: { input: ChartInput }) {
  const { professional: p, patient: pt, guardian: g, location } = input;
  return (
    <ChartPage input={input} first>
      <View fixed={false} style={{ position: "absolute", top: 38, left: 180, right: 34 }}>
        <Title size={18}>Ficha Clínica</Title>
        <View style={{ fontSize: 9.2, lineHeight: 1.35 }}>
          <Text>(Identificação do Profissional)</Text>
          <Text style={{ color: VALUE }}>{p.fullName.toUpperCase()}</Text>
          <Text style={{ color: VALUE }}>{p.title.toUpperCase()}</Text>
          <Text style={{ color: VALUE }}>CRO-({p.croUf}) Nº {p.cro}</Text>
          <Text style={{ color: VALUE }}>{location ? `${location.line1}${location.line2 ? ` – ${location.line2}` : ""}` : "Endereço completo"}</Text>
        </View>
      </View>
      <View style={{ paddingLeft: 12 }}>
        <Title>Identificação do Paciente e do{"\n"}Responsável pelo Tratamento</Title>
        <View style={{ marginTop: 10 }}>
          <Row mb={10}><F label="Prontuário nº" value={String(pt.recordNumber)} grow={0} minW={170} /></Row>
          <Row><F label="Nome" value={pt.fullName} /></Row>
          <Row><F label="RG. nº." value={pt.rg} /><F label="Órgão Expedidor" value={pt.rgIssuer} /><F label="CPF nº." value={pt.cpf} /></Row>
          <Row><F label="Data de Nascimento" value={pt.birthDate} /><F label="Sexo" value={pt.sex} /></Row>
          <Row><F label="Naturalidade" value={pt.birthplace} /><F label="Nacionalidade" value={pt.nationality} /></Row>
          <Row><F label="Estado Civil" value={pt.maritalStatus} /><F label="Profissão" value={pt.occupation} grow={1.6} /></Row>
          <Row><F label="Endereço Residencial" value={pt.address} /></Row>
          {!pt.address && <Blank n={2} />}
          <Row><F label="Endereço Profissional" value={pt.workAddress} /></Row>
          {!pt.workAddress && <Blank n={2} />}
          <Row><F label="Indicado por" value={pt.referredBy} /></Row>
          <Row><F label="Convênio" value={pt.insurance} /><F label="Nº de Inscrição" value={pt.insuranceNumber} /></Row>
          <Row><F label="CD. anterior" value={pt.previousDentist} grow={1.4} /><F label="Atendido em" value={pt.firstVisitAt} /></Row>
          <Text style={{ marginTop: 4, marginBottom: 5 }}>RESPONSÁVEL PELO TRATAMENTO</Text>
          <Row><F label="Nome" value={g ? `${g.name}${g.kinship ? ` (${g.kinship.toLowerCase()})` : ""}` : `${pt.fullName} (o próprio paciente)`} /></Row>
          <Row><F label="RG. nº." value={g ? g.rg : pt.rg} /><F label="Órgão Expedidor" value={g ? g.rgIssuer : pt.rgIssuer} /><F label="CPF nº." value={g ? g.cpf : pt.cpf} /></Row>
          <Row><F label="Estado Civil:" value={g ? g.maritalStatus : pt.maritalStatus} /></Row>
        </View>
      </View>
    </ChartPage>
  );
}

function FormFields({ spec, form, skipTitles = [] }: { spec: FormSpec; form: ChartForm; skipTitles?: string[] }) {
  const data = (form?.data ?? {}) as Record<string, unknown>;
  const renderField = (f: FieldSpec) => {
    const v = data[f.key];
    switch (f.type) {
      case "yesno": {
        const yn = (v ?? {}) as YesNo;
        return (
          <View key={f.key} wrap={false} style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 2.5 }}>
            <Text>{f.label.replace(/\?$/, "")}{f.label.endsWith("?") ? "?" : ":"} {box(yn.answer === "yes")} Sim {box(yn.answer === "no")} Não</Text>
            {yn.detail ? <Text style={{ color: VALUE }}>{"  –  "}{f.detailLabel ? `${f.detailLabel.split("(")[0].trim()} ` : ""}{yn.detail}</Text> : null}
          </View>
        );
      }
      case "check":
        return (
          <View key={f.key} style={{ flexDirection: "row", marginRight: 16, marginBottom: 3 }}>
            <Text>{box(v === true)} {f.label.toLowerCase()}</Text>
          </View>
        );
      case "choice":
        return (
          <View key={f.key} style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
            <Text style={{ marginRight: 8 }}>{f.label}:</Text>
            {f.options.map((o) => <Text key={o.value} style={{ marginRight: 12 }}>{box(v === o.value)} {o.label}</Text>)}
          </View>
        );
      case "date":
        return <Row key={f.key}><F label={f.label} value={typeof v === "string" && v ? v.split("-").reverse().join("/") : null} /></Row>;
      case "text":
        return <Row key={f.key}><F label={f.label} value={typeof v === "string" ? v : null} /></Row>;
      case "textarea":
        return <Para key={f.key} label={f.label} value={typeof v === "string" ? v : null} blank={Math.max(2, (f.rows ?? 3) - 1)} />;
    }
  };
  return (
    <>
      {spec.sections.map((s, i) => {
        const groups: FieldSpec[][] = [];
        for (const f of s.fields) {
          const last = groups[groups.length - 1];
          if (f.type === "check" && last?.[0]?.type === "check") last.push(f);
          else groups.push([f]);
        }
        return (
          <View key={s.title} style={{ marginBottom: 6 }}>
            {!skipTitles.includes(s.title) && <Title size={15} mt={i === 0 ? 0 : 4}>{s.title}</Title>}
            {groups.map((g, k) =>
              g[0].type === "check" ? (
                <View key={k} style={{ flexDirection: "row", flexWrap: "wrap" }}>{g.map(renderField)}</View>
              ) : (
                renderField(g[0])
              ),
            )}
          </View>
        );
      })}
    </>
  );
}

function versionNote(form: ChartForm) {
  return form ? `Registro versão ${form.version}, de ${form.date}.` : "Sem registro no sistema: preencher à mão.";
}

function Anamnese({ input }: { input: ChartInput }) {
  const form = input.forms.ANAMNESIS;
  return (
    <ChartPage input={input}>
      <Title size={26} center>Ficha de anamnese</Title>
      <Text style={{ fontSize: 7.5, color: INK_SOFT, textAlign: "center", marginTop: -4, marginBottom: 10 }}>{versionNote(form)}</Text>
      <FormFields spec={SPECS.ANAMNESIS} form={form} skipTitles={["Queixa principal"]} />
      <Text style={{ marginTop: 6 }}>{SPECS.ANAMNESIS.declaration}</Text>
      <View wrap={false} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 30 }}>
        <Text>{input.place}, {form ? form.date : input.dateText}</Text>
        <Text>Assinatura do Paciente ou seu Responsável Legal</Text>
      </View>
    </ChartPage>
  );
}

function Planos({ input }: { input: ChartInput }) {
  const plan = input.plan;
  const options = [1, 2, 3].map((n) => plan?.options.find((o) => o.number === n) ?? null);
  return (
    <ChartPage input={input}>
      <Title size={11} center>PLANOS DE TRATAMENTOS – CONSENTIMENTO ESCLARECIDO</Title>
      {options.map((o, i) => (
        <View key={i} style={{ marginBottom: 8 }} wrap={false}>
          <Text style={{ textAlign: "center", marginBottom: 4 }}>Opção {i + 1}:{o?.title ? ` ${o.title}` : ""}</Text>
          {o ? (
            <View style={{ color: VALUE }}>
              {o.description && <Text>{o.description}</Text>}
              {o.lines.map((l, k) => <Text key={k}>• {l}</Text>)}
              {o.total && <Text style={{ textAlign: "right", fontWeight: 600 }}>Total: {o.total}</Text>}
            </View>
          ) : (
            <Blank n={4} />
          )}
        </View>
      ))}
      <Para label="Opção escolhida, tempo de execução e informações adicionais:" value={[plan?.chosen, plan?.execution].filter(Boolean).join("\n") || null} blank={3} />
      <Text style={{ marginTop: 8 }}>
        Declaro, que após ter sido devidamente esclarecido sobre os propósitos, riscos, custos e alternativas de tratamento, conforme acima apresentados, aceito e autorizo a execução do tratamento, comprometendo-me a cumprir as orientações do profissional assistente e arcar com os custos estipulados no orçamento apresentado.
      </Text>
      <Text>Local e data: {input.place}, {input.dateText}.</Text>
      <SignatureLines left={"Assinatura do Paciente\nou seu Representante Legal"} right={"Assinatura do\nCirurgião-Dentista"} />
    </ChartPage>
  );
}

function Evolucao({ input }: { input: ChartInput }) {
  const cols = [0.16, 0.48, 0.36];
  const cell = (w: number, last = false) => ({ width: `${w * 100}%`, borderRightWidth: last ? 0 : 0.8, borderRightColor: "#9aa3a9", paddingHorizontal: 5, paddingVertical: 3 });
  const blanks = Math.max(6, 26 - input.evolutions.length);
  return (
    <ChartPage input={input}>
      <View style={{ borderWidth: 0.8, borderColor: "#9aa3a9" }}>
        <View fixed style={{ flexDirection: "row", backgroundColor: RED, minHeight: 44, alignItems: "stretch" }}>
          {["Data", "Evolução e Intercorrências\ndo Tratamento", "Assinatura do Paciente\nou Responsável"].map((h, i) => (
            <View key={h} style={{ ...cell(cols[i], i === 2), justifyContent: "center", borderRightColor: "#ffffff" }}>
              <Text style={{ color: "#ffffff", fontWeight: 800, fontStyle: "italic", textAlign: "center", fontSize: 9.5, lineHeight: 1.2 }}>{h}</Text>
            </View>
          ))}
        </View>
        {input.evolutions.map((e, i) => (
          <View key={i} wrap={false} style={{ flexDirection: "row", borderTopWidth: 0.8, borderTopColor: "#9aa3a9", minHeight: 18 }}>
            <View style={cell(cols[0])}><Text style={{ fontSize: 8.5, color: VALUE }}>{e.date}</Text></View>
            <View style={cell(cols[1])}>
              {e.amendment && <Text style={{ fontSize: 7.5, color: INK_SOFT }}>{e.amendment}</Text>}
              <Text style={{ fontSize: 8.5, color: VALUE }}>{e.text}</Text>
            </View>
            <View style={cell(cols[2], true)}><Text style={{ fontSize: 7.5, color: INK_SOFT }}>{e.ack ?? ""}</Text></View>
          </View>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <View key={`b${i}`} wrap={false} style={{ flexDirection: "row", borderTopWidth: 0.8, borderTopColor: "#9aa3a9", height: 18 }}>
            <View style={cell(cols[0])} /><View style={cell(cols[1])} /><View style={cell(cols[2], true)} />
          </View>
        ))}
      </View>
    </ChartPage>
  );
}

function Inquerito({ input }: { input: ChartInput }) {
  const form = input.forms.DENTAL_INQUIRY;
  return (
    <ChartPage input={input}>
      <Title size={19}>Inquérito Odontológico</Title>
      <Text style={{ fontSize: 7.5, color: INK_SOFT, marginTop: -4, marginBottom: 6 }}>{versionNote(form)}</Text>
      <FormFields spec={SPECS.DENTAL_INQUIRY} form={form} skipTitles={["Histórico odontológico"]} />
      <Text style={{ marginTop: 10, textAlign: "justify" }}>
        ASSUMO INTEIRA RESPONSABILIDADE PELAS INFORMAÇÕES AQUI PRESTADAS BEM COMO AUTORIZO O(S) PROFISSIONAI(IS) A REALIZAR(EM) TODOS OS PROCEDIMENTOS NECESSÁRIOS PARA O MEU TRATAMENTO.
      </Text>
      <View wrap={false} style={{ alignItems: "flex-end", marginTop: 14 }}>
        <Text>Responsável pelo Inquérito: {input.guardian?.name ?? input.patient.fullName}.</Text>
        <Text>{input.place}, {form ? form.date : input.dateText}.</Text>
      </View>
      <SignatureLines left="Nome do Paciente" right="Assinatura do Paciente/Responsável" leftName={input.patient.fullName} />
    </ChartPage>
  );
}

function Exame({ input }: { input: ChartInput }) {
  const form = input.forms.CLINICAL_EXAM;
  return (
    <ChartPage input={input}>
      <Title size={22}>Exame clínico</Title>
      <Text style={{ fontSize: 7.5, color: INK_SOFT, marginTop: -4, marginBottom: 8 }}>{versionNote(form)}</Text>
      <FormFields spec={SPECS.CLINICAL_EXAM} form={form} />
    </ChartPage>
  );
}

const FILL: Record<string, string> = { PLANNED: "#E5262E", EXISTING: "#2a6fd6", DONE: "#2a6fd6" };

function ToothBox({ n, state }: { n: number; state?: ReturnType<typeof currentState> extends Map<number, infer V> ? V : never }) {
  const upper = [1, 2, 5, 6].includes(Math.floor(n / 10));
  const left = [1, 4, 5, 8].includes(Math.floor(n / 10));
  const faces = state?.faces ?? {};
  // mesma geometria da tela: topo/base = vestibular ou lingual conforme a arcada; laterais = mesial/distal
  const at = (pos: "top" | "bottom" | "left" | "right" | "center") => {
    const map = { top: upper ? "V" : "L", bottom: upper ? "L" : "V", left: left ? "D" : "M", right: left ? "M" : "D", center: "O" } as const;
    const f = faces[map[pos]];
    return f ? FILL[f.status] ?? "#999999" : "#ffffff";
  };
  const whole = state?.whole && !["HEALTHY"].includes(state.whole.condition) ? FILL[state.whole.status] : undefined;
  const gone = state?.whole && ["EXTRACTED", "MISSING"].includes(state.whole.condition);
  const s = { stroke: "#9aa3a9", strokeWidth: 1.2 };
  return (
    <View style={{ alignItems: "center", width: 25 }}>
      {upper && <Text style={{ fontSize: 6.5, color: INK_SOFT }}>{n}</Text>}
      <Svg viewBox="0 0 40 40" style={{ width: 19, height: 19 }}>
        <Polygon points="0,0 40,0 30,10 10,10" fill={whole ?? at("top")} {...s} />
        <Polygon points="40,0 40,40 30,30 30,10" fill={whole ?? at("right")} {...s} />
        <Polygon points="0,40 40,40 30,30 10,30" fill={whole ?? at("bottom")} {...s} />
        <Polygon points="0,0 10,10 10,30 0,40" fill={whole ?? at("left")} {...s} />
        <Rect x={10} y={10} width={20} height={20} fill={whole ?? at("center")} {...s} />
        {gone && <Line x1={2} y1={2} x2={38} y2={38} stroke="#333333" strokeWidth={3} />}
        {gone && <Line x1={38} y1={2} x2={2} y2={38} stroke="#333333" strokeWidth={3} />}
      </Svg>
      {!upper && <Text style={{ fontSize: 6.5, color: INK_SOFT }}>{n}</Text>}
    </View>
  );
}

function Odontograma({ input }: { input: ChartInput }) {
  const state = currentState(input.teeth);
  const rows = [PERMANENT_UPPER, DECIDUOUS_UPPER, DECIDUOUS_LOWER, PERMANENT_LOWER];
  const list = [...state.entries()].sort((a, b) => a[0] - b[0]).flatMap(([tooth, st]) => {
    const out: { tooth: number; what: string; status: string; at: string }[] = [];
    if (st.whole) out.push({ tooth, what: CONDITION_LABEL[st.whole.condition], status: st.whole.status, at: st.whole.at });
    const byKey = new Map<string, { faces: string[]; status: string; cond: string; at: string }>();
    for (const [face, f] of Object.entries(st.faces)) {
      const k = `${f.condition}|${f.status}`;
      const e = byKey.get(k) ?? { faces: [], status: f.status, cond: f.condition, at: f.at };
      e.faces.push(face);
      byKey.set(k, e);
    }
    for (const e of byKey.values()) out.push({ tooth, what: `${CONDITION_LABEL[e.cond as keyof typeof CONDITION_LABEL]} – faces ${e.faces.join(", ")}`, status: e.status, at: e.at });
    return out;
  });
  return (
    <ChartPage input={input}>
      <Title size={22}>Odontograma</Title>
      <View style={{ flexDirection: "row", marginBottom: 8, fontSize: 8 }}>
        <View style={{ width: 8, height: 8, backgroundColor: FILL.EXISTING, marginRight: 4, marginTop: 1.5 }} /><Text style={{ marginRight: 14 }}>Existente / realizado</Text>
        <View style={{ width: 8, height: 8, backgroundColor: FILL.PLANNED, marginRight: 4, marginTop: 1.5 }} /><Text>A realizar</Text>
      </View>
      <View style={{ alignItems: "center", marginBottom: 12 }}>
        {rows.map((r, i) => (
          <View key={i} style={{ flexDirection: "row", marginBottom: i === 1 ? 10 : 4, borderTopWidth: i === 2 ? 0.6 : 0, borderTopColor: RULE, paddingTop: i === 2 ? 8 : 0 }}>
            {r.map((n, k) => (
              <View key={n} style={{ marginLeft: k === r.length / 2 ? 10 : 0 }}>
                <ToothBox n={n} state={state.get(n)} />
              </View>
            ))}
          </View>
        ))}
      </View>
      {list.length === 0 ? (
        <Text style={{ color: INK_SOFT }}>Nenhum registro no odontograma.</Text>
      ) : (
        <View style={{ fontSize: 8.8 }}>
          <View style={{ flexDirection: "row", borderBottomWidth: 0.8, borderBottomColor: RED, paddingBottom: 2, marginBottom: 2 }}>
            <Text style={{ width: 40, fontWeight: 700 }}>Dente</Text><Text style={{ flexGrow: 1, fontWeight: 700 }}>Condição</Text><Text style={{ width: 70, fontWeight: 700 }}>Situação</Text><Text style={{ width: 62, fontWeight: 700 }}>Registro</Text>
          </View>
          {list.map((l, i) => (
            <View key={i} wrap={false} style={{ flexDirection: "row", borderBottomWidth: 0.4, borderBottomColor: RULE, paddingVertical: 1.5 }}>
              <Text style={{ width: 40, color: VALUE }}>{l.tooth}</Text>
              <Text style={{ flexGrow: 1, flexBasis: 0, color: VALUE }}>{l.what}</Text>
              <Text style={{ width: 70, color: l.status === "PLANNED" ? RED : VALUE }}>{STATUS_LABEL[l.status] ?? l.status}</Text>
              <Text style={{ width: 62, color: INK_SOFT }}>{new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(l.at))}</Text>
            </View>
          ))}
        </View>
      )}
    </ChartPage>
  );
}

const Clause = ({ title, children, inline }: { title: string; children: ReactNode; inline?: boolean }) =>
  inline ? (
    <Text style={{ marginBottom: 9, textAlign: "justify" }}><Text style={{ fontWeight: 700 }}>{title}</Text> – {children}</Text>
  ) : (
    <View style={{ marginBottom: 9 }}>
      <Text style={{ fontWeight: 700 }}>{title}</Text>
      <View style={{ textAlign: "justify" }}>{children}</View>
    </View>
  );

const blank = (v: string | null | undefined, size = 22) => v || "_".repeat(size);

function Contrato({ input }: { input: ChartInput }) {
  const { professional: p, patient: pt, guardian: g, location, contract: c } = input;
  const office = location ? `${location.line1}${location.line2 ? ` – ${location.line2}` : ""}` : blank(null, 50);
  return (
    <ChartPage input={input} fixedTitle="CONTRATO DE PRESTAÇÃO DE SERVIÇOS ODONTOLÓGICOS">
      <View style={{ textAlign: "justify" }}>
        <Text style={{ marginBottom: 12, textAlign: "justify" }}>
          Pelo presente instrumento particular de contrato de prestação de serviços odontológicos, os contratantes, de um lado <Text style={{ color: VALUE }}>{p.fullName}</Text>, RG {blank(null, 18)}, CRO-{p.croUf} <Text style={{ color: VALUE }}>{p.cro}</Text>, com consultório à <Text style={{ color: VALUE }}>{office}</Text>, doravante denominado simplesmente Cirurgião-Dentista e, do outro lado <Text style={{ color: VALUE }}>{pt.fullName}</Text>, RG <Text style={{ color: VALUE }}>{blank(pt.rg, 18)}</Text>, CPF <Text style={{ color: VALUE }}>{blank(pt.cpf, 18)}</Text>, residente a <Text style={{ color: VALUE }}>{blank(pt.address, 50)}</Text>, doravante denominado simplesmente de paciente ou responsável pelo paciente <Text style={{ color: VALUE }}>{g ? g.name : blank(null, 30)}</Text>, têm entre si justo e contratado, na melhor forma do direito as seguintes condições:
        </Text>
        <Clause title="Cláusula Primeira – Do Objetivo">
          <Text>O objetivo do presente contrato constitui-se na prestação de serviços odontológicos, pelo Cirurgião-Dentista ao paciente, no endereço do seu consultório acima grafado ou em outro local indicado pelo profissional desde que previamente notificado o paciente, de acordo com o plano de tratamento aprovado e constante do prontuário odontológico do paciente, que passa a fazer parte deste contrato como anexo seu.</Text>
        </Clause>
        <Clause title="Cláusula Segunda – Do Valor e Do Pagamento dos Honorários">
          <Text>O valor total dos honorários profissionais, relativos aos serviços odontológicos prestados é de <Text style={{ color: VALUE }}>{c.amount ?? `R$ ${blank(null, 16)}`}</Text> (<Text style={{ color: VALUE }}>{c.amountWords ?? blank(null, 40)}</Text>) e seu pagamento deverá ser realizado nas datas indicadas no orçamento apresentado e aprovado que passa a fazer parte deste contrato como anexo seu.</Text>
          <Text style={{ marginTop: 8 }}>§ 1º – O valor dos honorários, ora estipulado, poderá sofrer alteração, caso seja necessário modificar o plano de tratamento inicialmente aprovado, em face da constatação de questões técnicas ou outras intercorrências que inviabilizem sua execução, sendo necessário que as partes acordem, formalmente, os novos valores ajustados;</Text>
          <Text>§ 2º – Os pagamentos vencidos e efetuados fora dos prazos previstos, estarão sujeitos a atualização monetária e a multa de mora de 2% (dois por cento) e juros de 1% (um por cento) ao mês.</Text>
        </Clause>
        <Clause title="Cláusula Terceira – Das Garantias">
          <Text>O paciente foi devidamente informado sobre propósitos, riscos e alternativas de tratamento, bem como que a Odontologia não é uma ciência exata e que os resultados esperados, a partir do diagnóstico, poderão não se concretizar em face da resposta biológica do paciente e da própria limitação da ciência.</Text>
        </Clause>
        <Clause title="Cláusula Quarta – Das Obrigações do Cirurgião-Dentista">
          <Text>O Cirurgião-Dentista se compromete a utilizar as técnicas e os materiais adequados à execução do plano de tratamento aprovado, assumir a responsabilidade pelos serviços prestados, resguardar a privacidade do paciente e o necessário sigilo, bem como zelar pela sua saúde e dignidade.</Text>
        </Clause>
        <Clause title="Cláusula Quinta – Das Obrigações do Paciente ou seu Responsável">
          <Text>O paciente ou seu responsável se compromete a seguir rigorosamente as orientações do Cirurgião-Dentista, comunicando imediatamente qualquer alteração em decorrência do tratamento realizado, comparecer pontualmente às consultas marcadas, justificando as faltas com antecedência mínima de <Text style={{ color: VALUE }}>{blank(c.noticeHours, 10)}</Text> horas.</Text>
          <Text>Parágrafo Único – As faltas não justificadas, conforme preceitua a cláusula quinta, serão cobradas no valor correspondente a uma consulta;</Text>
        </Clause>
        <Clause title="Cláusula Sexta" inline>
          O presente contrato tem duração pelo período necessário para realização do tratamento, conforme informado no plano de tratamento aprovado, desde que o paciente compareça às consultas previamente agendadas.
        </Clause>
        <Clause title="Cláusula Sétima – Da Rescisão">
          <Text>Este contrato poderá ser rescindido a qualquer tempo, por qualquer das partes, sendo neste caso cobrados os valores relativos aos trabalhos efetivamente realizados, mesmo que não totalmente concluídos.</Text>
          <Text>§ 1º - Será caracterizado o abandono do tratamento quando o paciente faltar a três consultas consecutivas, ou se ausentar, sem justificativa do consultório, por mais de quarenta e cinco dias, sendo neste caso considerado o contrato rescindido por iniciativa do paciente;</Text>
          <Text>§ 2º - o paciente desde já se declara ciente de que o abandono do tratamento poderá acarretar prejuízos à sua saúde, inclusive com agravamento do estado inicial, não sendo necessária a rechamada do paciente para que o abandono fique caracterizado.</Text>
        </Clause>
        <Clause title="Cláusula Oitava" inline>
          Para dirimir quaisquer dúvidas sobre o presente contrato fica eleito o foro da Cidade de <Text style={{ color: VALUE }}>{blank(c.city, 24)}</Text>, com exclusão de qualquer outro por mais privilegiado que seja. E por estarem de acordo com as condições acima descritas, assinam o presente contrato, em duas vias de igual teor, na presença de duas testemunhas, para que produza todos os efeitos legais.
        </Clause>
        <Text>{input.place}, {input.dateText}.</Text>
        <View wrap={false}>
          <SignatureLines left={"Assinatura do Paciente ou\nseu Responsável"} right="Assinatura do Cirurgião-Dentista" />
          <SignatureLines left="Testemunha 1" right="Testemunha 2" />
        </View>
      </View>
    </ChartPage>
  );
}

const RENDER: Record<ChartSection, (p: { input: ChartInput }) => ReactNode> = {
  ficha: Ficha,
  anamnese: Anamnese,
  planos: Planos,
  evolucao: Evolucao,
  inquerito: Inquerito,
  exame: Exame,
  odontograma: Odontograma,
  contrato: Contrato,
};

export function ChartPdf(input: ChartInput) {
  const title = input.sections.length === 1 && input.sections[0] === "contrato" ? "Contrato de prestação de serviços odontológicos" : `Prontuário nº ${input.patient.recordNumber} – ${input.patient.fullName}`;
  return (
    <Document title={title} author={input.professional.displayName} creator="OdontoFlow" producer="OdontoFlow" language="pt-BR">
      {input.sections.map((s) => {
        const C = RENDER[s];
        return <C key={s} input={input} />;
      })}
    </Document>
  );
}
