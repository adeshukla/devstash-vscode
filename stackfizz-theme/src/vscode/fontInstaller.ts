import * as vscode from "vscode";
import { spawn } from "node:child_process";
import { access, mkdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { CATALOG } from "../lib/fontCatalog";
import { matches, planInstall, totalSize, type Command, type Env } from "../lib/fontInstall";
import type { FontId } from "../lib/text";

const TIMEOUT_MS = 30_000;

export function currentEnv(): Env {
  return { platform: process.platform, home: homedir(), localAppData: process.env.LOCALAPPDATA, systemRoot: process.env.SystemRoot };
}

/** Runs one planned command (reg.exe or fc-cache): absolute path, no shell, fixed arguments. */
function run(cmd: Command): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd.file, cmd.args, { shell: false, windowsHide: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd.file} exited with ${code}`))));
  });
}

async function download(url: string, size: number): Promise<Uint8Array> {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const length = Number(res.headers.get("content-length") ?? size);
  if (length > size) throw new Error("File is larger than expected");
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Asks first, then downloads every pinned file, checks size and SHA-256 of all of them before writing
 * anything, writes them to the per-user font folder and registers them. Returns true when installed.
 */
export async function installFont(id: FontId): Promise<boolean> {
  const font = CATALOG[id];
  if (!font) return false;
  const plan = planInstall(id, currentEnv());
  const mb = (totalSize(id) / 1_048_576).toFixed(1);
  const install = vscode.l10n.t("Install");
  const licence = vscode.l10n.t("View licence");
  const answer = await vscode.window.showInformationMessage(
    vscode.l10n.t("Install {0} for your user?", font.family),
    {
      modal: true,
      detail: vscode.l10n.t("Stackfizz downloads {0} files ({1} MB) from the font's official source, checks each one against a pinned SHA-256, and installs them into {2} without admin rights. Licence: SIL Open Font License 1.1 (a copy is saved next to the font).",
        plan.downloads.length,
        mb,
        plan.dir,
      ),
    },
    install,
    licence,
  );
  if (answer === licence) {
    void vscode.env.openExternal(vscode.Uri.parse(font.licence.url));
    return false;
  }
  if (answer !== install) return false;

  try {
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: vscode.l10n.t("Installing {0}…", font.family) }, async (progress) => {
      const files: Array<{ dest: string; bytes: Uint8Array }> = [];
      for (const d of plan.downloads) {
        progress.report({ message: d.file, increment: 80 / plan.downloads.length });
        const bytes = await download(d.url, d.size);
        if (!matches(bytes, d)) throw new Error(vscode.l10n.t("{0} didn't match its checksum, so nothing was installed.", d.file));
        files.push({ dest: d.dest, bytes });
      }
      await mkdir(plan.dir, { recursive: true });
      for (const f of files) {
        await writeFile(`${f.dest}.partial`, f.bytes);
        await rename(`${f.dest}.partial`, f.dest);
      }
      progress.report({ message: vscode.l10n.t("Registering the font"), increment: 20 });
      for (const cmd of plan.commands) {
        if (process.platform === "linux" && !(await access(cmd.file).then(() => true, () => false))) continue; // fc-cache is optional
        await run(cmd);
      }
    });
  } catch (e) {
    void vscode.window.showErrorMessage(vscode.l10n.t("Could not install {0}: {1}", font.family, e instanceof Error ? e.message : String(e)));
    return false;
  }
  void vscode.window.showInformationMessage(vscode.l10n.t("{0} is installed. Close every VS Code window and open VS Code again to use it (reloading the window isn't enough).", font.family));
  return true;
}
