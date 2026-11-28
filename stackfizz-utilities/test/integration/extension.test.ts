/// <reference types="mocha" />
import * as assert from "node:assert/strict";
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

  test("a syntax error changes nothing", async () => {
    const editor = await open("javascript", "let = ;");
    await vscode.commands.executeCommand("devstack.util.minify");
    assert.equal(editor.document.getText(), "let = ;");
  });
});
