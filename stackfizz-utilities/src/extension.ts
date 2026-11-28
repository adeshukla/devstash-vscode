import * as vscode from "vscode";
import * as esbuild from "esbuild-wasm/lib/browser.js";
import { CodeSyntaxError, convert, UnsupportedLanguageError, type EsbuildTransform, type Mode } from "./lib/code";
import { cleanWhitespace } from "./lib/text";

type Transform = (text: string, editor: vscode.TextEditor, range: vscode.Range) => string | Promise<string>;

let esbuildReady: Promise<void> | undefined;
// @types/node has the WebAssembly types but not the global value (that lives in lib.dom).
declare const WebAssembly: { compile(bytes: Uint8Array): Promise<WebAssembly.Module> };

export function activate(context: vscode.ExtensionContext): void {
  // Compiled on first use, not on activation (14 MB of WASM, ~50 ms).
  const transform: EsbuildTransform = async (code, options) => {
    esbuildReady ??= (async () => {
      const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(context.extensionUri, "dist", "esbuild.wasm"));
      await esbuild.initialize({ wasmModule: await WebAssembly.compile(bytes), worker: false });
    })().catch((error: unknown) => {
      esbuildReady = undefined; // let the next command try again
      throw error;
    });
    await esbuildReady;
    return esbuild.transform(code, options);
  };

  const code = (mode: Mode): Transform => (text, editor, range) => {
    const { insertSpaces, tabSize } = editor.options;
    const indent = insertSpaces === false ? "\t" : typeof tabSize === "number" ? tabSize : 2;
    return convert(text, editor.document.languageId, mode, transform, indent, range.start.line + 1);
  };

  // registerCommand, not registerTextEditorCommand: the latter doesn't wait for async work, so the edit would land late.
  const onEditor = (id: string, run: (editor: vscode.TextEditor, arg?: unknown) => Promise<void>) =>
    context.subscriptions.push(
      vscode.commands.registerCommand(id, (arg?: unknown) => {
        const editor = vscode.window.activeTextEditor;
        return editor && run(editor, arg);
      }),
    );
  const register = (id: string, fn: Transform) => onEditor(id, (editor) => applyTransform(editor, fn));

  register("devstack.util.minify", code("minify"));
  register("devstack.util.unminify", code("unminify"));
  register("devstack.util.cleanWhitespace", (text) =>
    cleanWhitespace(text, vscode.workspace.getConfiguration("devstack.util").get<number>("collapseBlankLines", 1)),
  );

  // A VS Code document has one line ending, so this always applies to the whole file.
  // Takes "LF" or "CRLF" as an argument (keybindings); otherwise asks.
  onEditor("devstack.util.normalizeEol", async (editor, arg) => {
    const current = editor.document.eol;
    const items = [
      { label: "LF", detail: vscode.l10n.t("macOS and Linux"), eol: vscode.EndOfLine.LF },
      { label: "CRLF", detail: vscode.l10n.t("Windows"), eol: vscode.EndOfLine.CRLF },
    ].map((i) => ({ ...i, description: i.eol === current ? vscode.l10n.t("current") : undefined }));
    const pick = items.find((i) => i.label === arg) ?? (await vscode.window.showQuickPick(items, { placeHolder: vscode.l10n.t("Line endings for the whole file") }));
    if (!pick || pick.eol === current) return;
    // A WorkspaceEdit, because editor.edit's setEndOfLine can't be undone with Ctrl+Z (VS Code 1.105).
    const edit = new vscode.WorkspaceEdit();
    edit.set(editor.document.uri, [vscode.TextEdit.setEndOfLine(pick.eol)]);
    await vscode.workspace.applyEdit(edit);
  });
}

export function deactivate(): void {}

/** Runs `fn` on every selection (or the whole file when nothing is selected) and applies the result as one undo step. */
async function applyTransform(editor: vscode.TextEditor, fn: Transform): Promise<void> {
  const doc = editor.document;
  const selected = editor.selections.filter((s) => !s.isEmpty);
  const ranges: vscode.Range[] = selected.length ? selected : [new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))];

  const maxMb = vscode.workspace.getConfiguration("devstack.util").get<number>("maxFileSizeMB", 5);
  const bytes = ranges.reduce((sum, r) => sum + Buffer.byteLength(doc.getText(r)), 0);
  if (bytes > maxMb * 1024 * 1024) {
    const open = vscode.l10n.t("Open Settings");
    void vscode.window
      .showWarningMessage(vscode.l10n.t("This is larger than {0} MB, so it was left as is to keep the editor responsive.", maxMb), open)
      .then((choice) => choice === open && vscode.commands.executeCommand("workbench.action.openSettings", "devstack.util.maxFileSizeMB"));
    return;
  }

  const version = doc.version;
  let results: string[];
  try {
    results = await Promise.all(ranges.map((r) => fn(doc.getText(r), editor, r)));
  } catch (error) {
    void vscode.window.showWarningMessage(errorMessage(error));
    return;
  }
  if (doc.version !== version) {
    void vscode.window.showWarningMessage(vscode.l10n.t("The file changed while it was being processed. Nothing was replaced; run the command again."));
    return;
  }
  if (results.every((r, i) => r === doc.getText(ranges[i]))) return;
  await editor.edit((edit) => ranges.forEach((r, i) => edit.replace(r, results[i]!))); // one undo step
}

function errorMessage(error: unknown): string {
  if (error instanceof UnsupportedLanguageError) {
    return vscode.l10n.t("This works on JSON, JavaScript, JSX and CSS. For other files, select text that is valid JSON.");
  }
  if (error instanceof CodeSyntaxError) return vscode.l10n.t("Line {0}: {1}", error.line, error.reason);
  return vscode.l10n.t("Couldn't process this text: {0}", error instanceof Error ? error.message : String(error));
}
