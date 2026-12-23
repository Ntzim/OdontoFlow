import { LayoutDashboard, CalendarDays, Users, ClipboardList, ListChecks, FileText, Wallet, Package, ImageIcon, BarChart3, Settings, type LucideIcon } from "lucide-react";
import { Tooth } from "@/components/icons";
import type { Permission } from "@/lib/permissions";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  /** Fase de desenvolvimento em que o módulo entra. Itens ainda não prontos aparecem desativados. */
  ready: boolean;
  phase?: number;
};

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Consultório",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, ready: true },
      { href: "/agenda", label: "Agenda", icon: CalendarDays, permission: "schedule.read", ready: true },
      { href: "/pacientes", label: "Pacientes", icon: Users, permission: "patients.read", ready: true },
    ],
  },
  {
    group: "Clínico",
    items: [
      { href: "/prontuarios", label: "Prontuários", icon: ClipboardList, permission: "clinical.read", ready: true },
      { href: "/odontograma", label: "Odontograma", icon: Tooth, permission: "clinical.read", ready: true },
      { href: "/tratamentos", label: "Tratamentos e orçamentos", icon: ListChecks, permission: "clinical.read", ready: true },
      { href: "/documentos", label: "Documentos", icon: FileText, permission: "documents.read", ready: true },
      { href: "/exames", label: "Exames e imagens", icon: ImageIcon, permission: "clinical.read", ready: true },
    ],
  },
  {
    group: "Gestão",
    items: [
      { href: "/financeiro", label: "Financeiro", icon: Wallet, permission: "finance.read", ready: true },
      { href: "/estoque", label: "Estoque", icon: Package, permission: "inventory.write", ready: true },
      { href: "/relatorios", label: "Relatórios", icon: BarChart3, permission: "reports.read", ready: true },
      { href: "/configuracoes", label: "Configurações", icon: Settings, ready: true },
    ],
  },
];

/** O módulo desta rota já está pronto para uso? */
export function isReady(path: string) {
  for (const s of NAV) for (const i of s.items) if (i.href === path) return i.ready;
  return false;
}
