import { describe, expect, it } from "vitest";
import { ExampleSourceError } from "../../src/lib/example-source.ts";
import { snippetBuildError } from "../../src/lib/snippet-diagnostics.ts";
import {
  type ExampleSource,
  parseSnippetDocument,
  parseSnippetSelection,
  renderSnippet,
} from "../../src/lib/snippet-document.ts";

const PATH = "/examples/python/sample.py";

function pythonSource(...lines: string[]): ExampleSource {
  return {
    path: PATH,
    text: lines.join("\n"),
    fileType: { highlightAs: "python", markerStyles: ["hash-line"] },
  };
}

function caughtFrom(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  throw new Error("expected the action to throw");
}

describe("snippetBuildError", () => {
  it("names the file and the reason for a source error", () => {
    const cause = new ExampleSourceError(PATH, "example file not found");
    const error = snippetBuildError({ file: PATH }, cause);
    expect(error.message).toBe(
      `CodeSnippet file="${PATH}": cannot load example\n  example file not found`,
    );
    expect(error.cause).toBe(cause);
  });

  it("lists every marker problem by line with related markers", () => {
    const source = pythonSource(
      "# snippet-start:[setup]",
      "a = 1",
      "# snippet-start:[setup]",
      "# snippet-end:[setup]",
      "# snippet-start:[open]",
    );
    const cause = caughtFrom(() => parseSnippetDocument(source));
    const error = snippetBuildError({ file: PATH, region: "setup" }, cause);
    expect(error.message).toBe(
      [
        `CodeSnippet file="${PATH}" region="setup": invalid snippet markers`,
        '  line 3: duplicate region "setup" (related marker at line 1)',
        '  line 5: unclosed region "open"',
      ].join("\n"),
    );
  });

  it("lists missing regions without repeating the path", () => {
    const document = parseSnippetDocument(pythonSource("a = 1"));
    const selection = parseSnippetSelection("first,second");
    const cause = caughtFrom(() => renderSnippet(document, selection));
    const error = snippetBuildError(
      { file: PATH, region: "first,second" },
      cause,
    );
    expect(error.message).toBe(
      [
        `CodeSnippet file="${PATH}" region="first,second": invalid region selection`,
        '  region "first" not found',
        '  region "second" not found',
      ].join("\n"),
    );
    expect(error.message.split(PATH)).toHaveLength(2);
  });

  it("reports selection syntax problems", () => {
    const cause = caughtFrom(() => parseSnippetSelection("first,,first"));
    const error = snippetBuildError(
      { file: PATH, region: "first,,first" },
      cause,
    );
    expect(error.message).toBe(
      [
        `CodeSnippet file="${PATH}" region="first,,first": invalid region selection`,
        "  empty region name at position 2",
        '  region "first" is listed more than once',
      ].join("\n"),
    );
  });

  it("wraps unknown errors with the request and keeps the cause", () => {
    const cause = new TypeError("unexpected");
    const error = snippetBuildError({ file: PATH }, cause);
    expect(error.message).toBe(`CodeSnippet file="${PATH}": unexpected`);
    expect(error.cause).toBe(cause);
  });
});
