/** API other DevStack extensions can read with getOptionalApi(..., "mailShare"). */
export interface PublicApi {
  getSmtpEndpoint(): { host: "127.0.0.1"; port: number } | undefined;
}

export function createApi(): PublicApi {
  return { getSmtpEndpoint: () => undefined };
}
