# Context: Connection Options page in the lang-selector PoC

Goal: add a connection-options reference page to this PoC (option1-css-filter) as a realistic, content-dense test of the site-wide language selector. The page already exists as a prototype in valkey-glide-docs; this doc carries over everything needed to rebuild it here with `data-client-lang` filtering.

## Source artifacts (in valkey-glide-docs)

- `CONNECTION_OPTIONS_PROPOSAL.md` — the page design (groups, tables, anchors, examples)
- `CONNECTION_OPTIONS_INVENTORY.md` — per-language option identifiers, defaults, scopes for all 7 clients (source of truth for data content; read 2026-12-02 from client main branches)
- Files from the original docs prototype:
  - `src/data/connection-options/options.json` — catalog: 34 options in 6 groups (`connection`, `timeouts_resilience`, `tls_authentication`, `reads_topology`, `features`, `advanced`); each option has displayName, description, type, default, scope (`standalone`|`cluster`|`both`), advanced flag, optional `docs` link
  - `src/data/connection-options/{java,python,node,go,csharp,php,ruby}.json` — option key → `{name, default?, note?}` or `"not_available"`
  - `src/components/ConnectionOptionTable.astro` — per-group summary table (Option | Applies to | Default | Description), names link to `#option-<key>`
  - `src/components/OptionLanguageNames.astro` — per-option table of language → exact identifier
  - `src/components/inline-code.ts` — renders backticked spans in descriptions as `<code>`
  - `src/content/docs/reference/connection-options.mdx` — the page: intro + legend, h2 per group, summary table, per-option h3 sections with `id="option-<key>"`, ClientTabs examples for the first two groups, build-time validation (unknown/missing/duplicate keys throw)

Copy the data JSONs and adapt the components; don't re-derive the inventory.

## Page design recap

- Summary table first, details second (pattern borrowed from Lettuce/Kafka; avoids redis-py's giant-signature and MongoDB's per-driver-hop anti-patterns).
- Stable per-option anchors: `#option-<key>` (e.g. `#option-request-timeout`) so agents/cross-links cite one option.
- Per-option section: 1–3 sentence description → per-language identifier table → "Details: see <how-to>" link.
- Examples per group (not per option); tabs equivalent across languages.

## How the lang selector changes the design

This is the interesting part for the PoC. With `data-client-lang` on `<html>` (LanguagePicker + filter CSS + `ClientSection`/`Var` from `src/lib/client-languages.ts`):

1. **Per-option identifier**: instead of (or in addition to) the 7-row OptionLanguageNames table, show only the selected language's identifier inline — e.g. the option heading renders `request_timeout` for Python, `WithRequestTimeout` for Go. Candidate: a data-driven `Var`-style component fed from the per-language JSONs (`<OptionName key="request-timeout" />` emitting one `<span data-lang-variant>` per language, CSS shows the active one). The full mapping table could collapse behind a "all languages" disclosure.
2. **Defaults/notes that differ per language** (see cautions below) can render as language-scoped variants instead of footnotes — e.g. default shows "250 ms" normally but "5 s" when Ruby is selected.
3. **Group examples** become single visible snippets via `ClientSection` rather than ClientTabs.
4. **Not-available options**: when a language is selected, options that are `not_available` for it could be dimmed or badge-marked in the summary table (CSS `[data-client-lang="ruby"] tr[data-na-ruby]`-style hooks emitted by the table component).
5. Measure what this does to page weight: 34 options × 7 languages of hidden variants is the stress test this PoC needs.

Decide: does selection *hide* other languages' info (ClientSection semantics) or *reorder/emphasize*? For a reference page, hiding defaults/identifiers of other languages is probably right, with the full matrix available on demand.

## Cautions baked into the data (keep when porting)

- Ruby `timeout` default is **5.0 s**; all other clients default request timeout to 250 ms.
- C# connection-timeout doc comment says 250 ms vs 2000 ms elsewhere — flagged as a note, likely upstream doc bug.
- Reconnect strategy shapes differ: Ruby `reconnect_attempts`/`reconnect_delay`/`reconnect_delay_max` (seconds, jitter fixed 0) vs `BackoffStrategy{numOfRetries, factor, exponentBase, jitterPercent}`; Node names it `connectionBackoff`.
- Client AZ is a separate field everywhere except C# (second arg of `ReadFrom(strategy, az)`).
- Periodic checks placement differs: advanced config (Java/Go), top-level (Python/Node/PHP), builder methods (C#), hash (Ruby).
- Ruby lacks: circuit breaker, compression, client-side cache, address resolver, insecure TLS, recovery queue, refresh topology. Go/PHP lack protocol version. PHP lacks inflight limit and connect-time pub/sub.
- Placeholder defaults in options.json: reconnect-strategy ("Core default backoff"), pubsub-reconciliation-interval ("core default"); compression default partly assumed ("disabled (Java: enabled)").
- Unverified: Go defaults (request timeout, inflight limit), PHP periodic-check constants, Ruby `ssl_params` extras, C# sub-config defaults.

## Known prototype gaps (fix or accept here)

- Example snippets derived from the inventory, not compile-checked (C# included).
- Generated h3 option headings don't appear in Starlight's right-hand ToC (group h2s do).
- "Details: see" links render raw paths as link text.
- MDX limitation hit: an exported function can't be used as a JSX component, so per-option sections render via `{optionSections("<group>")}` expression.

## Suggested steps when picking this up

1. Copy `src/data/connection-options/` from the prototype worktree into this PoC.
2. Port ConnectionOptionTable/OptionLanguageNames, wiring them to `client-languages.ts` language keys (align key spellings: prototype uses `csharp`; check the PoC map).
3. Build the page under `src/content/docs/reference/connection-options.mdx` with ClientSection-based examples for 2 groups.
4. Implement the selected-language identifier rendering (item 1 above) — this is the novel piece.
5. Evaluate: scannability with selector vs full matrix, page weight, pre-paint flash behavior on a long page.
