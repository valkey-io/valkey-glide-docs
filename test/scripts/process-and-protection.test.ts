import { describe, expect, it } from "vitest";
import {
  CommandError,
  FailureKind,
  runCommand,
} from "../../scripts/examples/lib/process.mjs";
import { changedPaths } from "../../scripts/examples/lib/write-protection.mjs";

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
