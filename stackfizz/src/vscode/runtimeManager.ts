import * as vscode from "vscode";
import { join } from "node:path";
import { t } from "../lib/i18n";
import type { RuntimeSpec } from "@devstack/api";
import { currentPlatform, parseManifest, type ManifestEntry } from "../lib/manifest";
import { formatBytes, RuntimeStore } from "../lib/runtimes";

/**
 * VS Code side of the runtime manager: license consent (remembered per runtime version),
 * a cancellable progress notification, and "Remove Downloaded Runtimes".
 * The manifest is read on first use so activation stays fast.
 */
export class RuntimeManager {
  private store: Promise<RuntimeStore> | undefined;
  private cachedSize: number | undefined;
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly log: (line: string) => void,
  ) {}

  async ensure(spec: RuntimeSpec, options: { signal?: AbortSignal } = {}): Promise<string> {
    const store = await this.getStore();
    const label = `${spec.name} ${spec.version}`;
    return vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: t("Getting {0}", label), cancellable: true },
      async (progress, token) => {
        const abort = new AbortController();
        token.onCancellationRequested(() => abort.abort());
        options.signal?.addEventListener("abort", () => abort.abort());
        let last = 0;
        try {
          const folder = await store.ensure(spec, {
            signal: abort.signal,
            onProgress: (received, total) => {
              const pct = Math.floor((received / total) * 100);
              if (pct > last) {
                progress.report({ increment: pct - last, message: `${formatBytes(received)} / ${formatBytes(total)}` });
                last = pct;
              }
            },
          });
          this.invalidate();
          return folder;
        } catch (error) {
          this.log(`Runtime ${label}: ${(error as Error).message}`);
          throw error;
        }
      },
    );
  }

  /** Full path of a single-file runtime (archive "file"), downloading it first if needed. */
  async ensureFile(spec: RuntimeSpec): Promise<string> {
    const folder = await this.ensure(spec);
    const file = (await this.getStore()).singleFile(spec);
    if (!file) throw new Error(t("{0} isn't in Stackfizz's runtime list for {1}.", `${spec.name} ${spec.version}`, String(currentPlatform())));
    return join(folder, file);
  }

  async installed(): Promise<RuntimeSpec[]> {
    return (await this.getStore()).installed();
  }

  /** Disk used by downloaded runtimes, cached until something is added or removed. */
  async totalSize(): Promise<number> {
    if (this.cachedSize === undefined) this.cachedSize = await (await this.getStore()).totalSize();
    return this.cachedSize;
  }

  async removeAll(): Promise<void> {
    const store = await this.getStore();
    const size = await this.totalSize();
    if (size === 0) {
      void vscode.window.showInformationMessage(t("No downloaded runtimes to remove."));
      return;
    }
    const remove = t("Remove");
    const pick = await vscode.window.showWarningMessage(
      t("Remove all downloaded runtimes ({0})?", formatBytes(size)),
      { modal: true, detail: t("Stop running services first. Runtimes are downloaded again the next time a service needs them.") },
      remove,
    );
    if (pick !== remove) return;
    try {
      await store.removeAll();
      this.log(`Removed downloaded runtimes (${formatBytes(size)}).`);
      void vscode.window.showInformationMessage(t("Freed {0}.", formatBytes(size)));
    } catch (error) {
      void vscode.window.showErrorMessage(
        t("Couldn't remove every runtime: {0} A running service may still use one.", (error as Error).message),
      );
    }
    this.invalidate();
  }

  dispose(): void {
    this.changed.dispose();
  }

  private invalidate(): void {
    this.cachedSize = undefined;
    this.changed.fire();
  }

  private getStore(): Promise<RuntimeStore> {
    this.store ??= (async () => {
      const uri = vscode.Uri.joinPath(this.context.extensionUri, "runtimes", "manifest.json");
      const manifest = parseManifest(JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(uri))));
      return new RuntimeStore({
        root: vscode.Uri.joinPath(this.context.globalStorageUri, "runtimes").fsPath,
        manifest,
        platform: currentPlatform(),
        consent: (entry) => this.consent(entry),
      });
    })();
    return this.store;
  }

  /** Shows the license and size before the first download of each runtime version. */
  private async consent(entry: ManifestEntry): Promise<boolean> {
    const key = `runtimeConsent:${entry.name}@${entry.version}`;
    if (this.context.globalState.get<boolean>(key)) return true;
    const download = t("Download");
    const viewLicense = t("View license");
    for (;;) {
      const pick = await vscode.window.showInformationMessage(
        t("Download {0} {1}?", entry.name, entry.version),
        {
          modal: true,
          detail: t(
            "Size: {0}\nLicense: {1}\nFrom: {2}\n\nThe file is checked against a pinned SHA-256 checksum before it's unpacked.",
            formatBytes(entry.sizeBytes),
            entry.license,
            new URL(entry.url).host,
          ),
        },
        download,
        viewLicense,
      );
      if (pick === viewLicense) {
        await vscode.env.openExternal(vscode.Uri.parse(entry.licenseUrl));
        continue;
      }
      if (pick !== download) return false;
      await this.context.globalState.update(key, true);
      return true;
    }
  }
}
