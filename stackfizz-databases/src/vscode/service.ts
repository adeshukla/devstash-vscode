import * as vscode from "vscode";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, totalmem } from "node:os";
import { delimiter, join } from "node:path";
import { EXTENSION_IDS, type DevStackApi, type DoctorFinding, type Event, type ServiceProvider, type ServiceStatus } from "@devstack/api";
import { Emitter } from "../../../stackfizz/src/lib/emitter";
import { diskFree } from "../../../stackfizz/src/lib/doctor";
import { shutdown, useServerKey } from "../lib/db";
import { DEFAULT_SETTINGS, invalidSettings, type ServerSettings } from "../lib/myIni";
import { generatePassword } from "../lib/secrets";
import { BlockedError, MySqlServer, type Lock } from "../lib/server";
import { redact } from "../lib/sql";

const t = vscode.l10n.t;

export const MYSQL = { name: "mysql", version: "8.4.13.1" } as const;
const FOLDER_IN_ZIP = "mysql-8.4.13.1-winx64";
/** About these numbers: docs/PROGRESS.md spike a. */
const DOWNLOAD_MB = 268;

/** The only links Doctor fixes may open (devstack.db.openLink takes a key, never a URL). */
export const LINKS = {
  vcRuntime: "https://aka.ms/vs/17/release/vc_redist.x64.exe",
  windowsSecurity: "windowsdefender://threat",
} as const;

/**
 * The MySQL server as a Core service ("databases.mysql"): in the dashboard, Start/Stop All and Doctor.
 * One server for every window (lib/server.ts); this window joins it or starts it.
 */
export class MySqlService implements ServiceProvider {
  readonly id = "databases.mysql";
  readonly label = "MySQL";
  readonly category = "database" as const;
  private current: ServiceStatus = { state: "stopped" };
  private readonly changed = new Emitter<ServiceStatus>();
  readonly onDidChangeStatus: Event<ServiceStatus> = this.changed.event;
  private server: MySqlServer | undefined;
  private lock: Lock | undefined;
  private starting: Promise<ServiceStatus> | undefined;
  private lastBlocked = false;

  constructor(
    readonly ownerExtensionId: string,
    private readonly context: vscode.ExtensionContext,
    private readonly core: DevStackApi,
  ) {}

  status(): ServiceStatus {
    return this.current;
  }

  get port(): number | undefined {
    return this.lock?.port;
  }

  /** The port, only if the server really answers; a server that died is forgotten, so the next action restarts it. */
  async livePort(): Promise<number | undefined> {
    if (this.lock && !(await this.server?.live())) this.lock = undefined;
    return this.lock?.port;
  }

  /** bin folder of the installed MySQL, once downloaded. */
  get binDir(): string | undefined {
    return this.server?.binDir;
  }

  get tmpDir(): string {
    return join(this.root(), "tmp");
  }

  get dataDir(): string {
    return join(this.root(), "data");
  }

  /** Root password, created on first use. Only in SecretStorage (D5). */
  async rootPassword(): Promise<string> {
    let pw = await this.context.secrets.get("root");
    if (!pw) {
      pw = generatePassword(32);
      await this.context.secrets.store("root", pw);
    }
    return pw;
  }

  start(): Promise<ServiceStatus> {
    this.starting ??= this.doStart().finally(() => (this.starting = undefined));
    return this.starting;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    this.set({ state: "stopping", message: t("Stopping…") });
    try {
      await this.server.stop(await this.rootPassword());
    } catch (e) {
      this.log((e as Error).message);
    }
    this.lock = undefined;
    this.terminal(undefined);
    this.set({ state: "stopped" });
  }

  /** After Database Server Settings change: stop, forget the old data folder, start with the new settings. */
  async restart(): Promise<ServiceStatus> {
    await this.stop();
    this.server = undefined;
    return this.start();
  }

  /** The window is closing: the server keeps running only if another window still uses it. */
  async release(): Promise<void> {
    if (this.server && this.lock) await this.server.release(await this.rootPassword()).catch(() => undefined);
  }

  /** On activation: join a server another window runs, or stop one that every window left behind. */
  async reconnect(): Promise<void> {
    const server = await this.serverIfInstalled();
    if (!server) return;
    const pw = await this.rootPassword();
    if (await server.cleanUp(pw)) this.log(t("Stopped a MySQL server left running by closed VS Code windows."));
    const lock = await server.attach();
    if (lock) this.running(lock);
  }

  async doctor(): Promise<DoctorFinding[]> {
    const f: DoctorFinding[] = [];
    if (process.platform !== "win32" || process.arch !== "x64") {
      return [{ id: "db.platform", severity: "info", title: t("The database server runs on Windows (x64) for now"), detail: t("macOS and Linux support is planned for version 0.2.") }];
    }
    if (!vscode.workspace.isTrusted) f.push({ id: "db.restricted", severity: "info", title: t("Restricted Mode"), detail: t("The database server can't start until you trust this workspace.") });
    if (!(await hasVcRuntime())) f.push(vcRuntimeFinding());
    if (this.lastBlocked) f.push(blockedFinding());
    const installed = await this.core.runtimes.installed();
    if (!(await coreListsMySql())) f.push(oldCoreFinding());
    else if (!installed.some((r) => r.name === MYSQL.name && r.version === MYSQL.version)) {
      f.push({ id: "db.notDownloaded", severity: "info", title: t("MySQL {0} isn't downloaded yet", MYSQL.version), detail: t("It downloads (about {0} MB) the first time you start the database server.", DOWNLOAD_MB), fix: { label: t("Start Database Server"), commandId: "devstack.db.start" } });
    }
    if (this.current.state !== "running") {
      const port = settings().port;
      if (!(await this.core.ports.isFree(port))) {
        const owner = await this.core.ports.whoUses(port);
        const who = owner?.processName ? `${owner.processName}${owner.pid ? ` (PID ${owner.pid})` : ""}` : t("another program");
        f.push({ id: "db.portBusy", severity: "info", title: t("Port {0} is used by {1}", port, who), detail: t("The database server will use the next free port instead. To keep {0}, stop {1} or choose another port in Database Server Settings.", port, who), fix: { label: t("Database Server Settings"), commandId: "devstack.db.settings" } });
      }
    }
    const root = this.root();
    try {
      await mkdir(root, { recursive: true });
      const probe = join(root, `.write-test-${process.pid}`);
      await writeFile(probe, "");
      await rm(probe, { force: true });
      const free = await diskFree(root);
      if (free < 2 * 1024 ** 3) {
        f.push({ id: "db.disk", severity: free < 512 * 1024 ** 2 ? "error" : "warning", title: t("Low disk space for databases: {0} GB free", (free / 1024 ** 3).toFixed(1)), detail: t("MySQL stops writing when the disk is full. Free some space, or move the data folder to a bigger drive in Database Server Settings.") });
      }
    } catch {
      f.push({ id: "db.dataFolder", severity: "error", title: t("Can't write to the data folder"), detail: t("{0} isn't writable. Choose another data folder in Database Server Settings.", root), fix: { label: t("Database Server Settings"), commandId: "devstack.db.settings" } });
    }
    return f;
  }

  /** Where the data lives: outside projects, synced folders and the extension's own storage (D11). */
  root(): string {
    const custom = vscode.workspace.getConfiguration("devstack.db").get<string>("dataFolder", "").trim();
    const base = custom || join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "Stackfizz", "databases");
    return join(base, "mysql-8.4");
  }

  // ---------------------------------------------------------------------------

  private async doStart(): Promise<ServiceStatus> {
    if (this.lock && (await this.server?.live())) return this.current;
    if (!vscode.workspace.isTrusted) return this.set({ state: "error", message: t("The database server can't start in Restricted Mode.") });
    if (process.platform !== "win32" || process.arch !== "x64") {
      return this.set({ state: "error", message: t("The database server runs on Windows (x64) for now. macOS and Linux are planned for version 0.2.") });
    }
    try {
      this.set({ state: "starting", message: t("Starting…") });
      if (!(await hasVcRuntime())) return this.set({ state: "error", message: vcRuntimeFinding().detail });
      if (!(await coreListsMySql())) return this.set({ state: "error", message: oldCoreFinding().detail });
      const dir = await this.core.runtimes.ensure(MYSQL);
      const server = this.makeServer(dir);
      const s = settings();
      const lock = (await server.live()) ?? (await server.start({ ...s, port: await this.choosePort(s.port) }, await this.rootPassword()));
      if (!(await server.attach())) throw new Error(t("The database server stopped right after starting."));
      this.lastBlocked = false;
      return this.running(lock);
    } catch (error) {
      const e = error as Error;
      this.lastBlocked = e instanceof BlockedError;
      if (e.name === "ConsentDeclinedError") return this.set({ state: "stopped", message: e.message });
      const message = this.lastBlocked ? blockedFinding().detail : t("MySQL couldn't start: {0}", redact(e.message, []));
      this.log(message);
      return this.set({ state: "error", message });
    }
  }

  private running(lock: Lock): ServiceStatus {
    this.lock = lock;
    this.terminal(lock.port);
    return this.set({ state: "running", port: lock.port, pid: lock.pid, message: t("MySQL {0} on 127.0.0.1:{1}", "8.4", lock.port) });
  }

  /** The configured port; if another program has it, the next free one (and keep using that one). */
  private async choosePort(preferred: number): Promise<number> {
    const key = `port:${preferred}`;
    const last = this.context.globalState.get<number>(key);
    if (last !== undefined && (await this.core.ports.isFree(last))) return last;
    if (await this.core.ports.isFree(preferred)) {
      await this.context.globalState.update(key, preferred);
      return preferred;
    }
    const owner = await this.core.ports.whoUses(preferred);
    const port = await this.core.ports.findFree(preferred + 1);
    this.log(t("Port {0} is used by {1}, so MySQL uses {2}.", preferred, owner?.processName ?? t("another program"), port));
    await this.context.globalState.update(key, port);
    return port;
  }

  private async serverIfInstalled(): Promise<MySqlServer | undefined> {
    if (this.server) return this.server;
    if (process.platform !== "win32") return undefined;
    const installed = await this.core.runtimes.installed().catch(() => []);
    if (!installed.some((r) => r.name === MYSQL.name && r.version === MYSQL.version)) return undefined;
    return this.makeServer(await this.core.runtimes.ensure(MYSQL));
  }

  private makeServer(runtimeDir: string): MySqlServer {
    this.server ??= new MySqlServer({
      root: this.root(),
      basedir: join(runtimeDir, FOLDER_IN_ZIP),
      log: (line) => this.log(line),
      shutdown,
    });
    useServerKey(join(this.server.dataDir, "public_key.pem"));
    return this.server;
  }

  /** New terminals get mysql and mysqldump on PATH and know the port (feature 9). No passwords. */
  private terminal(port: number | undefined): void {
    const env = this.context.environmentVariableCollection;
    env.clear();
    if (port === undefined || !this.server) return;
    env.description = t("MySQL client tools from Stackfizz Databases are on PATH.");
    env.prepend("PATH", this.server.binDir + delimiter);
    env.replace("MYSQL_HOST", "127.0.0.1");
    env.replace("MYSQL_TCP_PORT", String(port));
  }

  private log(line: string): void {
    this.core.log("databases", line);
  }

  private set(status: ServiceStatus): ServiceStatus {
    this.current = status;
    this.changed.fire(status);
    return status;
  }
}

/** Server settings from VS Code's user settings; anything out of range falls back to the default. */
export function settings(): ServerSettings {
  const c = vscode.workspace.getConfiguration("devstack.db");
  const s: ServerSettings = {
    port: c.get("port", DEFAULT_SETTINGS.port),
    memoryMB: c.get("memoryMB", DEFAULT_SETTINGS.memoryMB),
    maxPacketMB: c.get("maxPacketMB", DEFAULT_SETTINGS.maxPacketMB),
    maxConnections: c.get("maxConnections", DEFAULT_SETTINGS.maxConnections),
    fastWrites: c.get("fastWrites", DEFAULT_SETTINGS.fastWrites),
  };
  for (const key of invalidSettings(s)) Object.assign(s, { [key]: DEFAULT_SETTINGS[key] });
  return s;
}

/** Memory the form suggests at most: half of this computer's RAM. */
export function maxMemoryMB(): number {
  return Math.max(256, Math.floor(totalmem() / 1024 / 1024 / 2));
}

const exists = (p: string) => access(p).then(
  () => true,
  () => false,
);

/** Core 0.0.6 has API version 2 but no MySQL in its download list, so minApiVersion can't catch it. */
async function coreListsMySql(): Promise<boolean> {
  const core = vscode.extensions.getExtension(EXTENSION_IDS.core);
  if (!core) return true;
  try {
    const { runtimes } = JSON.parse(await readFile(join(core.extensionPath, "runtimes", "manifest.json"), "utf8")) as { runtimes: Array<{ name: string; version: string }> };
    return runtimes.some((r) => r.name === MYSQL.name && r.version === MYSQL.version);
  } catch {
    return true; // can't tell: let Core's own error speak
  }
}

function oldCoreFinding(): DoctorFinding {
  return {
    id: "db.oldCore",
    severity: "error",
    title: t("Stackfizz needs an update to run MySQL"),
    detail: t("Your version of Stackfizz can't download MySQL {0}. Update the Stackfizz extension, then start the database server again.", MYSQL.version),
    fix: { label: t("Update Stackfizz"), commandId: "workbench.extensions.search", args: [EXTENSION_IDS.core] },
  };
}

/** Oracle's MySQL for Windows needs the Visual C++ 2015–2022 runtime (it isn't in the zip; spike a). */
async function hasVcRuntime(): Promise<boolean> {
  const system32 = join(process.env.SystemRoot ?? "C:\\Windows", "System32");
  return (await exists(join(system32, "vcruntime140.dll"))) && (await exists(join(system32, "vcruntime140_1.dll"))) && (await exists(join(system32, "msvcp140.dll")));
}

function vcRuntimeFinding(): DoctorFinding {
  return {
    id: "db.vcRuntime",
    severity: "error",
    title: t("The Microsoft Visual C++ runtime is missing"),
    detail: t("MySQL for Windows needs the Visual C++ 2015–2022 Redistributable (x64). Install it from Microsoft (aka.ms/vs/17/release/vc_redist.x64.exe), then start the database server again."),
    fix: { label: t("Download from Microsoft"), commandId: "devstack.db.openLink", args: ["vcRuntime"] },
  };
}

function blockedFinding(): DoctorFinding {
  return {
    id: "db.blocked",
    severity: "error",
    title: t("Windows blocked MySQL"),
    detail: t("Windows didn't let mysqld.exe start. Oracle signs MySQL, so Smart App Control allows it; antivirus software is the usual cause. Check Windows Security > Protection history or your antivirus quarantine. Stackfizz can't allow programs for you."),
    fix: { label: t("Open Windows Security"), commandId: "devstack.db.openLink", args: ["windowsSecurity"] },
  };
}
