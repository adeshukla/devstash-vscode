import * as vscode from "vscode";
import * as z from "zod/mini";
import { listTables, page as rowsPage, runRead, runWrite, type Result } from "../lib/db";
import { isReadOnly, redact } from "../lib/sql";
import type { Projects } from "./projects";
import { page } from "./webview";

const t = vscode.l10n.t;
const PAGE = 100;

/** Every message the viewer may send (D12). */
export const viewerMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.literal("database"), name: z.string().check(z.maxLength(63)) }),
  z.strictObject({ type: z.literal("table"), name: z.string().check(z.maxLength(64)), offset: z.int().check(z.gte(0), z.lte(1_000_000_000)) }),
  z.strictObject({ type: z.literal("sql"), sql: z.string().check(z.maxLength(100_000)) }),
  z.strictObject({ type: z.literal("copyUrl") }),
]);

let panel: vscode.WebviewPanel | undefined;

/**
 * The small viewer (feature 8): tables, rows 100 at a time, an SQL box. It signs in as the project
 * user, never root. Reads run READ ONLY; anything else is confirmed in a VS Code dialog first.
 */
export async function openViewer(projects: Projects, name?: unknown): Promise<void> {
  const first = await projects.pick(name);
  if (!first) return;
  if (panel) {
    panel.reveal();
    void panel.webview.postMessage({ type: "select", name: first.name });
    return;
  }
  const p = vscode.window.createWebviewPanel("devstack.db.viewer", t("Database: {0}", first.name), vscode.ViewColumn.Active, { enableScripts: true, localResourceRoots: [], retainContextWhenHidden: false });
  panel = p;
  const sub = projects.onDidChange(() => void p.webview.postMessage({ type: "databases", databases: projects.list().map((d) => d.name) }));
  p.onDidDispose(() => {
    panel = undefined;
    sub.dispose();
  });
  p.webview.html = page(p.webview, vscode.env.language, CSS, SCRIPT);
  let current = first.name;

  const post = (m: unknown) => void p.webview.postMessage(m);
  const fail = (e: unknown) => post({ type: "error", message: redact((e as Error).message, []) });
  const login = async () => {
    const l = await projects.login(current);
    return l && { ...l, database: current };
  };

  const loadTables = async () => {
    const l = await login();
    if (!l) return;
    p.title = t("Database: {0}", current);
    post({ type: "tables", database: current, tables: await listTables(l) });
  };

  p.webview.onDidReceiveMessage(async (raw: unknown) => {
    const m = viewerMessage.safeParse(raw);
    if (!m.success) return;
    const msg = m.data;
    try {
      if (msg.type === "ready") {
        post({ type: "init", databases: projects.list().map((d) => d.name), current, text: text() });
        await loadTables();
      } else if (msg.type === "database") {
        if (!projects.list().some((d) => d.name === msg.name)) return;
        current = msg.name;
        await loadTables();
      } else if (msg.type === "table") {
        const l = await login();
        if (!l) return;
        // Only tables the server listed for this database (D8).
        if (!(await listTables(l)).some((x) => x.name === msg.name)) return;
        post({ type: "result", title: msg.name, offset: msg.offset, pageSize: PAGE, ...(await rowsPage(l, msg.name, msg.offset, PAGE)) });
      } else if (msg.type === "sql") {
        const l = await login();
        if (!l || !msg.sql.trim()) return;
        let result: Result;
        if (isReadOnly(msg.sql)) result = await runRead(l, msg.sql);
        else {
          const run = t("Run");
          const pick = await vscode.window.showWarningMessage(t("This statement can change {0}. Run it?", current), { modal: true, detail: msg.sql.slice(0, 500) }, run);
          if (pick !== run) return post({ type: "cancelled" });
          result = await runWrite(l, msg.sql);
          await loadTables();
        }
        post({ type: "result", title: t("Query"), offset: 0, pageSize: 1000, ...result });
      } else if (msg.type === "copyUrl") {
        await projects.copyUrl(current);
      }
    } catch (e) {
      fail(e);
    }
  });
}

function text() {
  return {
    database: t("Database"),
    tables: t("Tables"),
    noTables: t("No tables yet. Run your migrations or import a .sql file."),
    rows: t("about {0} rows"),
    sql: t("SQL"),
    run: t("Run (Ctrl+Enter)"),
    copyUrl: t("Copy Connection URL"),
    hint: t("Reads run read-only. Anything that changes data asks first."),
    prev: t("Previous 100"),
    next: t("Next 100"),
    range: t("Rows {0}–{1}"),
    affected: t("{0} rows changed."),
    truncated: t("Showing the first {0} rows."),
    none: t("No rows."),
    cancelled: t("Not run."),
    loading: t("Loading…"),
  };
}

const CSS = `
  body { padding: 0; }
  .layout { display: grid; grid-template-columns: minmax(180px, 240px) 1fr; height: 100vh; }
  nav { border-right: 1px solid var(--vscode-panel-border, transparent); padding: 10px; overflow: auto; }
  section { padding: 10px 14px; overflow: auto; display: flex; flex-direction: column; gap: 10px; }
  label { font-weight: 600; display: block; margin: 0 0 4px; }
  select, textarea { font: inherit; width: 100%; box-sizing: border-box; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); padding: 4px 6px; }
  textarea { font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size); min-height: 70px; resize: vertical; }
  nav ul { list-style: none; margin: 8px 0 0; padding: 0; }
  nav li button { width: 100%; text-align: left; background: none; color: var(--vscode-foreground); border: none; padding: 3px 4px; display: flex; justify-content: space-between; gap: 6px; }
  nav li button:hover { background: var(--vscode-list-hoverBackground); }
  nav li button[aria-current="true"] { background: var(--vscode-list-activeSelectionBackground); color: var(--vscode-list-activeSelectionForeground); }
  .bar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .grid { overflow: auto; border: 1px solid var(--vscode-panel-border, transparent); }
  table { border-collapse: collapse; font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size); }
  th, td { border: 1px solid var(--vscode-panel-border, rgba(128,128,128,.25)); padding: 2px 8px; text-align: left; white-space: nowrap; max-width: 360px; overflow: hidden; text-overflow: ellipsis; }
  th { position: sticky; top: 0; background: var(--vscode-editorGroupHeader-tabsBackground, var(--vscode-editor-background)); }
  td.null { color: var(--vscode-descriptionForeground); font-style: italic; }
`;

const SCRIPT = `
let T = {}, current = "", table = "", offset = 0;
const app = document.getElementById("app");
const nav = el("nav", { "aria-label": "Tables" }), main = el("section", {});
const dbSelect = el("select", { id: "db" });
const tableList = el("ul", {});
const sqlBox = el("textarea", { id: "sql", spellcheck: "false", "aria-describedby": "hint" });
const status = el("div", { class: "muted", role: "status" });
const out = el("div", {});
function run() { vscode.postMessage({ type: "sql", sql: sqlBox.value }); status.textContent = T.loading; }
sqlBox.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
dbSelect.addEventListener("change", () => { vscode.postMessage({ type: "database", name: dbSelect.value }); });
function setDatabases(list) { dbSelect.replaceChildren(...list.map((n) => el("option", { value: n }, n))); dbSelect.value = current; }
function showTable(name, off) { table = name; offset = off; vscode.postMessage({ type: "table", name, offset: off }); status.textContent = T.loading; for (const b of tableList.querySelectorAll("button")) b.setAttribute("aria-current", b.dataset.name === name ? "true" : "false"); }
function render(m) {
  status.textContent = "";
  const parts = [el("h2", {}, m.title)];
  if (m.affected !== undefined && !m.columns.length) { out.replaceChildren(...parts, el("p", {}, T.affected.replace("{0}", m.affected))); return; }
  if (!m.rows.length) parts.push(el("p", { class: "muted" }, T.none));
  else {
    const head = el("tr", {}, ...m.columns.map((c) => el("th", { scope: "col" }, c)));
    const body = m.rows.map((r) => el("tr", {}, ...r.map((v) => v === null ? el("td", { class: "null" }, "NULL") : el("td", { title: String(v) }, String(v)))));
    parts.push(el("div", { class: "grid" }, el("table", {}, el("thead", {}, head), el("tbody", {}, ...body))));
  }
  if (m.title === table) {
    const bar = el("div", { class: "bar" });
    if (m.offset > 0) bar.append(el("button", { class: "secondary", onclick: () => showTable(table, Math.max(0, offset - m.pageSize)) }, T.prev));
    if (m.rows.length) bar.append(el("span", { class: "muted" }, T.range.replace("{0}", m.offset + 1).replace("{1}", m.offset + m.rows.length)));
    if (m.truncated) bar.append(el("button", { class: "secondary", onclick: () => showTable(table, offset + m.pageSize) }, T.next));
    parts.push(bar);
  } else if (m.truncated) parts.push(el("p", { class: "muted" }, T.truncated.replace("{0}", m.rows.length)));
  out.replaceChildren(...parts);
}
window.addEventListener("message", (event) => {
  const m = event.data;
  if (!m) return;
  if (m.type === "init") {
    T = m.text; current = m.current;
    setDatabases(m.databases);
    nav.replaceChildren(el("label", { for: "db" }, T.database), dbSelect, el("h2", {}, T.tables), tableList);
    main.replaceChildren(
      el("div", {}, el("label", { for: "sql" }, T.sql), sqlBox, el("p", { id: "hint", class: "muted" }, T.hint)),
      el("div", { class: "bar" }, el("button", { onclick: run }, T.run), el("button", { class: "secondary", onclick: () => vscode.postMessage({ type: "copyUrl" }) }, T.copyUrl), status),
      out);
    app.replaceChildren(el("div", { class: "layout" }, nav, main));
  } else if (m.type === "databases") { setDatabases(m.databases); }
  else if (m.type === "select") { current = m.name; dbSelect.value = m.name; vscode.postMessage({ type: "database", name: m.name }); }
  else if (m.type === "tables") {
    current = m.database; dbSelect.value = current; table = ""; out.replaceChildren();
    if (!m.tables.length) tableList.replaceChildren(el("li", { class: "muted" }, T.noTables));
    else tableList.replaceChildren(...m.tables.map((x) => el("li", {}, el("button", { "data-name": x.name, "aria-current": "false", onclick: () => showTable(x.name, 0) }, el("span", {}, x.name), el("span", { class: "muted" }, T.rows.replace("{0}", x.rows))))));
  } else if (m.type === "result") render(m);
  else if (m.type === "error") { status.textContent = ""; out.replaceChildren(el("p", { class: "error", role: "alert" }, m.message)); }
  else if (m.type === "cancelled") status.textContent = T.cancelled;
});
`;
