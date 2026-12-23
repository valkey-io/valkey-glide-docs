import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CommandError,
  FailureKind,
  runCommand,
} from "../../scripts/examples/lib/process.mjs";
import {
  assertExamplesUnchanged,
  changedPaths,
  snapshotExampleFiles,
} from "../../scripts/examples/lib/write-protection.mjs";

describe("runCommand", () => {
  it("captures stdout without printing", async () => {
    const output = await runCommand("node", ["-e", "console.log('hi')"], {
      capture: true,
    });
    expect(output).toBe("hi");
  });

  it("returns stdout when teeing", async () => {
    const output = await runCommand("node", ["-e", "console.log('hi')"], {
      tee: true,
    });
    expect(output).toBe("hi");
  });

  it("classifies a non-zero exit with the requested kind", async () => {
    const failure = runCommand("node", ["-e", "process.exit(3)"], {
      kind: FailureKind.infrastructure,
    });
    await expect(failure).rejects.toBeInstanceOf(CommandError);
    await expect(failure).rejects.toMatchObject({ kind: "infrastructure" });
  });

  it("defaults to a validation failure", async () => {
    await expect(
      runCommand("node", ["-e", "process.exit(1)"]),
    ).rejects.toMatchObject({ kind: "validation" });
  });
});

describe("changedPaths", () => {
  it("reports created, changed, and deleted files", () => {
    const before = new Map([
      ["examples/a.py", "1"],
      ["examples/b.py", "2"],
      ["examples/c.py", "3"],
    ]);
    const after = new Map([
      ["examples/a.py", "1"],
      ["examples/b.py", "changed"],
      ["examples/d.py", "4"],
    ]);

    expect(changedPaths(before, after).sort()).toEqual([
      "examples/b.py",
      "examples/c.py",
      "examples/d.py",
    ]);
  });
});

describe("example tree snapshot", () => {
  const roots: string[] = [];

  function createRoot(files: Record<string, string>) {
    const root = mkdtempSync(path.join(tmpdir(), "examples-snapshot-"));
    roots.push(root);
    for (const [relativePath, content] of Object.entries(files)) {
      const filePath = path.join(root, relativePath);
      mkdirSync(path.dirname(filePath), { recursive: true });
      writeFileSync(filePath, content);
    }
    return root;
  }

  afterEach(() => {
    roots
      .splice(0)
      .forEach((root) => rmSync(root, { recursive: true, force: true }));
  });

  it("skips build output and generated files", async () => {
    const root = createRoot({
      "examples/python/app.py": "a",
      "examples/python/.venv/lib/x.py": "b",
      "examples/node/node_modules/pkg/index.js": "c",
      "examples/node/dist/app.js": "d",
      "examples/go/go.work": "e",
      "examples/php/modules/valkey_glide.so": "f",
      "examples/python/__pycache__/app.pyc": "g",
    });

    const snapshot = await snapshotExampleFiles(root);

    expect([...snapshot.keys()]).toEqual(["examples/python/app.py"]);
  });

  it("passes when only ignored output changes", async () => {
    const root = createRoot({ "examples/node/src/a.ts": "a" });
    const before = await snapshotExampleFiles(root);
    mkdirSync(path.join(root, "examples/node/dist"), { recursive: true });
    writeFileSync(path.join(root, "examples/node/dist/a.js"), "x");

    await expect(
      assertExamplesUnchanged(root, before),
    ).resolves.toBeUndefined();
  });

  it("fails when a file is added, changed, or removed", async () => {
    const root = createRoot({
      "examples/a.txt": "1",
      "examples/b.txt": "2",
    });
    const before = await snapshotExampleFiles(root);
    writeFileSync(path.join(root, "examples/a.txt"), "changed");
    rmSync(path.join(root, "examples/b.txt"));
    writeFileSync(path.join(root, "examples/new.txt"), "n");

    const failure = await assertExamplesUnchanged(root, before).catch(
      (error) => error,
    );

    expect(failure.message).toContain("examples/a.txt");
    expect(failure.message).toContain("examples/b.txt");
    expect(failure.message).toContain("examples/new.txt");
  });
});
