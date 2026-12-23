import { describe, expect, it } from "vitest";
import {
  type ExampleFileType,
  type ExampleSource,
  type MarkerStyle,
  parseSnippetDocument,
  parseSnippetSelection,
  renderSnippet,
  SnippetFileError,
  type SnippetProblem,
  SnippetSelectionError,
  type SnippetSelectionProblem,
} from "../../src/lib/snippet-document.ts";

const PATH = "python/sample.py";

const HASH_LINE: ExampleFileType = {
  highlightAs: "python",
  markerStyles: ["hash-line"],
};

function fileTypeFor(...markerStyles: MarkerStyle[]): ExampleFileType {
  return { highlightAs: "txt", markerStyles };
}

function exampleSource(
  fileType: ExampleFileType,
  ...lines: string[]
): ExampleSource {
  return { path: PATH, text: `${lines.join("\n")}\n`, fileType };
}

function pythonSource(...lines: string[]): ExampleSource {
  return exampleSource(HASH_LINE, ...lines);
}

function parseError(source: ExampleSource): SnippetFileError {
  try {
    parseSnippetDocument(source);
  } catch (error) {
    if (error instanceof SnippetFileError) return error;
    throw error;
  }
  throw new Error("expected a SnippetFileError");
}

function problemsOf(source: ExampleSource): readonly SnippetProblem[] {
  return parseError(source).problems;
}

function onlyProblem(source: ExampleSource): SnippetProblem {
  const problems = problemsOf(source);
  expect(problems).toHaveLength(1);
  return problems[0];
}

const nested = pythonSource(
  "import asyncio",
  "",
  "# snippet-start:[complete]",
  "async def main():",
  "    client = await create_client()",
  "",
  "    # snippet-start:[set-value]",
  '    await client.set("key", "value")',
  "",
  '    value = await client.get("key")',
  "    # snippet-end:[set-value]",
  "",
  "    await client.close()",
  "# snippet-end:[complete]",
);

describe("parseSnippetDocument", () => {
  it("returns nested regions with marker line ranges", () => {
    const document = parseSnippetDocument(nested);
    expect([...document.regions.values()]).toEqual([
      { name: "complete", startMarkerLine: 3, endMarkerLine: 14 },
      { name: "set-value", startMarkerLine: 7, endMarkerLine: 11 },
    ]);
    expect(
      [...document.markerLines].sort((left, right) => left - right),
    ).toEqual([3, 7, 11, 14]);
    expect(document.source).toBe(nested);
  });

  it("returns no regions for a file without markers", () => {
    const document = parseSnippetDocument(pythonSource("print(1)"));
    expect(document.regions.size).toBe(0);
    expect(document.markerLines.size).toBe(0);
  });

  it("orders regions by start marker line", () => {
    const document = parseSnippetDocument(
      pythonSource(
        "# snippet-start:[outer]",
        "# snippet-start:[inner]",
        "# snippet-end:[inner]",
        "# snippet-end:[outer]",
        "# snippet-start:[after]",
        "# snippet-end:[after]",
      ),
    );
    expect([...document.regions.keys()]).toEqual(["outer", "inner", "after"]);
  });

  it.each<[MarkerStyle, string, string]>([
    ["hash-line", "# snippet-start:[name]", "#snippet-end:[name]"],
    ["slash-line", "// snippet-start:[name]", "//snippet-end:[name]"],
    ["double-dash-line", "-- snippet-start:[name]", "--snippet-end:[name]"],
    ["semicolon-line", "; snippet-start:[name]", ";snippet-end:[name]"],
    ["c-block", "/* snippet-start:[name] */", "/*snippet-end:[name]*/"],
    [
      "html-block",
      "<!-- snippet-start:[name] -->",
      "<!--snippet-end:[name]-->",
    ],
  ])("accepts %s markers", (style, start, end) => {
    const document = parseSnippetDocument(
      exampleSource(fileTypeFor(style), `  ${start}`, "code", `\t${end}`),
    );
    expect(document.regions.get("name")).toEqual({
      name: "name",
      startMarkerLine: 1,
      endMarkerLine: 3,
    });
  });

  it("accepts every registered style in one file", () => {
    const document = parseSnippetDocument(
      exampleSource(
        fileTypeFor("slash-line", "c-block"),
        "// snippet-start:[line]",
        "/* snippet-start:[block] */",
        "/* snippet-end:[block] */",
        "// snippet-end:[line]",
      ),
    );
    expect([...document.regions.keys()]).toEqual(["line", "block"]);
  });

  it("accepts names with digits and hyphens", () => {
    const document = parseSnippetDocument(
      pythonSource(
        "# snippet-start:[set-2-keys]",
        "code",
        "# snippet-end:[set-2-keys]",
      ),
    );
    expect([...document.regions.keys()]).toEqual(["set-2-keys"]);
  });

  it("splits CRLF line endings", () => {
    const document = parseSnippetDocument({
      path: PATH,
      fileType: HASH_LINE,
      text: "# snippet-start:[crlf]\r\n  code\r\n# snippet-end:[crlf]\r\n",
    });
    expect(document.lines).toEqual([
      "# snippet-start:[crlf]",
      "  code",
      "# snippet-end:[crlf]",
      "",
    ]);
    expect(document.regions.get("crlf")).toEqual({
      name: "crlf",
      startMarkerLine: 1,
      endMarkerLine: 3,
    });
  });

  it("rejects duplicate names", () => {
    const error = parseError(
      pythonSource(
        "# snippet-start:[one]",
        "# snippet-end:[one]",
        "",
        "# snippet-start:[one]",
        "# snippet-end:[one]",
      ),
    );
    expect(error.problems).toEqual([
      {
        kind: "duplicate-region",
        path: PATH,
        message: 'duplicate region "one"',
        region: "one",
        line: 4,
        relatedLine: 1,
      },
    ]);
    expect(error.message).toBe(
      `Invalid snippet markers in ${PATH}:\n` +
        '  line 4: duplicate region "one" (related marker at line 1)',
    );
  });

  it("rejects crossing regions, relating the other region's start", () => {
    const problem = onlyProblem(
      pythonSource(
        "# snippet-start:[outer]",
        "# snippet-start:[inner]",
        "# snippet-end:[outer]",
        "# snippet-end:[inner]",
      ),
    );
    expect(problem).toEqual({
      kind: "crossing-regions",
      path: PATH,
      message: 'region "outer" overlaps "inner"; close "inner" first',
      region: "outer",
      line: 3,
      relatedLine: 2,
    });
  });

  it("reports unclosed regions at their start marker", () => {
    const problem = onlyProblem(
      pythonSource("code", "# snippet-start:[open]", "code"),
    );
    expect(problem).toEqual({
      kind: "unclosed-region",
      path: PATH,
      message: 'unclosed region "open"',
      region: "open",
      line: 2,
    });
  });

  it("rejects unexpected end markers", () => {
    const problem = onlyProblem(pythonSource("code", "# snippet-end:[stray]"));
    expect(problem).toEqual({
      kind: "unexpected-region-end",
      path: PATH,
      message:
        "unexpected snippet-end:[stray] with no open snippet-start:[stray]",
      region: "stray",
      line: 2,
    });
  });

  it("names the missing start when another region is open", () => {
    const problem = onlyProblem(
      pythonSource(
        "# snippet-start:[outer]",
        "# snippet-end:[inner]",
        "# snippet-end:[outer]",
      ),
    );
    expect(problem.message).toBe(
      "unexpected snippet-end:[inner] with no open snippet-start:[inner]",
    );
    expect(problem.line).toBe(2);
  });

  it("rejects an end marker repeated after its region closed", () => {
    const problem = onlyProblem(
      pythonSource(
        "# snippet-start:[one]",
        "# snippet-end:[one]",
        "# snippet-end:[one]",
      ),
    );
    expect(problem.kind).toBe("unexpected-region-end");
    expect(problem.line).toBe(3);
  });

  it("reports mismatched end names as an unclosed start and an unexpected end", () => {
    const problems = problemsOf(
      pythonSource("# snippet-start:[first]", "# snippet-end:[second]"),
    );
    expect(
      problems.map((problem) => [problem.kind, problem.region, problem.line]),
    ).toEqual([
      ["unclosed-region", "first", 1],
      ["unexpected-region-end", "second", 2],
    ]);
  });

  it("rejects reversed boundaries", () => {
    const problem = onlyProblem(
      pythonSource("# snippet-end:[late]", "code", "# snippet-start:[late]"),
    );
    expect(problem).toEqual({
      kind: "reversed-region-boundaries",
      path: PATH,
      message: 'region "late" ends before it starts',
      region: "late",
      line: 1,
      relatedLine: 3,
    });
  });

  it.each([
    "# snippet-start: [spaced]",
    "# snippet-start:[Upper]",
    "# snippet-start:[under_score]",
    "# snippet-start:[]",
    "# snippet-start:name",
    "# snippet-begin snippet-end",
    'print("snippet-start:[name]")',
    "# snippet-start:[name] trailing",
    "/* snippet-start:[name]",
  ])("rejects malformed marker %j", (line) => {
    const problem = onlyProblem(pythonSource("code", line));
    expect(problem.kind).toBe("malformed-marker");
    expect(problem.message).toBe(`malformed snippet marker "${line}"`);
    expect(problem.line).toBe(2);
  });

  it("rejects a marker in a style the file type does not register", () => {
    const problems = problemsOf(
      pythonSource(
        "// snippet-start:[wrong]",
        "code",
        "// snippet-end:[wrong]",
      ),
    );
    expect(problems).toEqual([
      {
        kind: "invalid-marker-style",
        path: PATH,
        message: "snippet marker uses slash-line comments; expected hash-line",
        region: "wrong",
        line: 1,
      },
      {
        kind: "invalid-marker-style",
        path: PATH,
        message: "snippet marker uses slash-line comments; expected hash-line",
        region: "wrong",
        line: 3,
      },
    ]);
  });

  it("pairs a wrong-style marker so its partner is not reported", () => {
    const problems = problemsOf(
      pythonSource("# snippet-start:[mixed]", "code", "// snippet-end:[mixed]"),
    );
    expect(problems.map((problem) => problem.kind)).toEqual([
      "invalid-marker-style",
    ]);
    expect(problems[0].line).toBe(3);
  });

  it("lists every allowed style in the style problem", () => {
    const problem = onlyProblem(
      exampleSource(
        fileTypeFor("slash-line", "c-block"),
        "# snippet-start:[name]",
        "// snippet-end:[name]",
      ),
    );
    expect(problem.message).toBe(
      "snippet marker uses hash-line comments; expected slash-line or c-block",
    );
  });

  it("rejects every marker in a file type without marker styles", () => {
    const problems = problemsOf(
      exampleSource(
        fileTypeFor(),
        "// snippet-start:[name]",
        "// snippet-end:[name]",
      ),
    );
    expect(problems.map((problem) => problem.message)).toEqual([
      "snippet marker uses slash-line comments; this file type does not support snippet markers",
      "snippet marker uses slash-line comments; this file type does not support snippet markers",
    ]);
  });

  it("reports several independent problems together, sorted by line", () => {
    const error = parseError(
      pythonSource(
        "# snippet-start:[connect]",
        "# snippet-end:[connect]",
        "# snippet-start:[connect]",
        "# snippet-end:[connect]",
        "# snippet-start: [bad]",
        "# snippet-end:[query]",
        "// snippet-start:[styled]",
        "// snippet-end:[styled]",
        "# snippet-start:[cleanup]",
      ),
    );
    expect(
      error.problems.map((problem) => [problem.line, problem.kind]),
    ).toEqual([
      [3, "duplicate-region"],
      [5, "malformed-marker"],
      [6, "unexpected-region-end"],
      [7, "invalid-marker-style"],
      [8, "invalid-marker-style"],
      [9, "unclosed-region"],
    ]);
    expect(error.message).toBe(
      [
        `Invalid snippet markers in ${PATH}:`,
        '  line 3: duplicate region "connect" (related marker at line 1)',
        '  line 5: malformed snippet marker "# snippet-start: [bad]"',
        "  line 6: unexpected snippet-end:[query] with no open snippet-start:[query]",
        "  line 7: snippet marker uses slash-line comments; expected hash-line",
        "  line 8: snippet marker uses slash-line comments; expected hash-line",
        '  line 9: unclosed region "cleanup"',
      ].join("\n"),
    );
  });

  it("includes the file path in every problem and the message", () => {
    const error = parseError(
      pythonSource("# snippet-end:[stray]", "# snippet-start:[Upper]"),
    );
    expect(error.path).toBe(PATH);
    expect(error.name).toBe("SnippetFileError");
    expect(error.problems.every((problem) => problem.path === PATH)).toBe(true);
    expect(
      error.message.startsWith(`Invalid snippet markers in ${PATH}:\n`),
    ).toBe(true);
  });

  it.each([
    ["an unclosed region", ["# snippet-start:[open]"]],
    ["a stray end", ["# snippet-end:[stray]"]],
    [
      "a duplicate",
      [
        "# snippet-start:[a]",
        "# snippet-end:[a]",
        "# snippet-start:[a]",
        "# snippet-end:[a]",
      ],
    ],
    [
      "crossing regions",
      [
        "# snippet-start:[a]",
        "# snippet-start:[b]",
        "# snippet-end:[a]",
        "# snippet-end:[b]",
      ],
    ],
    ["reversed boundaries", ["# snippet-end:[a]", "# snippet-start:[a]"]],
    ["a malformed marker", ["# snippet-start:[A]"]],
    ["a wrong-style marker", ["// snippet-start:[a]", "// snippet-end:[a]"]],
    [
      "a valid region beside a broken one",
      [
        "# snippet-start:[good]",
        "code",
        "# snippet-end:[good]",
        "# snippet-start:[bad]",
      ],
    ],
  ])("never returns a document for %s", (_description, lines) => {
    expect(() => parseSnippetDocument(pythonSource(...lines))).toThrow(
      SnippetFileError,
    );
  });
});

function render(source: ExampleSource, region?: string): string {
  return renderSnippet(
    parseSnippetDocument(source),
    parseSnippetSelection(region),
  );
}

function selectionError(action: () => unknown): SnippetSelectionError {
  try {
    action();
  } catch (error) {
    if (error instanceof SnippetSelectionError) return error;
    throw error;
  }
  throw new Error("expected a SnippetSelectionError");
}

const SLASH_LINE: ExampleFileType = {
  highlightAs: "java",
  markerStyles: ["slash-line"],
};

const imports = exampleSource(
  SLASH_LINE,
  "// snippet-start:[imports]",
  "import glide.api.GlideClient;",
  "// snippet-end:[imports]",
  "",
  "class Example {",
  "    void run() {",
  "        // snippet-start:[body]",
  '        client.set("key", "value");',
  "        // snippet-end:[body]",
  "    }",
  "}",
);

describe("parseSnippetSelection", () => {
  it("selects the whole file when no region is requested", () => {
    expect(parseSnippetSelection(undefined)).toEqual({ kind: "whole-file" });
  });

  it("splits and trims names in list order", () => {
    expect(parseSnippetSelection(" imports , main-2 ")).toEqual({
      kind: "regions",
      names: ["imports", "main-2"],
    });
  });

  it.each<[string, SnippetSelectionProblem[]]>([
    ["", [{ kind: "empty-selection", message: "no region names listed" }]],
    ["  ", [{ kind: "empty-selection", message: "no region names listed" }]],
    [
      "imports,",
      [
        {
          kind: "empty-region-name",
          message: "empty region name at position 2",
        },
      ],
    ],
    [
      "imports,Body",
      [
        {
          kind: "invalid-region-name",
          message: 'invalid region name "Body"',
          region: "Body",
        },
      ],
    ],
    [
      "imports,body,imports",
      [
        {
          kind: "duplicate-region-name",
          message: 'region "imports" is listed more than once',
          region: "imports",
        },
      ],
    ],
  ])("rejects the list %j", (region, problems) => {
    const error = selectionError(() => parseSnippetSelection(region));
    expect(error.problems).toEqual(problems);
    expect(error.path).toBeUndefined();
  });

  it("reports every selection problem together", () => {
    const error = selectionError(() =>
      parseSnippetSelection("a,,Bad,a,under_score,a"),
    );
    expect(error.problems.map((entry) => entry.kind)).toEqual([
      "empty-region-name",
      "invalid-region-name",
      "invalid-region-name",
      "duplicate-region-name",
    ]);
    expect(error.message).toBe(
      [
        "Invalid snippet selection:",
        "  empty region name at position 2",
        '  invalid region name "Bad"',
        '  invalid region name "under_score"',
        '  region "a" is listed more than once',
      ].join("\n"),
    );
  });

  it("is distinct from SnippetFileError", () => {
    const error = selectionError(() => parseSnippetSelection(""));
    expect(error).not.toBeInstanceOf(SnippetFileError);
    expect(error.name).toBe("SnippetSelectionError");
  });
});

describe("renderSnippet with one region", () => {
  it("removes nested markers from an outer region", () => {
    const code = render(nested, "complete");
    expect(code).not.toContain("snippet-");
    expect(code).toBe(
      [
        "async def main():",
        "    client = await create_client()",
        "",
        '    await client.set("key", "value")',
        "",
        '    value = await client.get("key")',
        "",
        "    await client.close()",
      ].join("\n"),
    );
  });

  it("dedents an inner region and keeps interior blank lines", () => {
    expect(render(nested, "set-value")).toBe(
      [
        'await client.set("key", "value")',
        "",
        'value = await client.get("key")',
      ].join("\n"),
    );
  });

  it("trims leading and trailing blank lines", () => {
    const source = pythonSource(
      "# snippet-start:[padded]",
      "",
      "   ",
      "code",
      "",
      "# snippet-end:[padded]",
    );
    expect(render(source, "padded")).toBe("code");
  });

  it("dedents only the shared whitespace prefix", () => {
    const source = exampleSource(
      SLASH_LINE,
      "// snippet-start:[block]",
      "\t\tif (ok) {",
      "\t\t\trun();",
      "\t\t}",
      "// snippet-end:[block]",
    );
    expect(render(source, "block")).toBe("if (ok) {\n\trun();\n}");
  });

  it("turns whitespace-only interior lines into empty lines", () => {
    const source = pythonSource(
      "# snippet-start:[gap]",
      "    first()",
      "      ",
      "    second()",
      "# snippet-end:[gap]",
    );
    expect(render(source, "gap")).toBe("first()\n\nsecond()");
  });

  it("returns an empty string for an empty region", () => {
    const source = pythonSource(
      "# snippet-start:[empty]",
      "# snippet-end:[empty]",
    );
    expect(render(source, "empty")).toBe("");
  });

  it("handles CRLF line endings", () => {
    const source: ExampleSource = {
      path: PATH,
      text: "# snippet-start:[crlf]\r\n  code\r\n# snippet-end:[crlf]\r\n",
      fileType: HASH_LINE,
    };
    expect(render(source, "crlf")).toBe("code");
  });
});

describe("renderSnippet with several regions", () => {
  it("joins regions in requested order with one blank line, dedenting each", () => {
    expect(render(imports, "imports,body")).toBe(
      ["import glide.api.GlideClient;", "", 'client.set("key", "value");'].join(
        "\n",
      ),
    );
    expect(render(imports, "body,imports")).toBe(
      ['client.set("key", "value");', "", "import glide.api.GlideClient;"].join(
        "\n",
      ),
    );
  });

  it("ignores whitespace around names", () => {
    expect(render(imports, " imports , body ")).toBe(
      render(imports, "imports,body"),
    );
  });

  it("reports every missing name together", () => {
    const document = parseSnippetDocument(imports);
    const selection = parseSnippetSelection("missing,imports,absent");
    const error = selectionError(() => renderSnippet(document, selection));
    expect(error.path).toBe(PATH);
    expect(error.problems).toEqual([
      {
        kind: "missing-region",
        message: 'region "missing" not found',
        region: "missing",
      },
      {
        kind: "missing-region",
        message: 'region "absent" not found',
        region: "absent",
      },
    ]);
    expect(error.message).toBe(
      [
        `Invalid snippet selection for ${PATH}:`,
        '  region "missing" not found',
        '  region "absent" not found',
      ].join("\n"),
    );
  });
});

describe("renderSnippet with the whole file", () => {
  it("removes every marker line and keeps indentation", () => {
    const code = render(nested);
    expect(code).not.toContain("snippet-");
    expect(code.split("\n")).toEqual([
      "import asyncio",
      "",
      "async def main():",
      "    client = await create_client()",
      "",
      '    await client.set("key", "value")',
      "",
      '    value = await client.get("key")',
      "",
      "    await client.close()",
    ]);
  });

  it("does not dedent", () => {
    const source = pythonSource("    indented()", "    also_indented()");
    expect(render(source)).toBe("    indented()\n    also_indented()");
  });

  it("returns files without markers unchanged apart from the trailing newline", () => {
    const source = pythonSource("a = 1", "", "b = 2");
    expect(render(source)).toBe("a = 1\n\nb = 2");
  });
});
