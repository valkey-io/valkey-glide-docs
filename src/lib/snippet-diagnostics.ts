/**
 * Turns failures from loading, parsing, or selecting a snippet into one build
 * error that names the documentation request that caused it.
 */
import { ExampleSourceError } from "./example-source.ts";
import { SnippetFileError, SnippetSelectionError } from "./snippet-document.ts";

/** The attributes of one `CodeSnippet` usage in a documentation page. */
export interface SnippetRequest {
  readonly file: string;
  readonly region?: string;
}

interface DiagnosticEntry {
  readonly message: string;
  readonly line?: number;
  readonly relatedLine?: number;
}

interface Diagnostic {
  readonly summary: string;
  readonly entries: readonly DiagnosticEntry[];
}

function describeRequest(request: SnippetRequest): string {
  const region =
    request.region === undefined ? "" : ` region="${request.region}"`;
  return `CodeSnippet file="${request.file}"${region}`;
}

function formatEntry(entry: DiagnosticEntry): string {
  const location = entry.line === undefined ? "" : `line ${entry.line}: `;
  const related =
    entry.relatedLine === undefined
      ? ""
      : ` (related marker at line ${entry.relatedLine})`;
  return `  ${location}${entry.message}${related}`;
}

function diagnosticOf(error: unknown): Diagnostic | undefined {
  if (error instanceof ExampleSourceError)
    return {
      summary: "cannot load example",
      entries: [{ message: error.reason }],
    };
  if (error instanceof SnippetFileError)
    return { summary: "invalid snippet markers", entries: error.problems };
  if (error instanceof SnippetSelectionError)
    return { summary: "invalid region selection", entries: error.problems };
  return undefined;
}

/**
 * Builds the error a `CodeSnippet` throws when it cannot render.
 *
 * The first line names the request. Source, marker, and selection problems
 * follow one per line, without repeating the example path. Any other error
 * is wrapped with the request context and kept as `cause`.
 *
 * @param request The `file` and optional `region` the page asked for.
 * @param error The error thrown while loading, parsing, or rendering.
 * @returns An error whose message is ready to show as a build failure.
 */
export function snippetBuildError(
  request: SnippetRequest,
  error: unknown,
): Error {
  const target = describeRequest(request);
  const diagnostic = diagnosticOf(error);
  if (diagnostic === undefined) {
    const reason = error instanceof Error ? error.message : String(error);
    return new Error(`${target}: ${reason}`, { cause: error });
  }
  const details = diagnostic.entries.map(formatEntry).join("\n");
  return new Error(`${target}: ${diagnostic.summary}\n${details}`, {
    cause: error,
  });
}
