import * as vscode from "vscode";
import { t } from "../lib/i18n";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
import { EXTENSION_IDS, type ServiceContext, type ServiceProvider, type ServiceStatus } from "@devstack/api";
import { Emitter } from "../lib/emitter";
import { LiveServer, TUNNEL_KEY } from "../lib/liveServer";
import { quickTunnelArgs, runTunnel } from "../lib/tunnel";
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

  /** "Preview from anywhere" link (with its secret key) while sharing. */
  shareLink: string | undefined;
  private sharing: { stop(): void; timer: NodeJS.Timeout } | undefined;

  constructor(private readonly log: (line: string) => void) {}

  /** Opens a Cloudflare Quick Tunnel to the running server. Stops by itself after 60 minutes (SECURITY-PLAN T8). */
  startSharing(program: string): Promise<string> {
    // A second click while the tunnel starts gets the same link, not a second tunnel.
    this.starting ??= this.openTunnel(program).finally(() => (this.starting = undefined));
    return this.starting;
  }

  private starting: Promise<string> | undefined;

  private async openTunnel(program: string): Promise<string> {
    if (this.shareLink) return this.shareLink;
    const server = this.server;
    const port = this.current.port;
    if (!server || !port) throw new Error(t("Start Live Server first."));
    const key = randomBytes(24).toString("base64url");
    const tunnel = await runTunnel(program, quickTunnelArgs(port), (line) => this.log(`Tunnel: ${line}`), () => this.stopSharing());
    if (this.server !== server) {
      tunnel.stop(); // Live Server stopped while the tunnel was starting
      throw new Error(t("Start Live Server first."));
    }
    server.setTunnelKey(key);
    const timer = setTimeout(() => {
      this.stopSharing();
      void vscode.window.showInformationMessage(t("Preview from anywhere stopped after 60 minutes. Click it again for a new link."));
    }, 60 * 60 * 1000);
    this.sharing = { stop: tunnel.stop, timer };
    this.shareLink = `${tunnel.url}/?${TUNNEL_KEY}=${key}`;
    this.log(`Preview from anywhere: ${tunnel.url} (private link with a secret key)`);
    this.changed.fire(this.current);
    return this.shareLink;
  }

  stopSharing(): void {
    if (!this.sharing) return;
    clearTimeout(this.sharing.timer);
    this.sharing.stop();
    this.sharing = undefined;
    this.shareLink = undefined;
    this.server?.setTunnelKey(undefined);
    this.log("Preview from anywhere: stopped");
    this.changed.fire(this.current);
  }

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
      // Another window can take the port between the check and the bind: move on to the next one.
      let port = await findFree(preferred, host);
      let server = new LiveServer({ root, port, host, extraHosts: lan });
      for (let tries = 1; ; tries++) {
        try {
          await server.start();
          break;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE" || tries >= 5) throw error;
          port = await findFree(port + 1, host);
          server = new LiveServer({ root, port, host, extraHosts: lan });
        }
      }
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
    this.stopSharing();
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
