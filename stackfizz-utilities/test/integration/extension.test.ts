/// <reference types="mocha" />
import * as assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";

const ID = "devstash.stackfizz-utilities";

async function open(language: string, content: string): Promise<vscode.TextEditor> {
  const doc = await vscode.workspace.openTextDocument({ language, content });
  const editor = await vscode.window.showTextDocument(doc);
  editor.options = { insertSpaces: true, tabSize: 4 };
  return editor;
}

/** Runs the command, checks the result, then checks that one undo restores the original. */
async function check(editor: vscode.TextEditor, command: string, expected: string): Promise<void> {
  const text = () => editor.document.getText().replace(/\r\n/g, "\n"); // untitled files are CRLF on Windows
  const before = text();
  await vscode.commands.executeCommand(command);
  assert.equal(text(), expected, command);
  await vscode.commands.executeCommand("undo");
  assert.equal(text(), before, `${command}: one undo restores the original`);
}

suite("Stackfizz Minify & Format in VS Code", () => {
  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension(ID);
    assert.ok(ext, `extension ${ID} is installed`);
    const t = performance.now();
    await ext.activate();
    const ms = performance.now() - t;
    console.log(`    activation: ${ms.toFixed(1)} ms`);
    assert.ok(ms < (process.env.CI ? 500 : 100), `activation took ${ms.toFixed(0)} ms`);
  });

  teardown(() => vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor"));

  test("registers every contributed command", async () => {
    const ext = vscode.extensions.getExtension(ID)!;
    const contributed = (ext.packageJSON as { contributes: { commands: Array<{ command: string }> } }).contributes.commands.map((c) => c.command);
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.deepEqual(contributed.filter((id) => !registered.has(id)), []);
  });

  // [command, language, input, expected]. JSON follows the editor's indent (4 here); esbuild prints JS/CSS with 2.
  const cases: Array<[string, string, string, string]> = [
    ["devstack.util.minify", "json", '{ "a": 1,\n  "b": [1, 2] }', '{"a":1,"b":[1,2]}'],
    ["devstack.util.unminify", "json", '{"a":1}', '{\n    "a": 1\n}'],
    ["devstack.util.minify", "javascript", "let a = 1;\nconsole.log( a );", "let a=1;console.log(a);"],
    ["devstack.util.unminify", "javascript", "function f(a){return a+1}", "function f(a) {\n  return a + 1;\n}"],
    ["devstack.util.minify", "css", ".a { color: #ff0000; }\n.b { margin: 0px }", ".a{color:red}.b{margin:0}"],
    ["devstack.util.unminify", "css", ".a{color:red}", ".a {\n  color: red;\n}"],
    ["devstack.util.cleanWhitespace", "plaintext", "a  \n\n\n\nb ", "a\n\nb"],
  ];

  for (const [command, language, input, expected] of cases) {
    test(`${command} on a whole ${language} file`, async () => {
      await check(await open(language, `${input}\n`), command, `${expected}\n`);
    });

    test(`${command} on a ${language} selection`, async () => {
      const editor = await open(language, `${input}\n// KEEP ME\n`);
      editor.selection = new vscode.Selection(new vscode.Position(0, 0), editor.document.positionAt(input.length));
      await check(editor, command, `${expected}\n// KEEP ME\n`);
    });
  }

  test("normalizeEol switches the whole file, undone in one step", async () => {
    const editor = await open("plaintext", "a\r\nb\r\n");
    assert.equal(editor.document.eol, vscode.EndOfLine.CRLF);
    await vscode.commands.executeCommand("devstack.util.normalizeEol", "LF"); // without the argument it asks
    assert.equal(editor.document.eol, vscode.EndOfLine.LF);
    await vscode.commands.executeCommand("undo");
    assert.equal(editor.document.eol, vscode.EndOfLine.CRLF);
  });

  test("leaves text over the size limit alone", async () => {
    const config = vscode.workspace.getConfiguration("devstack.util");
    await config.update("maxFileSizeMB", 1, vscode.ConfigurationTarget.Global);
    try {
      const big = `[${"1,".repeat(600_000)}1]`;
      const editor = await open("json", big);
      await vscode.commands.executeCommand("devstack.util.unminify");
      assert.equal(editor.document.getText(), big);
    } finally {
      await config.update("maxFileSizeMB", undefined, vscode.ConfigurationTarget.Global);
    }
  });

  // [language, input, expected with a 4-space editor]
  const formatCases: Array<[string, string, string]> = [
    ["javascript", "const a={b:1}\nfunction f( x ){return x+1}", "const a = { b: 1 };\nfunction f(x) {\n    return x + 1;\n}\n"],
    ["typescript", "let a:number=1", "let a: number = 1;\n"],
    ["css", "a{color:red}", "a {\n    color: red;\n}\n"],
    ["html", "<ul><li>a</li></ul>", "<ul>\n    <li>a</li>\n</ul>\n"],
    ["markdown", "#  Title\n* a", "# Title\n\n- a\n"],
    ["plaintext", "a  \n\n\n\nb", "a\n\nb\n"],
  ];
  for (const [language, input, expected] of formatCases) {
    test(`format a whole ${language} file in one click, one undo`, async () => {
      await check(await open(language, input), "devstack.util.format", expected);
    });
  }

  test("format only the selected statement", async () => {
    const editor = await open("javascript", "const a={b:1}\nconst c={d:2}\n");
    editor.selection = new vscode.Selection(1, 0, 1, 13);
    await check(editor, "devstack.util.format", "const a={b:1}\nconst c = { d: 2 };\n");
  });

  test("follows the quote and semicolon settings", async () => {
    const config = vscode.workspace.getConfiguration("devstack.util");
    await config.update("singleQuote", true, vscode.ConfigurationTarget.Global);
    await config.update("semicolons", false, vscode.ConfigurationTarget.Global);
    try {
      await check(await open("javascript", 'let a = "x";'), "devstack.util.format", "let a = 'x'\n");
    } finally {
      await config.update("singleQuote", undefined, vscode.ConfigurationTarget.Global);
      await config.update("semicolons", undefined, vscode.ConfigurationTarget.Global);
    }
  });

  test("format on save, when switched on", async () => {
    const file = vscode.Uri.file(join(tmpdir(), `stackfizz-${Date.now()}.css`));
    await vscode.workspace.fs.writeFile(file, new TextEncoder().encode(""));
    const config = vscode.workspace.getConfiguration("devstack.util");
    try {
      const editor = await vscode.window.showTextDocument(file);
      const type = async (text: string) => {
        await editor.edit((b) => b.replace(new vscode.Range(0, 0, editor.document.lineCount, 0), text));
        await editor.document.save();
        return editor.document.getText().replace(/\r\n/g, "\n");
      };
      assert.equal(await type("a{color:red}"), "a{color:red}", "off by default");
      await vscode.commands.executeCommand("devstack.util.toggleFormatOnSave");
      assert.equal(vscode.workspace.getConfiguration("devstack.util").get("formatOnSave"), true); // a fresh read; config is a snapshot
      assert.equal(await type("b{color:red}"), "b {\n    color: red;\n}\n");
    } finally {
      await config.update("formatOnSave", undefined, vscode.ConfigurationTarget.Global);
      await vscode.workspace.fs.delete(file);
    }
  });

  test("a syntax error changes nothing", async () => {
    const editor = await open("javascript", "let = ;");
    await vscode.commands.executeCommand("devstack.util.minify");
    assert.equal(editor.document.getText(), "let = ;");
  });
});
