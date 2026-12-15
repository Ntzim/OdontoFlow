/**
 * O servidor está ao alcance? Só uma resposta dele decide: `navigator.onLine` fala da rede do aparelho,
 * e o consultório pode usar o sistema no próprio computador, sem internet nenhuma.
 */
type Connection = { down: boolean; notice: string | null; slow: boolean };
const UP: Connection = { down: false, notice: null, slow: false };
let state = UP;
let timer: ReturnType<typeof setTimeout> | undefined;
let checking: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<Connection>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const connection = {
  get: () => state,
  server: () => UP,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  /** Mostra por que a ação não aconteceu, junto do aviso de conexão. */
  refuse: (notice: string) => set({ notice }),
  slow: (slow: boolean) => state.slow !== slow && set({ slow }),
};

async function ping() {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    // 204 é a resposta exata: página de login de Wi-Fi ou erro do túnel não contam como servidor no ar
    return (await fetch("/api/ping", { cache: "no-store", signal: ctrl.signal })).status === 204;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** Pergunta ao servidor e atualiza o aviso; enquanto não houver resposta, repete sozinho. */
export function checkConnection(): Promise<boolean> {
  checking ??= ping().then((up) => {
    checking = null;
    clearTimeout(timer);
    if (up) {
      if (state.down) set(UP);
    } else {
      if (!state.down) set({ down: true });
      timer = setTimeout(() => void checkConnection(), 5000);
    }
    return up;
  });
  return checking;
}
