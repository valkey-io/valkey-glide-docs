import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  assertInsideExamples,
  EXAMPLE_FILE_TYPES,
  ExampleSourceError,
  loadExampleSource,
} from "../../src/lib/example-source.ts";

const PREVIOUS_LANGUAGE_BY_EXTENSION: Record<string, string> = {
  py: "python",
  ts: "ts",
  js: "js",
  mjs: "js",
  cjs: "js",
  java: "java",
  go: "go",
  cs: "csharp",
  php: "php",
  rb: "ruby",
  gradle: "groovy",
  kts: "kotlin",
  toml: "toml",
  json: "json",
  xml: "xml",
  mod: "txt",
  csproj: "xml",
  yaml: "yaml",
};

const FIXTURE_ROOT = join(import.meta.dirname, "fixtures");
const VALID_EXAMPLE = "/examples/python/send_batch_commands.py";

function readFixtureFile(path: string): () => Promise<string> {
  return async () => readFileSync(join(FIXTURE_ROOT, path), "utf8");
}

const FIXTURE_LOCATION = {
  rootDirectory: FIXTURE_ROOT,
  modules: {
    [VALID_EXAMPLE]: readFixtureFile(VALID_EXAMPLE),
    "/examples/csharp/ValkeyGlideExamples.csproj": readFixtureFile(
      "/examples/csharp/ValkeyGlideExamples.csproj",
    ),
    "/examples/README.md": readFixtureFile("/examples/README.md"),
  },
};

async function rejectionOf(path: string): Promise<ExampleSourceError> {
  const error = await loadExampleSource(path, FIXTURE_LOCATION).catch(
    (caught) => caught,
  );
  expect(error).toBeInstanceOf(ExampleSourceError);
  return error;
}

describe("EXAMPLE_FILE_TYPES", () => {
  const entries = Object.entries(EXAMPLE_FILE_TYPES);

  it("covers exactly the previously supported extensions", () => {
    expect(Object.keys(EXAMPLE_FILE_TYPES).sort()).toEqual(
      Object.keys(PREVIOUS_LANGUAGE_BY_EXTENSION).sort(),
    );
  });

  it("keeps the previous highlighting language for every extension", () => {
    for (const [extension, fileType] of entries) {
      expect(fileType.highlightAs).toBe(
        PREVIOUS_LANGUAGE_BY_EXTENSION[extension],
      );
    }
  });

  it("gives every entry a non-empty highlighting language", () => {
    for (const [, fileType] of entries) {
      expect(fileType.highlightAs).not.toBe("");
    }
  });

  it("gives every entry except json at least one marker style", () => {
    for (const [extension, fileType] of entries) {
      const minimum = extension === "json" ? 0 : 1;
      expect(fileType.markerStyles.length).toBeGreaterThanOrEqual(minimum);
    }
    expect(EXAMPLE_FILE_TYPES.json.markerStyles).toEqual([]);
  });
});

describe("loadExampleSource", () => {
  it("loads a valid example with its file type", async () => {
    const source = await loadExampleSource(VALID_EXAMPLE, FIXTURE_LOCATION);
    expect(source.path).toBe(VALID_EXAMPLE);
    expect(source.fileType).toBe(EXAMPLE_FILE_TYPES.py);
    expect(source.fileType.highlightAs).toBe("python");
  });

  it("returns the file contents exactly as on disk", async () => {
    const source = await loadExampleSource(VALID_EXAMPLE, FIXTURE_LOCATION);
    const onDisk = readFileSync(join(FIXTURE_ROOT, VALID_EXAMPLE), "utf8");
    expect(source.text).toBe(onDisk);
  });

  it("infers the file type from a non-python extension", async () => {
    const source = await loadExampleSource(
      "/examples/csharp/ValkeyGlideExamples.csproj",
      FIXTURE_LOCATION,
    );
    expect(source.fileType.highlightAs).toBe("xml");
    expect(source.fileType.markerStyles).toEqual(["html-block"]);
  });

  it("rejects a missing file", async () => {
    const error = await rejectionOf("/examples/python/missing.py");
    expect(error.path).toBe("/examples/python/missing.py");
    expect(error.reason).toBe("example file not found");
    expect(error.message).toBe(
      "/examples/python/missing.py: example file not found",
    );
  });

  it("rejects an unsupported extension even when the file exists", async () => {
    const error = await rejectionOf("/examples/README.md");
    expect(error.reason).toBe('unsupported file type ".md"');
  });

  it.each([
    ["/docs/python/basic.py", "path must start with /examples/"],
    ["/examples/python\\basic.py", "path must use forward slashes"],
    [
      "/examples/python/../../package.json",
      "path must not contain empty, '.', or '..' segments",
    ],
    [
      "/examples/python/./basic.py",
      "path must not contain empty, '.', or '..' segments",
    ],
    [
      "/examples//basic.py",
      "path must not contain empty, '.', or '..' segments",
    ],
    [
      "/examples/python/.venv/basic.py",
      "path must not point into a hidden, build, or dependency directory",
    ],
    [
      "/examples/node/node_modules/basic.js",
      "path must not point into a hidden, build, or dependency directory",
    ],
  ])("rejects %s", async (path, reason) => {
    const error = await rejectionOf(path);
    expect(error.path).toBe(path);
    expect(error.reason).toBe(reason);
  });

  it("checks path rules before the file extension", async () => {
    const error = await rejectionOf("/examples/../README.md");
    expect(error.reason).toBe(
      "path must not contain empty, '.', or '..' segments",
    );
  });
});

describe("assertInsideExamples", () => {
  let rootDirectory: string | undefined;

  function createRoot(): string {
    rootDirectory = mkdtempSync(join(tmpdir(), "example-source-"));
    mkdirSync(join(rootDirectory, "examples"));
    writeFileSync(join(rootDirectory, "examples", "inside.py"), "print()\n");
    writeFileSync(join(rootDirectory, "outside.py"), "print()\n");
    return rootDirectory;
  }

  afterEach(() => {
    if (rootDirectory !== undefined) rmSync(rootDirectory, { recursive: true });
    rootDirectory = undefined;
  });

  it("accepts a file inside the examples directory", () => {
    const root = createRoot();
    expect(() =>
      assertInsideExamples(root, "/examples/inside.py"),
    ).not.toThrow();
  });

  it("rejects a symbolic link that escapes the examples directory", () => {
    const root = createRoot();
    symlinkSync(join(root, "outside.py"), join(root, "examples", "escape.py"));
    expect(() => assertInsideExamples(root, "/examples/escape.py")).toThrow(
      new ExampleSourceError(
        "/examples/escape.py",
        "resolves outside examples/ through a symbolic link",
      ),
    );
  });
});
