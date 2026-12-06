import "./lib/node-websocket.js";
import { createApp } from "./app.js";
import { assertProductionConfig } from "./config.js";

// Fail cold starts clearly when staging/production secrets are missing.
assertProductionConfig();

/** Default export for Vercel serverless (Build Output API → api.func). */
export default createApp();
