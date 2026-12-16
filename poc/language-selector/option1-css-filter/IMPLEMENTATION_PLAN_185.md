# Site-Wide Language Selection Implementation Plan

## Overview

Users visit the GLIDE docs with a specific language in mind, but the site displays all languages at once, creating a messy, cluttered experience. This plan makes valkey-glide-docs (Astro 5 + Starlight) responsive to the reader's language and persists the choice across sessions, closing [valkey-io/valkey-glide-docs#185](https://github.com/valkey-io/valkey-glide-docs/issues/185).

The site follows the validated PoC referenced below (CSS attribute filtering) and exposes:

- a header `LanguagePicker`
- a `ClientSection` wrapper for language-specific prose
- a `Var` component for convention-aware variable names
- a shared language map in `src/lib/client-languages.ts`
- an inline head sync script
- map-derived filter CSS

Selection state is a single `data-client-lang` attribute on `<html>`; hiding and variant display are pure CSS, with zero runtime formatting.

The Core for this plan is Starlight. It owns:

- tab switching and ARIA state
- label persistence to `localStorage["starlight-synced-tabs__progLangInExamples"]`
- pre-paint tab restore
- cross-group tab sync

The site layer owns everything above that:

- the `data-client-lang` attribute
- the MDX components
- the filter CSS
- the write-on-activation persistence fix

Headline exclusions: no Starlight modifications, no migration of existing MDX content to `ClientSection`/`Var`, no language-specific URLs.

## Goals

valkey-glide-docs will expose site-wide language selection by following the option1-css-filter PoC behavior.

valkey-glide-docs will provide the shared language map, the head sync script, `LanguagePicker`, `ClientSection`, `Var`, and map-derived filter CSS.

The Core (Starlight) will handle tab switching/ARIA, label persistence, pre-paint tab restore, and cross-group sync for `syncKey="progLangInExamples"`.

### Out of Scope

- Tagging existing MDX pages with `ClientSection`/`Var` (content migration is follow-up work per page).
- Language-specific URLs, SEO variants, or server-side rendering of the selection.
- Replacing or changing the `ParamTabs` `?lang` URL mechanism.
- The PoC's option 2 (tab-reuse/hidden-tablist) approach.
- Removing languages from a page's `ClientTabs` based on the selection.

### Reference

The main reference is the PoC in `option1-css-filter/`. All PoC paths below are relative to that directory.

```mdx
import ClientSection from '../../components/ClientSection.astro';
import Var from '../../components/Var.astro';

Set <Var name="request_timeout" /> before connecting.

<ClientSection langs={['java']}>
  **Java only.** Tune <Var name="request_timeout" /> in the client configuration.
</ClientSection>
```

Reference files:

- `src/lib/client-languages.ts` — language map, `CASE_STYLES`, identifier converters.
- `astro.config.mjs` — head sync script, map-derived filter CSS, `SocialIcons` override wiring.
- `src/components/LanguagePicker.astro`, `ClientSection.astro`, `Var.astro`, `SocialIconsWithPicker.astro`.
- `scripts/cdp-check.mjs` — 52-check raw-CDP integration suite.
- Storage contract: Starlight 0.35.2 (the version valkey-glide-docs pins) `node_modules/@astrojs/starlight/user-components/Tabs.astro` — `switchTab(newTab, index, shouldSync = true)` at line 201, label persisted under `starlight-synced-tabs__${syncKey}`.

The contract — the `switchTab` signature, the skip-persist when the already-selected tab is re-clicked (lines ~170-173), the `shouldSync`-gated `focus()`/`scrollTo()` (lines ~223-230), and the storage key format — was re-verified on valkey-glide-docs's pinned Starlight 0.35.2, not only on the PoC's 0.42.10.

valkey-glide-docs differs in interface only: the sync key is `progLangInExamples` (the site's existing `ClientTabs` → `ParamTabs` → Starlight `Tabs` chain) instead of the PoC's `lang`, and `ClientTabs` sources its labels from the shared map instead of an inline constant.

## Design Overview

```mermaid
sequenceDiagram
    participant Reader
    participant Picker as LanguagePicker
    participant Head as Head sync script
    participant Core as Starlight (Core)
    participant DOM as html[data-client-lang] + CSS

    Note over Head,Core: Page load (pre-paint)
    Head->>Head: read starlight-synced-tabs__progLangInExamples
    Head->>DOM: set data-client-lang (sections/Vars filtered before first paint)
    Core->>Core: restore synced tabs from localStorage

    Note over Reader,DOM: Picker change
    Reader->>Picker: select language
    Picker->>Head: applyLabel(label), persist label
    Head->>DOM: update attribute, dispatch client-lang-change
    Picker->>Core: switchTab(tab, index, shouldSync=false) per tab group

    Note over Reader,DOM: Code tab activation (click, arrow key, or ?lang synthetic click)
    Reader->>Core: activate tab
    Core->>Core: switchTab, sync groups, persist label
    Core-->>Head: event bubbles to delegated listener
    Head->>DOM: applyLabel + write label (re-click persistence fix)
    Head-->>Picker: client-lang-change updates picker value
```

## Public API

Configuration is central: `astro.config.mjs` wires the head script, the generated CSS, and the header override. Authors use three MDX components; all language knowledge lives in `src/lib/client-languages.ts`.

### Configuration Example

```js
// astro.config.mjs
import { buildClientLangHeadScript, buildLanguageFilterCss } from "./src/lib/client-lang-sync.ts";

starlight({
    head: [
        ...googleTagManagerHeader,
        { tag: "script", content: buildClientLangHeadScript() },
        { tag: "style", content: buildLanguageFilterCss() },
    ],
    customCss: ["./src/styles/custom.css"],
    // Merge with the existing overrides; replacing the map wholesale would
    // drop the Search and Google Tag Manager SkipLink overrides.
    components: {
        ...googleTagManagerBody,
        Search: "./src/components/Search.astro",
        SocialIcons: "./src/components/SocialIconsWithPicker.astro",
    },
})
```

### APIs Example

```ts
// src/lib/client-languages.ts
export const CLIENT_LANGUAGES = { java: "Java", python: "Python", node: "Node",
    go: "Go", php: "PHP", csharp: "C#", ruby: "Ruby" } as const;
export type ClientLanguageKey = keyof typeof CLIENT_LANGUAGES;
export const LABEL_TO_KEY: Record<string, ClientLanguageKey>;
export const CASE_STYLES: Record<ClientLanguageKey, "snake" | "camel">; // python, ruby: snake; others: camel
export function splitIdentifierWords(name: string): string[];          // throws on non-identifier
export function formatIdentifier(name: string, style: CaseStyle): string;
```

```mdx
<LanguagePicker />                              {/* no props; header-only, via SocialIcons override */}
<ClientSection langs={['java', 'node']}>…</ClientSection>  {/* langs: ClientLanguageKey[], required */}
<Var name="client_timeout" />                   {/* name: canonical snake_case or camelCase identifier */}
```

Behavioral requirements:

- The head script MUST run inline in `<head>` so `data-client-lang` is set pre-paint; otherwise filtered sections flash before hiding.
- The head script MUST write the activated tab's label to storage itself, because Starlight skips persistence when the already-selected (default) tab is clicked — without the write, a default-tab selection never survives reload.
- Delegated `click`/`keydown` listeners MUST match only `starlight-tabs[data-sync-key="progLangInExamples"]`, because unrelated Tabs groups (e.g. OS or package-manager tabs) must not rewrite the language preference.
- `LanguagePicker` MUST switch visible tab groups with `switchTab(tab, index, false)` so focus and scroll are not stolen, and MUST fall back to `click()` plus focus/scroll restore when `switchTab` is not a function.
- `LanguagePicker` renders twice per page (desktop header and mobile menu both render `SocialIcons`); its script MUST bind and update every instance.
- `Var` MUST group languages sharing a variant into one span (`<span data-langs="java node go csharp php">clientTimeout</span>`) and mark the snake_case form `data-var-default`, shown when no language is selected.
- `?lang` URL selection needs no new code: `ParamTabs` clicks the matching tab post-load, and that synthetic click flows through the delegated listener like any user click.

### Errors

All errors are build-time `Error` throws; no runtime error surface.

```ts
new Error("<ClientSection> requires a non-empty `langs` array.")
new Error("<ClientSection> received unknown langs: rust. Known: java, python, node, go, php, csharp, ruby.")
new Error("<ClientSection> content must not contain headings (h1-h6): headings inside hidden sections create dead table-of-contents links.")
new Error('Not a plain snake_case/camelCase identifier: "foo bar-baz"')
```

## GLIDE Core changes

None. Starlight is consumed as-is. The design depends on two Starlight internals, both already exercised by the site's `ParamTabs`:

```ts
// Starlight 0.35.2: node_modules/@astrojs/starlight/user-components/Tabs.astro (line 201)
switchTab(newTab: HTMLAnchorElement | null | undefined, index: number, shouldSync = true)
// label persisted as: localStorage["starlight-synced-tabs__" + syncKey]
```

`switchTab` is public but undocumented. Mitigation: the picker guards with `typeof tabsRoot.switchTab === "function"` and falls back to `click()` with focus/scroll restore, so a Starlight upgrade that privatizes the method degrades gracefully instead of breaking.

## Testing

### Unit Tests

#### Build-time guards (astro build)

Based on PoC `ClientSection.astro`, `Var.astro`, and `client-languages.ts`.

When not specified, default inputs are a minimal MDX page compiled by `astro build`.

| Name | Type | Inputs | Assertions | Reference |
|---|---|---|---|---|
| `client_section_unknown_lang_fails_build` | Negative | `langs={['rust']}` | should fail the build with "unknown langs: rust" | PoC `ClientSection.astro:22-27` |
| `client_section_empty_langs_fails_build` | Negative | `langs={[]}` | should fail the build with "non-empty `langs` array" | PoC `ClientSection.astro:17-19` |
| `client_section_heading_fails_build` | Negative | `## Heading` inside slot | should fail the build with "must not contain headings" | PoC `ClientSection.astro:30-35` |
| `var_invalid_identifier_fails_build` | Negative | `name="foo bar-baz"` | should fail the build with "Not a plain snake_case/camelCase identifier" | PoC `client-languages.ts:42-44` |
| `case_converter_assertions` | Positive | module load | should round-trip `client_timeout`↔`clientTimeout`, `maxRetryCount`→`max_retry_count` on every build | PoC `client-languages.ts:61-67` |

### Integration Tests

#### scripts/cdp-check.mjs (dependency-free raw CDP against built dist)

Based on PoC `cdp-check.mjs` (52 checks, all passing). Port the script, replace the storage key with `starlight-synced-tabs__progLangInExamples`, and point it at two demo pages added under a draft/test route. The port MUST replace the PoC's fixed `setTimeout(..., 50)` sleeps with bounded polling — poll `dataset.clientLang`, `localStorage`, or the expected DOM state until the value appears or a deadline passes, then assert — because the 50 ms budget was never validated against the site's `ClientTabs` → `ParamTabs` chain.

When not specified, default inputs are the built `dist/` served on `127.0.0.1` and a headless Chromium driven over CDP.

| Name | Type | Inputs | Assertions | Reference |
|---|---|---|---|---|
| `no_selection_shows_everything` | Positive | cleared localStorage | should show all sections and exactly one default (snake) variant per Var | PoC steps 1, 13 |
| `tab_click_sets_attribute_and_persists` | Positive | click Java tab | should set `data-client-lang=java`, store label "Java", hide non-java sections | PoC steps 2, 7 |
| `default_tab_reclick_persists` | Positive | click already-selected tab | should still write the label to storage (Starlight skips it) | PoC step 2 |
| `reload_restores_pre_paint` | Positive | reload | should have the attribute set by the first animation frame | PoC step 3b |
| `selection_carries_across_pages` | Positive | navigate A→B | should keep attribute, picker value, and selected tab | PoC steps 4, 8 |
| `picker_change_updates_everything` | Positive | picker → python | should update attribute, storage, sections, visible tabs | PoC step 7 |
| `picker_change_steals_no_focus_or_scroll` | Positive | picker → python | should keep focus on picker and scroll unchanged | PoC step 7 |
| `tab_click_updates_picker` | Positive | click Node tab | should move picker value to node via client-lang-change | PoC step 9 |
| `picker_all_reset_clears_selection` | Positive | after a language selection, set the picker to "All" and dispatch change | should remove `data-client-lang` from html, remove the `starlight-synced-tabs__progLangInExamples` storage key, show all sections again, revert Vars to the `data-var-default` form, and keep that state after reload | PoC `LanguagePicker.astro:76-83` (reset branch; new check) |
| `multi_instance_picker_sync` | Positive | change language via one picker instance | should update BOTH instances (desktop header + mobile menu) | PoC `LanguagePicker.astro` multi-instance binding |
| `storage_event_cross_tab_sync` | Positive | storage event from a second browsing context | should update `data-client-lang` and the picker value | NEW |
| `picker_offers_all_languages` | Positive | — | should list All + the 7 mapped languages | PoC step 14 |
| `ruby_selection_uses_snake_vars` | Positive | picker → ruby | should show snake_case Vars and ruby-tagged sections only | PoC step 14 |
| `unrelated_tabs_do_not_change_selection` | Negative | click a non-language Tabs group | should not change `data-client-lang` or storage | NEW |
| `url_param_sets_selection` | Positive | load page with `?lang=go` | should end with `data-client-lang=go` via the delegated listener | NEW |

## Documentation

Changes:

- `AGENTS.md`: document the language-selection architecture (shared map, head script, attribute contract) and the authoring rules — `ClientTabs` for code examples, `ClientSection` for language-specific prose, plain `Tabs` for non-language content; headings (h1–h6) MUST NOT appear inside `ClientSection`; `Var` takes a canonical snake_case or camelCase name; adding a language = one entry in `CLIENT_LANGUAGES` plus one in `CASE_STYLES`.
- `src/lib/client-languages.ts`: module docstring is the single-source-of-truth statement for language keys and labels.
- Component docstrings in `LanguagePicker.astro`, `ClientSection.astro`, `Var.astro` (public author-facing API).

## Implementation Plan

```mermaid
flowchart LR
    P1["PR 1: shared language map"]
    P2["PR 2: head sync script + LanguagePicker + CSS (closes #185)"]
    P3["PR 3: ClientSection + authoring rules"]
    P4["PR 4: Var"]

    P1 --> P2
    P1 --> P3
    P1 --> P4
    P2 --> P3
    P2 --> P4
```

PR 3 and PR 4 are independent of each other; both depend on PR 1 (the map) and PR 2 (the filter-CSS generator and `scripts/cdp-check.mjs`, which they extend).

PR 1: shared language map.

- Add `src/lib/client-languages.ts` exporting:
  - `CLIENT_LANGUAGES` (7 keys with the exact labels `ClientTabs` renders today)
  - `LABEL_TO_KEY`
  - `CASE_STYLES`
  - `splitIdentifierWords` and `formatIdentifier`
  - the build-time assertion block
- Edit `src/components/ClientTabs.astro` to import the map in place of its inline `labels` constant. No MDX changes anywhere.
- Verify `pnpm build` output is byte-identical for a sample page (labels unchanged).

PR 2: head sync script, LanguagePicker, generated CSS. Closes #185.

- Add `src/lib/client-lang-sync.ts` exporting two builders:
  - `buildClientLangHeadScript()` with:
    - pre-paint restore
    - the `applyLabel` hub and `client-lang-change` event
    - delegated listeners scoped to `starlight-tabs[data-sync-key="progLangInExamples"]`
    - the write-on-activation fix
    - the `storage` event listener
  - `buildLanguageFilterCss()` — per-language section-hide and Var-show rules derived from the map; Var rules are inert until PR 4.
- Wire both into `astro.config.mjs` `head`; add `SocialIconsWithPicker.astro` and merge it into the existing `components` map (keep the Search and Google Tag Manager overrides).
- Add `src/components/LanguagePicker.astro`:
  - labeled select with an "All" reset option
  - pre-paint value reflection via `is:inline` + `document.currentScript`
  - `switchTab(…, false)` with guarded click fallback
  - multi-instance binding (desktop header + mobile menu)
- Append picker base styles to `src/styles/custom.css`.
- Port `scripts/cdp-check.mjs`, replacing fixed sleeps with bounded polling, with rows for:
  - picker changes and persistence
  - the "All" reset path
  - listener scoping
  - multi-instance picker sync
  - storage-event cross-tab sync
  - `?lang` URL selection
- Add a `package.json` script to serve `dist/` and run `scripts/cdp-check.mjs`.

PR 3: ClientSection and authoring rules.

- Add `src/components/ClientSection.astro` (langs validation, heading guard via `Astro.slots.render`, "Applies to" badge) and badge/base styles in `custom.css`.
- Add the section rows to `scripts/cdp-check.mjs` and a build-guard test fixture.
- Update `AGENTS.md` with the authoring rules and architecture notes.

PR 4: Var.

- Add `src/components/Var.astro` (variant grouping, `data-var-default` snake form, whitespace-free markup).
- Add the Var base rule (`[data-client-var] > span { display: none }` + default-variant rule) to `custom.css`; per-language show rules already ship from PR 2's generator.
- Add the Var rows to `scripts/cdp-check.mjs` and the identifier build-guard fixture.
