/** API other DevStack extensions can read with getOptionalApi(..., "databases"). Never returns passwords. */
export interface ConnectionInfo {
  engine: "mariadb" | "postgresql";
  host: "127.0.0.1";
  port: number;
  database: string;
  user: string;
}

export interface PublicApi {
  listDatabases(): ConnectionInfo[];
  getConnection(name: string): ConnectionInfo | undefined;
}

export function createApi(): PublicApi {
  return { listDatabases: () => [], getConnection: () => undefined };
}
