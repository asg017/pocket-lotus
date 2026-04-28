/* @ts-self-types="./lotus_wasm.d.ts" */
import * as wasm from "./lotus_wasm_bg.wasm";
import { __wbg_set_wasm } from "./lotus_wasm_bg.js";

__wbg_set_wasm(wasm);
wasm.__wbindgen_start();
export {
    WasmSheet
} from "./lotus_wasm_bg.js";
