import * as vscode from "vscode";
import { CoreMissingError, CoreTooOldError, EXTENSION_IDS, getCoreApi } from "@devstack/api";

const t = vscode.l10n.t;

/** v0.1 commands. Each placeholder is replaced by a real handler as it is built (docs/PHASES.md). */
const COMMANDS = ["start", "stop", "openSite", "clearCache", "siteSettings"] as const;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  // Registered first so they always respond, even if Core is missing.
  for (const name of COMMANDS) {
    context.subscriptions.push(
      vscode.commands.registerCommand(`devstack.web.${name}`, () => vscode.window.showInformationMessage(t("This isn't built yet."))),
    );
  }

  try {
    const core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
    core.log("php", "Stackfizz PHP Server activated");
  } catch (error) {
    if (error instanceof CoreTooOldError) {
      const update = t("Update Stackfizz");
      const pick = await vscode.window.showWarningMessage(error.message, update);
      if (pick === update) void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.core);
    } else if (error instanceof CoreMissingError) {
      void vscode.window.showWarningMessage(t("Stackfizz PHP Server needs Stackfizz. Install or enable it."));
    } else {
      throw error;
    }
  }
}

export function deactivate(): void {}
