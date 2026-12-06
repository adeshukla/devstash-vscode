import * as vscode from "vscode";
import { CoreMissingError, CoreTooOldError, EXTENSION_IDS, getCoreApi, type DatabasesApi, type DevStackApi } from "@devstack/api";
import { Projects } from "./vscode/projects";
import { LINKS, MySqlService } from "./vscode/service";
import { openServerSettings } from "./vscode/settingsPanel";
import { SidebarView, type SidebarMessage } from "./vscode/sidebarView";
import { openViewer } from "./vscode/viewer";

const t = vscode.l10n.t;
let service: MySqlService | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<DatabasesApi> {
  let core: DevStackApi | undefined;
  // eslint-disable-next-line prefer-const -- assigned once Core has loaded; the closures below read it first
  let projects: Projects | undefined;

  const ready = (): Projects | undefined => {
    if (projects && service) return projects;
    void vscode.window.showWarningMessage(t("Stackfizz Databases needs Stackfizz. Install or enable it."));
    return undefined;
  };
  const trusted = (): boolean => {
    if (vscode.workspace.isTrusted) return true;
    void vscode.window.showWarningMessage(t("Stackfizz Databases doesn't run in Restricted Mode. Trust this workspace to use it."));
    return false;
  };

  const start = async () => {
    const p = ready();
    if (!p || !trusted()) return;
    const s = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t("Starting the database server…") }, () => service!.start());
    if (s.state === "running") {
      if (!p.list().length) {
        const create = t("Create Database");
        void vscode.window.showInformationMessage(t("MySQL is running on 127.0.0.1:{0}.", s.port ?? ""), create).then((pick) => pick && void p.create());
      }
    } else if (s.state === "error" && s.message) {
      const doctor = t("Run Doctor");
      const logs = t("Show logs");
      void vscode.window.showWarningMessage(s.message, doctor, logs).then((pick) => {
        if (pick === doctor) void vscode.commands.executeCommand("stackfizz.doctor");
        if (pick === logs) void vscode.commands.executeCommand("stackfizz.logs.show");
      });
    }
    return s;
  };

  const guarded = (fn: (p: Projects, arg: unknown) => unknown) => async (arg?: unknown) => {
    const p = ready();
    if (!p || !trusted()) return;
    try {
      return await fn(p, arg);
    } catch (e) {
      void vscode.window.showErrorMessage(t("Stackfizz Databases: {0}", (e as Error).message));
    }
  };

  const settings = () => {
    if (!ready() || !trusted()) return;
    openServerSettings(
      () => service!.status().state === "running",
      async () => {
        await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t("Restarting the database server…") }, () => service!.restart());
      },
    );
  };

  // Commands first, so they answer even when Core is missing.
  const commands: Array<[string, (arg?: unknown) => unknown]> = [
    ["devstack.db.start", start],
    ["devstack.db.stop", async () => ready() && (await service!.stop())],
    ["devstack.db.create", guarded((p) => p.create())],
    ["devstack.db.open", guarded((p, a) => openViewer(p, a))],
    ["devstack.db.import", guarded((p, a) => p.import(a))],
    ["devstack.db.export", guarded((p, a) => p.export(a))],
    ["devstack.db.copyConnection", guarded((p, a) => p.copyUrl(a))],
    ["devstack.db.autofill", guarded((p, a) => p.autofill(a))],
    ["devstack.db.remove", guarded((p, a) => p.remove(a))],
    ["devstack.db.settings", settings],
    // Doctor fixes pass a key, never a URL.
    ["devstack.db.openLink", (key) => typeof key === "string" && key in LINKS && vscode.env.openExternal(vscode.Uri.parse(LINKS[key as keyof typeof LINKS]))],
  ];
  for (const [id, handler] of commands) context.subscriptions.push(vscode.commands.registerCommand(id, handler));

  const view = new SidebarView(
    () => ({ status: service?.status() ?? { state: "stopped" }, databases: (projects?.list() ?? []).map((d) => ({ name: d.name, folder: d.folder.name })) }),
    (m: SidebarMessage) => {
      const run: Record<SidebarMessage["type"], string> = {
        start: "devstack.db.start",
        stop: "devstack.db.stop",
        create: "devstack.db.create",
        settings: "devstack.db.settings",
        open: "devstack.db.open",
        autofill: "devstack.db.autofill",
        import: "devstack.db.import",
        export: "devstack.db.export",
        copy: "devstack.db.copyConnection",
        remove: "devstack.db.remove",
      };
      return vscode.commands.executeCommand(run[m.type], "name" in m ? m.name : undefined);
    },
  );
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(SidebarView.viewId, view));

  const api: DatabasesApi = {
    listDatabases: () => (projects?.list() ?? []).flatMap((d) => projects?.connection(d.name) ?? []),
    getConnection: (name) => projects?.connection(name),
    getPassword: async (name) => (projects?.connection(name) ? projects.password(name) : undefined),
  };

  try {
    core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
  } catch (error) {
    if (error instanceof CoreTooOldError) {
      const update = t("Update Stackfizz");
      void vscode.window.showWarningMessage(error.message, update).then((p) => p && void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.core));
      return api;
    }
    if (error instanceof CoreMissingError) {
      void vscode.window.showWarningMessage(t("Stackfizz Databases needs Stackfizz. Install or enable it."));
      return api;
    }
    throw error;
  }

  service = new MySqlService(EXTENSION_IDS.databases, context, core);
  projects = new Projects(context, core, service);
  context.subscriptions.push(core.registerProvider(service), service.onDidChangeStatus(() => view.refresh()), projects.onDidChange(() => view.refresh()));
  void projects.refresh();

  // Off the activation path: join a server another window runs, or stop one left by crashed windows.
  if (vscode.workspace.isTrusted) setTimeout(() => void service?.reconnect().catch(() => undefined), 1500);
  return api;
}

/** The last VS Code window to close stops the server (lib/server.ts). */
export async function deactivate(): Promise<void> {
  await service?.release();
}
