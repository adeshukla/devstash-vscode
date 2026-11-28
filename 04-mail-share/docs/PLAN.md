# DevStack Mail + Share: plan

**One line:** Catch every email your app sends in a VS Code inbox, and share your local site with a temporary public link in one click.

## Who it's for
Developers whose apps send email, and anyone who needs to show a local site to a client or test webhooks and phones.

## The problem
Testing email locally needs a separate tool, and popular tunnel services tightened their free tiers.

## What we promise the user
Every email your app sends lands in a VS Code inbox instead of a real mailbox, and one click gives you a public link to your local site.

## Needs
DevStack Core. Suite phase: 3.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Mail catcher** | Mailpit on 127.0.0.1:1025; nothing reaches real inboxes | 0.1 |
| **Inbox in VS Code** | List, HTML preview (sandboxed), text, headers, attachments | 0.1 |
| **Per-project inbox** | Each project's mail kept separate | 0.1 |
| **Copy SMTP settings** | Ready-to-paste `.env` lines | 0.1 |
| **Share link** | Temporary public URL via a Cloudflare quick tunnel, with QR code | 0.2 |
| **Safety for sharing** | Consent each time, 'Public' badge, auto-stop timer | 0.2 |
| **Protected share** | Only listed email addresses can open the link | 0.2 |
| **Email checks** | Broken links, missing alt text, size warnings | 0.3 |

## Not in scope
- Sending real email
- Production tunnels or custom domains
- Sharing database or SSH ports

## How we'll know it works
- Share link ready in under 15 seconds
- Zero reports of accidental exposure

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.
