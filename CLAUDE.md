# pocket-lotus

Single-user, offline, in-browser spreadsheet. Svelte 5 + TS + Vite,
lotus-wasm formula engine pulled as an npm dependency from the
[liblotus GitHub release](https://github.com/asg017/liblotus/releases),
IndexedDB persistence. Builds to a static `dist/` for upload to S3
(or any static host).

No backend, no collaboration, no SSE, no auth. One `<input>` per
session is the entire data flow.

## Architecture

```
src/
├── main.ts, App.svelte, styles/app.css
├── lib/
│   ├── engine.ts           # WasmSheet wrapper (set_cells, get_all_typed, ref shifting…)
│   ├── idb.ts              # ~30-line IndexedDB helper (workbooks store + meta store)
│   ├── clipboard.ts        # HTML/TSV serialise + parse
│   ├── sheetClipboard.ts   # document-level Cmd+C/X/V pipeline
│   ├── formatCommands.ts   # toolbar/keymap → applyFormat / toggleFormatFlag / clearAllFormat
│   ├── actions/anchorTo.ts # popover positioner (autocomplete + signature help)
│   ├── components/
│   │   ├── Cell.svelte             # one cell — edit mode, formula colour, autocomplete, signature help
│   │   ├── Grid.svelte             # row/col headers, column resize, dbl-click auto-fit
│   │   ├── FormulaBar.svelte
│   │   ├── Toolbar.svelte          # bold/italic/underline/strike/colour/h-align/clear/undo/redo
│   │   ├── WorkbookSidebar.svelte  # multi-workbook list, new/rename/delete
│   │   └── SignatureHelpPopup.svelte
│   ├── spreadsheet/
│   │   ├── types.ts              # CellData, CellFormat, CellId, CellValue
│   │   ├── formatter.ts          # value → display string
│   │   ├── keymap.ts             # cell nav-mode binding registry + dispatcher
│   │   ├── formula-edit.ts       # autocomplete/signature-help/pointing state machine
│   │   ├── formula-helpers.ts    # ref colouring, function catalog, getCallAtCursor
│   │   └── autofit.ts            # measureColumnAutoFit (canvas-based)
│   └── stores/
│       ├── spreadsheet.ts        # cells facade, selection, navigation, undo/redo
│       ├── columnWidths.ts       # COLUMNS, ROWS, per-col widths
│       ├── clipboard.ts          # clipboardRange/Mode + dashed-edge bounds
│       └── persistence.ts        # multi-workbook IDB + debounced auto-save
```

The `lotus-wasm` package itself comes from npm (pinned to a release
tarball URL in `package.json`) — `node_modules/lotus-wasm/` after
`npm install`.

The grid is a fixed 26 cols × 100 rows. No virtualization — small
enough that the simple per-cell render path stays fast.

## Engine integration

`src/lib/engine.ts` is the *only* file that imports `WasmSheet` from
the `lotus-wasm` package (one extra import lives in
`src/lib/spreadsheet/formula-helpers.ts` for `formula_tokens`).
Everything else goes through the engine wrapper —
`setAndRecalculate`, `loadIntoEngine`, `parseRange`,
`shiftFormulaRefs`, `complete`, `signatureHelp`, etc.

The dependency in `package.json`:

```json
"lotus-wasm": "https://github.com/asg017/liblotus/releases/download/<tag>/liblotus-wasm-<version>.tar.gz"
```

To bump the engine, change the URL to a newer release tag, run
`npm install`, then re-run `npm run check && npm test` — the
TypeScript surface in the new tarball's `lotus_wasm.d.ts` is what
catches API drift.

Vite consumes the bundler-target package directly via
`vite-plugin-wasm` + `vite-plugin-top-level-await`. No build step on
the WASM side.

## Storage

IndexedDB `pocket-lotus`, two object stores:

| Store | Key | Value |
|-------|-----|-------|
| `workbooks` | `id` (keyPath) | `StoredWorkbook { id, name, color, cells, columnWidths, schemaVersion, updatedAt }` |
| `meta` | `"lastOpenedWorkbookId"` | string |

Save model: every edit calls `markCellDirty(id)` (in
`stores/persistence.ts`), which schedules a 300 ms debounced
`idb.put` of the whole active workbook. `flushSave()` forces it
sooner; `beforeunload` does best-effort flush. `markWorkbookDirty()`
covers non-cell changes (column widths). Schema version is `1`.

Hydrate on load: `init()` reads `lastOpenedWorkbookId`, opens that
workbook (or the first available, or creates an "Untitled"), pushes
cells through `replaceAndRecalculate`, and resets column widths.

## Build / dev

```bash
npm install
npm run dev         # http://localhost:5173 with HMR
npm run check       # svelte-check (TS + Svelte)
npm run test        # vitest in headless chromium (~1s)
npm run test:watch  # vitest watch mode
npm run build       # → dist/
npm run preview     # serve dist/ locally to smoke-test
```

## Tests

`npm test` runs vitest in headless chromium (Playwright provider) so
the WASM engine, IndexedDB, and DOMParser all behave like production.
Specs live next to the code in `__tests__/` directories. Each test
starts from a clean slate via `src/test-setup.ts` (cells cleared,
selection reset, IDB wiped, cached connection closed).

| File | What it covers |
|------|----------------|
| `lib/__tests__/engine.test.ts` | Engine round-trips, coordinate helpers, ref shifting |
| `lib/__tests__/clipboard.test.ts` | HTML/TSV serialise + parse, formula data-attr round-trip |
| `lib/__tests__/sheetClipboard.test.ts` | Build → parse → apply pipeline, cut consumes mark, single-source-fill |
| `lib/spreadsheet/__tests__/autofit.test.ts` | Pure helpers with stub canvas (deterministic, no font flake) |
| `lib/stores/__tests__/persistence.test.ts` | Multi-workbook IDB hydrate, save round-trip, isolation |

When a fix lands a behaviour change, write a test against the new
contract before pushing. The suite is fast enough (~1s) that there's
no excuse for skipping it; if it gets slow, prefer narrowing the
specs over moving them out of the browser.

`vite.config.ts` sets `base: "./"` so `dist/index.html` works under
any S3 prefix or `file://` origin. Output is `dist/index.html` +
`dist/assets/{*.js, *.css, *.wasm}`.

Deploy:

```bash
aws s3 sync dist/ s3://your-bucket/ --delete
```

## Conventions

- **Engine owns formula grammar.** Don't `.match(/^[A-Z]+\d+$/)` on a
  cell ref or split a range on `:` — call `parseRange`,
  `parseCellIdRaw`, `extractRefs`, `shiftFormulaRefs`. The engine is
  authoritative; a regex is a second grammar that drifts. (Datasette-sheets
  carries a `TODO-liblotus-*.md` queue — pocket-lotus inherits the same
  rule.)
- **Lifted code keeps its shape.** Most of `Cell.svelte`,
  `formula-edit.ts`, `formula-helpers.ts`, `keymap.ts`, `clipboard.ts`,
  `autofit.ts` is a slimmed copy from `~/work/simonw/datasette-sheets`.
  When fixing a bug, check the upstream first — it may already be
  fixed there.
- **Format scope is small on purpose.** `CellFormat` carries
  `bold/italic/underline/strikethrough/textColor/fillColor/hAlign`,
  full stop. Number formats, dates, borders, dropdowns, checkboxes,
  wrap, vertical align — all dropped from the lift. Add carefully.
- **No virtualization.** The grid is 2 600 cells; a per-cell `$cells`
  subscription is cheap. Datasette-sheets's per-cell-signal trickery
  is intentionally not lifted.

## Out of scope (don't add without asking)

- Multi-sheet tabs within one workbook (we have multi-workbook instead)
- Row/column insert/delete (the grid is fixed-size)
- Server sync / collaboration / presence
- SQL via `=SQL(…)` host-pin path
- Named ranges, dropdowns, checkboxes, borders, number formats
