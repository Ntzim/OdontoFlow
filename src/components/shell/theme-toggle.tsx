"use client";

import { Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui";
import { useDarkTheme } from "./prefs";

export function ThemeToggle() {
  const [dark, setDark] = useDarkTheme();
  return <IconButton icon={dark ? Sun : Moon} label={dark ? "Usar tema claro" : "Usar tema escuro"} onClick={() => setDark(!dark)} className="hidden sm:inline-flex" />;
}
