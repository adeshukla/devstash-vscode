/**
 * @devstack/api: the contract between Stackfizz and the other DevStack extensions.
 *
 * This package has NO runtime dependency on "vscode". It is bundled into each extension by esbuild.
 * Rules for changing it are in docs/ARCHITECTURE.md ("Versioning rules").
 */

/** Bump when a member is changed or removed (not when an optional member is added). */
export const API_VERSION = 2 as const;

export const PUBLISHER = "devstash" as const;

export const EXTENSION_IDS = {
  core: `${PUBLISHER}.stackfizz`,
  webServer: `${PUBLISHER}.stackfizz-php`,
  databases: `${PUBLISHER}.stackfizz-databases`,
  mailShare: `${PUBLISHER}.devstack-mail-share`,
  aiAgents: `${PUBLISHER}.devstack-ai-agents`,
  utilities: `${PUBLISHER}.devstack-utilities`,
  containerTemplates: `${PUBLISHER}.devstack-container-templates`,
  themeFonts: `${PUBLISHER}.devstack-theme-fonts`,
} as const;

export type ExtensionKey = keyof typeof EXTENSION_IDS;

// ---------------------------------------------------------------------------
// Small primitives (mirror the VS Code shapes without importing "vscode")
// ---------------------------------------------------------------------------

export interface Disposable {
  dispose(): void;
}

export type Listener<T> = (value: T) => void;

/** Subscribe with `event(listener)`; call `.dispose()` on the result to unsubscribe. */
export type Event<T> = (listener: Listener<T>) => Disposable;

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

export type ServiceCategory = "web" | "database" | "cache" | "mail" | "tunnel" | "container" | "other";
export type ServiceState = "stopped" | "starting" | "running" | "stopping" | "error";

export interface ServiceStatus {
  state: ServiceState;
  port?: number;
  pid?: number;
  /** URL the user can open, for example http://myapp.localhost:8080 */
  url?: string;
  /** Short, plain-language message shown in the dashboard (never secrets). */
  message?: string;
}

export interface ServiceContext {
  /** Absolute path of the workspace folder the service runs for. */
  workspaceFolder: string;
  config: DevStackConfig | undefined;
  log(line: string): void;
  signal: AbortSignal;
}

export interface ServiceProvider {
  /** Lowercase, dot-separated, unique: "web-server.php", "databases.mariadb". */
  readonly id: string;
  readonly label: string;
  readonly category: ServiceCategory;
  /** Extension ID that owns this provider (used in Doctor output and the dashboard). */
  readonly ownerExtensionId: string;
  start(ctx: ServiceContext): Promise<ServiceStatus>;
  stop(): Promise<void>;
  status(): ServiceStatus;
  readonly onDidChangeStatus?: Event<ServiceStatus>;
  /** Optional health checks that feed "DevStack: Run Doctor". */
  doctor?(): Promise<DoctorFinding[]>;
}

export interface ServiceSnapshot {
  id: string;
  label: string;
  category: ServiceCategory;
  ownerExtensionId: string;
  status: ServiceStatus;
}

export interface DoctorFinding {
  id: string;
  severity: "info" | "warning" | "error";
  title: string;
  detail: string;
  /** Optional one-click fix: a command the user can run from the Doctor report. */
  fix?: { label: string; commandId: string; args?: unknown[] };
}

// ---------------------------------------------------------------------------
// Ports, runtimes, project
// ---------------------------------------------------------------------------

export interface PortOwner {
  pid?: number;
  processName?: string;
}

export interface PortsApi {
  isFree(port: number, host?: string): Promise<boolean>;
  /** Returns `preferred` if free, otherwise the next free port above it. */
  findFree(preferred: number, host?: string): Promise<number>;
  whoUses(port: number): Promise<PortOwner | undefined>;
}

export type Platform = "win32-x64" | "win32-arm64" | "darwin-x64" | "darwin-arm64" | "linux-x64" | "linux-arm64";

/** Must match an entry in Core's runtime manifest. Arbitrary URLs are never accepted. */
export interface RuntimeSpec {
  name: string;
  version: string;
}

export interface RuntimesApi {
  /** Downloads (after user consent), verifies SHA-256, unpacks, and returns the install folder. */
  ensure(spec: RuntimeSpec, options?: { signal?: AbortSignal }): Promise<string>;
  installed(): Promise<RuntimeSpec[]>;
}

export type ProjectType = "static" | "php" | "cms" | "laravel" | "node" | "python" | "unknown";

export interface ProjectInfo {
  folder: string;
  type: ProjectType;
  hasConfig: boolean;
  /** Keys of EXTENSION_IDS that would help this project. */
  suggestedExtensions: ExtensionKey[];
}

/** Shape of `.stackfizz.json`. Never holds secrets or executable paths. */
export interface DevStackConfig {
  php?: string;
  web?: { server?: "caddy" | "nginx" | "apache"; root?: string; domain?: string; port?: number };
  databases?: Array<{ engine: "mariadb" | "mysql" | "postgresql"; version?: string; name: string }>;
  cache?: { engine: "valkey" | "garnet" };
  mail?: boolean;
  liveServer?: { root?: string; port?: number };
}

export interface ProjectApi {
  detect(folder: string): Promise<ProjectInfo>;
  readConfig(folder: string): Promise<DevStackConfig | undefined>;
}

// ---------------------------------------------------------------------------
// The API Core returns from activate()
// ---------------------------------------------------------------------------

export interface DevStackApi {
  readonly apiVersion: number;
  registerProvider(provider: ServiceProvider): Disposable;
  getServices(): ServiceSnapshot[];
  readonly onDidChangeServices: Event<ServiceSnapshot[]>;
  readonly ports: PortsApi;
  readonly runtimes: RuntimesApi;
  readonly project: ProjectApi;
  log(source: string, line: string): void;
}

// ---------------------------------------------------------------------------
// Databases API (exported by Stackfizz Databases; read it with getOptionalApi(..., "databases"))
// ---------------------------------------------------------------------------

/** A project database on the local server. Never holds the password. */
export interface DatabaseConnection {
  engine: "mysql";
  host: "127.0.0.1";
  port: number;
  database: string;
  user: string;
}

export interface DatabasesApi {
  /** Databases of the open workspace folders. */
  listDatabases(): DatabaseConnection[];
  getConnection(name: string): DatabaseConnection | undefined;
  /** The project user's password, from VS Code's SecretStorage. Only for local, per-project users. */
  getPassword(name: string): Promise<string | undefined>;
}

// ---------------------------------------------------------------------------
// Helpers for consumers
// ---------------------------------------------------------------------------

/** The part of `vscode.extensions` we need, so this package stays free of the "vscode" runtime. */
export interface ExtensionsLike {
  getExtension<T>(id: string): { readonly isActive: boolean; readonly exports: T; activate(): PromiseLike<T> } | undefined;
}

export class CoreMissingError extends Error {
  constructor() {
    super("Stackfizz isn't installed or is disabled.");
    this.name = "CoreMissingError";
  }
}

export class CoreTooOldError extends Error {
  constructor(
    readonly found: number,
    readonly needed: number,
  ) {
    super(`Stackfizz API v${found} is too old; v${needed} or newer is needed.`);
    this.name = "CoreTooOldError";
  }
}

/** Activates Core if needed and returns its API, checking the API version. */
export async function getCoreApi(extensions: ExtensionsLike, options: { minApiVersion?: number } = {}): Promise<DevStackApi> {
  const ext = extensions.getExtension<DevStackApi>(EXTENSION_IDS.core);
  if (!ext) throw new CoreMissingError();
  const api = ext.isActive ? ext.exports : await ext.activate();
  if (!api || typeof api.apiVersion !== "number") throw new CoreMissingError();
  const needed = options.minApiVersion ?? API_VERSION;
  if (api.apiVersion < needed) throw new CoreTooOldError(api.apiVersion, needed);
  return api;
}

/** Reads another DevStack extension's exported API, or undefined if it isn't installed/active. */
export async function getOptionalApi<T>(extensions: ExtensionsLike, key: ExtensionKey): Promise<T | undefined> {
  const ext = extensions.getExtension<T>(EXTENSION_IDS[key]);
  if (!ext) return undefined;
  try {
    return ext.isActive ? ext.exports : await ext.activate();
  } catch {
    return undefined;
  }
}

const SERVICE_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** "web-server.php" style IDs. */
export function isValidServiceId(id: string): boolean {
  return id.length <= 100 && SERVICE_ID.test(id);
}

/** Safe for database names, site names and folder names: lowercase letters, digits, dashes. */
export function isSafeName(name: string): boolean {
  return SAFE_NAME.test(name);
}
