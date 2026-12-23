import { UserRound, MapPin, ListChecks, Users, ShieldCheck, ScrollText, Send } from "lucide-react";
import { WhatsApp } from "@/components/icons";
import { isPlatformAdmin } from "@/server/platform";
import { PageHeader } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { requireUser } from "@/server/auth";
import { can } from "@/lib/permissions";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const tabs = [
    ...(can(user.role, "settings.write")
      ? [
          { href: "/configuracoes", label: "Dados profissionais", icon: <UserRound size={14} aria-hidden />, exact: true },
          { href: "/configuracoes/locais", label: "Locais de atendimento", icon: <MapPin size={14} aria-hidden /> },
          { href: "/configuracoes/procedimentos", label: "Procedimentos", icon: <ListChecks size={14} aria-hidden /> },
          { href: "/configuracoes/mensagens", label: "Mensagens", icon: <WhatsApp size={14} aria-hidden /> },
        ]
      : []),
    ...(can(user.role, "users.manage") ? [{ href: "/configuracoes/usuarios", label: "Usuários", icon: <Users size={14} aria-hidden /> }] : []),
    { href: "/configuracoes/seguranca", label: "Senha e segurança", icon: <ShieldCheck size={14} aria-hidden /> },
    ...(can(user.role, "audit.read") ? [{ href: "/configuracoes/auditoria", label: "Auditoria", icon: <ScrollText size={14} aria-hidden /> }] : []),
    ...(isPlatformAdmin(user) ? [{ href: "/configuracoes/convites", label: "Convites", icon: <Send size={14} aria-hidden /> }] : []),
  ];
  return (
    <>
      <PageHeader title="Configurações" hint="Esses dados alimentam automaticamente prontuários, atestados, receitas e contratos." />
      <Tabs items={tabs} label="Seções de configuração" />
      {children}
    </>
  );
}
