import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

function loadEnvFiles(): void {
  // On Vercel, platform env vars are injected — skip local file loading.
  if (process.env.VERCEL === "1") return;
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const root = path.resolve(here, "../../..");
    dotenv.config({ path: path.join(root, ".env") });
    const appEnv = process.env.APP_ENV ?? process.env.NODE_ENV ?? "development";
    dotenv.config({ path: path.join(root, `.env.${appEnv}`), override: true });
  } catch {
    // import.meta unavailable in CJS bundle — ignore
  }
  dotenv.config();
}

loadEnvFiles();

export type AppEnvironment = "development" | "staging" | "production";

function resolveAppEnv(): AppEnvironment {
  const raw = (process.env.APP_ENV ?? process.env.NODE_ENV ?? "development").toLowerCase();
  if (raw === "production" || raw === "staging" || raw === "development") return raw;
  return "development";
}

export const config = {
  /** Prefer API_PORT; fall back to PORT (Render/Railway/Fly) then 4000. */
  port: Number(process.env.API_PORT ?? process.env.PORT ?? 4000),
  corsOrigin: process.env.API_CORS_ORIGIN ?? "http://localhost:5173",
  supabaseUrl: process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
  supabaseAnonKey:
    process.env.SUPABASE_ANON_KEY ??
    process.env.VITE_SUPABASE_ANON_KEY ??
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  nodeEnv: process.env.NODE_ENV ?? "development",
  appEnv: resolveAppEnv(),
  logLevel: process.env.LOG_LEVEL ?? "info",
};

/** Detect example/placeholder values from env templates (never real secrets). */
export function isEnvPlaceholder(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (!v) return true;
  return (
    v.includes("your-project") ||
    v.includes("your-prod-project") ||
    v.includes("your-anon") ||
    v.includes("your-prod-anon") ||
    v.includes("your-service") ||
    v.includes("your-prod-service") ||
    v.includes("your-staging") ||
    v.includes("example.com") ||
    v.includes("changeme")
  );
}

export function supabaseConfigured(): boolean {
  return Boolean(
    config.supabaseUrl &&
      config.supabaseAnonKey &&
      !isEnvPlaceholder(config.supabaseUrl),
  );
}

/** Fail fast in staging/production when required secrets/config are missing. */
export function assertProductionConfig(): void {
  if (config.appEnv === "development") return;
  const onVercel = process.env.VERCEL === "1";
  const missing: string[] = [];
  if (!config.supabaseUrl || isEnvPlaceholder(config.supabaseUrl)) {
    missing.push("SUPABASE_URL");
  }
  if (!config.supabaseAnonKey || isEnvPlaceholder(config.supabaseAnonKey)) {
    missing.push("SUPABASE_ANON_KEY");
  }
  if (!config.supabaseServiceRoleKey || isEnvPlaceholder(config.supabaseServiceRoleKey)) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  // Co-hosted Vercel API derives CORS from VERCEL_URL; dedicated hosts still need API_CORS_ORIGIN
  if (!process.env.API_CORS_ORIGIN && !onVercel) {
    missing.push("API_CORS_ORIGIN");
  }
  if (missing.length) {
    throw new Error(
      `[config] ${config.appEnv} requires env: ${missing.join(", ")}. Copy from .env.${config.appEnv}.example`,
    );
  }
  if (
    config.appEnv === "production" &&
    config.corsOrigin.includes("localhost") &&
    !onVercel
  ) {
    throw new Error("[config] production API_CORS_ORIGIN must not be localhost");
  }
}
