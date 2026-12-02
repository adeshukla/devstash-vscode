import * as vscode from "vscode";
import { CustomizeView, VIEW_ID, confirmReset } from "./vscode/customizePanel";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(VIEW_ID, new CustomizeView(context), { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.commands.registerCommand("devstack.theme.customize", () => CustomizeView.reveal()),
    vscode.commands.registerCommand("devstack.theme.reset", () => confirmReset(context)),
  );
}

export function deactivate(): void {}
