# Changelog

All notable changes to this extension are listed here. Versions with an odd minor number (0.1.x, 0.3.x) are pre-releases.

## [0.2.1] - 2026-12-10
- Now also published on Open VSX (VSCodium, Cursor, Windsurf and other editors).
- The description links to the extension's page on devstash.me, with a live demo.

## [0.2.0] - 2026-11-30
First release.

### Format
- One-click **Format** from the status bar or the button at the top right of the editor. Formats the selection, or the whole file, in one undo step.
- JavaScript, TypeScript, JSX/TSX, JSON, CSS, SCSS, Less, HTML, Vue, Markdown, YAML and GraphQL (Prettier, bundled).
- **PHP**, including **PHP mixed with HTML**: the HTML around your PHP is formatted and indented. **Laravel Blade**, **Angular** templates (`*.component.html`), **Svelte**, **Handlebars**, **XML** and **SVG**.
- **Python** (Ruff's formatter), **Go** (gofmt) and **SQL**. Everything runs inside VS Code; nothing else to install.
- Any other file gets a cleanup: trailing spaces, extra blank lines, final newline.
- **Format on save** switch, shown in the status bar. Also works as a regular formatter for Format Document (Shift+Alt+F) and Format Selection.
- If your settings point at a formatter that isn't installed, it offers once to take over. **Use as Default Formatter** command.
- Settings for line width, quotes, semicolons and trailing commas in the Settings UI; indentation follows the editor.

### Minify and optimize
- **Minify** JavaScript, TypeScript, JSX, CSS, HTML (with its inline CSS and JS) and JSON; **optimize SVG**. **Unminify** turns them back into readable code.
- **Minify PHP pages**, including PHP mixed with HTML: the HTML, CSS and JS around the PHP are minified, and so is the PHP itself (comments and extra whitespace out; strings and heredocs untouched). Select code inside one PHP block to minify just that. **Laravel Blade** too.
- **Minify SCSS and Less** without compiling: variables, mixins and nesting stay.
- **Minify to .min Copy** (keeps the original) and **Minify and Replace Original Files** (asks first), for files and whole folders from the Explorer, with a size-saved summary.

### Everything else
- **Clean Up Whitespace** and **Normalize Line Endings** (LF or CRLF).
- All tools in one list from the tools button in the status bar, the editor right-click menu (**Stackfizz Minify & Format**) and the Command Palette.
- Text over 5 MB is left alone (setting **Max File Size MB**).
- English, Español, Português (Brasil), 简体中文, 日本語, Deutsch, Français and हिन्दी, following VS Code's display language.
