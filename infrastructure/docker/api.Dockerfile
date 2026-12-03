FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml turbo.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --filter @abarrotes/api... --frozen-lockfile=false
COPY apps/api apps/api
COPY packages/contracts packages/contracts
RUN pnpm --filter @abarrotes/contracts build \
  && pnpm --filter @abarrotes/api prisma:generate \
  && pnpm --filter @abarrotes/api build
EXPOSE 3001
CMD ["pnpm", "--filter", "@abarrotes/api", "start:prod"]
