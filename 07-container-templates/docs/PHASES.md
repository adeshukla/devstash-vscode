# DevStack Container Templates: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: first templates

- [ ] Engine detection via dockerode (socket/named pipe)
- [ ] Template catalog (pure, tested)
- [ ] Write files after diff preview
- [ ] Up/down/logs provider

**Exit gate:** PHP + MariaDB template runs on Docker Desktop and Podman

## v0.2: Release: full catalog

- [ ] Five templates with pinned images + healthchecks
- [ ] Ports bound to 127.0.0.1 in every template (tested)

**Exit gate:** Template lint test passes

## v0.3: Pre-release: shell + devcontainer

- [ ] Shell into container
- [ ] devcontainer.json generator

**Exit gate:** Dev Containers opens the generated file

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] Podman socket detection on Windows and macOS
