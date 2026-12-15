import { ArrowDownToLine, ArrowUpFromLine, LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { requireUser } from "@/server/auth";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  await requireUser("finance.read");
  const tabs = [
    { href: "/financeiro", label: "Visão geral", icon: <LayoutGrid size={14} aria-hidden />, exact: true },
    { href: "/financeiro/receber", label: "Contas a receber", icon: <ArrowDownToLine size={14} aria-hidden /> },
    { href: "/financeiro/despesas", label: "Despesas", icon: <ArrowUpFromLine size={14} aria-hidden /> },
  ];
  return (
    <>
      <PageHeader title="Financeiro" hint="Faturamento é o que foi cobrado; recebido é o que entrou; lucro de caixa é o recebido menos as despesas pagas." />
      <Tabs items={tabs} label="Seções do financeiro" />
      {children}
    </>
  );
}
