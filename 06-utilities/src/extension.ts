import * as vscode from "vscode";
import { cleanWhitespace, minifyJson, normalizeEol, prettyJson } from "./lib/text";

type Transform = (text: string, languageId: string) => string;

export function activate(context: vscode.ExtensionContext): void {
  const register = (id: string, transform: Transform) =>
    context.subscriptions.push(vscode.commands.registerTextEditorCommand(id, (editor) => applyTransform(editor, transform)));

  register("devstack.util.minify", (text, lang) => {
    if (lang === "json" || lang === "jsonc") return minifyJson(text);
    throw new UserError(vscode.l10n.t("Minify for {0} arrives in v0.1 (esbuild / Lightning CSS). JSON works today.", lang));
  });
  register("devstack.util.unminify", (text, lang) => {
    if (lang === "json" || lang === "jsonc") return prettyJson(text);
    throw new UserError(vscode.l10n.t("Unminify for {0} arrives in v0.2 (Prettier). JSON works today.", lang));
  });
  register("devstack.util.cleanWhitespace", (text) => {
    const max = vscode.workspace.getConfiguration("devstack.util").get<number>("collapseBlankLines", 1);
    return cleanWhitespace(text, max);
  });
  register("devstack.util.normalizeEol", (text) => normalizeEol(text, "\n"));

  for (const [id, version] of [
    ["devstack.util.base64Encode", "0.2"],
    ["devstack.util.base64Decode", "0.2"],
    ["devstack.util.jwtDecode", "0.2"],
    ["devstack.util.formatAny", "0.2"],
  ] as const) {
    context.subscriptions.push(
      vscode.commands.registerCommand(id, () => vscode.window.showInformationMessage(vscode.l10n.t("Coming in v{0}.", version))),
    );
  }
}

export function deactivate(): void {}

class UserError extends Error {}

async function applyTransform(editor: vscode.TextEditor, transform: Transform): Promise<void> {
  const doc = editor.document;
  const maxMb = vscode.workspace.getConfiguration("devstack.util").get<number>("maxFileSizeMB", 5);
  const useSelection = !editor.selection.isEmpty;
  const range = useSelection ? editor.selection : new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length));
  const text = doc.getText(range);
  if (Buffer.byteLength(text) > maxMb * 1024 * 1024) {
    void vscode.window.showWarningMessage(vscode.l10n.t("This is larger than {0} MB. Change devstack.util.maxFileSizeMB to process it.", maxMb));
    return;
  }
  try {
    const result = transform(text, doc.languageId);
    if (result !== text) await editor.edit((edit) => edit.replace(range, result)); // one undo step
  } catch (error) {
    const message = error instanceof UserError ? error.message : vscode.l10n.t("Couldn't process this text: {0}", (error as Error).message);
    void vscode.window.showWarningMessage(message);
  }
}
