export interface PublicApi {
  /** True when the user allowed AI actions for this session. */
  actionsAllowed(): boolean;
}

export function createApi(): PublicApi {
  return { actionsAllowed: () => false };
}
