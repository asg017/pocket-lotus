/**
 * A spreadsheet exposed to JavaScript via wasm-bindgen.
 */
export class WasmSheet {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmSheetFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmsheet_free(ptr, 0);
    }
    /**
     * Adjust every ref in `formula` to reflect the formula's *new*
     * text after the given rows/cols have been deleted: surviving
     * refs shift left/up, ranges trim to the surviving extent, and
     * fully-deleted refs become `#REF!`. `deletion_json` shape is
     * `{"cols": number[], "rows": number[]}` (indices 0-based).
     * @param {string} formula
     * @param {string} deletion_json
     * @returns {string}
     */
    static adjust_refs_for_deletion(formula, deletion_json) {
        let deferred4_0;
        let deferred4_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passStringToWasm0(deletion_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len1 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_adjust_refs_for_deletion(ptr0, len0, ptr1, len1);
            var ptr3 = ret[0];
            var len3 = ret[1];
            if (ret[3]) {
                ptr3 = 0; len3 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred4_0 = ptr3;
            deferred4_1 = len3;
            return getStringFromWasm0(ptr3, len3);
        } finally {
            wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
        }
    }
    /**
     * Adjust every ref in `formula` to reflect the formula's *new*
     * text after the given rows/cols have been inserted: refs at or
     * past the insertion point shift outward, and ranges straddling
     * an insertion grow to include the new blank row/col. Absolute
     * components (`$`-prefixed) keep their markers but still shift
     * positionally. `insertion_json` shape is
     * `{"cols": number[], "rows": number[]}` (indices 0-based;
     * duplicates mean multiple insertions at the same index).
     * @param {string} formula
     * @param {string} insertion_json
     * @returns {string}
     */
    static adjust_refs_for_insertion(formula, insertion_json) {
        let deferred4_0;
        let deferred4_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passStringToWasm0(insertion_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len1 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_adjust_refs_for_insertion(ptr0, len0, ptr1, len1);
            var ptr3 = ret[0];
            var len3 = ret[1];
            if (ret[3]) {
                ptr3 = 0; len3 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred4_0 = ptr3;
            deferred4_1 = len3;
            return getStringFromWasm0(ptr3, len3);
        } finally {
            wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
        }
    }
    /**
     * Build a canonical A1-style cell id from zero-based `(row, col)`.
     *
     * `(0, 0)` → `"A1"`, `(11, 1)` → `"B12"`, `(0, 26)` → `"AA1"`.
     * @param {number} row
     * @param {number} col
     * @returns {string}
     */
    static cell_id(row, col) {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_cell_id(row, col);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Convert column letters to a zero-based column index.
     *
     * `"A"` → `0`, `"Z"` → `25`, `"AA"` → `26`. Accepts lowercase too.
     * Throws on empty input or non-letter characters.
     * @param {string} letters
     * @returns {number}
     */
    static col_to_index(letters) {
        const ptr0 = passStringToWasm0(letters, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_col_to_index(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Completion suggestions at a cursor position. Returns a JSON object:
     * `{replace_start, replace_end, items: [{kind, label, insert, detail, documentation}]}`.
     * `kind` is `"function"` or `"name"`.
     * @param {string} formula
     * @param {number} cursor
     * @returns {string}
     */
    complete(formula, cursor) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_complete(this.__wbg_ptr, ptr0, len0, cursor);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Evaluate a formula string without any cell context.
     * Useful for one-shot calculations like `evaluate("=1+2")`.
     * @param {string} formula
     * @returns {string}
     */
    static evaluate(formula) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_evaluate(ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Extract all cell references from a formula, with source positions.
     *
     * Returns a JSON array of objects:
     * `[{start, end, text, kind, cells}, ...]` where `kind` is one of
     * `"cell"`, `"range"`, `"whole_column"`, `"whole_row"`, `"name"`.
     * @param {string} formula
     * @returns {string}
     */
    static extract_refs(formula) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_extract_refs(ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Classify every token of a formula string with its source span.
     *
     * Returns a JSON array of objects:
     * `[{start, end, kind}, ...]` where `kind` is one of `"number"`,
     * `"string"`, `"cell_ref"`, `"range"`, `"name"`, `"function"`,
     * `"operator"`, `"paren"`, `"comma"`, `"whitespace"`, `"unknown"`.
     * Non-formula input returns `[]`. Lexer errors produce whatever
     * tokens were recognized plus an `"unknown"` span covering the tail.
     * @param {string} formula
     * @returns {string}
     */
    static formula_tokens(formula) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_formula_tokens(ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Get the computed value of a single cell, returned as a string.
     * Returns an empty string for cells that have not been set.
     * @param {string} cell_id
     * @returns {string}
     */
    get(cell_id) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_get(this.__wbg_ptr, ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Get all computed values as a JSON object mapping cell IDs to string values.
     * Empty cells are omitted.
     * @returns {string}
     */
    get_all() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_get_all(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * All computed values as a JS object `{cellId: typedValue}`. Empty
     * cells are omitted; numbers stay numbers, strings stay strings.
     * @returns {any}
     */
    get_all_typed() {
        const ret = wasm.wasmsheet_get_all_typed(this.__wbg_ptr);
        return ret;
    }
    /**
     * If `cell_id` is an anchor, returns the full array as JSON —
     * a 2-D array of strings (row-major, empty cells as ""). Otherwise `"null"`.
     * @param {string} cell_id
     * @returns {string}
     */
    get_array(cell_id) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_get_array(this.__wbg_ptr, ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * If `cell_id` is an anchor, returns the full array as a JS 2-D
     * array with typed values (row-major). Otherwise `null`.
     * @param {string} cell_id
     * @returns {any}
     */
    get_array_typed(cell_id) {
        const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_get_array_typed(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Look up a name's raw definition. Returns `undefined` if the name
     * is not defined.
     * @param {string} name
     * @returns {string | undefined}
     */
    get_name(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_get_name(this.__wbg_ptr, ptr0, len0);
        let v2;
        if (ret[0] !== 0) {
            v2 = getStringFromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v2;
    }
    /**
     * Get the typed computed value of a cell. Numbers come back as JS
     * `number`, strings (including error values like `"#DIV/0!"`) as
     * strings, and empty cells as `null`. Unlike `get`, this preserves
     * the engine's internal number/string distinction.
     * @param {string} cell_id
     * @returns {any}
     */
    get_typed(cell_id) {
        const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_get_typed(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Convert a zero-based column index back to uppercase letters.
     *
     * `0` → `"A"`, `25` → `"Z"`, `26` → `"AA"`.
     * @param {number} index
     * @returns {string}
     */
    static index_to_col(index) {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_index_to_col(index);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * True if the cell's value comes from a pin rather than its own formula.
     * @param {string} cell_id
     * @returns {boolean}
     */
    is_pinned(cell_id) {
        const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_is_pinned(this.__wbg_ptr, ptr0, len0);
        return ret !== 0;
    }
    /**
     * Return `true` if the range string is unbounded downward. Garbage
     * input returns `false` (no throw).
     * @param {string} input
     * @returns {boolean}
     */
    static is_unbounded_range(input) {
        const ptr0 = passStringToWasm0(input, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_is_unbounded_range(ptr0, len0);
        return ret !== 0;
    }
    /**
     * Metadata for every builtin function. Returns a JSON array.
     * @returns {string}
     */
    static list_functions() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_list_functions();
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Return all defined names as a JSON object mapping uppercased name → definition.
     * @returns {string}
     */
    names() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_names(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Create a new empty spreadsheet.
     */
    constructor() {
        const ret = wasm.wasmsheet_new();
        this.__wbg_ptr = ret >>> 0;
        WasmSheetFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * If `cell_id` was populated by a spill, returns the anchor id as
     * a string. Otherwise returns `"null"` (as JSON).
     * @param {string} cell_id
     * @returns {string}
     */
    owned_by(cell_id) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_owned_by(this.__wbg_ptr, ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Parse a single A1-style cell id into `{"row": u32, "col": u32}`.
     * @param {string} input
     * @returns {string}
     */
    static parse_cell_id(input) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(input, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_parse_cell_id(ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Parse an A1-style range into a JSON object describing its
     * coordinates. Throws a `JsError` for unparseable input.
     *
     * Shape: `{"start": {"row": u32, "col": u32}, "end_col": u32,
     * "end_row": u32 | null, "unbounded": bool, "normalized": str}`
     * @param {string} input
     * @returns {string}
     */
    static parse_range(input) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(input, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_parse_range(ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Pin a 2-D value at an anchor cell. The pin overrides whatever
     * the cell's formula would evaluate to and spills like a native
     * array result. Blockers flip the anchor to `#SPILL!`.
     *
     * `array_json` must be a JSON 2-D string array, e.g. `[["1","2"],["3","4"]]`.
     * Throws on ragged/empty arrays or malformed JSON.
     * @param {string} cell_id
     * @param {string} array_json
     */
    pin_value(cell_id, array_json) {
        const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passStringToWasm0(array_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_pin_value(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * All currently-pinned anchor cell IDs as JSON array of strings.
     * @returns {string}
     */
    pinned_cells() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmsheet_pinned_cells(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Register a JS-defined custom function. `func` receives a flat
     * array of arg values (numbers, strings, nulls, or
     * `{type_tag, data}` objects) and returns a value in the same
     * vocabulary, or `{error: "..."}` to raise a spreadsheet error.
     * Throws on collision with a built-in or previously-registered name.
     * @param {string} name
     * @param {any} func
     */
    register_function(name, func) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_register_function(this.__wbg_ptr, ptr0, len0, func);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Register a JS-defined custom type handler. The `handler` argument
     * is a plain JS object; see [`custom_bridge`] for the expected
     * method contract. Throws on duplicate `typeTag` or malformed input.
     *
     * Must be called before any `set_cells` that should use the handler —
     * registering mid-session won't re-ingest already-stored cells.
     * @param {any} handler
     */
    register_type(handler) {
        const ret = wasm.wasmsheet_register_type(this.__wbg_ptr, handler);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Remove a named range and recalculate. No-op if the name is undefined.
     * @param {string} name
     */
    remove_name(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_remove_name(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Rewrite every ref in `formula` that points into the given
     * deleted rows or columns, replacing the affected portion with
     * `#REF!`. `deletion_json` must be a JSON object of the shape
     * `{"cols": number[], "rows": number[]}` (indices are 0-based).
     * @param {string} formula
     * @param {string} deletion_json
     * @returns {string}
     */
    static rewrite_refs_for_deletion(formula, deletion_json) {
        let deferred4_0;
        let deferred4_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passStringToWasm0(deletion_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len1 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_rewrite_refs_for_deletion(ptr0, len0, ptr1, len1);
            var ptr3 = ret[0];
            var len3 = ret[1];
            if (ret[3]) {
                ptr3 = 0; len3 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred4_0 = ptr3;
            deferred4_1 = len3;
            return getStringFromWasm0(ptr3, len3);
        } finally {
            wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
        }
    }
    /**
     * Apply a batch of cell changes.
     *
     * `changes_json` must be a JSON array of `[cell_id, raw_value]` pairs, e.g.:
     * `[["A1", "42"], ["A2", "=A1*2"]]`
     * @param {string} changes_json
     */
    set_cells(changes_json) {
        const ptr0 = passStringToWasm0(changes_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_set_cells(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Define (or overwrite) a workbook-global named range.
     *
     * `definition` is the raw text — `"=B1"`, `"=A1:A10"`,
     * `"=SUM(A1:A10)"`, or a literal like `"0.05"`. Throws on invalid
     * names (cell-ref-shaped, builtin function names, malformed) or
     * unparseable definitions. Triggers a recalculation.
     * @param {string} name
     * @param {string} definition
     */
    set_name(name, definition) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passStringToWasm0(definition, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.wasmsheet_set_name(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Shift every relative cell/range reference in `formula` by
     * `(d_row, d_col)`. Absolute components (`$`-prefixed) stay put.
     * References that would land outside `1..=max_row` / `1..=max_col`
     * become `#REF!` (a range with any off-grid endpoint collapses
     * entirely). Non-formula input passes through unchanged.
     * @param {string} formula
     * @param {number} d_row
     * @param {number} d_col
     * @param {number} max_row
     * @param {number} max_col
     * @returns {string}
     */
    static shift_formula_refs(formula, d_row, d_col, max_row, max_col) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_shift_formula_refs(ptr0, len0, d_row, d_col, max_row, max_col);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * If the cursor sits inside a function call's parens, returns
     * `{function: FunctionInfo, active_param: int}`. Otherwise `"null"`.
     * @param {string} formula
     * @param {number} cursor
     * @returns {string}
     */
    static signature_help(formula, cursor) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(formula, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_signature_help(ptr0, len0, cursor);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * If `cell_id` is the anchor of a spill region, returns JSON
     * `{"rows": N, "cols": M}`. Otherwise returns `"null"`.
     * @param {string} cell_id
     * @returns {string}
     */
    spill_at(cell_id) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.wasmsheet_spill_at(this.__wbg_ptr, ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Remove a pin. On the next recalc the cell reverts to evaluating
     * its own formula (or to empty if it has none). No-op if not pinned.
     * @param {string} cell_id
     */
    unpin_value(cell_id) {
        const ptr0 = passStringToWasm0(cell_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.wasmsheet_unpin_value(this.__wbg_ptr, ptr0, len0);
    }
}
if (Symbol.dispose) WasmSheet.prototype[Symbol.dispose] = WasmSheet.prototype.free;
export function __wbg_Error_960c155d3d49e4c2(arg0, arg1) {
    const ret = Error(getStringFromWasm0(arg0, arg1));
    return ret;
}
export function __wbg___wbindgen_boolean_get_6ea149f0a8dcc5ff(arg0) {
    const v = arg0;
    const ret = typeof(v) === 'boolean' ? v : undefined;
    return isLikeNone(ret) ? 0xFFFFFF : ret ? 1 : 0;
}
export function __wbg___wbindgen_debug_string_ab4b34d23d6778bd(arg0, arg1) {
    const ret = debugString(arg1);
    const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len1 = WASM_VECTOR_LEN;
    getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
    getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
}
export function __wbg___wbindgen_is_function_3baa9db1a987f47d(arg0) {
    const ret = typeof(arg0) === 'function';
    return ret;
}
export function __wbg___wbindgen_is_null_52ff4ec04186736f(arg0) {
    const ret = arg0 === null;
    return ret;
}
export function __wbg___wbindgen_is_undefined_29a43b4d42920abd(arg0) {
    const ret = arg0 === undefined;
    return ret;
}
export function __wbg___wbindgen_number_get_c7f42aed0525c451(arg0, arg1) {
    const obj = arg1;
    const ret = typeof(obj) === 'number' ? obj : undefined;
    getDataViewMemory0().setFloat64(arg0 + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
    getDataViewMemory0().setInt32(arg0 + 4 * 0, !isLikeNone(ret), true);
}
export function __wbg___wbindgen_string_get_7ed5322991caaec5(arg0, arg1) {
    const obj = arg1;
    const ret = typeof(obj) === 'string' ? obj : undefined;
    var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len1 = WASM_VECTOR_LEN;
    getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
    getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
}
export function __wbg___wbindgen_throw_6b64449b9b9ed33c(arg0, arg1) {
    throw new Error(getStringFromWasm0(arg0, arg1));
}
export function __wbg_apply_4c35bd236dda9c14() { return handleError(function (arg0, arg1, arg2) {
    const ret = arg0.apply(arg1, arg2);
    return ret;
}, arguments); }
export function __wbg_call_a24592a6f349a97e() { return handleError(function (arg0, arg1, arg2) {
    const ret = arg0.call(arg1, arg2);
    return ret;
}, arguments); }
export function __wbg_get_6011fa3a58f61074() { return handleError(function (arg0, arg1) {
    const ret = Reflect.get(arg0, arg1);
    return ret;
}, arguments); }
export function __wbg_new_682678e2f47e32bc() {
    const ret = new Array();
    return ret;
}
export function __wbg_new_aa8d0fa9762c29bd() {
    const ret = new Object();
    return ret;
}
export function __wbg_new_with_length_223c4ea248649e55(arg0) {
    const ret = new Array(arg0 >>> 0);
    return ret;
}
export function __wbg_push_471a5b068a5295f6(arg0, arg1) {
    const ret = arg0.push(arg1);
    return ret;
}
export function __wbg_set_022bee52d0b05b19() { return handleError(function (arg0, arg1, arg2) {
    const ret = Reflect.set(arg0, arg1, arg2);
    return ret;
}, arguments); }
export function __wbg_set_3bf1de9fab0cd644(arg0, arg1, arg2) {
    arg0[arg1 >>> 0] = arg2;
}
export function __wbindgen_cast_0000000000000001(arg0) {
    // Cast intrinsic for `F64 -> Externref`.
    const ret = arg0;
    return ret;
}
export function __wbindgen_cast_0000000000000002(arg0, arg1) {
    // Cast intrinsic for `Ref(String) -> Externref`.
    const ret = getStringFromWasm0(arg0, arg1);
    return ret;
}
export function __wbindgen_init_externref_table() {
    const table = wasm.__wbindgen_externrefs;
    const offset = table.grow(4);
    table.set(0, undefined);
    table.set(offset + 0, undefined);
    table.set(offset + 1, null);
    table.set(offset + 2, true);
    table.set(offset + 3, false);
}
const WasmSheetFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmsheet_free(ptr >>> 0, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__externref_table_alloc();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

function debugString(val) {
    // primitive types
    const type = typeof val;
    if (type == 'number' || type == 'boolean' || val == null) {
        return  `${val}`;
    }
    if (type == 'string') {
        return `"${val}"`;
    }
    if (type == 'symbol') {
        const description = val.description;
        if (description == null) {
            return 'Symbol';
        } else {
            return `Symbol(${description})`;
        }
    }
    if (type == 'function') {
        const name = val.name;
        if (typeof name == 'string' && name.length > 0) {
            return `Function(${name})`;
        } else {
            return 'Function';
        }
    }
    // objects
    if (Array.isArray(val)) {
        const length = val.length;
        let debug = '[';
        if (length > 0) {
            debug += debugString(val[0]);
        }
        for(let i = 1; i < length; i++) {
            debug += ', ' + debugString(val[i]);
        }
        debug += ']';
        return debug;
    }
    // Test for built-in
    const builtInMatches = /\[object ([^\]]+)\]/.exec(toString.call(val));
    let className;
    if (builtInMatches && builtInMatches.length > 1) {
        className = builtInMatches[1];
    } else {
        // Failed to match the standard '[object ClassName]'
        return toString.call(val);
    }
    if (className == 'Object') {
        // we're a user defined class or Object
        // JSON.stringify avoids problems with cycles, and is generally much
        // easier than looping through ownProperties of `val`.
        try {
            return 'Object(' + JSON.stringify(val) + ')';
        } catch (_) {
            return 'Object';
        }
    }
    // errors
    if (val instanceof Error) {
        return `${val.name}: ${val.message}\n${val.stack}`;
    }
    // TODO we could test for more things here, like `Set`s and `Map`s.
    return className;
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(ptr, len);
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_exn_store(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
        cachedTextDecoder.decode();
        numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;


let wasm;
export function __wbg_set_wasm(val) {
    wasm = val;
}
