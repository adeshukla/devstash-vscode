import * as vscode from "vscode";
import { t } from "../lib/i18n";
import type { ServiceRegistry } from "../lib/registry";
import { isFree } from "../lib/ports";
import { explainOwner, whoUses } from "../lib/portOwner";

/** Ports local dev tools commonly fight over. A function so labels follow the display language. */
export const commonPorts = (): ReadonlyArray<[number, string]> => [
  [80, "HTTP"],
  [443, "HTTPS"],
  [3000, t("Node / React dev servers")],
  [3306, "MySQL / MariaDB"],
  [3307, "DevStack MariaDB"],
  [5173, "Vite"],
  [5432, "PostgreSQL"],
  [5433, "DevStack PostgreSQL"],
  [5500, t("Live Server (other extension)")],
  [5510, "Stackfizz Live Server"],
  [6379, "Redis / Valkey"],
  [8000, t("PHP / Python dev servers")],
  [8080, "DevStack Web Server"],
  [8025, t("Mail catcher")],
];

/** "Stackfizz: Show Ports in Use": which common ports are busy, and by what. */
export async function showPorts(registry: ServiceRegistry): Promise<void> {
  const ports = new Map<number, string>(commonPorts());
  for (const s of registry.snapshot()) if (s.status.port) ports.set(s.status.port, s.label);

  const items = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: t("Checking ports…") },
    async () =>
      Promise.all(
        [...ports.entries()]
          .sort(([a], [b]) => a - b)
          .map(async ([port, usage]): Promise<vscode.QuickPickItem> => {
            const free = (await isFree(port)) && (await isFree(port, "0.0.0.0"));
            if (free) return { label: `$(circle-outline) ${port}`, description: t("free"), detail: usage };
            const owner = await whoUses(port);
            const who = owner ? `${owner.processName ?? t("unknown program")} (PID ${owner.pid})` : t("in use");
            return {
              label: `$(circle-filled) ${port}`,
              description: who,
              detail: explainOwner(owner) ?? usage,
            };
          }),
      ),
  );

  await vscode.window.showQuickPick(items, {
    title: t("Common development ports"),
    placeHolder: t("Filled circle = in use. Stackfizz picks a free port automatically when one is taken."),
    matchOnDescription: true,
    matchOnDetail: true,
  });
}
