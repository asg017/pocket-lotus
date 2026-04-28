# pocket-lotus

Single-user, offline, in-browser spreadsheet.
Svelte 5 + TS + Vite, lotus-wasm formula engine, IndexedDB persistence.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # → dist/, upload anywhere static
```

## Layout

- `src/lib/engine.ts` — WasmSheet wrapper.
- `src/lib/idb.ts` — tiny IndexedDB helper.
- `src/lib/stores/` — cells, selection, clipboard, persistence.
- `src/lib/spreadsheet/` — formatter, keymap, formula edit helpers.
- `src/lib/components/` — Grid, Cell, FormulaBar, Toolbar, sidebar.
- `vendor/lotus-wasm/` — vendored copy of `liblotus/crates/lotus-wasm/pkg`.

## Refreshing the engine

```
cp ~/projects/liblotus/crates/lotus-wasm/pkg/* vendor/lotus-wasm/
```
