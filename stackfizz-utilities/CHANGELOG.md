# Changelog

All notable changes to this extension are listed here. Versions with an odd minor number (0.1.x, 0.3.x) are pre-releases.

## [Unreleased]
### Added
- Format **PHP files that mix PHP and HTML** (the HTML is formatted and indented around the PHP), **Laravel Blade**, **Angular** templates (`*.component.html`), **Svelte**, **Handlebars**, **XML/SVG**, **Python** (Ruff), **Go** (gofmt) and **SQL**. Everything runs inside VS Code; nothing to install.
- **Minify HTML** (with inline CSS/JS) and **optimize SVG** (SVGO). Minify now also handles **TypeScript** and TSX.
- **Minify to .min Copy** and **Minify and Replace Original Files** from the Explorer right-click menu, for files and whole folders, with a size-saved summary.
- **Tools** button in the status bar: every tool in one list.
- If `editor.defaultFormatter` points at a formatter that isn't installed, Stackfizz offers once to take over. **Use as Default Formatter** command.
- One-click **Format**: a button in the editor title bar and the status bar. Formats JavaScript, TypeScript, JSX/TSX, JSON, CSS, SCSS, Less, HTML, Vue, Markdown, YAML, GraphQL and PHP (Prettier, bundled); other files get a whitespace cleanup. Works on the selection too.
- **Format on save** switch (command, setting, and shown in the status bar).
- Works as a regular VS Code formatter for Format Document (Shift+Alt+F) and Format Selection.
- Settings for line width, quotes, semicolons and trailing commas in the Settings UI; indentation follows the editor.
- Minify JSON, JavaScript, JSX and CSS; unminify them again. JSON unminify follows the editor's tab size.
- Clean Up Whitespace (trailing spaces, extra blank lines) and Normalize Line Endings (LF or CRLF).
- Works on the selection (or several) or the whole file; one Ctrl+Z undoes it.
- Right-click → Stackfizz submenu and the Command Palette.
- Text over 5 MB is left alone (setting `devstack.util.maxFileSizeMB`).
- English, Español, Português (Brasil), 简体中文, 日本語, Deutsch, Français and हिन्दी, following VS Code's display language.
