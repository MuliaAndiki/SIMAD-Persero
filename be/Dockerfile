FROM oven/bun:1.3 AS build

WORKDIR /app

# Salin manifest workspace & lockfile root (Docker build context = root repo `.`)
COPY package.json bun.lock ./
COPY packages/shared/package.json ./packages/shared/
COPY be/package.json be/prisma.config.ts ./be/
COPY fe/package.json ./fe/
COPY be/prisma ./be/prisma/

# Instal hanya dependensi Backend + @simad/shared (tanpa dependensi Frontend)
RUN bun install --frozen-lockfile --filter './be' --filter './packages/shared'

COPY packages/shared ./packages/shared
COPY be ./be

WORKDIR /app/be

RUN bun run prisma:generate

EXPOSE 5000

CMD ["bun", "run", "src/serve.ts"]
