# Build from the monorepo root: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
RUN npm install --ignore-scripts
COPY packages/shared packages/shared
COPY apps/api apps/api
COPY prisma prisma
# Generate the Prisma client for this platform (dummy URL: generate only).
RUN DATABASE_URL=postgresql://one_inbox:one_inbox@localhost:5432/one_inbox \
    npx prisma generate --schema prisma/schema.prisma
RUN npm run build -w @one-inbox/shared && npm run build -w @one-inbox/api

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/prisma prisma
# Generated Prisma client + engines from the build stage.
COPY --from=build /app/node_modules/.prisma node_modules/.prisma
COPY --from=build /app/node_modules/@prisma node_modules/@prisma
EXPOSE 4000
# With DATABASE_URL set: apply migrations, seed (idempotent), then start.
# Without it: start straight away on the in-memory seed adapter.
CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then npx prisma migrate deploy --schema prisma/schema.prisma && node apps/api/dist/seed-db.js; fi && exec node apps/api/dist/main.js"]
