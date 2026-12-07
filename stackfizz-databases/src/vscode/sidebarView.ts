import * as vscode from "vscode";
import * as z from "zod/mini";
import type { ServiceStatus } from "@devstack/api";
import { page } from "./webview";

const t = vscode.l10n.t;

/** Every message the Databases view may send (D12). */
export const sidebarMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.enum(["start", "stop", "create", "settings"]) }),
  z.strictObject({ type: z.enum(["open", "autofill", "import", "export", "copy", "remove"]), name: z.string().check(z.maxLength(63)) }),
]);
export type SidebarMessage = Exclude<z.infer<typeof sidebarMessage>, { type: "ready" }>;

export interface SidebarState {
  status: ServiceStatus;
  databases: Array<{ name: string; folder: string }>;
}

/**
 * "Databases" in Stackfizz's sidebar (feature 12): the server's state and port, Start/Stop, Settings,
 * and each database of the workspace with Open, Fill in .env, Import, Export, Copy URL and Remove.
 */
export class SidebarView implements vscode.WebviewViewProvider {
  static readonly viewId = "devstack.db.view";
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly state: () => SidebarState,
    private readonly act: (m: SidebarMessage) => unknown,
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [] };
    view.webview.html = page(view.webview, vscode.env.language, CSS, SCRIPT);
    view.webview.onDidReceiveMessage((raw: unknown) => {
      const m = sidebarMessage.safeParse(raw);
      if (!m.success) return;
      if (m.data.type === "ready") this.refresh();
      else void this.act(m.data);
    });
    view.onDidChangeVisibility(() => view.visible && this.refresh());
  }

  refresh(): void {
    if (!this.view?.visible) return;
    void this.view.webview.postMessage({
      type: "state",
      ...this.state(),
      text: {
        server: t("MySQL server"),
        running: t("Running"),
        starting: t("Starting"),
        stopping: t("Stopping"),
        stopped: t("Stopped"),
        error: t("Problem"),
        start: t("Start"),
        stop: t("Stop"),
        settings: t("Settings"),
        databases: t("Databases in this workspace"),
        empty: t("No database yet. Create one for this project: you get a database and a user that can only use it."),
        create: t("Create Database"),
        open: t("Open"),
        autofill: t("Fill in app config"),
        import: t("Import"),
        export: t("Export"),
        copy: t("Copy URL"),
        remove: t("Remove"),
        port: t("127.0.0.1:{0}"),
      },
    });
  }
}

const CSS = `
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; margin: 12px 0 6px; color: var(--vscode-descriptionForeground); font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0; }
  .server { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
  .state::before { content: "\\25CF"; margin-right: 4px; }
  .state.running { color: var(--vscode-testing-iconPassed); }
  .state.error { color: var(--vscode-testing-iconFailed); }
  .state.stopped, .state.starting, .state.stopping { color: var(--vscode-descriptionForeground); }
  .actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
  li.db { padding: 8px 0; border-bottom: 1px solid var(--vscode-panel-border, transparent); }
  .name { font-weight: 600; font-family: var(--vscode-editor-font-family); }
  .msg { margin-top: 4px; }
`;

const SCRIPT = `
window.addEventListener("message", (event) => {
  const m = event.data;
  if (!m || m.type !== "state") return;
  const T = m.text, s = m.status;
  const app = document.getElementById("app");
  const focusedKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : undefined;
  app.replaceChildren();
  const btn = (label, msg, cls, aria) => el("button", { class: cls, "data-key": msg.type + ":" + (msg.name || ""), "aria-label": aria || label, onclick: () => vscode.postMessage(msg) }, label);
  const running = s.state === "running", busy = s.state === "starting" || s.state === "stopping";
  app.append(el("h2", {}, T.server));
  app.append(el("div", { class: "server" },
    el("span", { class: "state " + s.state }, T[s.state] || s.state),
    running && s.port ? el("span", { class: "muted" }, T.port.replace("{0}", s.port)) : undefined));
  if (s.message && s.state === "error") app.append(el("div", { class: "msg error", role: "alert" }, s.message));
  const sa = el("div", { class: "actions" });
  if (!busy) sa.append(running ? btn(T.stop, { type: "stop" }, "secondary") : btn(T.start, { type: "start" }));
  sa.append(btn(T.settings, { type: "settings" }, "secondary"));
  app.append(sa);
  app.append(el("h2", {}, T.databases));
  if (!m.databases.length) app.append(el("p", { class: "muted" }, T.empty));
  const list = el("ul", { "aria-label": T.databases });
  for (const d of m.databases) {
    const a = el("div", { class: "actions" });
    a.append(btn(T.open, { type: "open", name: d.name }, "", T.open + " " + d.name));
    for (const k of ["autofill", "import", "export", "copy", "remove"]) a.append(btn(T[k], { type: k, name: d.name }, "secondary", T[k] + " " + d.name));
    list.append(el("li", { class: "db" }, el("span", { class: "name" }, d.name), " ", el("span", { class: "muted" }, d.folder), a));
  }
  app.append(list);
  app.append(el("div", { class: "actions" }, btn(T.create, { type: "create" }, m.databases.length ? "secondary" : "")));
  if (focusedKey) { const again = app.querySelector('[data-key="' + CSS.escape(focusedKey) + '"]'); if (again) again.focus(); }
});
`;
