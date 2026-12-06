import * as vscode from "vscode";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, delimiter, join } from "node:path";
import { CoreMissingError, CoreTooOldError, EXTENSION_IDS, getCoreApi, getOptionalApi, type DevStackApi } from "@devstack/api";
import { isAlive } from "../../stackfizz/src/lib/pidFiles";
import { processName } from "../../stackfizz/src/lib/portOwner";
import { SharedCaddy } from "./lib/sharedCaddy";
import { siteDefaults, slug } from "./lib/site";
import { LINKS, PhpSite } from "./vscode/phpSite";
import { openSettings } from "./vscode/settingsPanel";
import { SitesView, type SitesAction } from "./vscode/sitesView";

const t = vscode.l10n.t;
const EXTENSION_ID = "devstash.stackfizz-php";

const sites = new Map<string, PhpSite>();

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  let core: DevStackApi | undefined;
  const storage = context.globalStorageUri.fsPath;
  const view = new SitesView(
    () => [...sites.values()].map((s) => s.info()),
    (action, id) => act(action, sites.get(id)),
  );

  /** Commands work from the palette (pick a folder), from the view (site id) and from Doctor fixes. */
  const pick = async (id?: unknown): Promise<PhpSite | undefined> => {
    if (!core) {
      void vscode.window.showWarningMessage(t("Stackfizz PHP Server needs Stackfizz. Install or enable it."));
      return undefined;
    }
    if (typeof id === "string" && sites.has(id)) return sites.get(id);
    const all = [...sites.values()];
    if (all.length <= 1) {
      if (!all.length) void vscode.window.showWarningMessage(t("Open a folder first."));
      return all[0];
    }
    const active = vscode.window.activeTextEditor && vscode.workspace.getWorkspaceFolder(vscode.window.activeTextEditor.document.uri);
    const byEditor = active && all.find((s) => s.folder === active);
    if (byEditor) return byEditor;
    const choice = await vscode.window.showQuickPick(
      all.map((s) => ({ label: s.folder.name, description: s.info().url ?? "", site: s })),
      { placeHolder: t("Which site?") },
    );
    return choice?.site;
  };

  const act = async (action: SitesAction, site: PhpSite | undefined): Promise<void> => {
    if (!site) return;
    if (action === "start") await startSite(site);
    else if (action === "stop") await site.stop();
    else if (action === "open") await openSite(site);
    else if (action === "clearCache") await site.clearCache();
    else if (action === "settings") await siteSettings(site);
  };

  const startSite = async (site: PhpSite) => {
    if (site.status().state === "running") return openSite(site);
    const status = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: t("Starting {0}…", site.folder.name) },
      () => site.start(),
    );
    if (status.state === "running" && status.url) {
      const open = t("Open in Browser");
      void vscode.window.showInformationMessage(t("{0} is running at {1}", site.folder.name, status.url), open).then((p) => {
        if (p) void openSite(site);
      });
      void suggestDatabases(context, site);
    } else if (status.state === "error" && status.message) {
      const doctor = t("Run Doctor");
      const logs = t("Show logs");
      // Not awaited: the command returns now, the notification stays until the user picks.
      void vscode.window.showWarningMessage(status.message, doctor, logs).then((p) => {
        if (p === doctor) void vscode.commands.executeCommand("stackfizz.doctor");
        if (p === logs) void vscode.commands.executeCommand("stackfizz.logs.show");
      });
    }
  };

  const openSite = async (site: PhpSite) => {
    const url = site.status().url;
    if (url) await vscode.env.openExternal(vscode.Uri.parse(url));
    else await startSite(site);
  };

  const siteSettings = async (site: PhpSite) => {
    const folder = site.folder.uri.fsPath;
    const info = await core!.project.detect(folder);
    const names = await readdir(folder).catch(() => [] as string[]);
    const hasPublicIndex = await readFile(join(folder, "public", "index.php")).then(() => true, () => false);
    const defaults = siteDefaults(basename(folder), info.type, names, hasPublicIndex);
    const port = vscode.workspace.getConfiguration("devstack.web", site.folder.uri).get<number>("port", 8080);
    await openSettings(site.folder, { ...defaults, port }, async () => {
      if (site.status().state !== "running") return;
      await site.stop();
      await startSite(site);
    });
  };

  // Commands first, so they answer even when Core is missing.
  const commands: Array<[string, (...args: unknown[]) => unknown]> = [
    // Returns the site's status (state, url) so tasks and tests can use the address.
    ["devstack.web.start", async (id) => { const s = await pick(id); if (s) await startSite(s); return s?.status(); }],
    ["devstack.web.stop", async (id) => (await pick(id))?.stop()],
    ["devstack.web.openSite", async (id) => { const s = await pick(id); if (s) await openSite(s); }],
    ["devstack.web.clearCache", async (id) => (await pick(id))?.clearCache()],
    ["devstack.web.siteSettings", async (id) => { const s = await pick(id); if (s) await siteSettings(s); }],
    // Doctor fixes pass a key, never a URL.
    ["devstack.web.openLink", (key) => typeof key === "string" && key in LINKS && vscode.env.openExternal(vscode.Uri.parse(LINKS[key as keyof typeof LINKS]))],
  ];
  for (const [id, handler] of commands) context.subscriptions.push(vscode.commands.registerCommand(id, handler));
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(SitesView.viewId, view));

  try {
    core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
  } catch (error) {
    if (error instanceof CoreTooOldError) {
      const update = t("Update Stackfizz");
      if ((await vscode.window.showWarningMessage(error.message, update)) === update) {
        void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.core);
      }
      return;
    }
    if (error instanceof CoreMissingError) {
      void vscode.window.showWarningMessage(t("Stackfizz PHP Server needs Stackfizz. Install or enable it."));
      return;
    }
    throw error;
  }
  const api = core;

  // "Open log" in the fatal-error bar comes back here: <scheme>://devstash.stackfizz-php/log?site=<id>
  context.subscriptions.push(
    vscode.window.registerUriHandler({
      handleUri: async (uri) => {
        const site = sites.get(new URLSearchParams(uri.query).get("site") ?? "");
        if (uri.path === "/log" && site?.errorLog) await vscode.window.showTextDocument(vscode.Uri.file(site.errorLog), { preview: true });
        else void vscode.commands.executeCommand("stackfizz.logs.show");
      },
    }),
  );

  const pidFile = join(storage, "pids", `${process.pid}.json`);
  const pidsBySite: Record<string, number[]> = {};

  const addFolder = (folder: vscode.WorkspaceFolder) => {
    const many = (vscode.workspace.workspaceFolders?.length ?? 1) > 1;
    let id = many ? `web-server.php.${slug(folder.name)}` : "web-server.php";
    for (let i = 2; [...sites.values()].some((s) => s.id === id); i++) id = `web-server.php.${slug(folder.name)}-${i}`;
    const site = new PhpSite(id, folder, {
      core: api,
      ownerExtensionId: EXTENSION_ID,
      storage,
      onRuntime: (s, php) => {
        // New terminals get this site's PHP first on PATH, with our php.ini (feature 7). With several
        // folders each folder's terminals get their own site's PHP, so sites can't overwrite each other.
        if (!php) return;
        const many = (vscode.workspace.workspaceFolders?.length ?? 1) > 1;
        const env = many ? context.environmentVariableCollection.getScoped({ workspaceFolder: s.folder }) : context.environmentVariableCollection;
        env.description = t("PHP from Stackfizz PHP Server is first on PATH.");
        env.prepend("PATH", (php.binDir ? php.binDir + delimiter : "") + php.dir + delimiter);
        env.replace("PHPRC", php.iniDir);
      },
      logUrl: (s) => `${vscode.env.uriScheme}://${EXTENSION_ID}/log?site=${encodeURIComponent(s.id)}`,
      trackPids: (s, pids) => {
        if (pids.length) pidsBySite[s.id] = pids;
        else delete pidsBySite[s.id];
        void mkdir(join(storage, "pids"), { recursive: true }).then(() => writeFile(pidFile, JSON.stringify(pidsBySite)));
      },
    });
    sites.set(id, site);
    const subs = [api.registerProvider(site), site.onDidChangeStatus(() => view.refresh())];
    context.subscriptions.push({ dispose: () => subs.forEach((d) => d.dispose()) });
    return site;
  };
  for (const folder of vscode.workspace.workspaceFolders ?? []) if (folder.uri.scheme === "file") addFolder(folder);
  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(async (e) => {
      for (const removed of e.removed) {
        const site = [...sites.values()].find((s) => s.folder.uri.toString() === removed.uri.toString());
        if (site) {
          await site.stop();
          sites.delete(site.id);
        }
      }
      for (const added of e.added) if (added.uri.scheme === "file") addFolder(added);
      view.refresh();
    }),
  );
  view.refresh();

  // Leftovers from a crashed window: PHP processes and Caddy routes. Off the activation path.
  setTimeout(() => {
    void cleanUpOrphans(join(storage, "pids"), api);
    void new SharedCaddy({ dir: join(storage, "caddy"), caddyExe: "", findFreePort: async (p) => p, log: (l) => api.log("php", l) }).cleanUp().catch(() => undefined);
  }, 2000);
}

/** Stops every site this window started; the shared Caddy stops with the last site of all windows. */
export async function deactivate(): Promise<void> {
  await Promise.all([...sites.values()].map((s) => s.stop().catch(() => undefined)));
}

/** CMS or Laravel without Stackfizz Databases: say once that it can run the database too (feature 10). */
async function suggestDatabases(context: vscode.ExtensionContext, site: PhpSite): Promise<void> {
  const key = "databasesHintShown";
  if (context.workspaceState.get<boolean>(key)) return;
  const core = await getCoreApi(vscode.extensions, { minApiVersion: 1 }).catch(() => undefined);
  const type = core && (await core.project.detect(site.folder.uri.fsPath)).type;
  if (type !== "cms" && type !== "laravel") return;
  if (await getOptionalApi(vscode.extensions, "databases")) return;
  await context.workspaceState.update(key, true);
  const install = t("Install Stackfizz Databases");
  const pick = await vscode.window.showInformationMessage(t("This project needs a database. Stackfizz Databases runs MariaDB next to your site, with no separate install."), install);
  if (pick === install) void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.databases);
}

/**
 * PHP processes recorded by windows that are gone (crash, kill). Only processes that are still
 * alive *and* still named php.exe are offered, and only stopped after the user says so (as Core does).
 */
async function cleanUpOrphans(dir: string, core: DevStackApi): Promise<void> {
  const orphans: number[] = [];
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    const owner = Number(name.replace(/\.json$/, ""));
    if (!Number.isInteger(owner) || owner === process.pid || isAlive(owner)) continue;
    const text = await readFile(join(dir, name), "utf8").catch(() => "{}");
    await rm(join(dir, name), { force: true });
    try {
      for (const pids of Object.values(JSON.parse(text) as Record<string, unknown>)) {
        if (!Array.isArray(pids)) continue;
        for (const pid of pids) if (Number.isInteger(pid) && isAlive(pid) && (await processName(pid))?.toLowerCase() === "php.exe") orphans.push(pid);
      }
    } catch {
      // Malformed file: nothing to clean.
    }
  }
  if (!orphans.length) return;
  core.log("php", `PHP processes left by a closed window: ${orphans.join(", ")}`);
  const stop = t("Stop them");
  if ((await vscode.window.showWarningMessage(t("{0} PHP process(es) from a closed VS Code window are still running.", orphans.length), stop, t("Leave running"))) !== stop) return;
  for (const pid of orphans) {
    try {
      process.kill(pid);
    } catch {
      // Already gone.
    }
  }
}
