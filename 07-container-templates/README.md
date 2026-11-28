# DevStack Container Templates

Ready-made compose templates for PHP, CMS, Laravel and Node + PostgreSQL stacks, run from the DevStack dashboard with your existing container engine.

> **Status: in development.** Not published yet.

## Features
- **Engine detection**: Docker Engine/Desktop or Podman (Docker-compatible API)
- **Template picker**: Writes `compose.yaml` + `.env.example` after a diff preview
- **Up / down / logs**: In the DevStack dashboard
- **More templates**: PHP + MariaDB, CMS, Laravel + MariaDB + cache + mail, Node + PostgreSQL, Python + PostgreSQL
- **Pinned images**: Official images, pinned versions, healthchecks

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
