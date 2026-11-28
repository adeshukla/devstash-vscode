import * as vscode from "vscode";
import { CoreMissingError, CoreTooOldError, EXTENSION_IDS, getCoreApi } from "@devstack/api";
import { createProviders } from "./providers";
import { createApi, type PublicApi } from "./api";

export async function activate(context: vscode.ExtensionContext): Promise<PublicApi> {
  // Commands are registered first so they always respond, even if Core is missing.
  for (const [id, label, version] of PLANNED_COMMANDS) {
    context.subscriptions.push(
      vscode.commands.registerCommand(id, () =>
        vscode.window.showInformationMessage(vscode.l10n.t("{0} is coming in v{1}. See docs/PHASES.md.", label, version)),
      ),
    );
  }

  try {
    const core = await getCoreApi(vscode.extensions, { minApiVersion: 1 });
    for (const provider of createProviders(EXTENSION_IDS.mailShare)) {
      context.subscriptions.push(core.registerProvider(provider));
    }
    core.log("DevStack Mail + Share", "activated");
  } catch (error) {
    if (error instanceof CoreTooOldError) {
      const update = vscode.l10n.t("Update DevStack Core");
      const pick = await vscode.window.showWarningMessage(error.message, update);
      if (pick === update) void vscode.commands.executeCommand("workbench.extensions.search", EXTENSION_IDS.core);
    } else if (error instanceof CoreMissingError) {
      void vscode.window.showWarningMessage(vscode.l10n.t("DevStack Mail + Share needs DevStack Core."));
    } else {
      throw error;
    }
  }

  return createApi();
}

export function deactivate(): void {}

/** [command id, label, version it ships in] — replace each with a real handler as you build it. */
const PLANNED_COMMANDS: Array<[string, string, string]> = [
  ["devstack.mail.start", "Start Mail Catcher", "0.1"],
  ["devstack.mail.stop", "Stop Mail Catcher", "0.1"],
  ["devstack.mail.openInbox", "Open Inbox", "0.1"],
  ["devstack.mail.copySmtp", "Copy SMTP Settings", "0.1"],
  ["devstack.share.start", "Share Local Site…", "0.1"],
  ["devstack.share.stop", "Stop Sharing", "0.1"],
  ["devstack.share.copyLink", "Copy Share Link", "0.1"],
];
