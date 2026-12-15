import { backGuard } from "@/lib/back-guard";

window.addEventListener("popstate", (e) => backGuard.handler?.(e));
