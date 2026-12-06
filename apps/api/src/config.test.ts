import { describe, expect, it } from "vitest";
import { assertProductionConfig, config, isEnvPlaceholder } from "./config.js";

describe("production config guard", () => {
  it("exposes a known appEnv", () => {
    expect(["development", "staging", "production"]).toContain(config.appEnv);
  });

  it("does not throw when running under development appEnv", () => {
    if (config.appEnv !== "development") return;
    expect(() => assertProductionConfig()).not.toThrow();
  });

  it("treats env template placeholders as empty", () => {
    expect(isEnvPlaceholder("https://your-prod-project.supabase.co")).toBe(true);
    expect(isEnvPlaceholder("your-prod-anon-or-publishable-key")).toBe(true);
    expect(isEnvPlaceholder("your-prod-service-role-key")).toBe(true);
    expect(isEnvPlaceholder("https://abcdefgh.supabase.co")).toBe(false);
  });
});
