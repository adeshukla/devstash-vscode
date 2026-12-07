import * as vscode from "vscode";
import * as z from "zod/mini";
import { isAbsolute } from "node:path";
import { invalidSettings, LIMITS, type ServerSettings } from "../lib/myIni";
import { maxMemoryMB, settings } from "./service";
import { page } from "./webview";

const t = vscode.l10n.t;

const num = z.string().check(z.maxLength(10));
/** Every message the settings form may send (D12). */
export const settingsMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.literal("browse") }),
  z.strictObject({
    type: z.literal("save"),
    values: z.strictObject({ port: num, memoryMB: num, maxPacketMB: num, maxConnections: num, fastWrites: z.boolean(), dataFolder: z.string().check(z.maxLength(260)) }),
  }),
]);

let panel: vscode.WebviewPanel | undefined;

/**
 * Database Server Settings (the dashboard's "configure it"): port, memory for big databases, largest
 * row, connections, fast writes and the data folder. Saved to VS Code user settings, because one
 * server serves every project. `restart` applies them.
 */
export function openServerSettings(running: () => boolean, restart: () => Promise<void>): void {
  if (panel) return panel.reveal();
  const p = vscode.window.createWebviewPanel("devstack.db.settings", t("Database Server Settings"), vscode.ViewColumn.Active, { enableScripts: true, localResourceRoots: [] });
  panel = p;
  p.onDidDispose(() => (panel = undefined));
  p.webview.html = page(p.webview, vscode.env.language, CSS, SCRIPT);
  const maxMem = maxMemoryMB();

  const send = () => {
    const s = settings();
    const c = vscode.workspace.getConfiguration("devstack.db");
    void p.webview.postMessage({
      type: "state",
      values: { port: String(s.port), memoryMB: String(s.memoryMB), maxPacketMB: String(s.maxPacketMB), maxConnections: String(s.maxConnections), fastWrites: s.fastWrites, dataFolder: c.get<string>("dataFolder", "") },
      text: {
        title: t("Database Server Settings"),
        intro: t("One MySQL server runs for all your projects, so these settings apply to every project. Saving restarts the server if it's running."),
        network: t("Connection"),
        performance: t("Big databases"),
        storage: t("Storage"),
        port: t("Port"),
        portHint: t("Default 3306. If another program uses it, the next free port is used and Doctor names the program."),
        memoryMB: t("Memory for data (MB)"),
        memoryHint: t("How much of your data MySQL keeps in memory. Default 128. For databases of several GB, use 1024 or more (at most {0} on this computer).", maxMem),
        maxPacketMB: t("Largest row or statement (MB)"),
        packetHint: t("Default 64. Raise it if an import fails with \"packet too large\" (at most 1024)."),
        maxConnections: t("Connections at once"),
        connHint: t("Default 50. Raise it only if your app or tests open many connections."),
        fastWrites: t("Fast writes and imports"),
        fastHint: t("Writes to disk about once a second instead of after every change. Imports run much faster; if Windows itself crashes, the last second of changes can be lost."),
        dataFolder: t("Data folder"),
        dataHint: t("Empty = %LOCALAPPDATA%\\Stackfizz\\databases. Pick a bigger drive for big databases. Existing data isn't moved: the new folder starts empty, and the old folder stays where it is."),
        browse: t("Choose…"),
        save: t("Save"),
        saved: t("Saved."),
      },
    });
  };

  p.webview.onDidReceiveMessage(async (raw: unknown) => {
    const m = settingsMessage.safeParse(raw);
    if (!m.success) return;
    if (m.data.type === "ready") return send();
    if (m.data.type === "browse") {
      const [uri] = (await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, title: t("Choose a folder for database data") })) ?? [];
      if (uri) void p.webview.postMessage({ type: "folder", path: uri.fsPath });
      return;
    }
    const v = m.data.values;
    const s: ServerSettings = { port: Number(v.port), memoryMB: Number(v.memoryMB), maxPacketMB: Number(v.maxPacketMB), maxConnections: Number(v.maxConnections), fastWrites: v.fastWrites };
    const errors: Record<string, string> = {};
    const range = (k: keyof typeof LIMITS) => t("Use a whole number from {0} to {1}.", LIMITS[k][0], k === "memoryMB" ? maxMem : LIMITS[k][1]);
    for (const k of invalidSettings(s)) if (k !== "fastWrites") errors[k] = range(k);
    if (!errors.memoryMB && s.memoryMB > maxMem) errors.memoryMB = range("memoryMB");
    const folder = v.dataFolder.trim();
    const inWorkspace = (vscode.workspace.workspaceFolders ?? []).some((f) => folder.toLowerCase().startsWith(f.uri.fsPath.toLowerCase()));
    if (folder && (!isAbsolute(folder) || /["\r\n]/.test(folder) || inWorkspace)) errors.dataFolder = t("Use a full folder path outside your projects, like D:\\databases.");
    if (Object.keys(errors).length) return void p.webview.postMessage({ type: "errors", errors });

    const c = vscode.workspace.getConfiguration("devstack.db");
    const global = vscode.ConfigurationTarget.Global;
    const set = async (key: string, value: unknown, fallback: unknown) => c.update(key, value === fallback ? undefined : value, global);
    await set("port", s.port, 3306);
    await set("memoryMB", s.memoryMB, 128);
    await set("maxPacketMB", s.maxPacketMB, 64);
    await set("maxConnections", s.maxConnections, 50);
    await set("fastWrites", s.fastWrites, true);
    await set("dataFolder", folder, "");
    void p.webview.postMessage({ type: "saved" });
    if (running()) await restart();
  });
}

const CSS = `
  main { max-width: 760px; }
  fieldset { border: 1px solid var(--vscode-panel-border, var(--vscode-widget-border, transparent)); padding: 8px 16px 16px; margin: 16px 0; }
  legend { font-weight: 600; padding: 0 4px; }
  label { display: block; margin-top: 12px; font-weight: 600; }
  input[type=text] { font: inherit; width: 100%; box-sizing: border-box; margin-top: 4px; padding: 4px 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); }
  input[aria-invalid="true"] { border-color: var(--vscode-inputValidation-errorBorder); }
  .check { display: flex; gap: 8px; align-items: center; }
  .hint, .err { display: block; margin-top: 2px; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
  .inline { display: flex; gap: 8px; align-items: end; } .inline input { flex: 1; }
  .bar { display: flex; gap: 12px; align-items: center; margin-top: 8px; }
`;

const SCRIPT = `
let T = {};
const GROUPS = { network: ["port"], performance: ["memoryMB", "maxPacketMB", "maxConnections", "fastWrites"], storage: ["dataFolder"] };
const HINTS = { port: "portHint", memoryMB: "memoryHint", maxPacketMB: "packetHint", maxConnections: "connHint", fastWrites: "fastHint", dataFolder: "dataHint" };
function field(name, values) {
  const id = "f-" + name, hint = id + "-hint", err = id + "-err";
  if (name === "fastWrites") {
    const box = el("input", { id, name, type: "checkbox", "aria-describedby": hint });
    box.checked = values.fastWrites;
    return el("div", {}, el("label", { class: "check", for: id }, box, T.fastWrites), el("span", { id: hint, class: "hint muted" }, T.fastHint));
  }
  const input = el("input", { id, name, type: "text", inputmode: name === "dataFolder" ? undefined : "numeric", spellcheck: "false", autocomplete: "off", "aria-describedby": hint + " " + err });
  input.value = values[name];
  const control = name === "dataFolder" ? el("div", { class: "inline" }, input, el("button", { type: "button", class: "secondary", onclick: () => vscode.postMessage({ type: "browse" }) }, T.browse)) : input;
  return el("div", {}, el("label", { for: id }, T[name]), control, el("span", { id: hint, class: "hint muted" }, T[HINTS[name]]), el("span", { id: err, class: "err error", role: "alert" }));
}
window.addEventListener("message", (event) => {
  const m = event.data;
  if (!m) return;
  if (m.type === "state") {
    T = m.text;
    const form = el("form", { novalidate: true }, el("h1", {}, T.title), el("p", { class: "muted" }, T.intro));
    for (const [g, names] of Object.entries(GROUPS)) {
      const fs = el("fieldset", {}, el("legend", {}, T[g]));
      for (const n of names) fs.append(field(n, m.values));
      form.append(fs);
    }
    const status = el("span", { id: "status", class: "muted", role: "status" });
    form.append(el("div", { class: "bar" }, el("button", { type: "submit" }, T.save), status));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = form.elements;
      for (const n of ["port", "memoryMB", "maxPacketMB", "maxConnections", "dataFolder"]) { f[n].removeAttribute("aria-invalid"); document.getElementById("f-" + n + "-err").textContent = ""; }
      status.textContent = "";
      vscode.postMessage({ type: "save", values: { port: f.port.value.trim(), memoryMB: f.memoryMB.value.trim(), maxPacketMB: f.maxPacketMB.value.trim(), maxConnections: f.maxConnections.value.trim(), fastWrites: f.fastWrites.checked, dataFolder: f.dataFolder.value } });
    });
    document.getElementById("app").replaceChildren(form);
  } else if (m.type === "folder") {
    document.getElementById("f-dataFolder").value = m.path;
  } else if (m.type === "errors") {
    let first;
    for (const [n, text] of Object.entries(m.errors)) {
      const input = document.getElementById("f-" + n);
      if (!input) continue;
      input.setAttribute("aria-invalid", "true");
      document.getElementById("f-" + n + "-err").textContent = text;
      first = first || input;
    }
    if (first) first.focus();
  } else if (m.type === "saved") document.getElementById("status").textContent = T.saved;
});
`;
