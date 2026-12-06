/**
 * Legacy / local stub only. Production on Vercel uses Build Output API:
 *   .vercel/output/functions/api.func/index.js
 * Run `npm run build:vercel` (or bundle-vercel-api) to populate api/handler.cjs.
 * Do not set Vercel outputDirectory to apps/web/dist — that skips the API function.
 */
const loaded = require("./handler.cjs");
module.exports = typeof loaded === "function" ? loaded : loaded.default;
