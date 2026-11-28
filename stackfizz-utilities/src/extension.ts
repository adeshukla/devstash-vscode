import * as vscode from "vscode";
import { createRequire } from "node:module";
import * as esbuild from "esbuild-wasm/lib/browser.js";
import { CodeSyntaxError, convert, UnsupportedLanguageError, type EsbuildTransform, type Mode } from "./lib/code";
import { PARSERS } from "./lib/languages";
import { cleanWhitespace, minimalEdit } from "./lib/text";

type Transform = (text: string, editor: vscode.TextEditor, range: vscode.Range) => string | Promise<string>;
type FormatModule = typeof import("./lib/format");
type Indent = { tabSize: number; insertSpaces: boolean };

let esbuildReady: Promise<void> | undefined;
// @types/node has the WebAssembly types but not the global value (that lives in lib.dom).
declare const WebAssembly: { compile(bytes: Uint8Array): Promise<WebAssembly.Module> };

let formatModule: FormatModule | undefined;
/** Prettier lives in dist/format.js (~1 MB), loaded on the first format instead of at startup. */
const prettier = (): FormatModule => (formatModule ??= createRequire(__filename)("./format.js") as FormatModule);

const config = () => vscode.workspace.getConfiguration("devstack.util");
const PRETTIER_LANGUAGES = Object.keys(PARSERS);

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
    const { insertSpaces, tabSize } = indentOf(editor.document);
    return convert(text, editor.document.languageId, mode, transform, insertSpaces ? tabSize : "\t", range.start.line + 1);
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
  register("devstack.util.cleanWhitespace", (text) => cleanWhitespace(text, config().get<number>("collapseBlankLines", 1)));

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

  // One click: the editor title button, the status bar item, or the Command Palette.
  // Formats the selection if there is one, otherwise the whole file; one undo step.
  onEditor("devstack.util.format", async (editor) => {
    const doc = editor.document;
    const range = editor.selection.isEmpty ? undefined : editor.selection;
    const version = doc.version;
    let edits: vscode.TextEdit[];
    try {
      edits = await formatEdits(doc, indentOf(doc), range);
    } catch (error) {
      void vscode.window.showWarningMessage(errorMessage(error));
      return;
    }
    if (doc.version !== version) {
      void vscode.window.showWarningMessage(vscode.l10n.t("The file changed while it was being processed. Nothing was replaced; run the command again."));
      return;
    }
    if (edits.length) await editor.edit((b) => edits.forEach((e) => b.replace(e.range, e.newText)));
  });

  onEditor("devstack.util.toggleFormatOnSave", async () => {
    const on = !config().get<boolean>("formatOnSave", false);
    await config().update("formatOnSave", on, vscode.ConfigurationTarget.Global);
    void vscode.window.showInformationMessage(on ? vscode.l10n.t("Format on save is on.") : vscode.l10n.t("Format on save is off."));
  });

  // Also a normal VS Code formatter: Format Document (Shift+Alt+F), Format Selection and editor.formatOnSave use it.
  const provider = async (doc: vscode.TextDocument, options: vscode.FormattingOptions, range?: vscode.Range) => {
    try {
      return await formatEdits(doc, options, range);
    } catch (error) {
      void vscode.window.showWarningMessage(errorMessage(error));
      return [];
    }
  };
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(PRETTIER_LANGUAGES, { provideDocumentFormattingEdits: (doc, o) => provider(doc, o) }),
    vscode.languages.registerDocumentRangeFormattingEditProvider(PRETTIER_LANGUAGES, {
      provideDocumentRangeFormattingEdits: (doc, range, o) => provider(doc, o, range),
    }),
  );

  // Our own on/off switch, so it works without touching editor.defaultFormatter. Manual saves only, like VS Code's.
  context.subscriptions.push(
    vscode.workspace.onWillSaveTextDocument((e) => {
      if (e.reason !== vscode.TextDocumentSaveReason.Manual || !config().get<boolean>("formatOnSave", false)) return;
      if (!PRETTIER_LANGUAGES.includes(e.document.languageId)) return;
      e.waitUntil(provider(e.document, indentOf(e.document)));
    }),
  );

  const status = vscode.window.createStatusBarItem("devstack.util.format", vscode.StatusBarAlignment.Right, 100);
  status.name = vscode.l10n.t("Stackfizz Format");
  status.command = "devstack.util.format";
  const updateStatus = () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.scheme === "output") return status.hide();
    const onSave = config().get<boolean>("formatOnSave", false);
    status.text = onSave ? `$(code) ${vscode.l10n.t("Format · on save")}` : `$(code) ${vscode.l10n.t("Format")}`;
    status.tooltip = onSave ? vscode.l10n.t("Format this file. Format on save is on.") : vscode.l10n.t("Format this file. Format on save is off.");
    status.show();
  };
  updateStatus();
  context.subscriptions.push(
    status,
    vscode.window.onDidChangeActiveTextEditor(updateStatus),
    vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration("devstack.util.formatOnSave") && updateStatus()),
  );
}

export function deactivate(): void {}

/** Indent of the visible editor for `doc` (it detects the file's own indent), else the editor settings. */
function indentOf(doc: vscode.TextDocument): Indent {
  const options = vscode.window.visibleTextEditors.find((e) => e.document === doc)?.options;
  if (typeof options?.tabSize === "number" && typeof options.insertSpaces === "boolean") return { tabSize: options.tabSize, insertSpaces: options.insertSpaces };
  const editor = vscode.workspace.getConfiguration("editor", doc);
  return { tabSize: editor.get<number>("tabSize", 4), insertSpaces: editor.get<boolean>("insertSpaces", true) };
}

/** Prettier edits for the whole document or a range, as one minimal replacement. Empty when nothing changes or the text is too large. */
async function formatEdits(doc: vscode.TextDocument, indent: Indent, range?: vscode.Range): Promise<vscode.TextEdit[]> {
  const text = doc.getText();
  if (tooLarge(Buffer.byteLength(text))) return [];
  const c = config();
  const out = await prettier().formatText(
    text,
    doc.languageId,
    {
      tabWidth: indent.tabSize,
      useTabs: !indent.insertSpaces,
      printWidth: c.get<number>("printWidth", 80),
      singleQuote: c.get<boolean>("singleQuote", false),
      semi: c.get<boolean>("semicolons", true),
      trailingComma: c.get<"all" | "es5" | "none">("trailingCommas", "all"),
      maxBlankLines: c.get<number>("collapseBlankLines", 1),
    },
    range && { start: doc.offsetAt(range.start), end: doc.offsetAt(range.end) },
  );
  if (out === text) return [];
  const e = minimalEdit(text, out);
  return [vscode.TextEdit.replace(new vscode.Range(doc.positionAt(e.start), doc.positionAt(e.end)), e.text)];
}

/** Shows the size warning (with a button to the setting) and returns true when `bytes` is over the limit. */
function tooLarge(bytes: number): boolean {
  const maxMb = config().get<number>("maxFileSizeMB", 5);
  if (bytes <= maxMb * 1024 * 1024) return false;
  const open = vscode.l10n.t("Open Settings");
  void vscode.window
    .showWarningMessage(vscode.l10n.t("This is larger than {0} MB, so it was left as is to keep the editor responsive.", maxMb), open)
    .then((choice) => choice === open && vscode.commands.executeCommand("workbench.action.openSettings", "devstack.util.maxFileSizeMB"));
  return true;
}

/** Runs `fn` on every selection (or the whole file when nothing is selected) and applies the result as one undo step. */
async function applyTransform(editor: vscode.TextEditor, fn: Transform): Promise<void> {
  const doc = editor.document;
  const selected = editor.selections.filter((s) => !s.isEmpty);
  const ranges: vscode.Range[] = selected.length ? selected : [new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))];
  if (tooLarge(ranges.reduce((sum, r) => sum + Buffer.byteLength(doc.getText(r)), 0))) return;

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
  if (error instanceof CodeSyntaxError || (formatModule && error instanceof formatModule.FormatSyntaxError)) {
    return vscode.l10n.t("Line {0}: {1}", error.line, error.reason);
  }
  return vscode.l10n.t("Couldn't process this text: {0}", error instanceof Error ? error.message : String(error));
}
