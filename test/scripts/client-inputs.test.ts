import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  clientEnvironmentName,
  parseClientEntry,
  resolveClientInputs,
} from "../../scripts/examples/lib/client-inputs.mjs";
import { UsageError } from "../../scripts/examples/lib/process.mjs";

const knownLanguages = ["go", "node", "python"];

function resolve(options: Record<string, unknown>) {
  return resolveClientInputs({
    mode: "dev",
    knownLanguages,
    selectedLanguages: ["node", "python"],
    baseDirectory: "/base",
    ...options,
  });
}

describe("clientEnvironmentName", () => {
  it("upper-cases the language", () => {
    expect(clientEnvironmentName("python")).toBe("EXAMPLES_CLIENT_PYTHON");
  });
});

describe("parseClientEntry", () => {
  it("splits on the first equals sign", () => {
    expect(parseClientEntry("node=/a=b/client.tgz")).toEqual({
      language: "node",
      clientPath: "/a=b/client.tgz",
    });
  });

  it.each(["node", "node=", "=path", ""])("rejects %j", (entry) => {
    expect(() => parseClientEntry(entry)).toThrow(UsageError);
  });
});

describe("resolveClientInputs", () => {
  it("resolves flag paths against the base directory", () => {
    const inputs = resolve({
      entries: ["node=client.tgz", "python=/abs/client.whl"],
    });
    expect(inputs.get("node")).toBe(path.resolve("/base", "client.tgz"));
    expect(inputs.get("python")).toBe("/abs/client.whl");
  });

  it("reads environment variables for languages without a flag", () => {
    const inputs = resolve({
      entries: ["node=flag.tgz"],
      env: {
        EXAMPLES_CLIENT_NODE: "ignored.tgz",
        EXAMPLES_CLIENT_PYTHON: "env.whl",
      },
    });
    expect(inputs.get("node")).toBe(path.resolve("/base", "flag.tgz"));
    expect(inputs.get("python")).toBe(path.resolve("/base", "env.whl"));
  });

  it("names every language that has no input and never falls back to release", () => {
    expect(() => resolve({ entries: ["node=client.tgz"] })).toThrow(
      /python \(--client python=<path> or EXAMPLES_CLIENT_PYTHON\).*never falls back/,
    );
  });

  it("ignores an empty environment variable", () => {
    expect(() =>
      resolve({
        entries: ["node=client.tgz"],
        env: { EXAMPLES_CLIENT_PYTHON: "" },
      }),
    ).toThrow(UsageError);
  });

  it.each([
    [["ruby=x.gem", "node=a", "python=b"], /unknown language "ruby"/],
    [["go=module", "node=a", "python=b"], /go, which is not selected/],
    [["node=a", "node=b", "python=c"], /more than once for node/],
    [["node"], /must be <language>=<path>/],
  ])("rejects %j", (entries, message) => {
    expect(() => resolve({ entries })).toThrow(message);
  });

  it("rejects --client in release mode", () => {
    expect(() =>
      resolve({ mode: "release", entries: ["node=client.tgz"] }),
    ).toThrow(/only to --mode dev/);
  });

  it("ignores environment variables in release mode", () => {
    const inputs = resolve({
      mode: "release",
      env: { EXAMPLES_CLIENT_NODE: "client.tgz" },
    });
    expect(inputs.size).toBe(0);
  });
});
