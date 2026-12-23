import { createLucideIcon } from "lucide-react";

// Os dois ícones que a biblioteca (lucide) não tem. Criados pelo mesmo mecanismo dela:
// mesma API (size, strokeWidth, className), herdam a cor do texto e seguem o traço dos demais.
// Desenho: pacote visual do OdontoFlow (icon-tooth.svg e icon-whatsapp.svg).

export const Tooth = createLucideIcon("tooth", [
  ["path", { d: "M7.2 3.5c2-.8 3.1.4 4.8.4s2.8-1.2 4.8-.4c3.1 1.2 3.5 4.2 2.5 7.3-.8 2.4-2.1 8.7-4.4 9.1-1.7.3-1.5-5.2-2.9-5.2s-1.2 5.5-2.9 5.2c-2.3-.4-3.6-6.7-4.4-9.1-1-3.1-.6-6.1 2.5-7.3Z", key: "coroa" }],
]);

export const WhatsApp = createLucideIcon("whatsapp", [
  ["path", { d: "M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z", key: "balao" }],
  ["path", { d: "M9 8.5c.5 2 2 3.5 4 4l1-1 2 1c-.5 2-2 2.5-4 1.5-2.5-1-4.5-3-5-5.5-.2-1 .5-2 1.5-2Z", key: "fone" }],
]);
