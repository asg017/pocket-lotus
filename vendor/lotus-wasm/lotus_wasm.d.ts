/* tslint:disable */
/* eslint-disable */

/**
 * A spreadsheet exposed to JavaScript via wasm-bindgen.
 */
export class WasmSheet {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Adjust every ref in `formula` to reflect the formula's *new*
     * text after the given rows/cols have been deleted: surviving
     * refs shift left/up, ranges trim to the surviving extent, and
     * fully-deleted refs become `#REF!`. `deletion_json` shape is
     * `{"cols": number[], "rows": number[]}` (indices 0-based).
     */
    static adjust_refs_for_deletion(formula: string, deletion_json: string): string;
    /**
     * Adjust every ref in `formula` to reflect the formula's *new*
     * text after the given rows/cols have been inserted: refs at or
     * past the insertion point shift outward, and ranges straddling
     * an insertion grow to include the new blank row/col. Absolute
     * components (`$`-prefixed) keep their markers but still shift
     * positionally. `insertion_json` shape is
     * `{"cols": number[], "rows": number[]}` (indices 0-based;
     * duplicates mean multiple insertions at the same index).
     */
    static adjust_refs_for_insertion(formula: string, insertion_json: string): string;
    /**
     * Build a canonical A1-style cell id from zero-based `(row, col)`.
     *
     * `(0, 0)` → `"A1"`, `(11, 1)` → `"B12"`, `(0, 26)` → `"AA1"`.
     */
    static cell_id(row: number, col: number): string;
    /**
     * Convert column letters to a zero-based column index.
     *
     * `"A"` → `0`, `"Z"` → `25`, `"AA"` → `26`. Accepts lowercase too.
     * Throws on empty input or non-letter characters.
     */
    static col_to_index(letters: string): number;
    /**
     * Completion suggestions at a cursor position. Returns a JSON object:
     * `{replace_start, replace_end, items: [{kind, label, insert, detail, documentation}]}`.
     * `kind` is `"function"` or `"name"`.
     */
    complete(formula: string, cursor: number): string;
    /**
     * Evaluate a formula string without any cell context.
     * Useful for one-shot calculations like `evaluate("=1+2")`.
     */
    static evaluate(formula: string): string;
    /**
     * Extract all cell references from a formula, with source positions.
     *
     * Returns a JSON array of objects:
     * `[{start, end, text, kind, cells}, ...]` where `kind` is one of
     * `"cell"`, `"range"`, `"whole_column"`, `"whole_row"`, `"name"`.
     */
    static extract_refs(formula: string): string;
    /**
     * Classify every token of a formula string with its source span.
     *
     * Returns a JSON array of objects:
     * `[{start, end, kind}, ...]` where `kind` is one of `"number"`,
     * `"string"`, `"cell_ref"`, `"range"`, `"name"`, `"function"`,
     * `"operator"`, `"paren"`, `"comma"`, `"whitespace"`, `"unknown"`.
     * Non-formula input returns `[]`. Lexer errors produce whatever
     * tokens were recognized plus an `"unknown"` span covering the tail.
     */
    static formula_tokens(formula: string): string;
    /**
     * Get the computed value of a single cell, returned as a string.
     * Returns an empty string for cells that have not been set.
     */
    get(cell_id: string): string;
    /**
     * Get all computed values as a JSON object mapping cell IDs to string values.
     * Empty cells are omitted.
     */
    get_all(): string;
    /**
     * All computed values as a JS object `{cellId: typedValue}`. Empty
     * cells are omitted; numbers stay numbers, strings stay strings.
     */
    get_all_typed(): any;
    /**
     * If `cell_id` is an anchor, returns the full array as JSON —
     * a 2-D array of strings (row-major, empty cells as ""). Otherwise `"null"`.
     */
    get_array(cell_id: string): string;
    /**
     * If `cell_id` is an anchor, returns the full array as a JS 2-D
     * array with typed values (row-major). Otherwise `null`.
     */
    get_array_typed(cell_id: string): any;
    /**
     * Look up a name's raw definition. Returns `undefined` if the name
     * is not defined.
     */
    get_name(name: string): string | undefined;
    /**
     * Get the typed computed value of a cell. Numbers come back as JS
     * `number`, strings (including error values like `"#DIV/0!"`) as
     * strings, and empty cells as `null`. Unlike `get`, this preserves
     * the engine's internal number/string distinction.
     */
    get_typed(cell_id: string): any;
    /**
     * Convert a zero-based column index back to uppercase letters.
     *
     * `0` → `"A"`, `25` → `"Z"`, `26` → `"AA"`.
     */
    static index_to_col(index: number): string;
    /**
     * True if the cell's value comes from a pin rather than its own formula.
     */
    is_pinned(cell_id: string): boolean;
    /**
     * Return `true` if the range string is unbounded downward. Garbage
     * input returns `false` (no throw).
     */
    static is_unbounded_range(input: string): boolean;
    /**
     * Metadata for every builtin function. Returns a JSON array.
     */
    static list_functions(): string;
    /**
     * Return all defined names as a JSON object mapping uppercased name → definition.
     */
    names(): string;
    /**
     * Create a new empty spreadsheet.
     */
    constructor();
    /**
     * If `cell_id` was populated by a spill, returns the anchor id as
     * a string. Otherwise returns `"null"` (as JSON).
     */
    owned_by(cell_id: string): string;
    /**
     * Parse a single A1-style cell id into `{"row": u32, "col": u32}`.
     */
    static parse_cell_id(input: string): string;
    /**
     * Parse an A1-style range into a JSON object describing its
     * coordinates. Throws a `JsError` for unparseable input.
     *
     * Shape: `{"start": {"row": u32, "col": u32}, "end_col": u32,
     * "end_row": u32 | null, "unbounded": bool, "normalized": str}`
     */
    static parse_range(input: string): string;
    /**
     * Pin a 2-D value at an anchor cell. The pin overrides whatever
     * the cell's formula would evaluate to and spills like a native
     * array result. Blockers flip the anchor to `#SPILL!`.
     *
     * `array_json` must be a JSON 2-D string array, e.g. `[["1","2"],["3","4"]]`.
     * Throws on ragged/empty arrays or malformed JSON.
     */
    pin_value(cell_id: string, array_json: string): void;
    /**
     * All currently-pinned anchor cell IDs as JSON array of strings.
     */
    pinned_cells(): string;
    /**
     * Register a JS-defined custom function. `func` receives a flat
     * array of arg values (numbers, strings, nulls, or
     * `{type_tag, data}` objects) and returns a value in the same
     * vocabulary, or `{error: "..."}` to raise a spreadsheet error.
     * Throws on collision with a built-in or previously-registered name.
     */
    register_function(name: string, func: any): void;
    /**
     * Register a JS-defined custom type handler. The `handler` argument
     * is a plain JS object; see [`custom_bridge`] for the expected
     * method contract. Throws on duplicate `typeTag` or malformed input.
     *
     * Must be called before any `set_cells` that should use the handler —
     * registering mid-session won't re-ingest already-stored cells.
     */
    register_type(handler: any): void;
    /**
     * Remove a named range and recalculate. No-op if the name is undefined.
     */
    remove_name(name: string): void;
    /**
     * Rewrite every ref in `formula` that points into the given
     * deleted rows or columns, replacing the affected portion with
     * `#REF!`. `deletion_json` must be a JSON object of the shape
     * `{"cols": number[], "rows": number[]}` (indices are 0-based).
     */
    static rewrite_refs_for_deletion(formula: string, deletion_json: string): string;
    /**
     * Apply a batch of cell changes.
     *
     * `changes_json` must be a JSON array of `[cell_id, raw_value]` pairs, e.g.:
     * `[["A1", "42"], ["A2", "=A1*2"]]`
     */
    set_cells(changes_json: string): void;
    /**
     * Define (or overwrite) a workbook-global named range.
     *
     * `definition` is the raw text — `"=B1"`, `"=A1:A10"`,
     * `"=SUM(A1:A10)"`, or a literal like `"0.05"`. Throws on invalid
     * names (cell-ref-shaped, builtin function names, malformed) or
     * unparseable definitions. Triggers a recalculation.
     */
    set_name(name: string, definition: string): void;
    /**
     * Shift every relative cell/range reference in `formula` by
     * `(d_row, d_col)`. Absolute components (`$`-prefixed) stay put.
     * References that would land outside `1..=max_row` / `1..=max_col`
     * become `#REF!` (a range with any off-grid endpoint collapses
     * entirely). Non-formula input passes through unchanged.
     */
    static shift_formula_refs(formula: string, d_row: number, d_col: number, max_row: number, max_col: number): string;
    /**
     * If the cursor sits inside a function call's parens, returns
     * `{function: FunctionInfo, active_param: int}`. Otherwise `"null"`.
     */
    static signature_help(formula: string, cursor: number): string;
    /**
     * If `cell_id` is the anchor of a spill region, returns JSON
     * `{"rows": N, "cols": M}`. Otherwise returns `"null"`.
     */
    spill_at(cell_id: string): string;
    /**
     * Remove a pin. On the next recalc the cell reverts to evaluating
     * its own formula (or to empty if it has none). No-op if not pinned.
     */
    unpin_value(cell_id: string): void;
}
