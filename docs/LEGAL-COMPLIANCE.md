# Legal and compliance plan

> This is a practical checklist, not legal advice. Before taking money (donations, sponsorships, paid features) or if you ever receive a legal notice, have a lawyer review it.

The goal is simple: **never use someone else's name as ours, never ship software we're not allowed to ship, never collect data we don't need, and never claim anything we can't prove.**

## 1. Our own license
- All our code: **MIT** (`LICENSE` in every folder). Copyright "Adesh Shukla".
- MIT already says the software is provided "as is" without warranty. The README also says: *for local development only, not for production servers.*
- Accept contributions under MIT with a DCO sign-off (`git commit -s`). No CLA needed.

## 2. Trademarks: names we must not use as our name

| Mark | Owner | Rule we follow |
| --- | --- | --- |
| Visual Studio Code, VS Code, its icon | Microsoft | We may say "for Visual Studio Code" in text. We may not name the product anything that implies Microsoft endorses it, and we may not modify or pair the VS Code icon with our name ([VS Code brand guidelines](https://code.visualstudio.com/brand)). Write "Visual Studio Code" first, then "VS Code" (not "vscode" or "VSCode") in user-facing text |
| DevStack | OpenStack project, DevStack Inc., and an existing VS Code extension already marketed as "DevStack" | **Don't publish under this name.** See NAMING.md |
| WordPress | WordPress Foundation | Allowed to explain what we support ("works with WordPress"). **Not allowed** as part of a product, project or domain name ([policy](https://wordpressfoundation.org/trademark-policy/)). Our pack is called "CMS Pack", not "WordPress Pack" |
| Docker | Docker, Inc. | Descriptive use only. The extension is "Container Templates", not "Docker Templates" |
| Redis | Redis Ltd | We don't ship Redis. We ship Valkey (BSD) and Garnet (MIT) and call the feature "Key-value cache (Redis-compatible clients work)" |
| Laravel, PHP, MySQL, MariaDB, PostgreSQL, Nginx, Apache, Cloudflare, Google, GitHub Copilot, Claude, Cursor, XAMPP, Laragon, Herd | Their owners | Text mentions only, to explain compatibility. No logos without permission. No competitor names in Marketplace titles, keywords or ads |

**Comparisons:** only factual and sourced statements (for example, "Laragon's commercial license costs $49/year" with a link). Never "better than X" claims without proof. Safest: keep competitor comparisons on our own website, not in the Marketplace listing.

## 3. Licenses of software the extensions download

We **don't bundle** these binaries inside the VSIX. The user downloads them at runtime from the **official source**, after seeing the license name and link and clicking "Download". This keeps us out of most redistribution duties. Verify each license again when adding a runtime to the manifest.

| Runtime | License | Official source | Notes |
| --- | --- | --- | --- |
| PHP (Windows) | PHP License | windows.php.net | Show license link |
| PHP (macOS/Linux) | PHP License (+ build tooling MIT) | static-php-cli prebuilt builds | Third-party builds: pin SHA-256, document source |
| Caddy (default web server) | Apache-2.0 | github.com/caddyserver/caddy releases | – |
| Nginx (optional) | BSD-2-Clause | nginx.org | – |
| Apache httpd | Apache-2.0 | Apache Lounge (Windows builds) | Optional; Nginx is the default |
| MariaDB | GPL-2.0 | mariadb.org | We don't link to it; we run it as a separate program |
| PostgreSQL | PostgreSQL License | postgresql.org / official binary partners | – |
| Valkey | BSD-3-Clause | valkey.io | macOS/Linux |
| Garnet | MIT | github.com/microsoft/garnet | Windows cache option |
| Mailpit | MIT | github.com/axllent/mailpit | – |
| cloudflared | Apache-2.0 + Cloudflare Terms | github.com/cloudflare/cloudflared | Installing cloudflared counts as accepting Cloudflare's license, terms and privacy policy ([Cloudflare docs](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)), so we show those links before the first download |
| Composer | MIT | getcomposer.org | Verify the published checksum |
| Xdebug | Xdebug License | xdebug.org | – |
| Phpactor, Ruff, Prettier, @prettier/plugin-php | MIT | Official releases / npm | Prettier is bundled (MIT notice kept in `THIRD-PARTY-NOTICES.md`) |
| JetBrains Mono, Fira Code, Geist Mono | SIL OFL 1.1 | Official GitHub releases | Never sold, never renamed; license file kept with the font |

**Why not Redis or MySQL:** Redis 8 is offered under RSALv2, SSPLv1 or AGPLv3 ([Redis](https://redis.io/community/licenses/)). Valkey, the Linux Foundation fork, stays BSD ([Percona](https://www.percona.com/?p=35301)). MariaDB avoids Oracle's MySQL licensing questions and is drop-in compatible for PHP apps.

**npm dependencies bundled into our VSIX:** CI runs `scripts/check-licenses.mjs` and fails on anything outside MIT, ISC, BSD-2/3, Apache-2.0, 0BSD or BlueOak-1.0.0. Their notices are collected into `THIRD-PARTY-NOTICES.md` at build time.

## 4. Privacy (GDPR, India's DPDP Act 2023, and others)
- **We collect nothing.** No telemetry, accounts, analytics or crash uploads. With no personal data collected, most privacy-law duties don't arise.
- Publish a short privacy page on devstash.me that says exactly that, and link it from every README.
- **No remote fonts, CDNs or images in webviews.** In 2022 a Munich court ordered damages against a website for loading Google Fonts from Google's servers without consent, because it sent visitors' IP addresses to Google. Bundling everything locally avoids that class of problem entirely.
- The AI Agents extension sends data only to the AI tool the user already uses, only through tools the user calls, with secrets redacted.

## 5. Platform terms we accept
- **Visual Studio Marketplace Terms of Use** and publisher agreement (Microsoft)
- **Open VSX Publisher Agreement** (Eclipse Foundation), signed once from the Open VSX profile page
- **Cloudflare terms** for Quick Tunnels: they are for testing and development only, not production ([Cloudflare docs](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)). Our UI says so, and the user is responsible for what they expose
- **GitHub terms** for the repo and Actions

## 6. User-protection rules (avoid harm, avoid complaints)
- Never delete user data without a confirmation that names what will be deleted.
- Take a DB snapshot before destructive actions (drop, reset, restore).
- Never edit OS settings (hosts file, trust store, PATH, firewall) silently. Explain, ask, and offer an undo command.
- Clear uninstall story: "Remove downloaded runtimes", "Remove local CA", "Stop all services".

## 7. Pre-publish legal checklist
- [ ] Final name cleared (NAMING.md search done, screenshots saved)
- [ ] No third-party marks in `name`, `displayName`, icon or keywords
- [ ] LICENSE + THIRD-PARTY-NOTICES.md present
- [ ] README disclaimer: local development only; links to privacy page
- [ ] Every runtime in the manifest has license name + URL shown before download
- [ ] No competitor names in the Marketplace description
