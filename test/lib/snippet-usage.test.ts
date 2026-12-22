import { beforeEach, describe, expect, it } from "vitest";
import { reportUnusedRegions } from "../../src/integrations/snippet-usage.ts";
import {
  parseSnippetDocument,
  parseSnippetSelection,
} from "../../src/lib/snippet-document.ts";
import {
  createUsageRegistry,
  findUnusedRegions,
  formatUnusedRegion,
  getBuildUsageRegistry,
  recordDefinitions,
  recordSelection,
  resetBuildUsageRegistry,
} from "../../src/lib/snippet-usage.ts";

const PATH = "/examples/python/sample.py";

function sampleDocument(path = PATH) {
  const lines = [
    "# snippet-start:[outer]",
    "# snippet-start:[inner]",
    "x = 1",
    "# snippet-end:[inner]",
    "# snippet-end:[outer]",
    "# snippet-start:[other]",
    "y = 2",
    "# snippet-end:[other]",
  ];
  return parseSnippetDocument({
    path,
    text: `${lines.join("\n")}\n`,
    fileType: { highlightAs: "python", markerStyles: ["hash-line"] },
  });
}

function unusedNames(registry = createUsageRegistry()): string[] {
  return findUnusedRegions(registry).map((unused) => unused.name);
}

describe("snippet usage registry", () => {
  it("reports every defined region when nothing is selected", () => {
    const registry = createUsageRegistry();
    recordDefinitions(registry, sampleDocument());
    expect(unusedNames(registry)).toEqual(["outer", "inner", "other"]);
  });

  it("aggregates selections across renders of the same file", () => {
    const registry = createUsageRegistry();
    const document = sampleDocument();
    recordSelection(registry, document, parseSnippetSelection("outer"));
    expect(unusedNames(registry)).toEqual(["other"]);
    recordSelection(registry, document, parseSnippetSelection("other"));
    expect(unusedNames(registry)).toEqual([]);
  });

  it("marks regions nested inside a selected region as used", () => {
    const registry = createUsageRegistry();
    recordSelection(registry, sampleDocument(), parseSnippetSelection("outer"));
    expect(unusedNames(registry)).not.toContain("inner");
  });

  it("does not mark an enclosing region when a nested one is selected", () => {
    const registry = createUsageRegistry();
    recordSelection(registry, sampleDocument(), parseSnippetSelection("inner"));
    expect(unusedNames(registry)).toEqual(["outer", "other"]);
  });

  it("marks nothing for a whole-file render", () => {
    const registry = createUsageRegistry();
    recordSelection(
      registry,
      sampleDocument(),
      parseSnippetSelection(undefined),
    );
    expect(unusedNames(registry)).toEqual(["outer", "inner", "other"]);
  });

  it("records a file's definitions once however often it is parsed", () => {
    const registry = createUsageRegistry();
    recordDefinitions(registry, sampleDocument());
    recordSelection(registry, sampleDocument(), parseSnippetSelection("other"));
    recordDefinitions(registry, sampleDocument());
    expect(findUnusedRegions(registry)).toHaveLength(2);
    expect(unusedNames(registry)).toEqual(["outer", "inner"]);
  });

  it("tracks files independently", () => {
    const registry = createUsageRegistry();
    recordSelection(registry, sampleDocument(), parseSnippetSelection("outer"));
    recordSelection(
      registry,
      sampleDocument("/examples/node/sample.js"),
      parseSnippetSelection("other"),
    );
    const unused = findUnusedRegions(registry).map(
      (entry) => `${entry.path}:${entry.name}`,
    );
    expect(unused).toEqual([
      `${PATH}:other`,
      "/examples/node/sample.js:outer",
      "/examples/node/sample.js:inner",
    ]);
  });

  it("formats warnings without the leading slash", () => {
    expect(formatUnusedRegion({ path: PATH, name: "other", line: 6 })).toBe(
      'examples/python/sample.py: region "other" (line 6) is never rendered',
    );
  });
});

describe("snippet usage integration", () => {
  beforeEach(() => resetBuildUsageRegistry());

  it("shares one registry through globalThis", () => {
    expect(getBuildUsageRegistry()).toBe(getBuildUsageRegistry());
  });

  it("clears recorded usage on reset", () => {
    recordDefinitions(getBuildUsageRegistry(), sampleDocument());
    resetBuildUsageRegistry();
    expect(findUnusedRegions(getBuildUsageRegistry())).toEqual([]);
  });

  it("warns for each region components left unused", () => {
    const registry = getBuildUsageRegistry();
    recordSelection(registry, sampleDocument(), parseSnippetSelection("outer"));
    const warnings: string[] = [];
    reportUnusedRegions({ warn: (message) => warnings.push(message) });
    expect(warnings).toEqual([
      'examples/python/sample.py: region "other" (line 6) is never rendered',
    ]);
  });

  it("stays silent when nothing was parsed", () => {
    const warnings: string[] = [];
    reportUnusedRegions({ warn: (message) => warnings.push(message) });
    expect(warnings).toEqual([]);
  });
});
