// Exames e anexos clínicos: tipos e reconhecimento do arquivo pelo conteúdo.

export const FILE_KINDS = [
  { key: "RADIOGRAPH", label: "Radiografia" },
  { key: "INTRAORAL_PHOTO", label: "Foto intraoral" },
  { key: "EXTRAORAL_PHOTO", label: "Foto extraoral" },
  { key: "TOMOGRAPHY", label: "Tomografia" },
  { key: "REPORT", label: "Laudo" },
  { key: "EXTERNAL_DOC", label: "Documento externo" },
  { key: "MODEL", label: "Modelo 3D" },
  { key: "OTHER", label: "Outro" },
] as const;
export type ClinicalFileKind = (typeof FILE_KINDS)[number]["key"];
export const CLINICAL_KINDS = FILE_KINDS.map((k) => k.key) as ClinicalFileKind[];
export const FILE_KIND_LABEL = Object.fromEntries(FILE_KINDS.map((k) => [k.key, k.label])) as Record<string, string>;
export const isClinicalKind = (v: unknown): v is ClinicalFileKind => CLINICAL_KINDS.includes(v as ClinicalFileKind);

export const MAX_FILE_MB = 30;
export const ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.pdf,.dcm,.stl,.zip";

/** Tipos que o navegador mostra com segurança; os demais só são baixados. */
export const isImage = (mime: string) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime);
export const isViewable = (mime: string) => isImage(mime) || mime === "application/pdf";

/**
 * Reconhece o arquivo pelos primeiros bytes. O nome e o tipo informados pelo navegador não são confiáveis:
 * um HTML renomeado para .jpg não passa. Retorna null para o que não é aceito.
 */
export function sniffFile(b: Uint8Array): { mime: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return { mime: "image/gif", ext: "gif" };
  if (ascii(0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (ascii(128, 132) === "DICM") return { mime: "application/dicom", ext: "dcm" };
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4) return { mime: "application/zip", ext: "zip" };
  // STL binário: 80 bytes de cabeçalho, nº de triângulos e 50 bytes por triângulo
  if (b.length >= 84) {
    const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(80, true);
    if (n > 0 && b.length === 84 + n * 50) return { mime: "model/stl", ext: "stl" };
  }
  if (/^solid[\s\S]*facet\s+normal/.test(ascii(0, Math.min(b.length, 1024)))) return { mime: "model/stl", ext: "stl" };
  return null;
}

export function fmtSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}
