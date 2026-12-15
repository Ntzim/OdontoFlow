# Imagem de produção (Railway ou qualquer servidor com contêiner).
FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=America/Sao_Paulo
# pg_dump e pg_restore para o backup diário; leem bancos da versão 18 para trás
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl postgresql-common \
 && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
 && apt-get install -y --no-install-recommends postgresql-client-18 \
 && rm -rf /var/lib/apt/lists/*
COPY --from=build /app ./
EXPOSE 3040
# As migrations pendentes entram antes de o sistema abrir; se falharem, ele não sobe
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && exec node node_modules/next/dist/bin/next start -p ${PORT:-3040}"]
