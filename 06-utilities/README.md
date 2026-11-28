# DevStack Utilities

Minify and unminify JSON, JS and CSS, clean up whitespace, and other small file tools, one right-click away.

> **Status: in development.** Not published yet.

## Features
- **Minify / unminify JSON**: Built in, no dependencies
- **Clean up whitespace**: Trim trailing spaces, collapse blank lines, remove BOM
- **Normalize line endings**: LF or CRLF
- **Minify JS / CSS**: esbuild transform and Lightning CSS
- **Unminify JS / CSS / HTML**: Prettier, bundled
- **Encoders**: Base64, URL encode/decode, JWT decode (local only, no verification)
- **Format any file**: Prettier + PHP plugin; Ruff for Python (downloaded on demand)

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- Nothing else

## Commands
Open the Command Palette and type **DevStack**.

## Privacy
This extension collects no data and sends nothing anywhere. Network access happens only when you download a runtime or start a share link yourself.

## Disclaimer
For **local development only**. Don't use it to run production servers. Provided "as is" under the MIT license.

## License
MIT
