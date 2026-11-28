# DevStack Mail + Share

Catch every email your app sends in a VS Code inbox, and share your local site with a temporary public link in one click.

> **Status: in development.** Not published yet.

## Features
- **Mail catcher**: Mailpit on 127.0.0.1:1025; nothing reaches real inboxes
- **Inbox in VS Code**: List, HTML preview (sandboxed), text, headers, attachments
- **Per-project inbox**: Each project's mail kept separate
- **Copy SMTP settings**: Ready-to-paste `.env` lines
- **Share link**: Temporary public URL via a Cloudflare quick tunnel, with QR code
- **Safety for sharing**: Consent each time, 'Public' badge, auto-stop timer
- **Protected share**: Only listed email addresses can open the link

## Requirements
- Visual Studio Code 1.105 or newer (also works in editors that use Open VSX)
- DevStack Core

## Commands
Open the Command Palette and type **DevStack**.

## Privacy
This extension collects no data and sends nothing anywhere. Network access happens only when you download a runtime or start a share link yourself.

## Disclaimer
For **local development only**. Don't use it to run production servers. Provided "as is" under the MIT license.

## License
MIT
