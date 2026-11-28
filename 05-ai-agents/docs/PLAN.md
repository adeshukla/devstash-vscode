# DevStack AI Agents: plan

**One line:** Give AI coding assistants safe, read-only context about your local services, database schema, logs and emails through MCP.

## Who it's for
Developers using AI coding assistants in VS Code, Cursor or Claude Code.

## The problem
AI assistants guess about your local setup: which services run, what the schema is, why a request failed. Giving them raw access is risky.

## What we promise the user
Your AI assistant can see what's running, read the schema and logs, and (only with your click) start a service or snapshot a database.

## Needs
DevStack Core. Suite phase: 4.

## Features
| Feature | What the user gets | Version |
| --- | --- | --- |
| **MCP server** | Registered with VS Code automatically; config snippet for other editors | 0.1 |
| **Read-only tools** | list_services, get_service_logs, get_project_info, get_db_schema, list_recent_emails | 0.1 |
| **Redaction** | Passwords, tokens, keys and `.env` values removed from every tool output | 0.1 |
| **Audit log** | Every tool call listed in an Output channel | 0.1 |
| **Approved actions** | start/stop service, read-only SQL query, create snapshot; each needs a VS Code confirmation | 0.2 |
| **Per-worktree databases** | A database copy for each git worktree or agent | 0.3 |

## Not in scope
- Its own chat UI or model (Copilot, Claude, Cursor already do that)
- File-system tools (agents already have them)
- Running shell commands

## How we'll know it works
- Tool calls per active user
- Zero secrets found by the redaction test corpus

## UX notes
- Follow `../docs/UX-GUIDELINES.md`: one primary action per section, plain-language errors with a fix button, theme colours only.
- Every command is in the Command Palette under the **DevStack** category.
- Every OS-level change is explained, asked for and undoable.
