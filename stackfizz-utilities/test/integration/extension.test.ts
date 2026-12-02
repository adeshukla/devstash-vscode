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

  // These depend on the file name (Blade, Angular, SVG) or write files, so they use real files.
  const dir = vscode.Uri.file(join(tmpdir(), `stackfizz-it-${Date.now()}`));
  suiteTeardown(() => vscode.workspace.fs.delete(dir, { recursive: true }).then(undefined, () => undefined));
  async function openFile(name: string, content: string): Promise<vscode.TextEditor> {
    const uri = vscode.Uri.joinPath(dir, name);
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(content));
    const editor = await vscode.window.showTextDocument(uri);
    editor.options = { insertSpaces: true, tabSize: 4 };
    return editor;
  }

  const fileCases: Array<[string, string, string]> = [
    ["page.php", "<div><?php if($a): ?><p><?=$b?></p><?php endif; ?></div>", "<div>\n    <?php if($a): ?>\n    <p><?= $b ?></p>\n    <?php endif; ?>\n</div>\n"],
    ["view.blade.php", "<ul>@foreach($a as $b)<li>{{$b}}</li>@endforeach</ul>", "<ul>\n    @foreach($a as $b)\n    <li>{{ $b }}</li>\n    @endforeach\n</ul>\n"],
    ["list.component.html", "@for (i of items; track i) {<li>{{i}}</li>}", "@for (i of items; track i) {\n    <li>{{ i }}</li>\n}\n"],
    ["app.py", "def f( x ):\n  return x\n", "def f(x):\n    return x\n"],
    ["main.go", "package main\nfunc main(){}\n", "package main\n\nfunc main() {}\n"],
    ["q.sql", "select a from t", "select\n    a\nfrom\n    t\n"],
  ];
  for (const [name, input, expected] of fileCases) {
    test(`format ${name}, one undo`, async () => {
      await check(await openFile(name, input), "devstack.util.format", expected);
    });
  }

  test("minify HTML and optimize SVG in the editor", async () => {
    await check(await openFile("index.html", "<p>  hi  </p>\n<!-- note -->\n"), "devstack.util.minify", "<p> hi </p>\n");
    await check(await openFile("icon.svg", '<svg xmlns="http://www.w3.org/2000/svg"><g><rect width="1" height="1"/></g></svg>'), "devstack.util.minify", '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1H0z"/></svg>');
  });

  test("minify a PHP page with HTML, one undo", async () => {
    const page = `<?php\n$today = date("l"); // day\n?>\n<html>\n  <body>\n    <?php if ($today): ?>\n    <p>Today is <?php echo $today; ?></p>\n    <?php endif; ?>\n  </body>\n</html>\n`;
    await check(
      await openFile("greet.php", page),
      "devstack.util.minify",
      '<?php $today=date("l");?> <html> <body> <?php if($today):?> <p>Today is <?php echo $today;?></p> <?php endif;?> </body> </html>\n',
    );
  });

  test("minify only the PHP code selected inside a block", async () => {
    const editor = await openFile("logic.php", "<?php\n$a = 1;   // one\n$b = 2;\n?>\n<p>x</p>\n");
    editor.selection = new vscode.Selection(1, 0, 2, 7);
    await check(editor, "devstack.util.minify", "<?php\n$a=1;$b=2;\n?>\n<p>x</p>\n");
  });

  test("refuse a selection that starts inside PHP and ends in the HTML", async () => {
    const text = "<?php\n$a = 1;\n?>\n<p>x</p>\n";
    const editor = await openFile("half.php", text);
    editor.selection = new vscode.Selection(1, 0, 4, 0);
    await vscode.commands.executeCommand("devstack.util.minify");
    assert.equal(editor.document.getText().replace(/\r\n/g, "\n"), text);
  });

  test("minify Blade and SCSS, one undo", async () => {
    await check(await openFile("home.blade.php", "{{-- c --}}\n<div>\n  @if ($a)\n    <p>{{ $a }}</p>\n  @endif\n</div>\n"), "devstack.util.minify", "<div> @if ($a) <p>{{ $a }}</p> @endif </div>\n");
    await check(await openFile("site.scss", "// c\n$pad: 8px;\n.card {\n  padding: $pad;\n  &:hover > .t { color: red; }\n}\n"), "devstack.util.minify", "$pad:8px;.card{padding:$pad;&:hover>.t{color:red}}\n");
  });

  test("minify a folder to .min copies, leaving originals and existing .min files alone", async () => {
    const folder = vscode.Uri.joinPath(dir, "site");
    const write = (n: string, s: string) => vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, n), new TextEncoder().encode(s));
    const read = async (n: string) => new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder, n)));
    await write("app.ts", "const a: number = 1;\nconsole.log( a );\n");
    await write("style.css", ".a { color: #ff0000; }\n");
    await write("lib.min.js", "keep();");
    await write("package.json", '{ "name": "x" }');
    await vscode.commands.executeCommand("devstack.util.minifyToCopy", folder);
    assert.equal(await read("app.min.js"), "const a=1;console.log(1);\n"); // esbuild inlines the constant
    assert.equal(await read("style.min.css"), ".a{color:red}\n");
    assert.equal(await read("app.ts"), "const a: number = 1;\nconsole.log( a );\n", "original untouched");
    await assert.rejects(() => read("lib.min.min.js"));
    await assert.rejects(() => read("package.min.json"), "JSON only when picked by hand");
  });

  test("Use as Default Formatter sets it for the file's language", async () => {
    await openFile("x.py", "x = 1\n");
    const editor = vscode.workspace.getConfiguration("editor", { languageId: "python" });
    try {
      await vscode.commands.executeCommand("devstack.util.useAsDefaultFormatter");
      assert.equal(vscode.workspace.getConfiguration("editor", { languageId: "python" }).get("defaultFormatter"), ID);
    } finally {
      await editor.update("defaultFormatter", undefined, vscode.ConfigurationTarget.Global, true);
    }
  });
});
