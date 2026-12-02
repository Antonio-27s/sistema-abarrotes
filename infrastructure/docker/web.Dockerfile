FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml turbo.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --filter @abarrotes/web... --frozen-lockfile=false
COPY apps/web apps/web
COPY packages/contracts packages/contracts
COPY packages/ui packages/ui
RUN pnpm --filter @abarrotes/contracts build && pnpm --filter @abarrotes/ui build && pnpm --filter @abarrotes/web build
EXPOSE 3000
CMD ["pnpm", "--filter", "@abarrotes/web", "start"]
