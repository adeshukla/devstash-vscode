import * as vscode from "vscode";
import { createRequire } from "node:module";
import * as esbuild from "esbuild-wasm/lib/browser.js";
import { convert, UnsupportedLanguageError, type EsbuildTransform } from "./lib/code";
import { FORMAT_LANGUAGES, formatterFor, languageFromName, minifiedName, minifierFor } from "./lib/languages";
import { bladeRegions, phpRegions } from "./lib/templates";
import { cleanWhitespace, minimalEdit } from "./lib/text";

type Transform = (text: string, editor: vscode.TextEditor, range: vscode.Range) => string | Promise<string>;
type FormatModule = typeof import("./lib/format");
type OptimizeModule = typeof import("./lib/optimize");
type Indent = { tabSize: number; insertSpaces: boolean };

const OURS = "devstash.stackfizz-utilities";

let esbuildReady: Promise<void> | undefined;
// @types/node has the WebAssembly types but not the global value (that lives in lib.dom).
declare const WebAssembly: { compile(bytes: Uint8Array): Promise<WebAssembly.Module> };

// Heavy tools live in their own files and load on first use, so startup only parses extension.js.
const load = createRequire(__filename);
let formatModule: FormatModule | undefined;
const formatter = (): FormatModule => (formatModule ??= load("./format.js") as FormatModule);
let optimizeModule: OptimizeModule | undefined;
const optimizer = (): OptimizeModule => (optimizeModule ??= load("./optimize.js") as OptimizeModule);

const config = () => vscode.workspace.getConfiguration("devstack.util");
const t = vscode.l10n.t;
let output: vscode.OutputChannel | undefined;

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

  /**
   * Minifies text by kind: HTML, SVG, PHP/Blade templates, SCSS/Less, or esbuild/JSON (also valid JSON
   * in any file). `part` says whether a PHP/Blade selection is PHP code inside one block.
   */
  const minify = async (text: string, languageId: string, fileName: string, indent: Indent, firstLine = 1, part: TemplatePart = "template"): Promise<string> => {
    const kind = minifierFor(languageId, fileName);
    if (kind === "html") return optimizer().minifyHtml(text);
    if (kind === "svg") return optimizer().optimizeSvg(text);
    if (kind === "php" || kind === "blade") return part === "code" ? optimizer().minifyPhpCode(text) : optimizer().minifyTemplate(text, kind);
    if (kind === "scss" || kind === "less") return optimizer().minifyStyles(text, kind);
    return convert(text, languageId, "minify", transform, indent.insertSpaces ? indent.tabSize : "\t", firstLine);
  };

  // registerCommand, not registerTextEditorCommand: the latter doesn't wait for async work, so the edit would land late.
  const command = (id: string, run: (...args: unknown[]) => unknown) => context.subscriptions.push(vscode.commands.registerCommand(id, run));
  const onEditor = (id: string, run: (editor: vscode.TextEditor, arg?: unknown) => Promise<void>) =>
    command(id, (arg?: unknown) => {
      const editor = vscode.window.activeTextEditor;
      return editor && run(editor, arg);
    });
  const register = (id: string, fn: Transform) => onEditor(id, (editor) => applyTransform(editor, fn));

  register("devstack.util.minify", (text, editor, range) => {
    const doc = editor.document;
    const kind = minifierFor(doc.languageId, doc.fileName);
    const part = kind === "php" || kind === "blade" ? templatePart(doc, range, kind) : "template";
    return minify(text, doc.languageId, doc.fileName, indentOf(doc), range.start.line + 1, part);
  });
  register("devstack.util.unminify", async (text, editor, range) => {
    const doc = editor.document;
    const kind = minifierFor(doc.languageId, doc.fileName);
    const indent = indentOf(doc);
    // HTML, SVG, PHP/Blade and SCSS/Less unminify through the formatter; JSON/JS/CSS through esbuild.
    if (kind === "html" || kind === "svg") return formatter().formatText(text, kind === "html" ? "html" : "xml", formatOptions(indent));
    if (kind === "scss" || kind === "less") return formatter().formatText(text, kind, formatOptions(indent));
    if (kind === "php" || kind === "blade") {
      if (templatePart(doc, range, kind) === "code") {
        // PHP code inside one block: format it as a PHP file, then take the opening tag off again.
        return (await formatter().formatText(`<?php\n${text}`, "php", formatOptions(indent))).replace(/^<\?php\s*/, "").trimEnd();
      }
      return formatter().formatText(text, doc.languageId, formatOptions(indent), undefined, doc.fileName);
    }
    return convert(text, doc.languageId, "unminify", transform, indent.insertSpaces ? indent.tabSize : "\t", range.start.line + 1);
  });
  register("devstack.util.cleanWhitespace", (text) => cleanWhitespace(text, config().get<number>("collapseBlankLines", 1)));

  // A VS Code document has one line ending, so this always applies to the whole file.
  // Takes "LF" or "CRLF" as an argument (keybindings); otherwise asks.
  onEditor("devstack.util.normalizeEol", async (editor, arg) => {
    const current = editor.document.eol;
    const items = [
      { label: "LF", detail: t("macOS and Linux"), eol: vscode.EndOfLine.LF },
      { label: "CRLF", detail: t("Windows"), eol: vscode.EndOfLine.CRLF },
    ].map((i) => ({ ...i, description: i.eol === current ? t("current") : undefined }));
    const pick = items.find((i) => i.label === arg) ?? (await vscode.window.showQuickPick(items, { placeHolder: t("Line endings for the whole file") }));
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
      void vscode.window.showWarningMessage(t("The file changed while it was being processed. Nothing was replaced; run the command again."));
      return;
    }
    if (edits.length) await editor.edit((b) => edits.forEach((e) => b.replace(e.range, e.newText)));
  });

  onEditor("devstack.util.toggleFormatOnSave", async () => {
    const on = !config().get<boolean>("formatOnSave", false);
    await config().update("formatOnSave", on, vscode.ConfigurationTarget.Global);
    void vscode.window.showInformationMessage(on ? t("Format on save is on.") : t("Format on save is off."));
  });

  // Minify files from the Explorer (or the open file): to a .min copy, or replacing the originals.
  const filesFrom = (uri: unknown, uris: unknown): vscode.Uri[] => {
    if (Array.isArray(uris) && uris.length) return uris as vscode.Uri[];
    if (uri instanceof vscode.Uri) return [uri];
    const doc = vscode.window.activeTextEditor?.document;
    return doc && doc.uri.scheme === "file" ? [doc.uri] : [];
  };
  command("devstack.util.minifyToCopy", (uri, uris) => minifyFiles(filesFrom(uri, uris), false, minify));
  command("devstack.util.minifyReplace", (uri, uris) => minifyFiles(filesFrom(uri, uris), true, minify));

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
    vscode.languages.registerDocumentFormattingEditProvider(FORMAT_LANGUAGES, { provideDocumentFormattingEdits: (doc, o) => provider(doc, o) }),
    vscode.languages.registerDocumentRangeFormattingEditProvider(FORMAT_LANGUAGES, {
      provideDocumentRangeFormattingEdits: (doc, range, o) => provider(doc, o, range),
    }),
  );

  // Our own on/off switch, so it works without touching editor.defaultFormatter. Manual saves only, like VS Code's.
  context.subscriptions.push(
    vscode.workspace.onWillSaveTextDocument((e) => {
      if (e.reason !== vscode.TextDocumentSaveReason.Manual || !config().get<boolean>("formatOnSave", false)) return;
      if (!formatterFor(e.document.languageId, e.document.fileName)) return;
      e.waitUntil(provider(e.document, indentOf(e.document)));
    }),
  );

  command("devstack.util.useAsDefaultFormatter", async () => {
    const doc = vscode.window.activeTextEditor?.document;
    if (!doc || !formatterFor(doc.languageId, doc.fileName)) {
      void vscode.window.showInformationMessage(t("Open a file Stackfizz can format first."));
      return;
    }
    await vscode.workspace.getConfiguration("editor", { languageId: doc.languageId }).update("defaultFormatter", OURS, vscode.ConfigurationTarget.Global, true);
    void vscode.window.showInformationMessage(t("Stackfizz now formats {0} files, including Shift+Alt+F and format on save.", doc.languageId));
  });
  offerToBeTheFormatter(context);

  // All tools in one list, from the status bar.
  command("devstack.util.showTools", async () => {
    const doc = vscode.window.activeTextEditor?.document;
    const onSave = config().get<boolean>("formatOnSave", false);
    const tools: Array<vscode.QuickPickItem & { id?: string }> = [
      { label: `$(code) ${t("Format")}`, description: t("Selection or whole file"), id: "devstack.util.format" },
      { label: `$(fold) ${t("Minify")}`, id: "devstack.util.minify" },
      { label: `$(unfold) ${t("Unminify")}`, id: "devstack.util.unminify" },
      { label: `$(files) ${t("Minify to .min Copy")}`, description: t("Keeps the original"), id: "devstack.util.minifyToCopy" },
      { label: `$(whitespace) ${t("Clean Up Whitespace")}`, id: "devstack.util.cleanWhitespace" },
      { label: `$(newline) ${t("Normalize Line Endings")}`, id: "devstack.util.normalizeEol" },
      { label: "", kind: vscode.QuickPickItemKind.Separator },
      { label: `$(save) ${t("Format On Save")}`, description: onSave ? t("on") : t("off"), id: "devstack.util.toggleFormatOnSave" },
      { label: `$(check) ${t("Use as Default Formatter")}`, description: t("For Shift+Alt+F and VS Code's own format on save"), id: "devstack.util.useAsDefaultFormatter" },
    ];
    const available = tools.filter((i) => {
      if (!doc) return i.id === "devstack.util.toggleFormatOnSave" || i.kind;
      if (i.id === "devstack.util.minifyToCopy") return doc.uri.scheme === "file" && minifierFor(doc.languageId, doc.fileName);
      return true;
    });
    const pick = await vscode.window.showQuickPick(available, { title: "Stackfizz Minify & Format", placeHolder: t("Pick a tool") });
    if (pick?.id) await vscode.commands.executeCommand(pick.id);
  });

  const status = vscode.window.createStatusBarItem("devstack.util.format", vscode.StatusBarAlignment.Right, 100);
  status.name = "Stackfizz Minify & Format"; // product name, not translated
  status.command = "devstack.util.format";
  const tools = vscode.window.createStatusBarItem("devstack.util.tools", vscode.StatusBarAlignment.Right, 99);
  tools.name = "Stackfizz Minify & Format";
  tools.text = "$(tools)";
  tools.tooltip = t("All Stackfizz Minify & Format tools: minify, unminify, clean up, line endings, format on save");
  tools.command = "devstack.util.showTools";
  const updateStatus = () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.scheme === "output") {
      status.hide();
      tools.hide();
      return;
    }
    const onSave = config().get<boolean>("formatOnSave", false);
    status.text = onSave ? `$(code) ${t("Format · on save")}` : `$(code) ${t("Format")}`;
    status.tooltip = onSave ? t("Format this file. Format on save is on.") : t("Format this file. Format on save is off.");
    status.show();
    tools.show();
  };
  updateStatus();
  context.subscriptions.push(
    status,
    tools,
    vscode.window.onDidChangeActiveTextEditor(updateStatus),
    vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration("devstack.util.formatOnSave") && updateStatus()),
  );
}

export function deactivate(): void {}

/**
 * When the configured default formatter for a file we can format isn't installed (or is turned off),
 * Format Document and format on save silently do nothing. Offer, once, to use Stackfizz instead.
 */
function offerToBeTheFormatter(context: vscode.ExtensionContext): void {
  const asked = new Set<string>();
  const check = async (doc: vscode.TextDocument | undefined) => {
    if (!doc || !formatterFor(doc.languageId, doc.fileName)) return;
    const missing = vscode.workspace.getConfiguration("editor", doc).get<string>("defaultFormatter");
    if (!missing || missing === OURS || vscode.extensions.getExtension(missing) || asked.has(missing)) return;
    if (context.globalState.get<string[]>("dontOfferFormatter", []).includes(missing)) return;
    asked.add(missing);
    const use = t("Use Stackfizz");
    const never = t("Don't Ask Again");
    const choice = await vscode.window.showInformationMessage(
      t("Formatting is set to use {0}, which isn't installed or is turned off, so Format Document and format on save do nothing. Use Stackfizz instead?", missing),
      use,
      t("Not Now"),
      never,
    );
    if (choice === never) await context.globalState.update("dontOfferFormatter", [...context.globalState.get<string[]>("dontOfferFormatter", []), missing]);
    if (choice !== use) return;
    const changed = await replaceFormatter(missing);
    void vscode.window.showInformationMessage(t("Stackfizz now formats your files ({0} settings changed).", changed));
  };
  void check(vscode.window.activeTextEditor?.document);
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor((e) => void check(e?.document)));
}

/** Points every editor.defaultFormatter setting that names `missing` (global, workspace, per language) at Stackfizz. */
async function replaceFormatter(missing: string): Promise<number> {
  let changed = 0;
  const swap = async (cfg: vscode.WorkspaceConfiguration, target: vscode.ConfigurationTarget, inLanguage: boolean) => {
    await cfg.update("defaultFormatter", OURS, target, inLanguage);
    changed++;
  };
  const all = vscode.workspace.getConfiguration("editor");
  const top = all.inspect<string>("defaultFormatter");
  if (top?.globalValue === missing) await swap(all, vscode.ConfigurationTarget.Global, false);
  if (top?.workspaceValue === missing) await swap(all, vscode.ConfigurationTarget.Workspace, false);
  for (const languageId of FORMAT_LANGUAGES) {
    const cfg = vscode.workspace.getConfiguration("editor", { languageId });
    const lang = cfg.inspect<string>("defaultFormatter");
    if (lang?.globalLanguageValue === missing) await swap(cfg, vscode.ConfigurationTarget.Global, true);
    if (lang?.workspaceLanguageValue === missing) await swap(cfg, vscode.ConfigurationTarget.Workspace, true);
  }
  return changed;
}

type Minify = (text: string, languageId: string, fileName: string, indent: Indent) => Promise<string>;

/** Minifies files and folders: next to the original as .min copies, or (after a confirmation) in place. */
async function minifyFiles(roots: vscode.Uri[], replace: boolean, minify: Minify): Promise<void> {
  const files: vscode.Uri[] = [];
  for (const root of roots) {
    const stat = await vscode.workspace.fs.stat(root);
    if (stat.type & vscode.FileType.Directory) {
      // Folders: code, styles, markup and SVG. JSON only when picked by hand (package.json, tsconfig…).
      const found = await vscode.workspace.findFiles(new vscode.RelativePattern(root, "**/*.{js,mjs,cjs,jsx,ts,tsx,mts,cts,css,html,htm,svg}"), "**/{node_modules,.git}/**");
      files.push(...found.filter((f) => minifierFor("", f.path)));
    } else if (minifierFor("", root.path)) files.push(root);
  }
  if (!files.length) {
    void vscode.window.showInformationMessage(t("Nothing to minify here. Minify works on JavaScript, TypeScript, CSS, SCSS, Less, HTML, PHP, Blade, JSON and SVG files that aren't already .min files."));
    return;
  }
  const target = (f: vscode.Uri) => (replace ? f : f.with({ path: minifiedName(f.path) }));

  if (replace) {
    const ok = t("Replace Originals");
    const answer = await vscode.window.showWarningMessage(
      t("Replace {0} original file(s) with minified code? Files that aren't open can't be restored with Ctrl+Z, so commit or back up first.", files.length),
      { modal: true },
      ok,
    );
    if (answer !== ok) return;
  } else {
    const exists = (await Promise.all(files.map((f) => vscode.workspace.fs.stat(target(f)).then(() => true, () => false)))).filter(Boolean).length;
    if (exists) {
      const overwrite = t("Overwrite");
      const skip = t("Skip Existing");
      const answer = await vscode.window.showWarningMessage(t("{0} .min file(s) already exist. Overwrite them?", exists), { modal: true }, overwrite, skip);
      if (!answer) return;
      if (answer === skip) {
        const keep = await Promise.all(files.map((f) => vscode.workspace.fs.stat(target(f)).then(() => false, () => true)));
        files.splice(0, files.length, ...files.filter((_, i) => keep[i]));
      }
    }
  }

  const maxBytes = config().get<number>("maxFileSizeMB", 5) * 1024 * 1024;
  const problems: string[] = [];
  let before = 0;
  let after = 0;
  let done = 0;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t("Minifying"), cancellable: true }, async (progress, token) => {
    for (const file of files) {
      if (token.isCancellationRequested) break;
      const name = vscode.workspace.asRelativePath(file);
      progress.report({ message: name, increment: 100 / files.length });
      const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === file.toString());
      const text = open ? open.getText() : new TextDecoder().decode(await vscode.workspace.fs.readFile(file));
      const size = Buffer.byteLength(text);
      if (size > maxBytes) {
        problems.push(t("{0}: larger than the size limit", name));
        continue;
      }
      let out: string;
      try {
        out = await minify(text, open?.languageId ?? languageFromName(file.path), file.path, open ? indentOf(open) : { tabSize: 2, insertSpaces: true });
      } catch (error) {
        problems.push(`${name}: ${errorMessage(error)}`);
        continue;
      }
      if (replace && open) {
        // Keep open editors in sync (and Ctrl+Z-able), then save.
        const edit = new vscode.WorkspaceEdit();
        edit.replace(file, new vscode.Range(open.positionAt(0), open.positionAt(text.length)), out);
        await vscode.workspace.applyEdit(edit);
        await open.save();
      } else {
        await vscode.workspace.fs.writeFile(target(file), new TextEncoder().encode(out));
      }
      before += size;
      after += Buffer.byteLength(out);
      done++;
    }
  });

  const kb = (n: number) => `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  const saved = before ? Math.round((1 - after / before) * 100) : 0;
  const summary = t("Minified {0} file(s): {1} → {2} ({3}% smaller).", done, kb(before), kb(after), saved);
  if (!problems.length) {
    void vscode.window.showInformationMessage(summary);
    return;
  }
  output ??= vscode.window.createOutputChannel("Stackfizz Minify & Format");
  output.appendLine(problems.join("\n"));
  const details = t("Show Details");
  const choice = await vscode.window.showWarningMessage(`${summary} ${t("{0} file(s) skipped.", problems.length)}`, details);
  if (choice === details) output.show(true);
}

type TemplatePart = "code" | "template";

/** A message to show as it is. */
class SelectionError extends Error {}

/**
 * In a PHP or Blade file, decides what a selection is: PHP code inside one `<?php … ?>` (or
 * `@php … @endphp`) block, or a piece of the template. A selection that starts inside a PHP block
 * and ends outside it can't be minified safely, so it is refused.
 */
function templatePart(doc: vscode.TextDocument, range: vscode.Range, kind: "php" | "blade"): TemplatePart {
  const full = doc.getText();
  const s = doc.offsetAt(range.start);
  const e = doc.offsetAt(range.end);
  const regions = (kind === "php" ? phpRegions(full) : bladeRegions(full).filter((r) => /^(<\?|@php\b)/.test(full.slice(r.start, r.end))));
  for (const r of regions) {
    if (s <= r.start || s >= r.end) continue; // the selection doesn't start inside this block
    if (e <= r.end) return "code";
    throw new SelectionError(t("This selection starts inside a PHP block and ends outside it. Select whole PHP blocks, or only code inside one."));
  }
  return "template";
}

/** Indent of the visible editor for `doc` (it detects the file's own indent), else the editor settings. */
function indentOf(doc: vscode.TextDocument): Indent {
  const options = vscode.window.visibleTextEditors.find((e) => e.document === doc)?.options;
  if (typeof options?.tabSize === "number" && typeof options.insertSpaces === "boolean") return { tabSize: options.tabSize, insertSpaces: options.insertSpaces };
  const editor = vscode.workspace.getConfiguration("editor", doc);
  return { tabSize: editor.get<number>("tabSize", 4), insertSpaces: editor.get<boolean>("insertSpaces", true) };
}

function formatOptions(indent: Indent) {
  const c = config();
  return {
    tabWidth: indent.tabSize,
    useTabs: !indent.insertSpaces,
    printWidth: c.get<number>("printWidth", 80),
    singleQuote: c.get<boolean>("singleQuote", false),
    semi: c.get<boolean>("semicolons", true),
    trailingComma: c.get<"all" | "es5" | "none">("trailingCommas", "all"),
    maxBlankLines: c.get<number>("collapseBlankLines", 1),
  };
}

/** Formatter edits for the whole document or a range, as one minimal replacement. Empty when nothing changes or the text is too large. */
async function formatEdits(doc: vscode.TextDocument, indent: Indent, range?: vscode.Range): Promise<vscode.TextEdit[]> {
  const text = doc.getText();
  if (tooLarge(Buffer.byteLength(text))) return [];
  const out = await formatter().formatText(
    text,
    doc.languageId,
    formatOptions(indent),
    range && { start: doc.offsetAt(range.start), end: doc.offsetAt(range.end) },
    doc.fileName,
  );
  if (out === text) return [];
  const e = minimalEdit(text, out);
  return [vscode.TextEdit.replace(new vscode.Range(doc.positionAt(e.start), doc.positionAt(e.end)), e.text)];
}

/** Shows the size warning (with a button to the setting) and returns true when `bytes` is over the limit. */
function tooLarge(bytes: number): boolean {
  const maxMb = config().get<number>("maxFileSizeMB", 5);
  if (bytes <= maxMb * 1024 * 1024) return false;
  const open = t("Open Settings");
  void vscode.window
    .showWarningMessage(t("This is larger than {0} MB, so it was left as is to keep the editor responsive.", maxMb), open)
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
    void vscode.window.showWarningMessage(t("The file changed while it was being processed. Nothing was replaced; run the command again."));
    return;
  }
  if (results.every((r, i) => r === doc.getText(ranges[i]))) return;
  await editor.edit((edit) => ranges.forEach((r, i) => edit.replace(r, results[i]!))); // one undo step
}

function errorMessage(error: unknown): string {
  if (error instanceof UnsupportedLanguageError) {
    return t("Minify works on JavaScript, TypeScript, CSS, SCSS, Less, HTML, PHP, Blade, JSON and SVG. In other files, select text that is valid JSON.");
  }
  if (error instanceof SelectionError) return error.message;
  // Syntax errors from every tool (esbuild, Prettier, Ruff, gofmt, SVGO, PostCSS) carry a reason and a line.
  const e = error as { reason?: unknown; line?: unknown };
  if (typeof e?.reason === "string" && typeof e.line === "number") return t("Line {0}: {1}", e.line, e.reason);
  return t("Couldn't process this text: {0}", error instanceof Error ? error.message : String(error));
}
