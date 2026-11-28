import { statfs } from "node:fs/promises";
import type { DoctorFinding, PortOwner } from "@devstack/api";
import { t } from "./i18n";
import { explainOwner } from "./portOwner";

/**
 * Doctor: runs health checks and returns plain-language findings, worst first.
 * Checks are pure where possible; the VS Code layer passes in what they need.
 */
export interface DoctorCheck {
  id: string;
  label: string;
  run(): Promise<DoctorFinding[]> | DoctorFinding[];
}

const ORDER = { error: 0, warning: 1, info: 2 } as const;

/** Runs every check in parallel. A check that throws or hangs becomes a warning, never a crash. */
export async function runDoctor(checks: readonly DoctorCheck[], timeoutMs = 5000): Promise<DoctorFinding[]> {
  const results = await Promise.all(
    checks.map(async (check): Promise<DoctorFinding[]> => {
      let timer: NodeJS.Timeout | undefined;
      try {
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(t("It took longer than {0} seconds.", timeoutMs / 1000))), timeoutMs);
        });
        const found = await Promise.race([Promise.resolve(check.run()), timeout]);
        return Array.isArray(found) ? found : [];
      } catch (error) {
        return [
          {
            id: `${check.id}.failed`,
            severity: "warning",
            title: t("The \"{0}\" check didn't finish", check.label),
            detail: (error as Error).message || t("Unknown error."),
          },
        ];
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return results.flat().sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}

export function checkTrust(trusted: boolean): DoctorFinding[] {
  if (trusted) return [];
  return [
    {
      id: "core.restricted-mode",
      severity: "warning",
      title: t("This folder is in Restricted Mode"),
      detail: t("VS Code doesn't trust this folder yet, so Stackfizz can't start services. Trust it only if you trust its author."),
      fix: { label: t("Manage Workspace Trust"), commandId: "workbench.trust.manage" },
    },
  ];
}

/** OneDrive (and similar) sync folders lock files during builds and sync node_modules. */
export function checkSyncedFolder(folder: string, env: NodeJS.ProcessEnv = process.env): DoctorFinding[] {
  const norm = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase() + "/";
  const target = norm(folder);
  const roots = [env.OneDrive, env.OneDriveConsumer, env.OneDriveCommercial].filter((r): r is string => !!r).map(norm);
  const synced = roots.some((r) => target.startsWith(r)) || /\/(onedrive( - [^/]+)?|dropbox|google drive|icloud drive)\//.test(target);
  if (!synced) return [];
  return [
    {
      id: "core.synced-folder",
      severity: "warning",
      title: t("The project is in a synced folder"),
      detail: t(
        "Sync apps like OneDrive or Dropbox can lock files while servers write to them and try to upload node_modules. Move the project to a folder like C:\\dev, or exclude node_modules from sync.",
      ),
    },
  ];
}

export async function diskFree(path: string): Promise<number> {
  const s = await statfs(path);
  return s.bavail * s.bsize;
}

export function checkDisk(freeBytes: number, hasRuntimes: boolean): DoctorFinding[] {
  const gb = freeBytes / 1024 ** 3;
  if (gb >= 2) return [];
  const finding: DoctorFinding = {
    id: "core.disk-space",
    severity: gb < 0.5 ? "error" : "warning",
    title: t("Low disk space: {0} GB free", gb.toFixed(1)),
    detail: t("Databases and downloads can fail when the disk is almost full. Free some space."),
  };
  if (hasRuntimes) finding.fix = { label: t("Remove downloaded runtimes"), commandId: "stackfizz.runtimes.remove" };
  return [finding];
}

/** Extensions that also run a static preview server. Not an error: they just compete for ports. */
export const CONFLICTING_EXTENSIONS: Readonly<Record<string, string>> = {
  "ritwickdey.liveserver": "Live Server",
  "ms-vscode.live-server": "Live Preview",
  "yandeu.five-server": "Five Server",
};

export function checkConflicts(installedIds: readonly string[]): DoctorFinding[] {
  return installedIds
    .map((id) => id.toLowerCase())
    .filter((id) => id in CONFLICTING_EXTENSIONS)
    .map((id) => ({
      id: `core.conflict.${id}`,
      severity: "info" as const,
      title: t("\"{0}\" is also installed", CONFLICTING_EXTENSIONS[id]!),
      detail: t("It also serves pages from your folder. Both work, but use one at a time so you know which tab auto-reloads."),
      fix: { label: t("Show extension"), commandId: "workbench.extensions.search", args: [id] },
    }));
}

export interface PortToCheck {
  port: number;
  usage: string;
}

/** Ports the project wants (from .stackfizz.json) that something else already holds. */
export async function checkPorts(
  ports: readonly PortToCheck[],
  deps: { isFree(port: number): Promise<boolean>; whoUses(port: number): Promise<PortOwner | undefined> },
): Promise<DoctorFinding[]> {
  const findings: DoctorFinding[] = [];
  for (const { port, usage } of ports) {
    if (await deps.isFree(port)) continue;
    const owner = await deps.whoUses(port);
    const who = owner ? t("{0} (PID {1})", owner.processName ?? t("a program"), owner.pid ?? "?") : t("another program");
    findings.push({
      id: `core.port.${port}`,
      severity: "warning",
      title: t("Port {0} ({1}) is taken by {2}", port, usage, who),
      detail: `${explainOwner(owner) ?? t("Stackfizz will use the next free port instead.")} ${t("You can also set another port in .stackfizz.json.")}`,
      fix: { label: t("Show ports in use"), commandId: "stackfizz.ports.show" },
    });
  }
  return findings;
}
