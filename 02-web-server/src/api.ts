/** API other DevStack extensions can read with getOptionalApi(..., "webServer"). */
export interface Site {
  id: string;
  domain: string;
  url: string;
  root: string;
  php: string;
  port: number;
}

export interface PublicApi {
  listSites(): Site[];
}

export function createApi(): PublicApi {
  return { listSites: () => [] };
}
