export interface Template {
  id: string;
  label: string;
  description: string;
  compose: string;
}

/**
 * Template catalog. Rules (enforced by templates.test.ts):
 *  - every published port is bound to 127.0.0.1
 *  - no privileged containers, no host network, no engine socket mounts
 *  - images pinned to a version tag (no :latest)
 * Secrets come from .env (never hard-coded); .env.example is written alongside.
 */
export const TEMPLATES: Template[] = [
  {
    id: "php-mariadb",
    label: "PHP + MariaDB",
    description: "PHP with Apache and a MariaDB database.",
    compose: `services:
  app:
    image: php:8.4-apache
    ports:
      - "127.0.0.1:8080:80"
    volumes:
      - ./:/var/www/html
    depends_on:
      - db
  db:
    image: mariadb:11.4
    environment:
      MARIADB_DATABASE: \${DB_DATABASE:-app}
      MARIADB_USER: \${DB_USERNAME:-app}
      MARIADB_PASSWORD: \${DB_PASSWORD:?set DB_PASSWORD in .env}
      MARIADB_RANDOM_ROOT_PASSWORD: "yes"
    ports:
      - "127.0.0.1:3307:3306"
    volumes:
      - db-data:/var/lib/mysql
volumes:
  db-data:
`,
  },
  {
    id: "node-postgres",
    label: "Node + PostgreSQL",
    description: "Node.js app with a PostgreSQL database.",
    compose: `services:
  app:
    image: node:22-alpine
    working_dir: /app
    command: ["npm", "run", "dev"]
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - ./:/app
    depends_on:
      - db
  db:
    image: postgres:17
    environment:
      POSTGRES_DB: \${DB_DATABASE:-app}
      POSTGRES_USER: \${DB_USERNAME:-app}
      POSTGRES_PASSWORD: \${DB_PASSWORD:?set DB_PASSWORD in .env}
    ports:
      - "127.0.0.1:5433:5432"
    volumes:
      - db-data:/var/lib/postgresql/data
volumes:
  db-data:
`,
  },
];

/** Returns problems found in a compose file. Empty array = safe by our rules. */
export function lintCompose(compose: string): string[] {
  const problems: string[] = [];
  const portLines = [...compose.matchAll(/^\s*-\s*"?([^"\n]+)"?\s*$/gm)]
    .map((m) => m[1]!)
    .filter((v) => /^(\d{1,3}(\.\d{1,3}){3}:)?\d+:\d+$/.test(v));
  for (const p of portLines) if (!p.startsWith("127.0.0.1:")) problems.push(`port "${p}" must be bound to 127.0.0.1`);
  if (/privileged:\s*true/.test(compose)) problems.push("privileged containers are not allowed");
  if (/network_mode:\s*"?host/.test(compose)) problems.push("host networking is not allowed");
  if (/(docker|podman)\.sock/.test(compose)) problems.push("mounting the engine socket is not allowed");
  for (const m of compose.matchAll(/image:\s*(\S+)/g)) {
    const image = m[1]!;
    if (!image.includes(":") || image.endsWith(":latest")) problems.push(`image ${image} must be pinned to a version`);
  }
  return problems;
}
