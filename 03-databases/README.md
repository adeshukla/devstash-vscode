# DevStack Databases

MariaDB, PostgreSQL and a Redis-compatible cache in VS Code, with a built-in database viewer. One click, nothing to install by hand.

> **Status: in development.** Not published yet.

## Features
- **MariaDB**: Download, initialise, start/stop; random root password
- **Create database + user**: One click; credentials stored in SecretStorage
- **Database viewer**: Tables, paginated rows, SQL editor (read-only by default)
- **.env autofill**: Fills DB_* after showing a diff
- **PostgreSQL**: Same flow as MariaDB
- **Import / export**: `.sql` dumps with progress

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
