import * as vscode from "vscode";
import { applyForm, settingsMessage, type FormValues } from "../lib/settings";
import { DEFAULT_LIMITS } from "../lib/phpIni";
import { DEFAULT_PHP, PHP_VERSIONS } from "../lib/versions";
import { page } from "./webview";

const t = vscode.l10n.t;
const CONFIG_FILE = ".stackfizz.json";

/** What the form shows as placeholders: the values used when a field is empty. */
export interface FormDefaults {
  domain: string;
  root: string;
  port: number;
}

/**
 * Site Settings (docs/PLAN.md feature 2): one form per folder. Writes .stackfizz.json and the PHP
 * limits only when the user clicks Save; never secrets or program paths.
 */
export async function openSettings(folder: vscode.WorkspaceFolder, defaults: FormDefaults, onSaved: () => Promise<void>): Promise<void> {
  const panel = vscode.window.createWebviewPanel("devstack.web.settings", t("Site Settings: {0}", folder.name), vscode.ViewColumn.Active, {
    enableScripts: true,
    localResourceRoots: [],
  });
  panel.webview.html = page(panel.webview, vscode.env.language, CSS, SCRIPT);
  const uri = vscode.Uri.joinPath(folder.uri, CONFIG_FILE);

  const readExisting = async (): Promise<Record<string, unknown>> => {
    try {
      const json: unknown = JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(uri)));
      return typeof json === "object" && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  const send = async () => {
    const existing = await readExisting();
    const web = (typeof existing.web === "object" && existing.web) || {};
    const c = vscode.workspace.getConfiguration("devstack.web", folder.uri);
    const limit = (key: keyof typeof DEFAULT_LIMITS) => {
      const value = c.inspect(key)?.workspaceFolderValue ?? c.inspect(key)?.workspaceValue;
      return value === undefined ? "" : String(value);
    };
    const values: FormValues = {
      php: typeof existing.php === "string" ? existing.php : "",
      root: str((web as Record<string, unknown>).root),
      domain: str((web as Record<string, unknown>).domain),
      port: str((web as Record<string, unknown>).port),
      memoryLimit: limit("memoryLimit"),
      uploadMaxFilesize: limit("uploadMaxFilesize"),
      postMaxSize: limit("postMaxSize"),
      maxExecutionTime: limit("maxExecutionTime"),
    };
    const defaultPhp = c.get<string>("defaultPhp", DEFAULT_PHP);
    await panel.webview.postMessage({
      type: "state",
      values,
      versions: Object.keys(PHP_VERSIONS),
      placeholders: { root: defaults.root, domain: defaults.domain, port: String(defaults.port), ...DEFAULT_LIMITS, maxExecutionTime: String(DEFAULT_LIMITS.maxExecutionTime) },
      text: {
        title: t("Site Settings: {0}", folder.name),
        intro: t("Leave a field empty to use the default shown in it. Saved to {0} (share it with your team) and this workspace's settings.", CONFIG_FILE),
        site: t("Site"),
        limits: t("PHP limits"),
        php: t("PHP version"),
        phpDefault: t("Default ({0})", defaultPhp),
        root: t("Document root"),
        rootHint: t("Folder inside the project that the browser sees, like public."),
        domain: t("Domain"),
        domainHint: t("Must end in .localhost so it works without editing the hosts file."),
        port: t("Port"),
        portHint: t("If it's busy, the next free port is used."),
        memoryLimit: t("Memory limit"),
        uploadMaxFilesize: t("Largest upload"),
        postMaxSize: t("Largest form post"),
        maxExecutionTime: t("Time limit (seconds)"),
        sizeHint: t("Like 256M or 1G."),
        save: t("Save"),
        saved: t("Saved."),
      },
    });
  };

  const messages: Record<keyof FormValues, string> = {
    php: t("Choose one of the listed versions."),
    root: t("Use a folder inside the project, like public."),
    domain: t("Use a name that ends in .localhost, like myapp.localhost."),
    port: t("Use a port from 1024 to 65535."),
    memoryLimit: t("Use a size like 256M, 1G or -1 (no limit)."),
    uploadMaxFilesize: t("Use a size like 64M or 1G."),
    postMaxSize: t("Use a size like 64M or 1G."),
    maxExecutionTime: t("Use whole seconds, 0 for no limit."),
  };

  panel.webview.onDidReceiveMessage(async (raw: unknown) => {
    const m = settingsMessage.safeParse(raw);
    if (!m.success) return;
    if (m.data.type === "ready") return send();
    const result = applyForm(await readExisting(), m.data.values, messages);
    if (!result.ok) {
      await panel.webview.postMessage({ type: "errors", errors: result.errors });
      return;
    }
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(result.config, null, 2) + "\n"));
    const c = vscode.workspace.getConfiguration("devstack.web", folder.uri);
    for (const key of Object.keys(DEFAULT_LIMITS) as Array<keyof typeof DEFAULT_LIMITS>) {
      if (c.inspect(key)?.workspaceFolderValue !== result.limits[key]) await c.update(key, result.limits[key], vscode.ConfigurationTarget.WorkspaceFolder);
    }
    await panel.webview.postMessage({ type: "saved" });
    await onSaved();
  });
}

const str = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");

const CSS = `
  main { max-width: 640px; }
  fieldset { border: 1px solid var(--vscode-panel-border, var(--vscode-widget-border, transparent)); padding: 8px 16px 16px; margin: 16px 0; }
  legend { font-weight: 600; padding: 0 4px; }
  label { display: block; margin-top: 12px; font-weight: 600; }
  input, select { font: inherit; width: 100%; box-sizing: border-box; margin-top: 4px; padding: 4px 6px;
    color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); }
  select { color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border-color: var(--vscode-dropdown-border, transparent); }
  input[aria-invalid="true"] { border-color: var(--vscode-inputValidation-errorBorder); }
  .hint, .err { display: block; margin-top: 2px; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
  .bar { display: flex; gap: 12px; align-items: center; }
`;

const SCRIPT = `
let T = {};
const FIELDS = { site: ["php", "root", "domain", "port"], limits: ["memoryLimit", "uploadMaxFilesize", "postMaxSize", "maxExecutionTime"] };
const HINTS = { root: "rootHint", domain: "domainHint", port: "portHint", memoryLimit: "sizeHint", uploadMaxFilesize: "sizeHint", postMaxSize: "sizeHint" };
function field(name, m) {
  const id = "f-" + name;
  const hintId = id + "-hint", errId = id + "-err";
  let input;
  if (name === "php") {
    input = el("select", { id, name });
    input.append(el("option", { value: "" }, T.phpDefault));
    for (const v of m.versions) input.append(el("option", { value: v }, v));
    input.value = m.values.php;
  } else {
    input = el("input", { id, name, type: "text", inputmode: name === "port" || name === "maxExecutionTime" ? "numeric" : undefined, placeholder: m.placeholders[name], spellcheck: "false", autocomplete: "off" });
    input.value = m.values[name];
  }
  input.setAttribute("aria-describedby", (HINTS[name] ? hintId + " " : "") + errId);
  return el("div", {}, el("label", { for: id }, T[name]), input,
    HINTS[name] ? el("span", { id: hintId, class: "hint muted" }, T[HINTS[name]]) : undefined,
    el("span", { id: errId, class: "err error", role: "alert" }));
}
window.addEventListener("message", (event) => {
  const m = event.data;
  if (!m) return;
  if (m.type === "state") {
    T = m.text;
    const form = el("form", { novalidate: true });
    form.append(el("h1", {}, T.title), el("p", { class: "muted" }, T.intro));
    for (const [group, names] of Object.entries(FIELDS)) {
      const fs = el("fieldset", {}, el("legend", {}, T[group]));
      const row = el("div", { class: "row" });
      for (const n of names) row.append(field(n, m));
      fs.append(row);
      form.append(fs);
    }
    const status = el("span", { id: "status", class: "muted", role: "status" });
    form.append(el("div", { class: "bar" }, el("button", { type: "submit" }, T.save), status));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const values = {};
      for (const n of [...FIELDS.site, ...FIELDS.limits]) values[n] = form.elements[n].value;
      for (const n of Object.keys(values)) { form.elements[n].removeAttribute("aria-invalid"); document.getElementById("f-" + n + "-err").textContent = ""; }
      status.textContent = "";
      vscode.postMessage({ type: "save", values });
    });
    document.getElementById("app").replaceChildren(form);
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
  } else if (m.type === "saved") {
    document.getElementById("status").textContent = T.saved;
  }
});
`;
