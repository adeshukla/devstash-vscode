import * as vscode from "vscode";
import { access, mkdir, readdir, realpath, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { connect } from "node:net";
import { basename, join, relative, isAbsolute } from "node:path";
import type { DevStackApi, DoctorFinding, Event, ServiceProvider, ServiceStatus } from "@devstack/api";
import { Emitter } from "../../../stackfizz/src/lib/emitter";
import { parseNetstatPid } from "../../../stackfizz/src/lib/portOwner";
import { resolveInside } from "../../../stackfizz/src/lib/safePath";
import { INJECT_PHP, ROUTER_PHP } from "../lib/inject";
import { DEFAULT_LIMITS, phpIni, siteArgs, validateLimits, type Limits } from "../lib/phpIni";
import { PhpPool } from "../lib/pool";
import { ReloadServer } from "../lib/reloadServer";
import { SharedCaddy, SiteConflictError } from "../lib/sharedCaddy";
import { batchKind, siteDefaults } from "../lib/site";
import { accessLine, Tail } from "../lib/tail";
import { COMPOSER_VERSION, composerShim } from "../lib/composer";
import { CADDY_VERSION, DEFAULT_PHP, PHP_VERSIONS, resolvePhp, shortPhp } from "../lib/versions";

const t = vscode.l10n.t;
const POOL_SIZE = 2; // spike a

export interface SiteHost {
  core: DevStackApi;
  ownerExtensionId: string;
  /** Our globalStorage: shared by every window of this VS Code profile. */
  storage: string;
  /** Called with this site's php and php.ini folders when it starts, undefined when it stops (terminal PATH). */
  onRuntime(site: PhpSite, php: { dir: string; iniDir: string; binDir?: string } | undefined): void;
  /** Editor link that opens this site's log (fatal-error bar). */
  logUrl(site: PhpSite): string;
  /** Remembers PHP PIDs so a crashed window's processes can be found later. */
  trackPids(site: PhpSite, pids: number[]): void;
}

/** What the dashboard view shows for a site. */
export interface SiteInfo {
  id: string;
  folder: string;
  state: ServiceStatus["state"];
  url?: string;
  php?: string;
  message?: string;
}

/** One PHP site = one workspace folder, registered with Core as a service. */
export class PhpSite implements ServiceProvider {
  readonly category = "web" as const;
  readonly ownerExtensionId: string;
  private current: ServiceStatus = { state: "stopped" };
  private readonly changed = new Emitter<ServiceStatus>();
  readonly onDidChangeStatus: Event<ServiceStatus> = this.changed.event;
  private running: { siteId: string; pool: PhpPool; reload: ReloadServer; caddy: SharedCaddy; disposables: vscode.Disposable[]; php: string; errorLog: string } | undefined;
  private starting: Promise<ServiceStatus> | undefined;

  constructor(
    readonly id: string,
    readonly folder: vscode.WorkspaceFolder,
    private readonly host: SiteHost,
  ) {
    this.ownerExtensionId = host.ownerExtensionId;
  }

  get label(): string {
    return t("PHP: {0}", this.folder.name);
  }

  status(): ServiceStatus {
    return this.current;
  }

  /** This site's PHP error log while it runs. */
  get errorLog(): string | undefined {
    return this.running?.errorLog;
  }

  info(): SiteInfo {
    return {
      id: this.id,
      folder: this.folder.name,
      state: this.current.state,
      ...(this.current.url ? { url: this.current.url } : {}),
      ...(this.running ? { php: shortPhp(this.running.php) } : {}),
      ...(this.current.message ? { message: this.current.message } : {}),
    };
  }

  start(): Promise<ServiceStatus> {
    this.starting ??= this.doStart().finally(() => (this.starting = undefined));
    return this.starting;
  }

  async stop(): Promise<void> {
    const r = this.running;
    if (!r) return;
    this.running = undefined;
    this.set({ state: "stopping" });
    for (const d of r.disposables) d.dispose();
    await r.caddy.removeSite(r.siteId).catch((e: Error) => this.log(t("Couldn't remove the site from the web server: {0}", e.message)));
    await Promise.all([r.pool.stop(), r.reload.stop()]);
    this.host.trackPids(this, []);
    this.host.onRuntime(this, undefined);
    this.set({ state: "stopped" });
  }

  /** Fresh PHP processes (and OPcache) for this site only, then reload its pages. */
  async clearCache(): Promise<void> {
    if (!this.running) return;
    await this.running.pool.restart();
    this.host.trackPids(this, this.running.pool.pids);
    this.running.reload.send("reload");
  }

  async doctor(): Promise<DoctorFinding[]> {
    const findings: DoctorFinding[] = [];
    if (process.platform !== "win32") {
      return [{ id: "php.platform", severity: "info", title: t("PHP sites run on Windows for now"), detail: t("macOS and Linux support is planned for version 0.2.") }];
    }
    if (!(await hasVcRuntime())) findings.push(vcRuntimeFinding());
    const installed = await this.host.core.runtimes.installed();
    const php = resolvePhp((await this.host.core.project.readConfig(this.folder.uri.fsPath))?.php ?? defaultPhp(this.folder));
    if (php && !installed.some((r) => r.name === "php" && r.version === php)) {
      findings.push({ id: "php.notDownloaded", severity: "info", title: t("PHP {0} isn't downloaded yet", php), detail: t("It downloads (about 35 MB) the first time you start the site."), fix: { label: t("Start PHP Site"), commandId: "devstack.web.start" } });
    }
    if (!installed.some((r) => r.name === "caddy" && r.version === CADDY_VERSION)) {
      findings.push({ id: "php.caddyNotDownloaded", severity: "info", title: t("The web server (Caddy) isn't downloaded yet"), detail: t("It downloads (about 18 MB) the first time you start a site.") });
    }
    if (this.current.state !== "running") {
      const port = await this.preferredPort();
      if (!(await this.host.core.ports.isFree(port))) {
        const owner = await this.host.core.ports.whoUses(port);
        const who = owner?.processName ? `${owner.processName}${owner.pid ? ` (PID ${owner.pid})` : ""}` : t("another program");
        findings.push({ id: "php.portBusy", severity: "info", title: t("Port {0} is used by {1}", port, who), detail: t("The site will use the next free port instead. To keep {0}, stop {1} or choose another port in Site Settings.", port, who), fix: { label: t("Site Settings"), commandId: "devstack.web.siteSettings" } });
      }
    }
    if (this.current.message === blockedMessage()) findings.push(blockedFinding());
    return findings;
  }

  /** Sends "css" or "reload" for a batch of changed files (relative paths). */
  filesChanged(paths: readonly string[]): void {
    const kind = batchKind(paths);
    if (kind && this.running) this.running.reload.send(kind);
  }

  // ---------------------------------------------------------------------------

  private async doStart(): Promise<ServiceStatus> {
    if (this.running) return this.current;
    if (!vscode.workspace.isTrusted) return this.set({ state: "error", message: t("PHP sites can't start in Restricted Mode.") });
    if (process.platform !== "win32" || process.arch !== "x64") {
      return this.set({ state: "error", message: t("PHP sites run on Windows (x64) for now. macOS and Linux are planned for version 0.2.") });
    }
    const cleanups: Array<() => Promise<unknown> | void> = [];
    try {
      this.set({ state: "starting", message: t("Starting…") });
      const folder = this.folder.uri.fsPath;
      const { core } = this.host;
      const config = await core.project.readConfig(folder);
      const wanted = config?.php ?? defaultPhp(this.folder);
      const version = resolvePhp(wanted);
      if (!version) return this.set({ state: "error", message: t("PHP {0} isn't available. Choose one of: {1}.", wanted, Object.keys(PHP_VERSIONS).join(", ")) });
      if (wanted !== version && wanted !== shortPhp(version)) {
        this.log(t("This project asks for PHP {0}. Stackfizz PHP Server runs PHP {1}, the latest with all security fixes. Older code may need small updates.", wanted, version));
      }
      if (!(await hasVcRuntime())) return this.set({ state: "error", message: vcRuntimeFinding().detail });

      const [phpDir, caddyDir] = await Promise.all([core.runtimes.ensure({ name: "php", version }), core.runtimes.ensure({ name: "caddy", version: CADDY_VERSION })]);

      // Document root: inside the project, also after following symlinks (docs/SECURITY.md P5/P6).
      const names = await readdir(folder).catch(() => [] as string[]);
      const hasPublicIndex = await exists(join(folder, "public", "index.php"));
      const info = await core.project.detect(folder);
      const defaults = siteDefaults(basename(folder), info.type, names, hasPublicIndex, config);
      const rootPath = resolveInside(folder, defaults.root);
      const realRoot = rootPath && (await realpath(rootPath).catch(() => undefined));
      const realFolder = await realpath(folder);
      if (!realRoot || !isInside(realFolder, realRoot)) {
        return this.set({ state: "error", message: t("The site folder \"{0}\" doesn't exist inside this project. Change it in Site Settings.", defaults.root) });
      }

      // Files PHP needs, outside the project.
      const iniDir = join(this.host.storage, "php", version);
      const tmp = join(this.host.storage, "tmp");
      const injectDir = join(this.host.storage, "inject");
      const logs = join(this.host.storage, "logs");
      const opcache = join(this.host.storage, "opcache", version);
      await Promise.all([iniDir, tmp, injectDir, logs, opcache].map((d) => mkdir(d, { recursive: true })));
      const opcacheBuiltIn = !(await exists(join(phpDir, "ext", "php_opcache.dll")));
      await writeFile(join(iniDir, "php.ini"), phpIni({ extDir: join(phpDir, "ext"), tmpDir: tmp, opcacheDir: opcache, opcacheBuiltIn }));
      await writeFile(join(injectDir, "inject.php"), INJECT_PHP);
      await writeFile(join(injectDir, "router.php"), ROUTER_PHP);

      const siteId = defaults.domain.replace(/\.(localhost|test)$/, "").replaceAll(".", "-");
      const errorLog = join(logs, `${siteId}.log`);
      const limits = readLimits(this.folder);

      const reload = new ReloadServer(defaults.domain);
      const reloadPort = await reload.start();
      cleanups.push(() => reload.stop());

      // If another window takes a port between findFree and bind (both starting at once), this site would reach
      // that window's PHP. So: check the listener is ours, else new ports.
      let phpPorts: number[] = [];
      let pool: PhpPool | undefined;
      for (let attempt = 0; attempt < 3 && !pool; attempt++) {
        const ports: number[] = [];
        for (let i = 0; i < POOL_SIZE; i++) ports.push(await core.ports.findFree((ports.at(-1) ?? phpPorts.at(-1) ?? 9099) + 1));
        const candidate: PhpPool = new PhpPool({
          php: join(phpDir, "php.exe"),
          args: [
            "-c", join(iniDir, "php.ini"),
            ...siteArgs(limits, errorLog, [realFolder, tmp, injectDir]),
            "-d", `auto_prepend_file="${join(injectDir, "inject.php")}"`,
            // The built-in server counts as CLI for OPcache; php.ini keeps it off for the terminal.
            "-d", "opcache.enable_cli=1",
            "-t", realRoot,
          ],
          router: join(injectDir, "router.php"),
          ports,
          env: phpEnv(phpDir, tmp, this.host.logUrl(this)),
          log: (line) => this.log(line),
          onFailed: () => {
            this.set({ state: "error", message: startFailedMessage(candidate.error) });
            void this.stop();
          },
        });
        candidate.start();
        phpPorts = ports;
        // 15 s: with Smart App Control on, Windows checks PHP's files online the first time (2–5 s measured).
        const up = await Promise.all(ports.map((p) => waitForPort(p, 15000)));
        if (!up.every(Boolean)) {
          await candidate.stop();
          return this.set({ state: "error", message: startFailedMessage(candidate.error) });
        }
        const netstat = await listeners();
        if (ports.every((p) => { const pid = parseNetstatPid(netstat, p); return pid === undefined || candidate.pids.includes(pid); })) pool = candidate;
        else {
          this.log(t("PHP ports {0} were taken by another program; trying other ports.", ports.join(", ")));
          await candidate.stop();
        }
      }
      if (!pool) return this.set({ state: "error", message: t("Other programs kept taking the ports PHP needs. Start the site again.") });
      const started = pool;
      cleanups.push(() => started.stop());

      const caddy = new SharedCaddy({
        dir: join(this.host.storage, "caddy"),
        caddyExe: join(caddyDir, "caddy.exe"),
        findFreePort: (p) => core.ports.findFree(p),
        log: (line) => core.log("php", line),
      });
      const port = await this.listenPort(caddy);
      await caddy.addSite({ id: siteId, domain: defaults.domain, root: realRoot, phpPorts, reloadPort }, port);
      cleanups.push(() => caddy.removeSite(siteId));

      const disposables = [
        this.watch(),
        await this.follow(errorLog, `php ${this.folder.name}`, (line) => line),
        await this.follow(caddy.accessLog, `caddy ${defaults.domain}`, (line) => accessLine(line, defaults.domain)),
      ];
      this.running = { siteId, pool, reload, caddy, disposables, php: version, errorLog };
      this.host.trackPids(this, pool.pids);
      this.host.onRuntime(this, { dir: phpDir, iniDir });
      // Composer (feature 8): only for projects that use it, after the site is up so start stays fast.
      if (names.includes("composer.json")) void this.addComposer(phpDir, iniDir, version);
      const url = `http://${defaults.domain}${port === 80 ? "" : `:${port}`}/`;
      this.log(t("Running at {0} with PHP {1}, document root {2}.", url, version, realRoot));
      return this.set({ state: "running", port, url, message: t("PHP {0}", shortPhp(version)) });
    } catch (error) {
      for (const c of cleanups.reverse()) await Promise.resolve(c()).catch(() => undefined);
      if (error instanceof SiteConflictError) {
        return this.set({ state: "error", message: t("{0} is already running in another VS Code window. Choose a different domain in Site Settings.", error.domain) });
      }
      // Windows refusing to run php.exe (Smart App Control, antivirus): Node throws "spawn UNKNOWN".
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "UNKNOWN" || code === "EPERM" || code === "EACCES") return this.set({ state: "error", message: blockedMessage() });
      const message = (error as Error).message;
      return this.set({ state: (error as Error).name === "ConsentDeclinedError" ? "stopped" : "error", message });
    }
  }

  /**
   * The port from .stackfizz.json or settings if it's free or already ours (shared Caddy). If another program
   * has it, join a port the shared Caddy already uses, so all sites share one port; else the next free one.
   */
  private async listenPort(caddy: SharedCaddy): Promise<number> {
    const preferred = await this.preferredPort();
    const ours = await caddy.ports();
    if (ours.includes(preferred) || (await this.host.core.ports.isFree(preferred))) return preferred;
    const next = ours[0] ?? (await this.host.core.ports.findFree(preferred + 1));
    this.log(t("Port {0} is busy, so the site uses {1}.", preferred, next));
    return next;
  }

  private async preferredPort(): Promise<number> {
    const config = await this.host.core.project.readConfig(this.folder.uri.fsPath);
    return config?.web?.port ?? vscode.workspace.getConfiguration("devstack.web", this.folder.uri).get<number>("port", 8080);
  }

  /** File changes inside the project, including ones made outside VS Code (git pull). Debounced into one message. */
  /** Downloads composer.phar (Core asks first) and puts composer.bat on the terminal PATH. Failure only logs. */
  private async addComposer(phpDir: string, iniDir: string, version: string): Promise<void> {
    try {
      const composerDir = await this.host.core.runtimes.ensure({ name: "composer", version: COMPOSER_VERSION });
      const binDir = join(this.host.storage, "bin", version);
      await mkdir(binDir, { recursive: true });
      await writeFile(join(binDir, "composer.bat"), composerShim(join(phpDir, "php.exe"), join(composerDir, "composer.phar")));
      if (this.running?.php === version) this.host.onRuntime(this, { dir: phpDir, iniDir, binDir });
    } catch (error) {
      this.log(`Composer: ${(error as Error).message}`);
    }
  }

  private watch(): vscode.Disposable {
    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(this.folder, "**/*.{php,js,mjs,html,htm,twig,css}"));
    const pending = new Set<string>();
    let timer: NodeJS.Timeout | undefined;
    const onChange = (uri: vscode.Uri) => {
      pending.add(relative(this.folder.uri.fsPath, uri.fsPath));
      clearTimeout(timer);
      timer = setTimeout(() => {
        this.filesChanged([...pending]);
        pending.clear();
      }, 100);
    };
    return vscode.Disposable.from(watcher, watcher.onDidChange(onChange), watcher.onDidCreate(onChange), watcher.onDidDelete(onChange), { dispose: () => clearTimeout(timer) });
  }

  /** PHP's error log and this site's Caddy access-log lines go to Core's Logs (feature 9). */
  private async follow(file: string, source: string, format: (line: string) => string | undefined): Promise<vscode.Disposable> {
    const tail = new Tail(file, (line) => {
      const text = format(line);
      if (text !== undefined) this.host.core.log(source, text);
    });
    await tail.start();
    return tail;
  }

  private log(line: string): void {
    this.host.core.log(`php ${this.folder.name}`, line);
  }

  private set(status: ServiceStatus): ServiceStatus {
    this.current = status;
    this.changed.fire(status);
    return status;
  }
}

// ---------------------------------------------------------------------------

/** The only links Doctor fixes may open (devstack.web.openLink takes a key, never a URL). */
export const LINKS = {
  vcRuntime: "https://aka.ms/vs/17/release/vc_redist.x64.exe",
  windowsSecurity: "windowsdefender://appbrowser",
} as const;

function defaultPhp(folder: vscode.WorkspaceFolder): string {
  return vscode.workspace.getConfiguration("devstack.web", folder.uri).get<string>("defaultPhp", DEFAULT_PHP);
}

export function readLimits(folder: vscode.WorkspaceFolder): Limits {
  const c = vscode.workspace.getConfiguration("devstack.web", folder.uri);
  const limits: Limits = {
    memoryLimit: c.get("memoryLimit", DEFAULT_LIMITS.memoryLimit),
    uploadMaxFilesize: c.get("uploadMaxFilesize", DEFAULT_LIMITS.uploadMaxFilesize),
    postMaxSize: c.get("postMaxSize", DEFAULT_LIMITS.postMaxSize),
    maxExecutionTime: c.get("maxExecutionTime", DEFAULT_LIMITS.maxExecutionTime),
  };
  return validateLimits(limits).length ? DEFAULT_LIMITS : limits;
}

/**
 * Only what PHP needs: no tokens or secrets from VS Code's own environment reach the site (docs/SECURITY.md P16).
 * SystemRoot is required for sockets on Windows.
 */
function phpEnv(phpDir: string, tmp: string, logUrl: string): NodeJS.ProcessEnv {
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  return {
    SystemRoot: systemRoot,
    windir: process.env.windir ?? systemRoot,
    PATH: `${phpDir};${join(systemRoot, "System32")}`,
    TEMP: tmp,
    TMP: tmp,
    PHP_INI_SCAN_DIR: "",
    STACKFIZZ_LOG_URL: logUrl,
  };
}

const exists = (p: string) => access(p).then(
  () => true,
  () => false,
);

function isInside(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** The VS 2015–2022 runtime PHP's Windows builds need (spike b). */
async function hasVcRuntime(): Promise<boolean> {
  const system32 = join(process.env.SystemRoot ?? "C:\\Windows", "System32");
  return (await exists(join(system32, "vcruntime140.dll"))) && (await exists(join(system32, "vcruntime140_1.dll")));
}

function vcRuntimeFinding(): DoctorFinding {
  return {
    id: "php.vcRuntime",
    severity: "error",
    title: t("The Microsoft Visual C++ runtime is missing"),
    detail: t("PHP for Windows needs the Visual C++ 2015–2022 Redistributable (x64). Install it from Microsoft (aka.ms/vs/17/release/vc_redist.x64.exe), then start the site again."),
    fix: { label: t("Download from Microsoft"), commandId: "devstack.web.openLink", args: ["vcRuntime"] },
  };
}

/** PHP's own error when it printed one; when Windows blocks php.exe it prints nothing. */
function startFailedMessage(phpError: string | undefined): string {
  return phpError ? t("PHP couldn't start: {0}", phpError) : blockedMessage();
}

function blockedMessage(): string {
  return t("PHP couldn't start. Windows Smart App Control or antivirus software may be blocking php.exe. Run Doctor for details.");
}

function blockedFinding(): DoctorFinding {
  return {
    id: "php.blocked",
    severity: "error",
    title: t("Windows blocked PHP"),
    detail: t("Smart App Control (Windows 11) only runs programs Windows recognises. Stackfizz uses the PHP 8.5 build Windows knows, so this is rare: check your antivirus quarantine first. If Smart App Control still blocks PHP, turn it off in Windows Security > App & browser control > Smart App Control. Your antivirus keeps protecting you either way."),
    fix: { label: t("Open Windows Security"), commandId: "devstack.web.openLink", args: ["windowsSecurity"] },
  };
}

/** `netstat -ano -p tcp` output (one run for all ports; Core's whoUses also runs tasklist, ~0.5 s per port). Empty on failure. */
function listeners(): Promise<string> {
  const netstat = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "netstat.exe");
  return new Promise((resolve) => {
    execFile(netstat, ["-ano", "-p", "tcp"], { timeout: 4000, windowsHide: true, maxBuffer: 4 * 1024 * 1024, shell: false }, (error, stdout) => resolve(error && !stdout ? "" : String(stdout)));
  });
}

function waitForPort(port: number, timeoutMs: number): Promise<boolean> {
  const end = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const tryOnce = () => {
      const socket = connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > end) resolve(false);
        else setTimeout(tryOnce, 50);
      });
    };
    tryOnce();
  });
}
