# DevStack AI Agents

Give AI coding assistants safe, read-only context about your local services, database schema, logs and emails through MCP.

> **Status: in development.** Not published yet.

## Features
- **MCP server**: Registered with VS Code automatically; config snippet for other editors
- **Read-only tools**: list_services, get_service_logs, get_project_info, get_db_schema, list_recent_emails
- **Redaction**: Passwords, tokens, keys and `.env` values removed from every tool output
- **Audit log**: Every tool call listed in an Output channel
- **Approved actions**: start/stop service, read-only SQL query, create snapshot; each needs a VS Code confirmation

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
