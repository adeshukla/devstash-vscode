# DevStack Databases: phases

Versions follow the suite rule: **odd minor = pre-release, even minor = release** (see ../docs/PUBLISHING.md). Don't start a version until the previous gate passes.

## v0.1: Pre-release: MariaDB + viewer

- [ ] Add MariaDB to Core's runtime manifest
- [ ] ServiceProvider `databases.mariadb`: init data dir, start, stop, health check
- [ ] Random password generation + SecretStorage
- [ ] Create database/user (names validated with `isSafeName`)
- [ ] Viewer webview (React): tables, rows, SQL editor; write statements need confirmation
- [ ] `.env` autofill with diff preview
- [ ] Export `getConnection()` / `listDatabases()` API

**Exit gate:** Laravel migrations run against the DevStack MariaDB on Windows

## v0.2: Release: PostgreSQL + import/export

- [ ] Spike + add PostgreSQL binaries (pinned)
- [ ] ServiceProvider `databases.postgresql`
- [ ] Import/export `.sql`
- [ ] macOS + Linux

**Exit gate:** Gate in ROADMAP Phase 2

## v0.3: Pre-release: cache + snapshots

- [ ] Valkey (macOS/Linux) + Garnet (Windows) provider `databases.cache`
- [ ] Snapshots + restore
- [ ] Grid editing
- [ ] `cloneDatabase()` API for AI Agents

**Exit gate:** Snapshot + restore round-trip test passes

## v1.0: Stable

- [ ] ROADMAP 1.0 criteria

**Exit gate:** ROADMAP 1.0 criteria

## Spikes to do first (half a day each, write findings in PROGRESS.md)
- [ ] PostgreSQL prebuilt binaries we can pin
- [ ] Garnet Windows release format
- [ ] MariaDB first-run init on Windows without admin
