/**
 * Single Vercel build orchestrator — always ends with process.exit so the
 * platform does not hang for 45 minutes waiting on open Node handles.
 */
const { execSync } = require("child_process");
const path = require("path");

const root = path.resolve(__dirname, "..");

function run(cmd, env = {}) {
  console.log("[build-vercel]", cmd);
  execSync(cmd, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

try {
  run("npm run build:packages");
  // Same-origin API on Vercel — do not bake localhost into the web bundle.
  // Force CI/VERCEL so Vite's forceExit plugin kills leftover esbuild handles
  // (otherwise the deploy stays "Building" until the 45m timeout).
  run("npm run build --prefix apps/web", {
    // Force same-origin API; override any root/.env VITE_API_URL=localhost.
    VITE_API_URL: "",
    NODE_ENV: "production",
    VERCEL: process.env.VERCEL || "1",
    CI: process.env.CI || "1",
  });
  run("node scripts/emit-vercel-output.cjs");
  console.log("[build-vercel] done");
  process.exit(0);
} catch (err) {
  console.error(err);
  process.exit(1);
}
