import * as vscode from "vscode";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  API_VERSION,
  EXTENSION_IDS,
  type DevStackApi,
  type ExtensionKey,
  type ProjectInfo,
  type ServiceContext,
  type ServiceSnapshot,
} from "@devstack/api";
import { CONFIG_FILE, parseConfig } from "./lib/config";
import { bundleTranslator, isLanguage, setTranslator, t, type Translate } from "./lib/i18n";
import { currentPlatform } from "./lib/manifest";
import { findOrphans, isAlive, PidStore } from "./lib/pidFiles";
import { ConsentDeclinedError } from "./lib/runtimes";
import { CLOUDFLARED } from "./lib/tunnel";
import { processName } from "./lib/portOwner";
import { portsApi } from "./lib/ports";
import { detectFromFiles, shouldSuggestPhpServer } from "./lib/project";
import { ServiceRegistry } from "./lib/registry";
import { DashboardViewProvider, type DashboardExtras } from "./vscode/dashboard";
import { runDoctorCommand, type DoctorSummary } from "./vscode/doctorView";
import { LiveServerService } from "./vscode/liveServerService";
import { showPorts } from "./vscode/portsView";
import { RuntimeManager } from "./vscode/runtimeManager";

/** Names shown next to "Add" buttons in the dashboard. */
const EXTENSION_LABELS: Record<ExtensionKey, string> = {
  core: "Core",
  webServer: "PHP Server",
  databases: "Databases",
  mailShare: "Mail & Share",
  aiAgents: "AI Agents",
  utilities: "Utilities",
  containerTemplates: "Container Templates",
  themeFonts: "Theme & Fonts",
};

/** Sister extensions that are on the Marketplace. Only these are suggested ("Add" would open an empty page otherwise). */
const PUBLISHED: ReadonlySet<ExtensionKey> = new Set<ExtensionKey>(["webServer"]);

let liveServer: LiveServerService | undefined;
let registry: ServiceRegistry | undefined;

/**
 * "stackfizz.language": "auto" follows VS Code's display language (vscode.l10n); any other value
 * loads our own bundle, so languages without a VS Code language pack (Hindi) still work.
 * Returns the language now in use, for the webview's lang attribute.
 */
const vscodeTranslator: Translate = (message, ...args) => vscode.l10n.t(message, ...args);

function applyLanguage(context: vscode.ExtensionContext): string {
  const chosen = vscode.workspace.getConfiguration("stackfizz").get<string>("language", "auto");
  if (!isLanguage(chosen)) {
    setTranslator(vscodeTranslator);
    return vscode.env.language;
  }
  if (chosen === "en") {
    setTranslator(undefined);
    return "en";
  }
  try {
    // Small JSON shipped inside the extension; reading it synchronously costs well under a millisecond.
    const path = join(context.extensionPath, "l10n", `bundle.l10n.${chosen}.json`);
    setTranslator(bundleTranslator(JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>));
    return chosen;
  } catch {
    setTranslator(vscodeTranslator);
    return vscode.env.language;
  }
}

export function activate(context: vscode.ExtensionContext): DevStackApi {
  let language = applyLanguage(context);
  const services = new ServiceRegistry();
  registry = services;
  const output = vscode.window.createOutputChannel("Stackfizz", { log: true });
  const log = (source: string, line: string) => output.info(`[${source}] ${line}`);
  context.subscriptions.push(output, { dispose: () => services.dispose() });

  const readConfig = async (folder: string) => {
    const text = await readFile(join(folder, CONFIG_FILE), "utf8").catch(() => undefined);
    if (text === undefined) return undefined;
    const result = parseConfig(text);
    if (!result.ok) {
      output.error(`${CONFIG_FILE} has problems:\n  ${result.errors.join("\n  ")}`);
      void vscode.window
        .showWarningMessage(t("{0} has problems. Defaults are used until it's fixed.", CONFIG_FILE), t("Show details"))
        .then((pick) => pick && output.show());
      return undefined;
    }
    return result.config;
  };

  const detectProject = async (folder: string): Promise<ProjectInfo> => {
    const names = await readdir(folder).catch(() => [] as string[]);
    const { type, suggested } = detectFromFiles(names);
    return { folder, type, hasConfig: names.includes(CONFIG_FILE), suggestedExtensions: suggested };
  };

  /** Builds the context a service gets when it starts. Returns undefined when no folder is open. */
  const makeContext = async (): Promise<ServiceContext | undefined> => {
    const folder = vscode.window.activeTextEditor
      ? vscode.workspace.getWorkspaceFolder(vscode.window.activeTextEditor.document.uri)
      : vscode.workspace.workspaceFolders?.[0];
    const target = folder ?? vscode.workspace.workspaceFolders?.[0];
    if (!target) {
      void vscode.window.showWarningMessage(t("Open a folder first."));
      return undefined;
    }
    return {
      workspaceFolder: target.uri.fsPath,
      config: await readConfig(target.uri.fsPath),
      log: (line) => log("service", line),
      signal: new AbortController().signal,
    };
  };

  /** Restricted Mode: services never start in an untrusted workspace (docs/SECURITY-PLAN.md T1). */
  const requireTrust = (): boolean => {
    if (vscode.workspace.isTrusted) return true;
    const manage = t("Manage Workspace Trust");
    void vscode.window
      .showWarningMessage(t("Stackfizz can't start services in Restricted Mode. Trust this folder only if you trust its author."), manage)
      .then((pick) => pick && vscode.commands.executeCommand("workbench.trust.manage"));
    return false;
  };

  const startService = async (id: string) => {
    if (!requireTrust()) return;
    const provider = services.get(id);
    const ctx = await makeContext();
    if (!provider || !ctx) return;
    const status = await provider.start(ctx).catch((error: Error) => ({ state: "error" as const, message: error.message }));
    if (status.state === "error" && status.message) {
      const pick = await vscode.window.showWarningMessage(status.message, t("Show logs"));
      if (pick) output.show();
    } else if (status.message) {
      void vscode.window.showInformationMessage(status.message);
    }
  };
  const stopService = async (id: string) => services.get(id)?.stop();

  const startAll = async () => {
    if (!requireTrust()) return;
    const stopped = services.snapshot().filter((s) => s.status.state === "stopped" || s.status.state === "error");
    if (!stopped.length) {
      void vscode.window.showInformationMessage(t("Every service is already running."));
      return;
    }
    // One at a time: services often depend on each other (database before web server) and share port checks.
    for (const p of stopped) await startService(p.id);
  };
  const stopAll = async () => {
    await Promise.all(services.all().map((p) => p.stop().catch((e: Error) => log("core", `Stopping ${p.id} failed: ${e.message}`))));
  };

  // Runtime manager
  const runtimes = new RuntimeManager(context, (line) => log("runtimes", line));
  context.subscriptions.push(runtimes);

  // Built-in Live Server
  liveServer = new LiveServerService((line) => log("live-server", line));
  context.subscriptions.push(services.register(liveServer), liveServer);

  // PID files: remember processes services report, so a crash doesn't leave them running unnoticed.
  const pids = new PidStore(vscode.Uri.joinPath(context.globalStorageUri, "pids").fsPath);
  const tracked = new Map<string, number>();
  const trackPids = (snapshot: ServiceSnapshot[]) => {
    for (const s of snapshot) {
      const pid = s.status.state === "running" ? s.status.pid : undefined;
      if (pid && pid !== process.pid && tracked.get(s.id) !== pid) {
        tracked.set(s.id, pid);
        void processName(pid).then((name) =>
          pids.write({ serviceId: s.id, pid, startedAt: new Date().toISOString(), ...(name ? { processName: name } : {}) }),
        );
      } else if (!pid && tracked.has(s.id)) {
        tracked.delete(s.id);
        void pids.remove(s.id);
      }
    }
    for (const id of tracked.keys()) {
      if (!snapshot.some((s) => s.id === id)) {
        tracked.delete(id);
        void pids.remove(id);
      }
    }
  };
  services.onDidChange(trackPids);
  void cleanUpOrphans(pids, log);

  // Dashboard
  let doctorSummary: DoctorSummary | undefined;
  const extras: DashboardExtras = {
    project: async () => {
      const folder = vscode.workspace.workspaceFolders?.[0];
      // Core runs where the code is (extensionKind "workspace"), so remote folders are on this file system too.
      if (!folder || !["file", "vscode-remote"].includes(folder.uri.scheme)) return undefined;
      const info = await detectProject(folder.uri.fsPath);
      return {
        type: info.type,
        hasConfig: info.hasConfig,
        suggestions: info.suggestedExtensions
          .filter((key) => PUBLISHED.has(key) && !vscode.extensions.getExtension(EXTENSION_IDS[key]))
          .map((key) => ({ key, label: EXTENSION_LABELS[key] })),
      };
    },
    runtimesBytes: () => runtimes.totalSize().catch(() => 0),
    doctor: () => doctorSummary,
    language: () => language,
  };
  const dashboard = new DashboardViewProvider(
    services,
    liveServer,
    {
      start: startService,
      stop: stopService,
      addExtension: async (key) => {
        await vscode.commands.executeCommand("extension.open", EXTENSION_IDS[key]);
      },
    },
    extras,
  );
  runtimes.onDidChange(() => dashboard.refresh());
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(DashboardViewProvider.viewId, dashboard));

  // Status bar: one item for the whole suite.
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.command = "stackfizz.openDashboard";
  const updateStatus = () => {
    const running = services.snapshot().filter((s) => s.status.state === "running").length;
    status.text = `$(server) ${running}`;
    status.tooltip = t("Stackfizz: {0} service(s) running. Click to open the dashboard.", running);
    status.show();
  };
  services.onDidChange(updateStatus);
  updateStatus();
  context.subscriptions.push(status);

  // Switching "Stackfizz: Language" applies at once: no reload needed for Stackfizz's own text.
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration("stackfizz.language")) return;
      language = applyLanguage(context);
      updateStatus();
      dashboard.refresh();
    }),
  );

  const runDoctor = async () => {
    doctorSummary = await runDoctorCommand({ registry: services, output, readConfig, runtimesSize: () => runtimes.totalSize() });
    dashboard.refresh();
  };

  const commands: Array<[string, (...args: unknown[]) => unknown]> = [
    ["stackfizz.openDashboard", () => vscode.commands.executeCommand("workbench.view.extension.stackfizz")],
    ["stackfizz.liveServer.start", () => startService("core.live-server")],
    ["stackfizz.liveServer.stop", () => stopService("core.live-server")],
    ["stackfizz.liveServer.toggleLan", () => toggleLan()],
    ["stackfizz.liveServer.shareAnywhere", async () => {
      if (liveServer?.status().state !== "running") await startService("core.live-server");
      await shareAnywhere(context, runtimes);
    }],
    ["stackfizz.doctor", runDoctor],
    ["stackfizz.ports.show", () => showPorts(services)],
    ["stackfizz.logs.show", () => output.show()],
    ["stackfizz.startAll", startAll],
    ["stackfizz.stopAll", stopAll],
    ["stackfizz.runtimes.remove", () => runtimes.removeAll()],
    ["stackfizz.config.create", () => createConfig()],
  ];
  for (const [id, handler] of commands) context.subscriptions.push(vscode.commands.registerCommand(id, handler));

  const api: DevStackApi = {
    apiVersion: API_VERSION,
    registerProvider: (provider) => {
      if (!vscode.workspace.isTrusted) {
        output.warn(`Service "${provider.id}" registered in Restricted Mode: starting services is disabled.`);
      }
      return services.register(provider);
    },
    getServices: () => services.snapshot(),
    onDidChangeServices: services.onDidChange,
    ports: portsApi,
    runtimes: {
      ensure: (spec, options) => {
        if (!vscode.workspace.isTrusted) return Promise.reject(new Error("Runtimes can't be downloaded in Restricted Mode."));
        return runtimes.ensure(spec, options);
      },
      installed: () => runtimes.installed(),
    },
    project: { detect: detectProject, readConfig },
    log,
  };

  // Off the activation path: reads the folder after activate() has returned.
  setTimeout(() => void suggestPhpServer(context, detectProject), 0);

  output.info(`Stackfizz activated (API v${API_VERSION}, id ${EXTENSION_IDS.core}).`);
  return api;
}

/** Stops every service when VS Code closes, so nothing keeps a port open. */
export async function deactivate(): Promise<void> {
  await Promise.all((registry?.all() ?? []).map((p) => p.stop().catch(() => undefined)));
}

/**
 * One-time hint in a PHP, Laravel or CMS project when PHP Server isn't installed: once per workspace,
 * and never again anywhere after "Don't show again".
 */
async function suggestPhpServer(context: vscode.ExtensionContext, detect: (folder: string) => Promise<ProjectInfo>): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder || !["file", "vscode-remote"].includes(folder.uri.scheme)) return;
  const shownKey = "phpServerHintShown";
  const neverKey = "phpServerHintNever";
  const shownBefore = !!context.workspaceState.get<boolean>(shownKey) || !!context.globalState.get<boolean>(neverKey);
  if (shownBefore) return;
  const { type } = await detect(folder.uri.fsPath);
  const installed = !!vscode.extensions.getExtension(EXTENSION_IDS.webServer);
  if (!shouldSuggestPhpServer(type, { published: PUBLISHED.has("webServer"), installed, shownBefore })) return;
  await context.workspaceState.update(shownKey, true);
  const install = t("Install PHP Server");
  const never = t("Don't show again");
  const pick = await vscode.window.showInformationMessage(
    t("This is a PHP project. Stackfizz PHP Server runs it with one click: no XAMPP, no setup."),
    install,
    never,
  );
  if (pick === install) void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.webServer);
  if (pick === never) await context.globalState.update(neverKey, true);
}

/**
 * Processes left running by a crashed session. Only those still alive *with the same program name*
 * are offered for stopping, and only after the user says so.
 */
async function cleanUpOrphans(pids: PidStore, log: (source: string, line: string) => void): Promise<void> {
  const records = await pids.list();
  if (!records.length) return;
  const orphans = await findOrphans(records, { isAlive, processName: (pid) => processName(pid) });
  for (const r of records) if (!orphans.includes(r)) await pids.remove(r.serviceId);
  if (!orphans.length) return;

  const list = orphans.map((o) => `${o.serviceId} (${o.processName}, PID ${o.pid})`).join(", ");
  log("core", `Found services still running from the last session: ${list}`);
  const stop = t("Stop them");
  const leave = t("Leave running");
  const pick = await vscode.window.showWarningMessage(
    t("{0} service(s) from your last session are still running and may hold ports: {1}", orphans.length, list),
    stop,
    leave,
  );
  if (pick === undefined) return; // Dismissed: ask again next time.
  for (const o of orphans) {
    if (pick === stop) {
      try {
        process.kill(o.pid);
        log("core", `Stopped leftover ${o.serviceId} (PID ${o.pid}).`);
      } catch (error) {
        log("core", `Couldn't stop PID ${o.pid}: ${(error as Error).message}`);
      }
    }
    await pids.remove(o.serviceId);
  }
}

async function toggleLan(): Promise<void> {
  if (!liveServer) return;
  if (!liveServer.lanEnabled) {
    const turnOn = t("Turn on");
    const pick = await vscode.window.showWarningMessage(
      t("Phone preview lets any device on your Wi-Fi open this site until you turn it off or close VS Code. Turn it on?"),
      { modal: true },
      turnOn,
    );
    if (pick !== turnOn) return;
  }
  await liveServer.setLan(!liveServer.lanEnabled);
}

/**
 * "Preview from anywhere": one click opens a Cloudflare Quick Tunnel (no account) to the Live Server,
 * and the dashboard shows the link and a QR code. The server stays on 127.0.0.1; only people with the
 * link's secret key get in (SECURITY-PLAN T8). cloudflared comes from the runtime manifest (T3).
 */
async function shareAnywhere(context: vscode.ExtensionContext, runtimes: RuntimeManager): Promise<void> {
  const platform = currentPlatform();
  if (!liveServer || !platform) return;
  const consentKey = "anywhereConsent";
  if (!context.globalState.get<boolean>(consentKey)) {
    const share = t("Share");
    const pick = await vscode.window.showInformationMessage(
      t("Share this site through Cloudflare?"),
      {
        modal: true,
        detail: t(
          "Stackfizz starts a free Cloudflare Quick Tunnel, without an account. Only people with the link or QR code can open the site. It stops when you click Stop sharing, stop Live Server, or after 60 minutes.",
        ),
      },
      share,
    );
    if (pick !== share) return;
    await context.globalState.update(consentKey, true);
  }
  try {
    const program = await runtimes.ensureFile(CLOUDFLARED);
    const server = liveServer;
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t("Starting a private link…") }, () =>
      server.startSharing(program),
    );
    await vscode.commands.executeCommand("workbench.view.extension.stackfizz");
  } catch (error) {
    if (error instanceof ConsentDeclinedError) return;
    void vscode.window.showErrorMessage(t("Couldn't start Preview from anywhere: {0}", (error as Error).message));
  }
}

async function createConfig(): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    void vscode.window.showWarningMessage(t("Open a folder first."));
    return;
  }
  const uri = vscode.Uri.joinPath(folder.uri, CONFIG_FILE);
  try {
    await vscode.workspace.fs.stat(uri);
    await vscode.window.showTextDocument(uri);
    return;
  } catch {
    // File doesn't exist yet: create it.
  }
  // Core contributes a JSON schema for this file name, so autocomplete works without "$schema".
  const starter = { liveServer: { root: ".", port: 5510 } };
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(starter, null, 2) + "\n"));
  await vscode.window.showTextDocument(uri);
}
