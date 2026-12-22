import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { loadExampleSource } from "../../src/lib/example-source.ts";
import {
  parseSnippetDocument,
  SnippetFileError,
} from "../../src/lib/snippet-document.ts";

const FIXTURE_ROOT = join(import.meta.dirname, "fixtures");
const BROKEN_EXAMPLE = "/examples/python/broken_markers.py";

it("reports every marker problem of a broken fixture in one error", async () => {
  const source = await loadExampleSource(BROKEN_EXAMPLE, {
    rootDirectory: FIXTURE_ROOT,
    modules: {
      [BROKEN_EXAMPLE]: async () =>
        readFileSync(join(FIXTURE_ROOT, BROKEN_EXAMPLE), "utf8"),
    },
  });

  const error = (() => {
    try {
      parseSnippetDocument(source);
    } catch (caught) {
      return caught;
    }
  })();

  expect(error).toBeInstanceOf(SnippetFileError);
  expect((error as SnippetFileError).message).toBe(
    [
      `Invalid snippet markers in ${BROKEN_EXAMPLE}:`,
      '  line 3: duplicate region "connect" (related marker at line 1)',
      '  line 5: malformed snippet marker "# snippet-start: [bad]"',
      "  line 6: unexpected snippet-end:[stray] with no open snippet-start:[stray]",
      '  line 7: unclosed region "open"',
    ].join("\n"),
  );
});
