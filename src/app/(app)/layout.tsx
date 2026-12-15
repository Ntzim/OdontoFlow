import { requireUser } from "@/server/auth";
import { getAlerts } from "@/server/alerts";
import { db } from "@/lib/db";
import { AppShell } from "@/components/shell/app-shell";
import { ROLE_LABEL } from "@/lib/permissions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [professional, alerts] = await Promise.all([
    user.professionalId ? db.professional.findUnique({ where: { id: user.professionalId }, select: { displayName: true, cro: true, croUf: true } }) : null,
    getAlerts(user.clinicId),
  ]);
  const shellUser = {
    name: professional?.displayName ?? user.name,
    email: user.email,
    role: user.role,
    subtitle: professional ? `CRO-${professional.croUf} ${professional.cro}` : ROLE_LABEL[user.role],
  };
  return (
    <AppShell user={shellUser} alerts={alerts}>
      {children}
    </AppShell>
  );
}
