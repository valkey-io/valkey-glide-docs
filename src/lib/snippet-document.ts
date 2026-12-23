/**
 * Domain model for example sources, the parser that turns one source into a
 * validated `SnippetDocument` of `snippet-start:[name]` /
 * `snippet-end:[name]` regions, and the renderer that turns a document and a
 * `SnippetSelection` into displayable code.
 */

/** A comment form that can carry a snippet marker. */
export type MarkerStyle =
  | "hash-line"
  | "slash-line"
  | "double-dash-line"
  | "semicolon-line"
  | "c-block"
  | "html-block";

/** How the documentation system treats files with one source extension. */
export interface ExampleFileType {
  /** Syntax-highlighting language used when rendering the file. */
  highlightAs: string;
  /** Marker comment styles accepted in files of this type. */
  markerStyles: readonly MarkerStyle[];
}

/** An example source file loaded from the examples directory. */
export interface ExampleSource {
  path: string;
  text: string;
  fileType: ExampleFileType;
}

/** A named region bounded by its start and end marker lines (1-based). */
export interface SnippetRegion {
  readonly name: string;
  readonly startMarkerLine: number;
  readonly endMarkerLine: number;
}

/**
 * A source whose markers passed all structural validation. Only
 * `parseSnippetDocument` creates documents, so every region is well formed.
 */
export interface SnippetDocument {
  readonly source: ExampleSource;
  /** Source lines without line terminators; line N is at index N - 1. */
  readonly lines: readonly string[];
  /** Regions by name, in start-marker order. */
  readonly regions: ReadonlyMap<string, SnippetRegion>;
  /** 1-based numbers of every marker line. */
  readonly markerLines: ReadonlySet<number>;
}

/** What a documentation author asked to display from a document. */
export type SnippetSelection =
  | { readonly kind: "whole-file" }
  | { readonly kind: "regions"; readonly names: readonly string[] };

/** Category of a structural marker problem. */
export type SnippetProblemKind =
  | "malformed-marker"
  | "invalid-marker-style"
  | "duplicate-region"
  | "unexpected-region-end"
  | "unclosed-region"
  | "reversed-region-boundaries"
  | "crossing-regions";

/** One structural problem found while parsing an example source. */
export interface SnippetProblem {
  readonly kind: SnippetProblemKind;
  readonly path: string;
  readonly message: string;
  readonly region?: string;
  /** 1-based line where the problem was detected. */
  readonly line?: number;
  /** 1-based line of another marker involved in the problem. */
  readonly relatedLine?: number;
}

/**
 * Thrown when an example source has one or more structural marker problems.
 * The message lists every problem, one per line.
 */
export class SnippetFileError extends Error {
  readonly path: string;
  readonly problems: readonly SnippetProblem[];

  /**
   * @param path Path of the invalid source.
   * @param problems Every problem found in the source, in reporting order.
   */
  constructor(path: string, problems: readonly SnippetProblem[]) {
    super(formatProblems(path, problems));
    this.name = "SnippetFileError";
    this.path = path;
    this.problems = problems;
  }
}

/** Category of a problem with a requested selection. */
export type SnippetSelectionProblemKind =
  | "empty-selection"
  | "empty-region-name"
  | "invalid-region-name"
  | "duplicate-region-name"
  | "missing-region";

/** One problem with a requested selection. */
export interface SnippetSelectionProblem {
  readonly kind: SnippetSelectionProblemKind;
  readonly message: string;
  /** Region name the problem refers to, when there is one. */
  readonly region?: string;
}

/**
 * Thrown when a selection is syntactically invalid or names regions that the
 * document does not define. The message lists every problem, one per line.
 */
export class SnippetSelectionError extends Error {
  /** Path of the selected source; absent for selection-syntax problems. */
  readonly path?: string;
  readonly problems: readonly SnippetSelectionProblem[];

  /**
   * @param path Path of the selected source, when known.
   * @param problems Every problem with the selection, in reporting order.
   */
  constructor(
    path: string | undefined,
    problems: readonly SnippetSelectionProblem[],
  ) {
    super(formatSelectionProblems(path, problems));
    this.name = "SnippetSelectionError";
    this.path = path;
    this.problems = problems;
  }
}

type MarkerKind = "start" | "end";

interface MarkerToken {
  kind: MarkerKind;
  name: string;
  line: number;
  style: MarkerStyle;
}

interface MarkerMention {
  text: string;
  line: number;
}

interface Discovery {
  tokens: MarkerToken[];
  problems: SnippetProblem[];
}

interface RegionBoundaries {
  name: string;
  startLines: number[];
  endLines: number[];
}

interface Pairing {
  regions: SnippetRegion[];
  problems: SnippetProblem[];
}

interface ProblemDetails {
  region?: string;
  line?: number;
  relatedLine?: number;
}

const REGION_NAME = "[a-z0-9-]+";
const MARKER_BODY = `snippet-(start|end):\\[(${REGION_NAME})\\]`;
const MARKER_PATTERNS: Readonly<Record<MarkerStyle, RegExp>> = {
  "hash-line": new RegExp(`^#\\s*${MARKER_BODY}$`),
  "slash-line": new RegExp(`^//\\s*${MARKER_BODY}$`),
  "double-dash-line": new RegExp(`^--\\s*${MARKER_BODY}$`),
  "semicolon-line": new RegExp(`^;\\s*${MARKER_BODY}$`),
  "c-block": new RegExp(`^/\\*\\s*${MARKER_BODY}\\s*\\*/$`),
  "html-block": new RegExp(`^<!--\\s*${MARKER_BODY}\\s*-->$`),
};
const MARKER_STYLES = Object.keys(MARKER_PATTERNS) as MarkerStyle[];
const MARKER_MENTION = /snippet-(?:start|end)/;
const REGION_NAME_ONLY = new RegExp(`^${REGION_NAME}$`);
const WHOLE_FILE: SnippetSelection = { kind: "whole-file" };

function formatProblem(problem: SnippetProblem): string {
  const location = problem.line === undefined ? "" : `line ${problem.line}: `;
  const related =
    problem.relatedLine === undefined
      ? ""
      : ` (related marker at line ${problem.relatedLine})`;
  return `  ${location}${problem.message}${related}`;
}

function formatProblems(
  path: string,
  problems: readonly SnippetProblem[],
): string {
  const details = problems.map(formatProblem).join("\n");
  return `Invalid snippet markers in ${path}:\n${details}`;
}

function problem(
  kind: SnippetProblemKind,
  path: string,
  message: string,
  details: ProblemDetails,
): SnippetProblem {
  return { kind, path, message, ...details };
}

function splitLines(text: string): string[] {
  return text.split(/\r?\n/);
}

function markerMentions(lines: readonly string[]): MarkerMention[] {
  return lines.flatMap((text, index) =>
    MARKER_MENTION.test(text) ? [{ text, line: index + 1 }] : [],
  );
}

function matchMarker(mention: MarkerMention): MarkerToken | undefined {
  const trimmed = mention.text.trim();
  for (const style of MARKER_STYLES) {
    const match = MARKER_PATTERNS[style].exec(trimmed);
    if (match)
      return {
        kind: match[1] as MarkerKind,
        name: match[2],
        line: mention.line,
        style,
      };
  }
  return undefined;
}

function styleProblem(
  source: ExampleSource,
  token: MarkerToken,
): SnippetProblem {
  const allowed = source.fileType.markerStyles;
  const expectation =
    allowed.length === 0
      ? "this file type does not support snippet markers"
      : `expected ${allowed.join(" or ")}`;
  return problem(
    "invalid-marker-style",
    source.path,
    `snippet marker uses ${token.style} comments; ${expectation}`,
    { region: token.name, line: token.line },
  );
}

function recordMention(
  source: ExampleSource,
  mention: MarkerMention,
  discovery: Discovery,
): void {
  const token = matchMarker(mention);
  if (token === undefined) {
    discovery.problems.push(
      problem(
        "malformed-marker",
        source.path,
        `malformed snippet marker "${mention.text.trim()}"`,
        { line: mention.line },
      ),
    );
    return;
  }
  // Wrong-style tokens still take part in pairing so their partners are not
  // also reported as unclosed or unexpected.
  discovery.tokens.push(token);
  if (!source.fileType.markerStyles.includes(token.style))
    discovery.problems.push(styleProblem(source, token));
}

function discoverMarkers(
  source: ExampleSource,
  lines: readonly string[],
): Discovery {
  const discovery: Discovery = { tokens: [], problems: [] };
  for (const mention of markerMentions(lines))
    recordMention(source, mention, discovery);
  return discovery;
}

function addBoundary(
  boundariesByName: Map<string, RegionBoundaries>,
  token: MarkerToken,
): void {
  const boundaries = boundariesByName.get(token.name) ?? {
    name: token.name,
    startLines: [],
    endLines: [],
  };
  const lines =
    token.kind === "start" ? boundaries.startLines : boundaries.endLines;
  lines.push(token.line);
  boundariesByName.set(token.name, boundaries);
}

function groupByName(tokens: readonly MarkerToken[]): RegionBoundaries[] {
  const boundariesByName = new Map<string, RegionBoundaries>();
  for (const token of tokens) addBoundary(boundariesByName, token);
  return [...boundariesByName.values()];
}

function unexpectedEnd(
  path: string,
  name: string,
  line: number,
): SnippetProblem {
  return problem(
    "unexpected-region-end",
    path,
    `unexpected snippet-end:[${name}] with no open snippet-start:[${name}]`,
    { region: name, line },
  );
}

function unclosedRegion(
  path: string,
  name: string,
  line: number,
): SnippetProblem {
  return problem("unclosed-region", path, `unclosed region "${name}"`, {
    region: name,
    line,
  });
}

function pairSingleStart(
  path: string,
  name: string,
  startLine: number,
  endLines: readonly number[],
): Pairing {
  if (endLines.length === 1 && endLines[0] < startLine) {
    const message = `region "${name}" ends before it starts`;
    const details = { region: name, line: endLines[0], relatedLine: startLine };
    return {
      regions: [],
      problems: [problem("reversed-region-boundaries", path, message, details)],
    };
  }
  const closingLine = endLines.find((line) => line > startLine);
  const strayEnds = endLines
    .filter((line) => line !== closingLine)
    .map((line) => unexpectedEnd(path, name, line));
  if (closingLine === undefined)
    return {
      regions: [],
      problems: [unclosedRegion(path, name, startLine), ...strayEnds],
    };
  if (strayEnds.length > 0) return { regions: [], problems: strayEnds };
  const region = {
    name,
    startMarkerLine: startLine,
    endMarkerLine: closingLine,
  };
  return { regions: [region], problems: [] };
}

function pairRegion(path: string, boundaries: RegionBoundaries): Pairing {
  const { name, startLines, endLines } = boundaries;
  const [firstStart, ...extraStarts] = startLines;
  if (firstStart === undefined)
    return {
      regions: [],
      problems: endLines.map((line) => unexpectedEnd(path, name, line)),
    };
  if (extraStarts.length === 0)
    return pairSingleStart(path, name, firstStart, endLines);
  const duplicates = extraStarts.map((line) =>
    problem("duplicate-region", path, `duplicate region "${name}"`, {
      region: name,
      line,
      relatedLine: firstStart,
    }),
  );
  const unclosed =
    endLines.length === 0 ? [unclosedRegion(path, name, firstStart)] : [];
  return { regions: [], problems: [...duplicates, ...unclosed] };
}

function pairBoundaries(path: string, tokens: readonly MarkerToken[]): Pairing {
  const pairings = groupByName(tokens).map((boundaries) =>
    pairRegion(path, boundaries),
  );
  return {
    regions: pairings.flatMap((pairing) => pairing.regions),
    problems: pairings.flatMap((pairing) => pairing.problems),
  };
}

function crosses(first: SnippetRegion, second: SnippetRegion): boolean {
  return (
    first.startMarkerLine < second.startMarkerLine &&
    second.startMarkerLine < first.endMarkerLine &&
    first.endMarkerLine < second.endMarkerLine
  );
}

function crossingProblem(
  path: string,
  first: SnippetRegion,
  second: SnippetRegion,
): SnippetProblem {
  return problem(
    "crossing-regions",
    path,
    `region "${first.name}" overlaps "${second.name}"; close "${second.name}" first`,
    {
      region: first.name,
      line: first.endMarkerLine,
      relatedLine: second.startMarkerLine,
    },
  );
}

function crossingProblems(
  path: string,
  regions: readonly SnippetRegion[],
): SnippetProblem[] {
  return regions.flatMap((first) =>
    regions
      .filter((second) => crosses(first, second))
      .map((second) => crossingProblem(path, first, second)),
  );
}

function byLine(left: SnippetProblem, right: SnippetProblem): number {
  return (left.line ?? 0) - (right.line ?? 0);
}

function buildDocument(
  source: ExampleSource,
  lines: readonly string[],
  tokens: readonly MarkerToken[],
  regions: readonly SnippetRegion[],
): SnippetDocument {
  const ordered = [...regions].sort(
    (left, right) => left.startMarkerLine - right.startMarkerLine,
  );
  return {
    source,
    lines,
    regions: new Map(ordered.map((region) => [region.name, region])),
    markerLines: new Set(tokens.map((token) => token.line)),
  };
}

/**
 * Parses and validates every snippet marker in `source`.
 *
 * Markers are recognized only in the comment styles registered for
 * `source.fileType`. Nested regions are valid; crossing regions are not.
 *
 * @param source The example source to parse.
 * @returns A document whose regions are all well formed.
 * @throws SnippetFileError listing every structural problem, sorted by line,
 *   when any problem exists. No document is returned in that case.
 */
export function parseSnippetDocument(source: ExampleSource): SnippetDocument {
  const lines = splitLines(source.text);
  const discovery = discoverMarkers(source, lines);
  const pairing = pairBoundaries(source.path, discovery.tokens);
  const problems = [
    ...discovery.problems,
    ...pairing.problems,
    ...crossingProblems(source.path, pairing.regions),
  ];
  if (problems.length > 0)
    throw new SnippetFileError(source.path, problems.sort(byLine));
  return buildDocument(source, lines, discovery.tokens, pairing.regions);
}

function formatSelectionProblems(
  path: string | undefined,
  problems: readonly SnippetSelectionProblem[],
): string {
  const target = path === undefined ? "" : ` for ${path}`;
  const details = problems.map((entry) => `  ${entry.message}`).join("\n");
  return `Invalid snippet selection${target}:\n${details}`;
}

function nameProblems(name: string, index: number): SnippetSelectionProblem[] {
  if (name === "")
    return [
      {
        kind: "empty-region-name",
        message: `empty region name at position ${index + 1}`,
      },
    ];
  if (!REGION_NAME_ONLY.test(name))
    return [
      {
        kind: "invalid-region-name",
        message: `invalid region name "${name}"`,
        region: name,
      },
    ];
  return [];
}

function duplicateProblems(
  names: readonly string[],
): SnippetSelectionProblem[] {
  const duplicates = new Set(
    names.filter((name, index) => name !== "" && names.indexOf(name) !== index),
  );
  return [...duplicates].map((name) => ({
    kind: "duplicate-region-name",
    message: `region "${name}" is listed more than once`,
    region: name,
  }));
}

function selectionProblems(
  region: string,
  names: readonly string[],
): SnippetSelectionProblem[] {
  if (region.trim() === "")
    return [{ kind: "empty-selection", message: "no region names listed" }];
  return [...names.flatMap(nameProblems), ...duplicateProblems(names)];
}

/**
 * Turns the optional `region` attribute of a snippet request into an explicit
 * selection.
 *
 * @param region A comma-separated list of region names such as
 *   `"imports, main"`, or undefined to select the whole file.
 * @returns A whole-file selection, or the trimmed names in list order.
 * @throws SnippetSelectionError listing every empty, invalid or duplicate
 *   name when the list is not valid.
 */
export function parseSnippetSelection(
  region: string | undefined,
): SnippetSelection {
  if (region === undefined) return WHOLE_FILE;
  const names = region.split(",").map((name) => name.trim());
  const problems = selectionProblems(region, names);
  if (problems.length > 0) throw new SnippetSelectionError(undefined, problems);
  return { kind: "regions", names };
}

function isBlank(line: string): boolean {
  return line.trim().length === 0;
}

function trimBlankLines(lines: readonly string[]): string[] {
  let first = 0;
  let last = lines.length;
  while (first < last && isBlank(lines[first])) first++;
  while (last > first && isBlank(lines[last - 1])) last--;
  return lines.slice(first, last);
}

function leadingWhitespace(line: string): string {
  return /^[ \t]*/.exec(line)?.[0] ?? "";
}

function commonPrefix(left: string, right: string): string {
  let length = 0;
  while (length < left.length && left[length] === right[length]) length++;
  return left.slice(0, length);
}

function dedent(lines: readonly string[]): string[] {
  const indents = lines.filter((line) => !isBlank(line)).map(leadingWhitespace);
  if (indents.length === 0) return [...lines];
  const shared = indents.reduce(commonPrefix);
  return lines.map((line) => (isBlank(line) ? "" : line.slice(shared.length)));
}

function linesWithoutMarkers(
  document: SnippetDocument,
  firstLine: number,
  lastLine: number,
): string[] {
  return document.lines
    .slice(firstLine - 1, lastLine)
    .filter((_line, index) => !document.markerLines.has(firstLine + index));
}

function renderWholeDocument(document: SnippetDocument): string {
  const body = linesWithoutMarkers(document, 1, document.lines.length);
  return trimBlankLines(body).join("\n");
}

function renderRegion(
  document: SnippetDocument,
  region: SnippetRegion,
): string {
  const body = linesWithoutMarkers(
    document,
    region.startMarkerLine + 1,
    region.endMarkerLine - 1,
  );
  return dedent(trimBlankLines(body)).join("\n");
}

function missingRegionProblem(name: string): SnippetSelectionProblem {
  return {
    kind: "missing-region",
    message: `region "${name}" not found`,
    region: name,
  };
}

function selectedRegions(
  document: SnippetDocument,
  names: readonly string[],
): SnippetRegion[] {
  const missing = names.filter((name) => !document.regions.has(name));
  if (missing.length > 0)
    throw new SnippetSelectionError(
      document.source.path,
      missing.map(missingRegionProblem),
    );
  return names.flatMap((name) => document.regions.get(name) ?? []);
}

/**
 * Renders the code a selection asks for.
 *
 * Every marker line, including markers of nested regions, is removed and
 * leading and trailing blank lines are trimmed. Each selected region is
 * dedented on its own and regions are joined with one blank line, in
 * selection order. Whole-file output keeps its original indentation.
 *
 * @param document A validated document.
 * @param selection The whole file or the region names to render.
 * @returns The code to display.
 * @throws SnippetSelectionError naming every selected region the document
 *   does not define.
 */
export function renderSnippet(
  document: SnippetDocument,
  selection: SnippetSelection,
): string {
  if (selection.kind === "whole-file") return renderWholeDocument(document);
  return selectedRegions(document, selection.names)
    .map((region) => renderRegion(document, region))
    .join("\n\n");
}
