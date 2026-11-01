# Build from the repo root: docker build -f apps/server/Dockerfile .
# Debian (glibc) base: sharp's prebuilt linux binaries and Prisma's schema engine both expect glibc.
FROM oven/bun:1.4.4-slim
WORKDIR /app
COPY package.json bun.lock ./
COPY packages/tsconfig packages/tsconfig
COPY apps/server apps/server
# Server workspace only (skips the root vite-plus toolchain). Keeps devDependencies: `prisma` runs migrate deploy at start.
# The server's postinstall runs `prisma generate`, so the client is generated here, at build time.
RUN bun install --frozen-lockfile --filter @pukpui/server

WORKDIR /app/apps/server
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "bun x prisma migrate deploy && exec bun src/index.ts"]
