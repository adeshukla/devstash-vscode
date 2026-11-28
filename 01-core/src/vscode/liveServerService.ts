import * as vscode from "vscode";
import { t } from "../lib/i18n";
import { networkInterfaces } from "node:os";
import { EXTENSION_IDS, type ServiceContext, type ServiceProvider, type ServiceStatus } from "@devstack/api";
import { Emitter } from "../lib/emitter";
import { LiveServer } from "../lib/liveServer";
import { lanAddresses } from "../lib/network";
import { findFree } from "../lib/ports";
import { resolveInside } from "../lib/safePath";

/** Static Live Server, registered with Core's registry like any other service. */
export class LiveServerService implements ServiceProvider {
  readonly id = "core.live-server";
  readonly label = "Live Server";
  readonly category = "web" as const;
  readonly ownerExtensionId = EXTENSION_IDS.core;

  private server: LiveServer | undefined;
  private watcher: vscode.FileSystemWatcher | undefined;
  private lastContext: ServiceContext | undefined;
  private current: ServiceStatus = { state: "stopped" };
  private readonly changed = new Emitter<ServiceStatus>();
  readonly onDidChangeStatus = this.changed.event;

  /** Phone preview (LAN access) is a per-session choice, starting from the user's setting. */
  lanEnabled = vscode.workspace.getConfiguration("stackfizz.liveServer").get<boolean>("lanAccess", false);
  lanUrl: string | undefined;

  constructor(private readonly log: (line: string) => void) {}

  status(): ServiceStatus {
    return this.current;
  }

  async start(ctx: ServiceContext): Promise<ServiceStatus> {
    if (this.server) return this.current;
    if (!vscode.workspace.isTrusted) {
      return this.set({ state: "error", message: t("Trust this folder to start Live Server (Restricted Mode).") });
    }

    const settings = vscode.workspace.getConfiguration("stackfizz.liveServer");
    const root = resolveInside(ctx.workspaceFolder, ctx.config?.liveServer?.root ?? ".");
    if (!root) return this.set({ state: "error", message: t("The Live Server root must be inside the project.") });

    const preferred = ctx.config?.liveServer?.port ?? settings.get<number>("port", 5510);
    const host = this.lanEnabled ? "0.0.0.0" : "127.0.0.1";
    const lan = this.lanEnabled ? lanAddresses(networkInterfaces()) : [];
    this.lastContext = ctx;
    this.set({ state: "starting" });

    try {
      const port = await findFree(preferred, host);
      const server = new LiveServer({ root, port, host, extraHosts: lan });
      await server.start();
      this.server = server;

      this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(root), "**/*"));
      const onChange = (uri: vscode.Uri) => server.notify(uri.fsPath);
      this.watcher.onDidChange(onChange);
      this.watcher.onDidCreate(onChange);
      this.watcher.onDidDelete(onChange);

      const url = `http://localhost:${port}/`;
      this.lanUrl = lan[0] ? `http://${lan[0]}:${port}/` : undefined;
      const message =
        port === preferred
          ? undefined
          : t("Port {0} was busy, so Live Server is using {1}.", preferred, port);
      this.log(`Live Server: serving ${root} at ${url}${this.lanUrl ? ` and ${this.lanUrl} (LAN)` : ""}`);
      if (message) this.log(message);
      this.set(message ? { state: "running", port, url, message } : { state: "running", port, url });

      if (settings.get<boolean>("openBrowser", true)) await this.openInBrowser();
    } catch (error) {
      await this.cleanup();
      this.set({ state: "error", message: t("Couldn't start Live Server: {0}", (error as Error).message) });
    }
    return this.current;
  }

  async stop(): Promise<void> {
    await this.cleanup();
    this.set({ state: "stopped" });
    this.log("Live Server: stopped");
  }

  /** Turns phone preview on/off. Restarts the server if it is running, so the new binding applies. */
  async setLan(enabled: boolean): Promise<void> {
    this.lanEnabled = enabled;
    if (this.server && this.lastContext) {
      const ctx = this.lastContext;
      await this.cleanup();
      await this.start(ctx);
    } else {
      this.changed.fire(this.current);
    }
  }

  async openInBrowser(): Promise<void> {
    if (!this.current.url) return;
    // asExternalUri makes this work in Remote-SSH, WSL and Codespaces (VS Code forwards the port).
    const external = await vscode.env.asExternalUri(vscode.Uri.parse(this.current.url));
    await vscode.env.openExternal(external);
  }

  dispose(): void {
    void this.cleanup();
    this.changed.dispose();
  }

  private async cleanup(): Promise<void> {
    this.watcher?.dispose();
    this.watcher = undefined;
    const server = this.server;
    this.server = undefined;
    this.lanUrl = undefined;
    await server?.stop();
  }

  private set(status: ServiceStatus): ServiceStatus {
    this.current = status;
    this.changed.fire(status);
    return status;
  }
}
