// Vercel serverless entry for the NestJS API.
//
// The Vercel project root directory is apps/api. The build command (see
// vercel.json) compiles @one-inbox/shared and this API to dist/ and runs
// `prisma migrate deploy`, so this plain-JS handler only has to boot the
// already-compiled Nest app once per cold start and reuse the Express
// instance for every request the warm function serves. All existing routes
// (/health, /auth/login, /records, /intake/text, /intake/file, /audit,
// /stats, ...) are served unchanged; vercel.json rewrites every path here.
//
// Seeding: StoreService.onModuleInit runs the idempotent seedIfEmpty during
// Nest bootstrap, so the first request against a fresh Neon database loads
// the reference data and sample messages exactly once (later cold starts
// see existing records and skip). No Docker CMD migrate/seed step is needed.
//
// DATABASE_URL (Neon) and GEMINI_API_KEY come from Vercel environment
// variables; nothing secret lives in the repo.
require("reflect-metadata");
const express = require("express");
const { NestFactory } = require("@nestjs/core");
const { ExpressAdapter } = require("@nestjs/platform-express");
const { AppModule } = require("../dist/app.module");

let cachedServer;

async function bootstrap() {
  if (!cachedServer) {
    const expressApp = express();
    const app = await NestFactory.create(
      AppModule,
      new ExpressAdapter(expressApp),
    );
    app.enableCors({ origin: true });
    await app.init();
    cachedServer = expressApp;
  }
  return cachedServer;
}

module.exports = async (req, res) => {
  const server = await bootstrap();
  return server(req, res);
};

// Let Nest/Express parse bodies itself (JSON and multipart file intake);
// Vercel's default body parser would consume the stream first.
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
