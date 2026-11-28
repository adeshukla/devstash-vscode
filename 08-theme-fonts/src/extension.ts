import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("devstack.fonts.pick", () =>
      vscode.window.showInformationMessage(vscode.l10n.t("The font picker is coming in v0.2. The themes are ready: Preferences → Color Theme.")),
    ),
    vscode.commands.registerCommand("devstack.fonts.undo", () =>
      vscode.window.showInformationMessage(vscode.l10n.t("Nothing to restore yet.")),
    ),
  );
}

export function deactivate(): void {}
