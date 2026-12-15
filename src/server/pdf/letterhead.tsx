/* eslint-disable jsx-a11y/alt-text -- <Image> do react-pdf não aceita alt; o PDF não é HTML */
import "server-only";
import { Document, Image, Page, Path, Svg, Text, View } from "@react-pdf/renderer";
import { AGUA, INK, PhoneIcon, PinIcon, TOOTH_PATH, TechFooter, brandName, croText, tint, type PdfImage, type PdfLocation, type PdfProfessional } from "./theme";

// Papel timbrado no modelo "Receituário A4 dentista minimalista delicado azul":
// nome + ODONTOLOGIA no topo com fio, dente grande e claro ao centro, texto centralizado,
// nome/CRO, "Assinatura e carimbo" e faixa água no rodapé com endereço e telefone.

export type LetterheadInput = {
  code: string;
  title: string;
  centered: boolean; // atestado: texto centralizado verticalmente, como no modelo
  body: string;
  cid?: string | null;
  place: string;
  dateText: string;
  professional: PdfProfessional;
  location: PdfLocation;
  /** nome de quem assina como paciente/responsável (termos) */
  patientSigner?: string | null;
  /** traço colhido na tela (folha de assinatura) */
  patientSignatureImage?: PdfImage | null;
  /** orçamento: tabelas das opções do plano de tratamento */
  quote?: QuoteBlock | null;
};

export type QuoteRow = { description: string; teeth: string | null; quantity: number; unit: string; total: string };
export type QuoteOption = { number: number; title: string | null; description: string | null; rows: QuoteRow[]; gross: string; discount: string | null; total: string; chosen: boolean };
export type QuoteBlock = { options: QuoteOption[]; facts: { label: string; value: string }[] };

function QuoteTables({ q, brand }: { q: QuoteBlock; brand: string }) {
  const cols = [0.5, 0.14, 0.08, 0.14, 0.14];
  const cell = (i: number) => ({ width: `${cols[i] * 100}%`, paddingHorizontal: 5, paddingVertical: 3.5, textAlign: (i === 0 ? "left" : i === 2 ? "center" : "right") as "left" | "center" | "right" });
  return (
    <View style={{ fontSize: 9.5, lineHeight: 1.3 }}>
      {q.options.map((o) => (
        <View key={o.number} style={{ marginBottom: 14 }}>
          <View wrap={false}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
              <Text style={{ fontSize: 11.5, fontWeight: 700, color: brand }}>Opção {o.number}{o.title ? ` – ${o.title}` : ""}</Text>
              {o.chosen && <Text style={{ fontSize: 8.5, color: "#ffffff", backgroundColor: brand, paddingHorizontal: 5, paddingVertical: 1.5, marginLeft: 8, borderRadius: 3 }}>ESCOLHIDA</Text>}
            </View>
            {o.description && <Text style={{ marginBottom: 5, color: "#3b4249" }}>{o.description}</Text>}
            <View style={{ flexDirection: "row", backgroundColor: tint(brand, 0.86), borderTopLeftRadius: 3, borderTopRightRadius: 3 }}>
              {["Procedimento", "Dente(s)", "Qtd.", "Unitário", "Total"].map((h, i) => (
                <Text key={h} style={{ ...cell(i), fontWeight: 700, color: brand }}>{h}</Text>
              ))}
            </View>
          </View>
          {o.rows.map((r, k) => (
            <View key={k} wrap={false} style={{ flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: "#d5dadd" }}>
              <Text style={cell(0)}>{r.description}</Text>
              <Text style={cell(1)}>{r.teeth ?? "–"}</Text>
              <Text style={cell(2)}>{r.quantity}</Text>
              <Text style={cell(3)}>{r.unit}</Text>
              <Text style={cell(4)}>{r.total}</Text>
            </View>
          ))}
          <View wrap={false} style={{ alignItems: "flex-end", marginTop: 4 }}>
            {o.discount && <Text>Subtotal {o.gross} · desconto {o.discount}</Text>}
            <Text style={{ fontSize: 11, fontWeight: 700 }}>Total da opção {o.number}: {o.total}</Text>
          </View>
        </View>
      ))}
      {q.facts.length > 0 && (
        <View wrap={false} style={{ marginTop: 2 }}>
          {q.facts.map((f) => (
            <Text key={f.label} style={{ marginBottom: 2 }}>
              <Text style={{ fontWeight: 700 }}>{f.label}: </Text>
              {f.value}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const W = 595.28;

export function LetterheadPdf(d: LetterheadInput) {
  const p = d.professional;
  const brand = p.brandColor;
  const paragraphs = d.body.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  const phone = d.location?.phone || p.phone;

  return (
    <Document title={d.title || "Atestado"} author={p.displayName} creator="OdontoFlow" producer="OdontoFlow" language="pt-BR">
      <Page size="A4" style={{ fontFamily: "Jakarta", fontSize: 12, lineHeight: 1.45, color: "#1f2328", paddingTop: 96, paddingBottom: 112, paddingHorizontal: 48, backgroundColor: "#ffffff" }}>
        {/* marca d'água */}
        <View fixed style={{ position: "absolute", top: 250, left: (W - 280) / 2, width: 280, height: 310, alignItems: "center", justifyContent: "center", opacity: p.logo ? 0.14 : 1 }}>
          {p.logo ? (
            <Image src={p.logo} style={{ width: 280, height: 310, objectFit: "contain" }} />
          ) : (
            <Svg viewBox="0 0 100 100" style={{ width: 300, height: 310 }}>
              <Path d={TOOTH_PATH} fill={tint(brand, d.centered ? 0.7 : 0.84)} />
            </Svg>
          )}
        </View>

        {/* cabeçalho */}
        <View fixed style={{ position: "absolute", top: 18, left: 0, right: 0, alignItems: "center" }}>
          <Text style={{ fontSize: 15.5, fontWeight: 700, color: brand, letterSpacing: 0.3 }}>{brandName(p).toUpperCase()}</Text>
          <View style={{ width: 196, height: 1.3, backgroundColor: brand, marginTop: 4, marginBottom: 3 }} />
          <Text style={{ fontSize: 15.5, fontWeight: 700, color: brand, letterSpacing: 0.3 }}>ODONTOLOGIA</Text>
        </View>

        {/* corpo */}
        <View style={{ flexGrow: 1, justifyContent: d.centered ? "center" : "flex-start" }}>
          {d.title ? (
            <Text style={{ fontSize: 14, fontWeight: 700, color: brand, textAlign: "center", marginBottom: 26, letterSpacing: 0.4 }}>{d.title.toUpperCase()}</Text>
          ) : null}
          {paragraphs.map((t, i) => (
            <Text key={i} style={{ textAlign: d.centered ? "center" : "justify", marginBottom: 10 }}>{t}</Text>
          ))}
          {d.quote && <QuoteTables q={d.quote} brand={brand} />}
          {d.cid !== undefined && (
            <Text style={{ marginTop: 26, textAlign: "left" }}>CID {d.cid ? d.cid : ""}</Text>
          )}
        </View>

        {/* assinaturas */}
        <View wrap={false} style={{ marginTop: 26 }}>
          <Text style={{ textAlign: "center", marginBottom: 30, fontSize: 11 }}>{d.place}, {d.dateText}.</Text>
          {d.patientSigner ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
              <View style={{ width: 220, alignItems: "center" }}>
                {d.patientSignatureImage ? <Image src={d.patientSignatureImage} style={{ height: 56, maxWidth: 215, objectFit: "contain" }} /> : <View style={{ height: 40 }} />}
                <View style={{ width: 220, height: 0.8, backgroundColor: INK }} />
                <Text style={{ fontSize: 10, marginTop: 4, textAlign: "center" }}>{d.patientSigner}</Text>
                <Text style={{ fontSize: 9, color: INK, textAlign: "center" }}>Paciente ou responsável legal</Text>
              </View>
              <View style={{ width: 220, alignItems: "center" }}>
                {p.signature ? <Image src={p.signature} style={{ height: 40, objectFit: "contain" }} /> : <View style={{ height: 40 }} />}
                <View style={{ width: 220, height: 0.8, backgroundColor: INK }} />
                <Text style={{ fontSize: 10, marginTop: 4, textAlign: "center" }}>{p.displayName}</Text>
                <Text style={{ fontSize: 9, color: INK, textAlign: "center" }}>{p.title} – {croText(p)}</Text>
              </View>
            </View>
          ) : (
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 12 }}>{p.displayName}</Text>
              <Text style={{ fontSize: 12 }}>{p.title} – CRO {p.cro}</Text>
              {p.signature ? <Image src={p.signature} style={{ height: 52, marginTop: 14, marginBottom: 6, objectFit: "contain" }} /> : <View style={{ height: 66 }} />}
              <Text style={{ fontSize: 12 }}>Assinatura e carimbo</Text>
            </View>
          )}
        </View>

        {/* faixa do rodapé */}
        <View fixed style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 62, backgroundColor: AGUA, flexDirection: "row", alignItems: "center", paddingHorizontal: 26 }}>
          {d.location && (
            <View style={{ flexDirection: "row", alignItems: "center", width: 300 }}>
              <PinIcon size={20} />
              <Text style={{ color: "#ffffff", fontSize: 11, marginLeft: 10, lineHeight: 1.35, maxWidth: 230 }}>
                {d.location.line1}
                {d.location.line2 ? ` - ${d.location.line2}` : ""}
              </Text>
            </View>
          )}
          <View style={{ flexGrow: 1 }} />
          {phone && (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}>
                <PhoneIcon size={11} color={AGUA} />
              </View>
              <Text style={{ color: "#ffffff", fontSize: 14, marginLeft: 8 }}>{phone}</Text>
            </View>
          )}
        </View>
        <TechFooter code={d.code} color="#ffffff" bottom={3} />
      </Page>
    </Document>
  );
}

