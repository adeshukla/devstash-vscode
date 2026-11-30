/** Entry for dist/svelte.js: prettier-plugin-svelte with the Svelte compiler, loaded only for .svelte files. */
import * as svelte from "prettier-plugin-svelte";
import type { Plugin } from "prettier";

export const plugin = svelte as unknown as Plugin;
