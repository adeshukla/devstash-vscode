import type * as vscode from "vscode";
import { randomBytes } from "node:crypto";

/**
 * Page shell for our webviews (docs/SECURITY.md P15): CSP default-src 'none', nonce-only script and
 * style, no remote anything, VS Code theme colours only. Data reaches the page through postMessage
 * and is rendered with textContent, never innerHTML.
 */
export function page(webview: vscode.Webview, lang: string, css: string, script: string): string {
  const nonce = randomBytes(16).toString("base64");
  const csp = ["default-src 'none'", `style-src 'nonce-${nonce}'`, `script-src 'nonce-${nonce}'`].join("; ");
  return `<!doctype html>
<html lang="${lang.replace(/[^a-zA-Z-]/g, "")}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style nonce="${nonce}">
  body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); padding: 8px 12px; margin: 0; }
  button { font: inherit; color: var(--vscode-button-foreground); background: var(--vscode-button-background); border: 1px solid var(--vscode-button-border, transparent); padding: 3px 10px; cursor: pointer; border-radius: 2px; }
  button:hover { background: var(--vscode-button-hoverBackground); }
  button.secondary { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  button.secondary:hover { background: var(--vscode-button-secondaryHoverBackground); }
  button.link { background: none; border: none; padding: 0; color: var(--vscode-textLink-foreground); text-align: left; word-break: break-all; }
  button.link:hover { color: var(--vscode-textLink-activeForeground); text-decoration: underline; }
  :focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
  .muted { color: var(--vscode-descriptionForeground); }
  .error { color: var(--vscode-errorForeground); }
  @media (prefers-reduced-motion: no-preference) { button { transition: background-color 100ms; } }
  ${css}
</style>
</head>
<body>
<main id="app" aria-live="polite"></main>
<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
function el(tag, attrs, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "onclick") e.addEventListener("click", v);
    else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== undefined && c !== null) e.append(c);
  return e;
}
${script}
vscode.postMessage({ type: "ready" });
</script>
</body>
</html>`;
}
