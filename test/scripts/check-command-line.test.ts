import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const checker = path.resolve("scripts/examples/check.mjs");

function runChecker(args: string[], env: Record<string, string> = {}) {
  const inheritedEnvironment = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith("EXAMPLES_CLIENT_"),
    ),
  );
  return spawnSync("node", [checker, ...args], {
    encoding: "utf8",
    env: { ...inheritedEnvironment, ...env },
  });
}

describe("check.mjs command line", () => {
  it("exits 64 for an unknown mode", () => {
    const result = runChecker(["--mode", "nightly"]);
    expect(result.status).toBe(64);
    expect(result.stderr).toMatch(/--mode must be release or dev/);
  });

  it("exits 64 when dev mode has no prepared client and does not fall back to release", () => {
    const result = runChecker(["--mode", "dev", "--language", "python"]);
    expect(result.status).toBe(64);
    expect(result.stderr).toMatch(/needs a prepared client for: python/);
  });

  it("accepts the environment variable as the prepared client", () => {
    const result = runChecker(["--mode", "dev", "--language", "python"], {
      EXAMPLES_CLIENT_PYTHON: "/missing/valkey_glide.whl",
    });
    expect(result.stderr).not.toMatch(/needs a prepared client/);
  });

  it("exits 64 for --client in release mode", () => {
    const result = runChecker(["--client", "python=client.whl"]);
    expect(result.status).toBe(64);
    expect(result.stderr).toMatch(/only to --mode dev/);
  });

  it("exits 64 for a --client language that is not selected", () => {
    const result = runChecker([
      "--mode",
      "dev",
      "--language",
      "node",
      "--client",
      "python=client.whl",
    ]);
    expect(result.status).toBe(64);
    expect(result.stderr).toMatch(/python, which is not selected/);
  });
});
