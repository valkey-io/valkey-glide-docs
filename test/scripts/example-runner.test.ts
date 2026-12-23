import { describe, expect, it, vi } from "vitest";
import { runExamples } from "../../scripts/examples/lib/example-runner.mjs";
import {
  assertExpectationsMatchExamples,
  missingFragments,
} from "../../scripts/examples/lib/expectations.mjs";
import { CommandError } from "../../scripts/examples/lib/process.mjs";

function createRunner(
  run: (command: string) => Promise<string>,
  expectations = new Map<string, string[]>(),
) {
  const events: string[] = [];
  return {
    events,
    exampleResults: [],
    expectations,
    log: () => {},
    resetValkey: vi.fn(async () => {
      events.push("reset");
    }),
    run: vi.fn(async (command: string) => {
      events.push(`run ${command}`);
      return run(command);
    }),
  };
}

describe("runExamples", () => {
  it("resets Valkey before every example", async () => {
    const runner = createRunner(async () => "");

    await runExamples(
      [
        { name: "first", command: "one" },
        { name: "second", command: "two" },
      ],
      runner,
    );

    expect(runner.events).toEqual(["reset", "run one", "reset", "run two"]);
  });

  it("keeps running after a failure and names every failed example", async () => {
    const runner = createRunner(async (command) => {
      if (command !== "pass") {
        throw new CommandError("exit 1", "validation");
      }
      return "";
    });

    await expect(
      runExamples(
        [
          { name: "bad-one", command: "fail" },
          { name: "good", command: "pass" },
          { name: "bad-two", command: "fail" },
        ],
        runner,
      ),
    ).rejects.toThrow("2 of 3 examples failed: bad-one, bad-two");
    expect(runner.run).toHaveBeenCalledTimes(3);
  });

  it("stops at an infrastructure failure", async () => {
    const runner = createRunner(async () => {
      throw new CommandError("registry down", "infrastructure");
    });

    await expect(
      runExamples(
        [
          { name: "first", command: "one" },
          { name: "second", command: "two" },
        ],
        runner,
      ),
    ).rejects.toMatchObject({ kind: "infrastructure" });
    expect(runner.run).toHaveBeenCalledTimes(1);
  });

  it("fails an example whose output lacks the expected text", async () => {
    const runner = createRunner(
      async () => "Connection failed: refused",
      new Map([["ping", ["Connected! Server responded: PONG"]]]),
    );

    await expect(
      runExamples([{ name: "ping", command: "one" }], runner),
    ).rejects.toThrow("1 of 1 examples failed: ping");
  });

  it("passes an example whose output has the expected text", async () => {
    const runner = createRunner(
      async () => "Connected! Server responded: PONG",
      new Map([["ping", ["Connected! Server responded: PONG"]]]),
    );

    await expect(
      runExamples([{ name: "ping", command: "one" }], runner),
    ).resolves.toBeUndefined();
  });
});

describe("expectations", () => {
  it("lists the fragments that the output lacks", () => {
    expect(missingFragments(["a", "b"], "xa")).toEqual(["b"]);
  });

  it("rejects expectations for unknown examples", () => {
    expect(() =>
      assertExpectationsMatchExamples(new Map([["typo", ["x"]]]), ["real"]),
    ).toThrow("names unknown examples: typo");
  });
});
