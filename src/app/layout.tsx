import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "OdontoFlow", template: "%s · OdontoFlow" },
  description: "Gestão do consultório odontológico",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  viewportFit: "cover", // o rodapé fixo respeita a área do gesto do aparelho (env(safe-area-inset-*))
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1418" },
  ],
};

// Aplica o tema salvo antes da primeira pintura (evita piscar)
const themeScript = `try{var t=localStorage.getItem('of-tema');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
