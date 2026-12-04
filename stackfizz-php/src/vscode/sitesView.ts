import * as vscode from "vscode";
import * as z from "zod/mini";
import type { SiteInfo } from "./phpSite";
import { page } from "./webview";

const t = vscode.l10n.t;

/** Every message the PHP Sites view may send (docs/SECURITY.md P15). */
export const sitesMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.enum(["start", "stop", "open", "clearCache", "settings"]), id: z.string().check(z.maxLength(100)) }),
]);
export type SitesAction = Exclude<z.infer<typeof sitesMessage>["type"], "ready">;

/**
 * "PHP Sites" in Stackfizz's sidebar (docs/PLAN.md feature 12): every site of this window with its URL,
 * PHP version and Open / Stop / Clear cache / Settings. Keyboard and screen-reader friendly.
 */
export class SitesView implements vscode.WebviewViewProvider {
  static readonly viewId = "devstack.web.sites";
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly sites: () => SiteInfo[],
    private readonly act: (action: SitesAction, id: string) => unknown,
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [] };
    view.webview.html = page(view.webview, vscode.env.language, CSS, SCRIPT);
    view.webview.onDidReceiveMessage((raw: unknown) => {
      const m = sitesMessage.safeParse(raw);
      if (!m.success) return;
      if (m.data.type === "ready") this.refresh();
      else void this.act(m.data.type, m.data.id);
    });
    view.onDidChangeVisibility(() => view.visible && this.refresh());
  }

  refresh(): void {
    if (!this.view?.visible) return;
    void this.view.webview.postMessage({
      type: "state",
      sites: this.sites(),
      text: {
        empty: t("Open a PHP project folder, then start it here."),
        running: t("Running"),
        starting: t("Starting"),
        stopping: t("Stopping"),
        stopped: t("Stopped"),
        error: t("Problem"),
        start: t("Start"),
        stop: t("Stop"),
        clearCache: t("Clear cache"),
        settings: t("Settings"),
        open: t("Open {0} in the browser"),
        php: t("PHP {0}"),
      },
    });
  }
}

const CSS = `
  ul { list-style: none; margin: 0; padding: 0; }
  li.site { padding: 8px 0; border-bottom: 1px solid var(--vscode-panel-border, transparent); }
  .head { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
  .name { font-weight: 600; }
  .state::before { content: "\\25CF"; margin-right: 4px; }
  .state.running { color: var(--vscode-testing-iconPassed); }
  .state.error { color: var(--vscode-testing-iconFailed); }
  .state.stopped, .state.starting, .state.stopping { color: var(--vscode-descriptionForeground); }
  .url { margin: 4px 0; }
  .actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
  .msg { margin-top: 4px; }
`;

const SCRIPT = `
window.addEventListener("message", (event) => {
  const m = event.data;
  if (!m || m.type !== "state") return;
  const T = m.text;
  const app = document.getElementById("app");
  const focusedKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : undefined;
  app.replaceChildren();
  if (!m.sites.length) { app.append(el("p", { class: "muted" }, T.empty)); return; }
  const list = el("ul", { "aria-label": "PHP" });
  for (const s of m.sites) {
    const send = (type) => () => vscode.postMessage({ type, id: s.id });
    const btn = (label, type, cls) => el("button", { class: cls, "data-key": s.id + ":" + type, "aria-label": label + " " + s.folder, onclick: send(type) }, label);
    const running = s.state === "running";
    const busy = s.state === "starting" || s.state === "stopping";
    const head = el("div", { class: "head" },
      el("span", { class: "name" }, s.folder),
      el("span", { class: "state " + s.state }, T[s.state] || s.state),
      s.php ? el("span", { class: "muted" }, T.php.replace("{0}", s.php)) : undefined);
    const item = el("li", { class: "site" }, head);
    if (running && s.url) item.append(el("div", { class: "url" }, el("button", { class: "link", "data-key": s.id + ":open", "aria-label": T.open.replace("{0}", s.url), onclick: send("open") }, s.url)));
    if (s.message && !running) item.append(el("div", { class: "msg " + (s.state === "error" ? "error" : "muted"), role: s.state === "error" ? "alert" : undefined }, s.message));
    const actions = el("div", { class: "actions" });
    if (!busy) actions.append(running ? btn(T.stop, "stop", "secondary") : btn(T.start, "start"));
    if (running) actions.append(btn(T.clearCache, "clearCache", "secondary"));
    actions.append(btn(T.settings, "settings", "secondary"));
    item.append(actions);
    list.append(item);
  }
  app.append(list);
  if (focusedKey) { const again = app.querySelector('[data-key="' + CSS.escape(focusedKey) + '"]'); if (again) again.focus(); }
});
`;
