import * as vscode from "vscode";
import { t } from "../lib/i18n";
import { homedir } from "node:os";
import type { DevStackConfig, DoctorFinding } from "@devstack/api";
import {
  checkConflicts,
  checkDisk,
  checkPorts,
  checkSyncedFolder,
  checkTrust,
  diskFree,
  runDoctor,
  type DoctorCheck,
  type PortToCheck,
} from "../lib/doctor";
import { isFree } from "../lib/ports";
import { whoUses } from "../lib/portOwner";
import type { ServiceRegistry } from "../lib/registry";

export interface DoctorDeps {
  registry: ServiceRegistry;
  output: vscode.LogOutputChannel;
  readConfig(folder: string): Promise<DevStackConfig | undefined>;
  runtimesSize(): Promise<number>;
}

export type DoctorSummary = Record<DoctorFinding["severity"], number>;

/** Gathers Core's built-in checks plus every registered provider's doctor() checks. */
async function collect(deps: DoctorDeps): Promise<DoctorFinding[]> {
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
  // Core runs where the code is (extensionKind "workspace"), so remote folders are on this file system too.
  const localFolder = folder && ["file", "vscode-remote"].includes(folder.scheme) ? folder.fsPath : undefined;
  const checks: DoctorCheck[] = [
    { id: "core.trust", label: t("Workspace Trust"), run: () => checkTrust(vscode.workspace.isTrusted) },
    {
      id: "core.disk",
      label: t("Disk space"),
      run: async () => checkDisk(await diskFree(localFolder ?? homedir()), (await deps.runtimesSize()) > 0),
    },
    {
      id: "core.conflicts",
      label: t("Other extensions"),
      run: () => checkConflicts(vscode.extensions.all.map((e) => e.id)),
    },
  ];
  if (localFolder) {
    checks.push(
      { id: "core.synced", label: t("Project folder"), run: () => checkSyncedFolder(localFolder) },
      {
        id: "core.ports",
        label: t("Ports"),
        run: async () => {
          const config = await deps.readConfig(localFolder);
          // Ports our own running services hold are expected, not problems.
          const ours = new Set(deps.registry.snapshot().map((s) => s.status.port));
          const wanted: PortToCheck[] = [];
          if (config?.web?.port) wanted.push({ port: config.web.port, usage: t("web server") });
          const live = config?.liveServer?.port ?? vscode.workspace.getConfiguration("stackfizz.liveServer").get<number>("port", 5510);
          wanted.push({ port: live, usage: t("Live Server") });
          return checkPorts(
            wanted.filter((p) => !ours.has(p.port)),
            { isFree: async (port) => (await isFree(port)) && (await isFree(port, "0.0.0.0")), whoUses },
          );
        },
      },
    );
  }
  for (const provider of deps.registry.all()) {
    const doctor = provider.doctor?.bind(provider);
    if (doctor) checks.push({ id: provider.id, label: provider.label, run: () => doctor() });
  }
  return runDoctor(checks);
}

/** "Stackfizz: Run Doctor". Shows findings in a list; picking one with a fix runs it. */
export async function runDoctorCommand(deps: DoctorDeps): Promise<DoctorSummary> {
  const findings = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: t("Stackfizz Doctor is checking…") },
    () => collect(deps),
  );
  const summary: DoctorSummary = { error: 0, warning: 0, info: 0 };
  deps.output.info(`Doctor: ${findings.length} finding(s)`);
  for (const f of findings) {
    summary[f.severity]++;
    deps.output[f.severity === "info" ? "info" : f.severity === "warning" ? "warn" : "error"](`Doctor: ${f.title}. ${f.detail}`);
  }

  if (!findings.length) {
    void vscode.window.showInformationMessage(t("Stackfizz Doctor found no problems."));
    return summary;
  }

  const icon = { error: "$(error)", warning: "$(warning)", info: "$(info)" } as const;
  // Severity as a word too, never icon/colour alone (UX-GUIDELINES accessibility).
  const word = { error: t("Problem"), warning: t("Warning"), info: t("Note") } as const;
  const items = findings.map((f) => ({
    label: `${icon[f.severity]} ${f.title}`,
    description: f.fix ? `${word[f.severity]} · → ${f.fix.label}` : word[f.severity],
    detail: f.detail,
    finding: f,
  }));
  void vscode.window
    .showQuickPick(items, {
      title: t("Stackfizz Doctor: {0} problem(s), {1} warning(s), {2} note(s)", summary.error, summary.warning, summary.info),
      placeHolder: t("Pick a finding with an arrow to run its fix."),
      matchOnDetail: true,
    })
    .then(async (pick) => {
      const fix = pick?.finding.fix;
      if (fix) await vscode.commands.executeCommand(fix.commandId, ...(fix.args ?? []));
    });
  return summary;
}
