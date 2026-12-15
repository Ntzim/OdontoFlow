import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/request";
import { getCurrentUser } from "@/server/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/server/audit";
import { currentMonth } from "@/server/finance";
import { getReports, isReportKey } from "@/server/reports";
import { reportPeriod, toCsv } from "@/lib/reports";

/** Baixa um relatório em CSV. A exportação fica na auditoria. */
export async function GET(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return NextResponse.json({ error: "Origem inválida" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(publicUrl(request, "/login"));
  if (!can(user.role, "reports.read")) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const q = request.nextUrl.searchParams;
  const key = q.get("tipo");
  if (!isReportKey(key)) return NextResponse.json({ error: "Relatório inválido" }, { status: 400 });
  const { from, to, months } = reportPeriod(q.get("de"), q.get("ate"), currentMonth());
  const { reports } = await getReports(user.clinicId, months);
  await audit(user, "report.export", "Report", null, { after: { report: key, from, to } });
  return new NextResponse(toCsv(reports[key]), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="relatorio-${key}-${from}-a-${to}.csv"`, "Cache-Control": "private, no-store" },
  });
}
