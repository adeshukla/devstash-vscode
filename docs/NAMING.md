# Choosing the final name

"DevStack" is a working name only. **Don't publish with it.**

- OpenStack's DevStack is a long-running, well-known project ([GitHub](https://github.com/dtroyer/devstack)), and a company called DevStack Inc. is listed in the OpenStack marketplace ([OpenStack](https://www.openstack.org/marketplace/remotely-managed-private-clouds/devstack/ds-remote)).
- An existing VS Code extension is already marketed as "DevStack – The Complete Developer Toolkit" ([unpkg](https://app.unpkg.com/ocrmnav@3.0.3/files/README.md)).

## A good name is
- Invented or unusual (strongest trademark protection, easiest to search for)
- Short (2–3 syllables), easy to say in English and Hindi
- Free on: VS Code Marketplace, Open VSX, npm, GitHub org, and a domain (or a devstash.me subdomain)
- Not close to any tool in this space (XAMPP, Laragon, Herd, ServBay, Local, DDEV, Lando)

## Search checklist (save screenshots in this folder)
- [ ] marketplace.visualstudio.com search
- [ ] open-vsx.org search
- [ ] npmjs.com search
- [ ] github.com search (repos + orgs)
- [ ] Indian trademark search: ipindia.gov.in (class 9 and 42)
- [ ] USPTO search (class 9 and 42) and EUIPO search
- [ ] Domain availability

## Renaming the code
All IDs use the token `devstack` (package names, command IDs, settings keys, view IDs) and `DevStack` in display text. After choosing a name:

```powershell
node scripts/rename-suite.mjs --to yourname --display "YourName"
pnpm install
pnpm -r typecheck
```

The script replaces `devstack` → `yourname` and `DevStack` → `YourName` in text files and skips `node_modules`, `dist` and `.git`. Review the git diff before committing. Do this **before** the first publish; extension IDs can't change after publishing.
