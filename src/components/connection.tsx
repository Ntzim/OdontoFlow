"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Loader2 } from "lucide-react";
import { checkConnection, connection } from "@/lib/connection";
import { leaveSafely } from "@/components/unsaved";
import { toast } from "@/components/toast";

/** Faixa de conexão. Enquanto o servidor não responde, segura envios e trocas de tela para nada se perder. */
export function ConnectionBar() {
  const router = useRouter();
  const { down, notice, slow } = useSyncExternalStore(connection.subscribe, connection.get, connection.server);

  useEffect(() => {
    const check = () => void checkConnection();
    const visible = () => document.visibilityState === "visible" && connection.get().down && check();
    const onSubmit = (e: SubmitEvent) => {
      if (!connection.get().down) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const form = e.target as HTMLFormElement;
      const by = e.submitter;
      void checkConnection().then((up) => {
        if (up && form.isConnected) form.requestSubmit(by?.isConnected ? by : undefined);
        else connection.refuse("Nada foi enviado. O que você preencheu continua na tela.");
      });
    };
    const onClick = (e: MouseEvent) => {
      if (!connection.get().down || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const url = a.pathname + a.search + a.hash;
      void checkConnection().then((up) => {
        if (up) leaveSafely(() => router.push(url));
        else connection.refuse("Não dá para abrir outra tela agora. Esta continua aqui.");
      });
    };
    window.addEventListener("offline", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("click", onClick, true);
    if (!navigator.onLine) check();
    return () => {
      window.removeEventListener("offline", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [router]);

  const was = useRef(false);
  useEffect(() => {
    if (was.current && !down) toast("Conexão de volta.");
    was.current = down;
  }, [down]);

  return (
    <div role="status" aria-live="assertive" className="nao-imprime">
      {(down || slow) && (
        <p className={`flex items-center justify-center gap-2 px-4 py-2 text-center text-apoio font-medium ${down ? "bg-erro-suave text-erro" : "bg-aviso-suave text-aviso"}`}>
          {down ? <CloudOff size={15} className="shrink-0" aria-hidden /> : <Loader2 size={15} className="shrink-0 animate-spin" aria-hidden />}
          <span>{down ? <>Sem conexão com o servidor. {notice ?? "Nada será salvo até ela voltar."}</> : "A conexão está lenta. Ainda esperando o servidor confirmar."}</span>
        </p>
      )}
    </div>
  );
}
