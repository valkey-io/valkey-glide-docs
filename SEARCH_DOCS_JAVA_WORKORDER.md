# Work order: Java-first Valkey Search module guide

## Status

Implemented for review.

## Goal

Replace the verbose Valkey Search guide with one concise page named “Using Search Module” at the existing `/how-to/modules-api/search-module/` path. Organize the page by API and provide one focused Java example for each supported Search API.

## Deliverables

- Expand `src/content/docs/concepts/client-features/modules.mdx` with a brief Modules API architecture explanation.
- Rewrite `src/content/docs/how-to/modules-api/search-module.mdx`.
- Keep `how-to/modules-api/search-module` as the single Search entry in the sidebar.
- Document `FT.CREATE`, `FT.SEARCH`, `FT.AGGREGATE`, `FT.HYBRID`, `FT.CURSOR`, `FT.INFO`, `FT._LIST`, and `FT.DROPINDEX`.
- Use a shared `products` index, `product:` key prefix, and consistent fields across the Java examples.
- Link to Valkey documentation for server concepts and exhaustive syntax.

## Page structure

```text
Using Search Module
├── How module APIs work
├── Requirements
├── Supported APIs
├── FT.CREATE
├── FT.SEARCH
├── FT.AGGREGATE
├── FT.HYBRID
├── FT.CURSOR
├── FT.INFO
├── FT._LIST
├── FT.DROPINDEX
└── Learn more
```

Each API section contains:

1. A short purpose statement.
2. One Java example in a `ClientTabs` Java tab.
3. Only the most important GLIDE-specific behavior.
4. Links to the Valkey command and generated Java API references.

## Acceptance criteria

- The existing Search guide URL remains unchanged.
- The sidebar contains one Search module page.
- All eight APIs are documented on that page.
- Examples use consistent index names, keys, fields, and vector dimensions.
- The page does not reproduce the full Valkey command reference.
- `pnpm run format:check` passes.
- `pnpm build` passes, including internal link validation.

## Follow-up work

Add equivalent language tabs one client at a time while preserving the Java example data and flow. Suggested order: Node.js, Python, Go, C#, PHP, then Ruby.
