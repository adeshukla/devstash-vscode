# DevStack Container Templates: plan

**One line:** Ready-made compose templates for PHP, CMS, Laravel and Node + PostgreSQL stacks, run from the DevStack dashboard with your existing container engine.

## Who it's for
Developers who already run a container engine (Docker Engine, Docker Desktop or Podman) and want a working stack fast.

## The problem
Writing compose files from scratch is slow and easy to get insecure (ports open to the network, privileged containers).

## What we promise the user
Pick a template, review the generated compose file, click Start. Containers show up next to your other DevStack services.

## Needs
DevStack Core. Suite phase: 5 (demand-driven).

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **Engine detection** | Docker Engine/Desktop or Podman (Docker-compatible API) | 0.1 |
| **Template picker** | Writes `compose.yaml` + `.env.example` after a diff preview | 0.1 |
| **Up / down / logs** | In the DevStack dashboard | 0.1 |
| **More templates** | PHP + MariaDB, CMS, Laravel + MariaDB + cache + mail, Node + PostgreSQL, Python + PostgreSQL | 0.2 |
| **Pinned images** | Official images, pinned versions, healthchecks | 0.2 |
| **Shell into container** | Opens a VS Code terminal | 0.3 |
| **Dev Container file** | Generates devcontainer.json for VS Code Dev Containers | 0.3 |

## Not in scope
- Installing a container engine
- General container management (Microsoft's Container Tools extension does that)
- Kubernetes

## How we'll know it works
- Template starts per week
- Failed starts per template

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.
