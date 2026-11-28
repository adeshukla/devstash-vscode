import * as vscode from "vscode";
import { t } from "../lib/i18n";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { EXTENSION_IDS, type ExtensionKey, type ProjectType, type ServiceSnapshot } from "@devstack/api";
import { parseDashboardMessage } from "../lib/dashboardMessages";
import type { ServiceRegistry } from "../lib/registry";
import { formatBytes } from "../lib/runtimes";
import type { DoctorSummary } from "./doctorView";
import type { LiveServerService } from "./liveServerService";

export interface DashboardHandlers {
  start(id: string): Promise<void>;
  stop(id: string): Promise<void>;
  addExtension(key: ExtensionKey): Promise<void>;
}

/** Extra sections: project type with "Add" suggestions, runtime disk use, last Doctor result. */
export interface DashboardExtras {
  project(): Promise<{ type: ProjectType; hasConfig: boolean; suggestions: Array<{ key: ExtensionKey; label: string }> } | undefined>;
  runtimesBytes(): Promise<number>;
  doctor(): DoctorSummary | undefined;
  /** Language Stackfizz's text is in right now (follows the stackfizz.language setting). */
  language(): string;
}

/** State sent to the webview. Plain data only; the webview renders it with textContent. */
interface DashboardState {
  type: "state";
  services: Array<Pick<ServiceSnapshot, "id" | "label" | "status">>;
  live: { running: boolean; url?: string; lanEnabled: boolean; lanUrl?: string; qrSvg?: string; tunnelUrl?: string; tunnelQrSvg?: string };
  project?: { typeLabel: string; suggestions: Array<{ key: ExtensionKey; label: string }> };
  runtimes?: string;
  doctor?: string;
  lang: string;
  strings: Record<string, string>;
}

/** Literal l10n.t calls (not a lookup table) so every string is found when translating. */
function projectTypeLabel(type: ProjectType): string {
  switch (type) {
    case "static":
      return t("Static site (HTML/CSS/JS)");
    case "php":
      return t("PHP project");
    case "cms":
      return t("CMS site (PHP + database)");
    case "laravel":
      return t("Laravel app");
    case "node":
      return t("Node.js project");
    case "python":
      return t("Python project");
    default:
      return t("Unknown project type");
  }
}

/**
 * Sidebar dashboard. The HTML is set once; updates are sent with postMessage, so the view
 * doesn't flicker and keyboard focus is kept. Strict CSP: no remote content, nonce-only script.
 */
export class DashboardViewProvider implements vscode.WebviewViewProvider {
  static readonly viewId = "stackfizz.dashboard";
  private view: vscode.WebviewView | undefined;
  /** Forwarded address the user pasted for "Preview from anywhere"; forgotten when the Live Server stops. */
  private tunnelUrl: string | undefined;

  constructor(
    private readonly registry: ServiceRegistry,
    private readonly live: LiveServerService,
    private readonly handlers: DashboardHandlers,
    private readonly extras: DashboardExtras,
  ) {
    registry.onDidChange(() => void this.push());
    live.onDidChangeStatus(() => void this.push());
  }

  refresh(): void {
    void this.push();
  }

  /** Shows the forwarded address and its QR code. Pass only a value checked by tunnelUrl(). */
  setTunnelUrl(url: string): void {
    this.tunnelUrl = url;
    void this.push();
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, enableCommandUris: false, localResourceRoots: [] };
    view.webview.html = this.html(view.webview);
    view.webview.onDidReceiveMessage((msg: unknown) => void this.onMessage(msg));
    view.onDidChangeVisibility(() => view.visible && void this.push());
  }

  private async onMessage(msg: unknown): Promise<void> {
    const parsed = parseDashboardMessage(msg);
    if (!parsed) return;
    const { type, id } = parsed;
    // ids must also be registered services or known extension keys.
    const serviceId = id && this.registry.get(id) ? id : undefined;
    const extKey = id && Object.hasOwn(EXTENSION_IDS, id) ? (id as ExtensionKey) : undefined;
    switch (type) {
      case "addExtension":
        if (extKey) await this.handlers.addExtension(extKey);
        return;
      case "ready":
        return this.push();
      case "start":
        if (serviceId) await this.handlers.start(serviceId);
        return;
      case "stop":
        if (serviceId) await this.handlers.stop(serviceId);
        return;
      case "openLive":
        return this.live.openInBrowser();
      case "toggleLan":
        await vscode.commands.executeCommand("stackfizz.liveServer.toggleLan");
        return;
      case "shareAnywhere":
        await vscode.commands.executeCommand("stackfizz.liveServer.shareAnywhere");
        return;
      case "showLogs":
      case "runDoctor":
      case "createConfig":
      case "showPorts":
      case "startAll":
      case "stopAll":
      case "removeRuntimes": {
        const command = {
          showLogs: "stackfizz.logs.show",
          runDoctor: "stackfizz.doctor",
          createConfig: "stackfizz.config.create",
          showPorts: "stackfizz.ports.show",
          startAll: "stackfizz.startAll",
          stopAll: "stackfizz.stopAll",
          removeRuntimes: "stackfizz.runtimes.remove",
        }[type];
        await vscode.commands.executeCommand(command);
        return;
      }
      default:
        return;
    }
  }

  private async push(): Promise<void> {
    const status = this.live.status();
    if (status.state === "stopped" || status.state === "error") this.tunnelUrl = undefined;
    if (!this.view?.visible) return;
    const lanUrl = this.live.lanEnabled ? this.live.lanUrl : undefined;
    const live: DashboardState["live"] = { running: status.state === "running", lanEnabled: this.live.lanEnabled };
    const qr = (text: string) => QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    if (status.url) live.url = status.url;
    if (lanUrl) {
      live.lanUrl = lanUrl;
      live.qrSvg = await qr(lanUrl);
    }
    if (live.running && this.tunnelUrl) {
      live.tunnelUrl = this.tunnelUrl;
      live.tunnelQrSvg = await qr(this.tunnelUrl);
    }
    const state: DashboardState = {
      type: "state",
      services: this.registry.snapshot().map(({ id, label, status }) => ({ id, label, status })),
      live,
      lang: this.extras.language(),
      strings: {
        startAll: t("Start all"),
        stopAll: t("Stop all"),
        project: t("This project"),
        addMore: t("These Stackfizz extensions would help:"),
        add: t("Add"),
        runtimes: t("Downloaded runtimes"),
        remove: t("Remove"),
        services: t("Services"),
        noServices: t("No services yet. Install more Stackfizz extensions to add PHP, databases and mail."),
        start: t("Start"),
        stop: t("Stop"),
        liveServer: t("Live Server"),
        liveStopped: t("Preview this folder with auto-reload."),
        open: t("Open in browser"),
        phone: t("Phone preview"),
        lanOn: t("Turn off phone preview"),
        lanOff: t("Turn on phone preview"),
        lanWarning: t("Anyone on this Wi-Fi can open this site while phone preview is on."),
        lanNoAddress: t("No network address found. Connect to Wi-Fi or Ethernet."),
        lanHint: t("Scan with your phone (same Wi-Fi):"),
        anywhere: t("Preview from anywhere (private link)"),
        anywhereHint: t("Works on mobile data too. Only someone signed in to your GitHub account can open the link."),
        tunnelHint: t("Scan with your phone (any network). Sign in with the same GitHub account:"),
        tools: t("Tools"),
        doctor: t("Run Doctor"),
        ports: t("Show ports in use"),
        logs: t("Show logs"),
        config: t("Create .stackfizz.json"),
        running: t("running"),
        stopped: t("stopped"),
        starting: t("starting"),
        stopping: t("stopping"),
        error: t("needs attention"),
      },
    };
    const [project, bytes] = await Promise.all([this.extras.project().catch(() => undefined), this.extras.runtimesBytes()]);
    if (project) {
      state.project = { typeLabel: projectTypeLabel(project.type), suggestions: project.suggestions };
    }
    if (bytes > 0) state.runtimes = formatBytes(bytes);
    const doctor = this.extras.doctor();
    if (doctor) {
      state.doctor =
        doctor.error + doctor.warning + doctor.info === 0
          ? t("Last check: no problems")
          : t("Last check: {0} problem(s), {1} warning(s), {2} note(s)", doctor.error, doctor.warning, doctor.info);
    }
    if (!this.view?.visible) return;
    await this.view.webview.postMessage(state);
  }

  private html(webview: vscode.Webview): string {
    const nonce = randomBytes(16).toString("base64");
    const csp = [
      "default-src 'none'",
      `style-src 'nonce-${nonce}'`,
      `script-src 'nonce-${nonce}'`,
      `img-src ${webview.cspSource}`,
    ].join("; ");

    return `<!DOCTYPE html>
<html lang="${this.extras.language()}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style nonce="${nonce}">
  body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); padding: 4px 8px 16px; }
  h2 { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--vscode-descriptionForeground); margin: 16px 0 8px; }
  ul { list-style: none; padding: 0; margin: 0; }
  li { display: flex; align-items: center; gap: 8px; padding: 4px 0; min-height: 24px; }
  .label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .state { color: var(--vscode-descriptionForeground); font-size: 12px; }
  .msg { color: var(--vscode-descriptionForeground); font-size: 12px; margin: 0 0 6px 16px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--vscode-disabledForeground); }
  .dot.running { background: var(--vscode-testing-iconPassed); }
  .dot.error { background: var(--vscode-testing-iconFailed); }
  .dot.starting, .dot.stopping { background: var(--vscode-testing-iconQueued); }
  .empty, .hint { color: var(--vscode-descriptionForeground); }
  button { font: inherit; padding: 4px 10px; border: 1px solid var(--vscode-button-border, transparent); border-radius: 2px; cursor: pointer;
    color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  button.primary { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button.wide { width: 100%; margin-top: 6px; }
  button:hover { filter: brightness(1.1); }
  button:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
  button.link { background: none; border: none; padding: 0; text-align: left; color: var(--vscode-textLink-foreground); word-break: break-all; }
  button.link:hover { text-decoration: underline; filter: none; }
  .card { border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); border-radius: 4px; padding: 10px; }
  .warn { color: var(--vscode-editorWarning-foreground); font-size: 12px; margin: 8px 0; }
  .qr { background: #fff; padding: 8px; border-radius: 4px; width: 160px; margin: 6px 0; }
  .qr svg { display: block; width: 100%; height: auto; }
  .row { display: flex; gap: 6px; margin-top: 6px; }
  .row button { flex: 1; }
  .meta { color: var(--vscode-descriptionForeground); font-size: 12px; margin: 4px 0 0; }
  h3 { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--vscode-descriptionForeground); margin: 16px 0 8px; }
  /* High contrast themes: give the status dot an outline so it isn't colour-only noise. */
  .dot { border: 1px solid var(--vscode-contrastBorder, transparent); }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
</head>
<body>
  <h2 id="h-live"></h2>
  <div class="card" id="live"></div>
  <h2 id="h-services"></h2>
  <ul id="services"></ul>
  <div id="bulk" class="row"></div>
  <section id="project-section" hidden>
    <h2 id="h-project"></h2>
    <div id="project"></div>
  </section>
  <h2 id="h-tools"></h2>
  <div id="tools"></div>
  <div id="announce" class="sr-only" role="status" aria-live="polite"></div>
<script nonce="${nonce}">
(() => {
  const vscode = acquireVsCodeApi();
  const $ = (id) => document.getElementById(id);
  const post = (type, id) => vscode.postMessage(id ? { type, id } : { type });
  function el(tag, props = {}, text) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "onclick") node.addEventListener("click", v);
      else node.setAttribute(k, v);
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }
  // data-key survives re-renders, so keyboard focus can be put back on the "same" button
  // (Start and Stop for one service share a key, because one replaces the other).
  function button(text, type, opts = {}) {
    const key = opts.key || type + ":" + (opts.id || "");
    return el("button", { class: opts.cls || "", "data-key": key, onclick: () => post(type, opts.id), ...(opts.label ? { "aria-label": opts.label } : {}) }, text);
  }
  function qrBox(svgText, label) {
    const box = el("div", { class: "qr", role: "img", "aria-label": label });
    const svg = new DOMParser().parseFromString(svgText || "", "image/svg+xml").documentElement;
    if (svg && svg.nodeName === "svg") box.append(document.importNode(svg, true));
    return box;
  }
  let previous = new Map();
  function announce(s) {
    const t = s.strings;
    const changes = [];
    const now = new Map(s.services.map((svc) => [svc.id, svc.status.state]));
    for (const svc of s.services) {
      const before = previous.get(svc.id);
      if (before && before !== svc.status.state) changes.push(svc.label + ": " + (t[svc.status.state] || svc.status.state));
    }
    previous = now;
    if (changes.length) $("announce").textContent = changes.join(". ");
  }
  function render(s) {
    document.documentElement.lang = s.lang;
    const focusKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : undefined;
    draw(s);
    announce(s);
    if (focusKey) {
      const again = document.querySelector('[data-key="' + CSS.escape(focusKey) + '"]');
      if (again) again.focus();
    }
  }
  function draw(s) {
    const t = s.strings;
    $("h-live").textContent = t.liveServer;
    $("h-services").textContent = t.services;
    $("h-tools").textContent = t.tools;

    const live = $("live");
    live.replaceChildren();
    if (s.live.running && s.live.url) {
      live.append(el("button", { class: "link", title: t.open, "aria-label": t.open + ": " + s.live.url, "data-key": "openLive", onclick: () => post("openLive") }, s.live.url));
      live.append(button(t.stop, "stop", { cls: "wide", id: "core.live-server", key: "live:toggle" }));
    } else {
      live.append(el("div", { class: "hint" }, t.liveStopped));
      live.append(button(t.start, "start", { cls: "primary wide", id: "core.live-server", key: "live:toggle" }));
    }
    live.append(el("h3", {}, t.phone));
    if (s.live.lanEnabled) {
      live.append(el("div", { class: "warn" }, t.lanWarning));
      if (s.live.running && s.live.lanUrl) {
        live.append(el("div", { class: "hint" }, t.lanHint), qrBox(s.live.qrSvg, s.live.lanUrl), el("div", {}, s.live.lanUrl));
      } else if (s.live.running) {
        live.append(el("div", { class: "hint" }, t.lanNoAddress));
      }
      live.append(button(t.lanOn, "toggleLan", { cls: "wide", key: "lan" }));
    } else {
      live.append(button(t.lanOff, "toggleLan", { cls: "wide", key: "lan" }));
    }
    if (s.live.running) {
      live.append(button(t.anywhere, "shareAnywhere", { cls: "wide", key: "anywhere" }));
      live.append(el("div", { class: "hint" }, t.anywhereHint));
      if (s.live.tunnelUrl) live.append(el("div", { class: "hint" }, t.tunnelHint), qrBox(s.live.tunnelQrSvg, s.live.tunnelUrl), el("div", {}, s.live.tunnelUrl));
    }

    const list = $("services");
    list.replaceChildren();
    if (!s.services.length) list.append(el("li", { class: "empty" }, t.noServices));
    for (const svc of s.services) {
      const st = svc.status.state;
      const li = el("li");
      li.append(el("span", { class: "dot " + st, "aria-hidden": "true" }));
      li.append(el("span", { class: "label" }, svc.label));
      li.append(el("span", { class: "state" }, (t[st] || st) + (svc.status.port ? " · " + svc.status.port : "")));
      const running = st === "running" || st === "starting";
      li.append(button(running ? t.stop : t.start, running ? "stop" : "start", { id: svc.id, key: "svc:" + svc.id, label: (running ? t.stop : t.start) + " " + svc.label }));
      list.append(li);
      if (svc.status.message) list.append(el("li", { class: "msg" }, svc.status.message));
    }

    const bulk = $("bulk");
    bulk.replaceChildren();
    if (s.services.length > 1) bulk.append(button(t.startAll, "startAll"), button(t.stopAll, "stopAll"));

    const section = $("project-section");
    section.hidden = !s.project;
    if (s.project) {
      $("h-project").textContent = t.project;
      const project = $("project");
      project.replaceChildren(el("div", {}, s.project.typeLabel));
      if (s.project.suggestions.length) {
        project.append(el("div", { class: "meta" }, t.addMore));
        const ul = el("ul");
        for (const sug of s.project.suggestions) {
          const li = el("li");
          li.append(el("span", { class: "label" }, sug.label));
          li.append(button(t.add, "addExtension", { id: sug.key, label: t.add + " " + sug.label }));
          ul.append(li);
        }
        project.append(ul);
      }
    }

    const tools = $("tools");
    tools.replaceChildren(button(t.doctor, "runDoctor", { cls: "wide" }));
    if (s.doctor) tools.append(el("div", { class: "meta" }, s.doctor));
    tools.append(
      button(t.ports, "showPorts", { cls: "wide" }),
      button(t.logs, "showLogs", { cls: "wide" }),
      button(t.config, "createConfig", { cls: "wide" }),
    );
    if (s.runtimes) {
      const li = el("li");
      li.append(el("span", { class: "label" }, t.runtimes + ": " + s.runtimes));
      li.append(button(t.remove, "removeRuntimes", { label: t.remove + " " + t.runtimes }));
      const ul = el("ul");
      ul.append(li);
      tools.append(ul);
    }
  }
  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (msg && msg.type === "state") render(msg);
  });
  post("ready");
})();
</script>
</body>
</html>`;
  }
}
