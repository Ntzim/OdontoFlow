/* eslint-disable jsx-a11y/alt-text -- <Image> do react-pdf não aceita alt; o PDF não é HTML */
import "server-only";
import path from "node:path";
import { Font, Image, Path, Svg, Text, View } from "@react-pdf/renderer";

// Fontes estáticas (react-pdf não lida bem com fonte variável).
// Os modelos originais usam fontes comerciais (ColgateReady e Codec Pro); Plus Jakarta Sans é a
// alternativa aberta mais próxima, geométrica e limpa.
let registered = false;
export function registerFonts() {
  if (registered) return;
  const dir = path.join(process.cwd(), "node_modules", "@fontsource", "plus-jakarta-sans", "files");
  const f = (w: number, s: "normal" | "italic") => ({ src: path.join(dir, `plus-jakarta-sans-latin-${w}-${s}.woff`), fontWeight: w, fontStyle: s });
  Font.register({
    family: "Jakarta",
    fonts: [f(400, "normal"), f(400, "italic"), f(500, "normal"), f(600, "normal"), f(700, "normal"), f(700, "italic"), f(800, "normal"), f(800, "italic")],
  });
  // Sem hifenização automática (o padrão é inglês e quebra palavras em português).
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

export const INK = "#4f5a63"; // cinza do texto dos modelos
export const INK_SOFT = "#8a949c";
export const RED = "#E5262E"; // títulos do prontuário
export const AGUA = "#A5C8CB"; // faixa do rodapé do papel timbrado
export const RULE = "#b9c2c8";

export type PdfImage = { data: Buffer; format: "png" | "jpg" };

export type PdfProfessional = {
  fullName: string;
  displayName: string;
  title: string;
  cro: string;
  croUf: string;
  phone: string | null;
  brandColor: string;
  logo: PdfImage | null;
  signature: PdfImage | null;
};

export type PdfLocation = { line1: string; line2: string; city: string; phone: string | null } | null;

/** "Dra. Ana Laura Perini" → "Ana Laura Perini" (para o cabeçalho e a faixa) */
export function brandName(p: PdfProfessional) {
  return p.displayName.replace(/^(dra?|dr)\.?\s+/i, "").trim() || p.fullName;
}

export function croText(p: PdfProfessional) {
  return `CRO-${p.croUf} ${p.cro}`;
}

/** Mistura uma cor hex com branco (0 = cor, 1 = branco). */
export function tint(hex: string, amount: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (255 - c) * amount));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export const TOOTH_PATH =
  "M50 12 C38 3 16 5 12 24 C9 40 17 52 21 66 C24 79 26 93 34 95 C43 97 42 77 50 70 C58 77 57 97 66 95 C74 93 76 79 79 66 C83 52 91 40 88 24 C84 5 62 3 50 12 Z";

/** Logo enviado pela profissional ou, sem logo, um dente desenhado na cor da marca. */
export function LogoMark({ p, size, color, ring }: { p: PdfProfessional; size: number; color: string; ring?: string }) {
  if (p.logo) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ring ?? "#ffffff", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <Image src={p.logo} style={{ width: size * 0.86, height: size * 0.86, objectFit: "contain" }} />
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ring ?? "#ffffff", alignItems: "center", justifyContent: "center" }}>
      <Svg viewBox="0 0 100 100" style={{ width: size * 0.62, height: size * 0.62 }}>
        <Path d={TOOTH_PATH} fill={color} />
      </Svg>
    </View>
  );
}

export function PinIcon({ size = 14, color = "#ffffff" }: { size?: number; color?: string }) {
  return (
    <Svg viewBox="0 0 24 24" style={{ width: size, height: size }}>
      <Path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill={color} />
    </Svg>
  );
}

export function PhoneIcon({ size = 14, color = "#ffffff" }: { size?: number; color?: string }) {
  return (
    <Svg viewBox="0 0 24 24" style={{ width: size, height: size }}>
      <Path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" fill={color} />
    </Svg>
  );
}

/** Rodapé técnico: código do documento para localizá-lo no sistema (não interfere no layout do modelo). */
export function TechFooter({ code, color = INK_SOFT, left = 0, bottom = 10 }: { code: string; color?: string; left?: number; bottom?: number }) {
  return (
    <View fixed style={{ position: "absolute", bottom, left, right: 24, height: 9 }}>
      {/* texto estático: Text com render some quando a página define lineHeight (limitação do react-pdf) */}
      <Text style={{ fontSize: 6.5, lineHeight: 1, color, textAlign: "right" }}>{code} · gerado pelo OdontoFlow</Text>
    </View>
  );
}
