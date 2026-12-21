# Build from the monorepo root: docker build -f apps/mcp/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/mcp/package.json apps/mcp/package.json
RUN npm install --ignore-scripts
COPY packages/shared packages/shared
COPY apps/mcp apps/mcp
RUN npm run build -w @one-inbox/shared && npm run build -w @one-inbox/mcp

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/mcp/package.json apps/mcp/package.json
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/mcp/dist apps/mcp/dist
# stdio MCP server: attach a client to stdin/stdout.
CMD ["node", "apps/mcp/dist/index.js"]
