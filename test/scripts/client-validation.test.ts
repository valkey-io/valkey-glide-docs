import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertClientInput,
  inspectJavaRepository,
} from "../../scripts/examples/lib/client-validation.mjs";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "client-validation-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function touch(...segments: string[]) {
  const file = path.join(directory, ...segments);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, "x");
  return file;
}

function expectInfrastructureFailure(language: string, clientPath: string) {
  try {
    assertClientInput(language, clientPath);
  } catch (error) {
    expect(error).toMatchObject({ kind: "infrastructure" });
    return (error as Error).message;
  }
  throw new Error("expected assertClientInput to throw");
}

describe("assertClientInput", () => {
  it("names the missing path, the expected shape, and the preparation script", () => {
    const message = expectInfrastructureFailure(
      "python",
      path.join(directory, "missing.whl"),
    );
    expect(message).toMatch(/does not exist/);
    expect(message).toMatch(/Expected a built \.whl/);
    expect(message).toMatch(/scripts\/examples\/prepare\/python\.sh/);
  });

  it.each([
    ["node", "client.tgz", "client.zip"],
    ["python", "client.whl", "client.tgz"],
    ["ruby", "client.gem", "client.whl"],
    ["php", "valkey_glide.so", "valkey_glide.txt"],
  ])("checks the %s file extension", (language, goodName, badName) => {
    expect(() => assertClientInput(language, touch(goodName))).not.toThrow();
    expect(expectInfrastructureFailure(language, touch(badName))).toMatch(
      /does not end in/,
    );
  });

  it("rejects a directory where a file is expected", () => {
    expect(expectInfrastructureFailure("python", directory)).toMatch(
      /is not a file/,
    );
  });

  it("requires Valkey.Glide.dll and a native library for C#", () => {
    touch("csharp", "Valkey.Glide.dll");
    const csharp = path.join(directory, "csharp");
    expect(expectInfrastructureFailure("csharp", csharp)).toMatch(
      /no libglide_rs native library/,
    );
    touch("csharp", "libglide_rs.so");
    expect(() => assertClientInput("csharp", csharp)).not.toThrow();
  });

  it("requires module name, protobuf files, and native outputs for Go", () => {
    const goDirectory = path.join(directory, "go");
    touch("go", "go.mod");
    expect(expectInfrastructureFailure("go", goDirectory)).toMatch(
      /no go\.mod declaring module/,
    );
    writeFileSync(
      path.join(goDirectory, "go.mod"),
      "module github.com/valkey-io/valkey-glide/go/v2\n",
    );
    expect(expectInfrastructureFailure("go", goDirectory)).toMatch(
      /internal\/protobuf/,
    );
    touch("go", "internal", "protobuf", "command_request.pb.go");
    expect(expectInfrastructureFailure("go", goDirectory)).toMatch(/rustbin/);
    touch("go", "rustbin", "x86_64-unknown-linux-gnu", "libglide_ffi.a");
    expect(() => assertClientInput("go", goDirectory)).not.toThrow();
  });

  it("rejects an unknown language", () => {
    expect(expectInfrastructureFailure("cobol", directory)).toMatch(
      /No client input rules/,
    );
  });
});

describe("inspectJavaRepository", () => {
  const artifacts = ["io", "valkey", "valkey-glide"];

  it("reports the version when a platform jar exists", () => {
    touch(...artifacts, "1.2.3", "valkey-glide-1.2.3-linux-x86_64.jar");
    touch(...artifacts, "1.2.3", "valkey-glide-1.2.3-sources.jar");
    expect(inspectJavaRepository(directory)).toEqual({ version: "1.2.3" });
  });

  it("does not count the sources or javadoc jars as platform jars", () => {
    touch(...artifacts, "1.2.3", "valkey-glide-1.2.3-sources.jar");
    touch(...artifacts, "1.2.3", "valkey-glide-1.2.3-javadoc.jar");
    expect(inspectJavaRepository(directory).problem).toMatch(/no platform jar/);
  });

  it("rejects a repository with several versions", () => {
    touch(...artifacts, "1.0.0", "valkey-glide-1.0.0-linux-x86_64.jar");
    touch(...artifacts, "2.0.0", "valkey-glide-2.0.0-linux-x86_64.jar");
    expect(inspectJavaRepository(directory).problem).toMatch(/exactly one/);
  });

  it("rejects a repository without the artifact", () => {
    expect(expectInfrastructureFailure("java", directory)).toMatch(
      /no io\/valkey\/valkey-glide/,
    );
  });
});
