import * as vscode from "vscode";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isSafeName, type DatabaseConnection, type DevStackApi } from "@devstack/api";
import { envValues, laravelDriver, planEnv, planWpConfig, wpValues, type Plan } from "../lib/autofill";
import { createDatabase, databaseExists, dropDatabase, listTables } from "../lib/db";
import { exportSql, importSql } from "../lib/dump";
import { dbNameFor, userFor } from "../lib/names";
import { databaseNames, freeName, parseJsonObject, withDatabase, withoutDatabase } from "../lib/projectConfig";
import { generatePassword } from "../lib/secrets";
import { connectionUrl, redact } from "../lib/sql";
import type { MySqlService } from "./service";

const t = vscode.l10n.t;
const CONFIG_FILE = ".stackfizz.json";
const PREVIEW = "stackfizz-db-preview";

export interface ProjectDb {
  folder: vscode.WorkspaceFolder;
  name: string;
}

/**
 * Project databases (features 4–7, 10): one or more per workspace folder, listed in .stackfizz.json,
 * each with its own user whose password lives only in SecretStorage.
 */
export class Projects {
  private cache: ProjectDb[] = [];
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  private readonly previews = new Map<string, string>();

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly core: DevStackApi,
    private readonly service: MySqlService,
  ) {
    context.subscriptions.push(
      this.changed,
      vscode.workspace.registerTextDocumentContentProvider(PREVIEW, { provideTextDocumentContent: (uri) => this.previews.get(uri.toString()) ?? "" }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => void this.refresh()),
    );
    const watcher = vscode.workspace.createFileSystemWatcher(`**/${CONFIG_FILE}`);
    context.subscriptions.push(watcher, watcher.onDidChange(() => void this.refresh()), watcher.onDidCreate(() => void this.refresh()), watcher.onDidDelete(() => void this.refresh()));
  }

  list(): ProjectDb[] {
    return this.cache;
  }

  async refresh(): Promise<void> {
    const out: ProjectDb[] = [];
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
      if (folder.uri.scheme !== "file") continue;
      const config = parseJsonObject(await readFile(join(folder.uri.fsPath, CONFIG_FILE), "utf8").catch(() => undefined));
      for (const name of config ? databaseNames(config) : []) out.push({ folder, name });
    }
    this.cache = out;
    this.changed.fire();
  }

  connection(name: string): DatabaseConnection | undefined {
    const port = this.service.port;
    if (port === undefined || !this.cache.some((d) => d.name === name)) return undefined;
    return { engine: "mysql", host: "127.0.0.1", port, database: name, user: userFor(name) };
  }

  password(name: string): Promise<string | undefined> {
    return isSafeName(name) ? Promise.resolve(this.context.secrets.get(`db:${name}`)) : Promise.resolve(undefined);
  }

  /** Which database? Skips the question when there's only one (feature 5). */
  async pick(name?: unknown, placeHolder = t("Which database?")): Promise<ProjectDb | undefined> {
    if (typeof name === "string") return this.cache.find((d) => d.name === name);
    if (this.cache.length <= 1) {
      if (!this.cache.length) {
        const create = t("Create Database");
        if ((await vscode.window.showInformationMessage(t("This workspace has no database yet."), create)) === create) return this.create();
      }
      return this.cache[0];
    }
    const choice = await vscode.window.showQuickPick(
      this.cache.map((d) => ({ label: d.name, description: d.folder.name, d })),
      { placeHolder },
    );
    return choice?.d;
  }

  /** Feature 4: database + user + .stackfizz.json entry. Also used by teammates whose config already lists it. */
  async create(folderArg?: vscode.WorkspaceFolder, nameArg?: string): Promise<ProjectDb | undefined> {
    const folder = folderArg ?? (await pickFolder());
    if (!folder) return undefined;
    const port = await this.ensureRunning();
    if (port === undefined) return undefined;
    const rootPw = await this.service.rootPassword();
    const taken = this.cache.map((d) => d.name);
    const name =
      nameArg ??
      (await vscode.window.showInputBox({
        title: t("Create Database"),
        prompt: t("Lowercase letters, digits and dashes. A user with the same name gets access to this database only."),
        value: freeName(dbNameFor(folder.name), taken),
        validateInput: (v) => (isSafeName(v) ? undefined : t("Use lowercase letters, digits and dashes, starting with a letter or digit (at most 63).")),
      }));
    if (!name) return undefined;
    if (!(await this.context.secrets.get(`db:${name}`)) && (await databaseExists(port, rootPw, name))) {
      const reuse = t("Use It");
      const pick = await vscode.window.showWarningMessage(t("A database named {0} already exists on this computer's server, probably from another project. Use it for this project too?", name), { modal: true }, reuse);
      if (pick !== reuse) return undefined;
    }
    const pw = (await this.context.secrets.get(`db:${name}`)) ?? generatePassword(24);
    await createDatabase(port, rootPw, name, userFor(name), pw);
    await this.context.secrets.store(`db:${name}`, pw);
    if (!(await this.addToConfig(folder, name))) return undefined;
    await this.refresh();
    const autofill = t("Fill in .env / wp-config.php");
    void vscode.window.showInformationMessage(t("Database {0} is ready. User {1} has access to it only.", name, userFor(name)), autofill).then((p) => {
      if (p === autofill) void this.autofill(name);
    });
    return { folder, name };
  }

  /** Drops the database and its user after the user types the name. */
  async remove(arg?: unknown): Promise<void> {
    const db = await this.pick(arg, t("Which database do you want to remove?"));
    if (!db) return;
    const typed = await vscode.window.showInputBox({
      title: t("Remove Database {0}", db.name),
      prompt: t("This deletes every table and row in {0} for good. Export it first if you need it. Type the database name to confirm.", db.name),
      validateInput: (v) => (v === db.name ? undefined : t("Type {0} to confirm.", db.name)),
    });
    if (typed !== db.name) return;
    const port = await this.ensureRunning();
    if (port === undefined) return;
    await dropDatabase(port, await this.service.rootPassword(), db.name, userFor(db.name));
    await this.context.secrets.delete(`db:${db.name}`);
    await this.editConfig(db.folder, (c) => withoutDatabase(c, db.name));
    await this.refresh();
    void vscode.window.showInformationMessage(t("Database {0} was removed.", db.name));
  }

  /** Feature 6: diff preview, Apply/Cancel, only DB lines change, backup first. */
  async autofill(arg?: unknown): Promise<void> {
    const db = await this.pick(arg);
    if (!db) return;
    const port = this.service.port ?? (await this.ensureRunning());
    const password = await this.password(db.name);
    if (port === undefined || !password) return;
    const c = { host: "127.0.0.1", port, database: db.name, user: userFor(db.name), password };
    const root = db.folder.uri.fsPath;
    const read = (f: string) => readFile(join(root, f), "utf8").catch(() => undefined);

    let file: string;
    let before: string | undefined;
    let plan: Plan;
    const wp = await read("wp-config.php");
    if (wp !== undefined) {
      file = "wp-config.php";
      before = wp;
      const p = planWpConfig(wp, wpValues(c));
      if (p.missing.length) return void vscode.window.showWarningMessage(t("wp-config.php has no define() for {0}. Add them, or run the WordPress installer with the values from Copy Connection URL.", p.missing.join(", ")));
      plan = p;
    } else if ((await read("wp-config-sample.php")) !== undefined) {
      return void vscode.window.showInformationMessage(t("Run the WordPress installer in the browser. It asks for the database name ({0}), user ({1}), password (use Copy Connection URL) and host ({2}).", db.name, c.user, `127.0.0.1:${port}`));
    } else {
      file = ".env";
      before = await read(".env");
      const base = before ?? (await read(".env.example")) ?? "";
      const driver = laravelDriver(await read(join("config", "database.php")), "mysql");
      plan = planEnv(base, envValues(c, driver), connectionUrl(c));
    }
    if (before !== undefined && !plan.changes.length) return void vscode.window.showInformationMessage(t("{0} already has these database settings.", file));

    const target = vscode.Uri.joinPath(db.folder.uri, file);
    const preview = vscode.Uri.from({ scheme: PREVIEW, path: `/${db.folder.name}/${file}`, query: String(Date.now()) });
    this.previews.set(preview.toString(), plan.text);
    const left = before !== undefined ? target : vscode.Uri.from({ scheme: PREVIEW, path: `/${db.folder.name}/${file} (new)`, query: "empty" });
    await vscode.commands.executeCommand("vscode.diff", left, preview, t("{0}: database settings (preview)", file), { preview: true });

    const keys = plan.changes.map((ch) => ch.key).join(", ");
    let detail = t("Only these lines change: {0}. The password is written to this file only.", keys);
    if (file === ".env" && !(await ignoresEnv(root))) detail += " " + t("Warning: .gitignore doesn't list .env, so the password could be committed. Add .env to .gitignore.");
    const apply = t("Apply");
    const pick = await vscode.window.showInformationMessage(t("Apply these changes to {0}?", file), { modal: true, detail }, apply);
    this.previews.delete(preview.toString());
    if (pick !== apply) return;

    let backup: string | undefined;
    if (before !== undefined) {
      const dir = join(this.context.globalStorageUri.fsPath, "backups");
      await mkdir(dir, { recursive: true });
      backup = join(dir, `${db.folder.name.replace(/[^\w.-]/g, "_")}-${file.replace(/^\./, "")}-${new Date().toISOString().replace(/[:.]/g, "-")}.bak`);
      await writeFile(backup, before);
    }
    await writeFile(target.fsPath, plan.text);
    const show = t("Show Backup");
    void vscode.window.showInformationMessage(backup ? t("{0} updated. The previous version is backed up outside the project.", file) : t("{0} created.", file), ...(backup ? [show] : [])).then((p) => {
      if (p === show && backup) void vscode.window.showTextDocument(vscode.Uri.file(backup), { preview: true });
    });
  }

  /** Feature 7: import a .sql or .sql.gz, streamed, with progress and Cancel. */
  async import(arg?: unknown): Promise<void> {
    const db = await this.pick(arg, t("Import into which database?"));
    if (!db) return;
    const [uri] =
      (await vscode.window.showOpenDialog({ title: t("Import .sql File"), canSelectMany: false, filters: { [t("SQL dump")]: ["sql", "gz"] }, defaultUri: db.folder.uri })) ?? [];
    if (!uri) return;
    const login = await this.login(db.name);
    if (!login) return;
    const tables = await listTables({ ...login, database: db.name });
    if (tables.length) {
      const go = t("Import");
      const pick = await vscode.window.showWarningMessage(
        t("{0} already has {1} tables. Tables in the file replace tables with the same name (their rows are lost). Continue?", db.name, tables.length),
        { modal: true },
        go,
      );
      if (pick !== go) return;
    }
    await this.transfer(t("Importing into {0}", db.name), (signal, progress) =>
      importSql({ ...this.dumpBase(login, db.name), file: uri.fsPath, signal, onProgress: progress }),
    );
  }

  async export(arg?: unknown): Promise<void> {
    const db = await this.pick(arg, t("Export which database?"));
    if (!db) return;
    const uri = await vscode.window.showSaveDialog({
      title: t("Export Database"),
      defaultUri: vscode.Uri.joinPath(db.folder.uri, `${db.name}-${new Date().toISOString().slice(0, 10)}.sql`),
      filters: { [t("SQL dump")]: ["sql"], [t("Compressed SQL dump")]: ["gz"] },
    });
    if (!uri) return;
    const login = await this.login(db.name);
    if (!login) return;
    const ok = await this.transfer(t("Exporting {0}", db.name), (signal, progress) =>
      exportSql({ ...this.dumpBase(login, db.name), file: uri.fsPath, signal, onProgress: progress }),
    );
    if (ok) void vscode.window.showInformationMessage(t("{0} exported to {1}.", db.name, uri.fsPath));
  }

  async copyUrl(arg?: unknown): Promise<void> {
    const db = await this.pick(arg);
    if (!db) return;
    const login = await this.login(db.name);
    if (!login) return;
    await vscode.env.clipboard.writeText(connectionUrl({ host: "127.0.0.1", port: login.port, user: login.user, password: login.password, database: db.name }));
    void vscode.window.showInformationMessage(t("Connection URL for {0} copied. It includes the password, so paste it only into your own tools.", db.name));
  }

  /** Port, user and password of a project database, starting the server if needed. */
  async login(name: string): Promise<{ port: number; user: string; password: string } | undefined> {
    const port = this.service.port ?? (await this.ensureRunning());
    if (port === undefined) return undefined;
    let password = await this.password(name);
    if (!password) {
      // The config lists it (a teammate's project, or a new computer): create it here.
      const db = this.cache.find((d) => d.name === name);
      if (!db) return undefined;
      const create = t("Create It");
      if ((await vscode.window.showInformationMessage(t("Database {0} is listed in {1} but doesn't exist on this computer yet.", name, CONFIG_FILE), create)) !== create) return undefined;
      if (!(await this.create(db.folder, name))) return undefined;
      password = await this.password(name);
    }
    return password ? { port, user: userFor(name), password } : undefined;
  }

  // ---------------------------------------------------------------------------

  private dumpBase(login: { port: number; user: string; password: string }, database: string) {
    return { binDir: this.service.binDir ?? "", tmpDir: this.service.tmpDir, ...login, database };
  }

  private async transfer(title: string, job: (signal: AbortSignal, progress: (done: number, total: number | undefined) => void) => Promise<void>): Promise<boolean> {
    try {
      await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title, cancellable: true }, async (p, token) => {
        const ac = new AbortController();
        token.onCancellationRequested(() => ac.abort());
        let shown = 0;
        await job(ac.signal, (done, total) => {
          const mb = (done / 1024 / 1024).toFixed(0);
          if (total) {
            const pct = Math.floor((done / total) * 100);
            if (pct > shown) {
              p.report({ increment: pct - shown, message: t("{0} of {1} MB", mb, (total / 1024 / 1024).toFixed(0)) });
              shown = pct;
            }
          } else p.report({ message: t("{0} MB", mb) });
        });
      });
      return true;
    } catch (e) {
      const message = redact((e as Error).message, []);
      if (message !== "Cancelled.") void vscode.window.showErrorMessage(t("It didn't finish: {0}", message));
      else void vscode.window.showInformationMessage(t("Cancelled."));
      return false;
    }
  }

  private async ensureRunning(): Promise<number | undefined> {
    if (this.service.port !== undefined) return this.service.port;
    const status = await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: t("Starting the database server…") }, () => this.service.start());
    if (status.state !== "running") {
      if (status.message) void vscode.window.showWarningMessage(status.message);
      return undefined;
    }
    return status.port;
  }

  /** Adds the database to .stackfizz.json; undoes it if the installed Stackfizz can't read the result yet. */
  private async addToConfig(folder: vscode.WorkspaceFolder, name: string): Promise<boolean> {
    const before = await readFile(join(folder.uri.fsPath, CONFIG_FILE), "utf8").catch(() => undefined);
    if (!(await this.editConfig(folder, (c) => withDatabase(c, name)))) return false;
    if (before !== undefined && (await this.core.project.readConfig(folder.uri.fsPath)) === undefined) {
      await writeFile(join(folder.uri.fsPath, CONFIG_FILE), before);
      void vscode.window.showWarningMessage(t("The database works, but your version of Stackfizz can't list it in {0} yet. Update Stackfizz, then run Create Database again to add it.", CONFIG_FILE));
    }
    return true;
  }

  private async editConfig(folder: vscode.WorkspaceFolder, change: (c: Record<string, unknown>) => Record<string, unknown>): Promise<boolean> {
    const path = join(folder.uri.fsPath, CONFIG_FILE);
    const text = await readFile(path, "utf8").catch(() => undefined);
    const config = parseJsonObject(text);
    if (!config) {
      void vscode.window.showWarningMessage(t("{0} isn't valid JSON, so the database wasn't added to it. Fix the file and try again.", CONFIG_FILE));
      return false;
    }
    try {
      await writeFile(path, JSON.stringify(change(config), null, 2) + "\n");
      return true;
    } catch (e) {
      void vscode.window.showWarningMessage((e as Error).message);
      return false;
    }
  }
}

async function pickFolder(): Promise<vscode.WorkspaceFolder | undefined> {
  const folders = (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === "file");
  if (folders.length <= 1) {
    if (!folders.length) void vscode.window.showWarningMessage(t("Open a project folder first."));
    return folders[0];
  }
  const active = vscode.window.activeTextEditor && vscode.workspace.getWorkspaceFolder(vscode.window.activeTextEditor.document.uri);
  return active ?? vscode.window.showWorkspaceFolderPick({ placeHolder: t("Create the database for which project?") });
}

async function ignoresEnv(root: string): Promise<boolean> {
  const text = await readFile(join(root, ".gitignore"), "utf8").catch(() => undefined);
  if (text === undefined) return !(await readFile(join(root, ".git", "HEAD")).then(() => true, () => false)); // no git: nothing to commit
  return text.split(/\r?\n/).some((l) => /^\/?\.env(\*|\.\*)?\s*$/.test(l.trim()));
}
